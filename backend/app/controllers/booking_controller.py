from datetime import datetime, timezone
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.invoice_pdf import generate_booking_invoice_pdf
from app.core.payment_gateway import PaymentGatewayClient
from app.models.booking import Booking, NegotiationMessage
from app.models.user import User
from app.models.venue import Venue
from app.views.booking_view import (
    ApprovalRequest,
    BookingCreateRequest,
    BookingPaymentRequest,
    BookingPaymentResultView,
    BookingView,
    NegotiateRequest,
    VendorTransactionReportView,
    VenueIncomeSummaryView,
)


def _format_rupiah(value: int) -> str:
    return f"Rp {int(value):,.0f}".replace(",", ".")


class BookingController:
    @staticmethod
    def _booking_query_with_relations(db: Session):
        return db.query(Booking).options(
            joinedload(Booking.customer),
            joinedload(Booking.venue).options(
                joinedload(Venue.owner),
                selectinload(Venue.bookings),
            ),
            joinedload(Booking.messages),
        )

    @staticmethod
    def _ensure_date_not_locked(
        venue_id: int,
        event_date: str,
        db: Session,
        exclude_booking_id: Optional[int] = None,
    ) -> None:
        query = db.query(Booking).filter(
            Booking.venue_id == venue_id,
            Booking.event_date == event_date.strip(),
            Booking.status == "APPROVED",
        )
        if exclude_booking_id is not None:
            query = query.filter(Booking.id != exclude_booking_id)

        locked = query.first()
        if locked:
            if locked.payment_status in ("DP_PAID", "PAID"):
                detail_msg = (
                    f"Tanggal {event_date} pada venue ini sudah terkunci karena telah dibayar "
                    f"oleh pemesanan lain. Silakan pilih tanggal lain di kalender ketersediaan."
                )
            else:
                detail_msg = (
                    f"Tanggal {event_date} pada venue ini sedang terkunci karena menunggu pembayaran "
                    f"dari pengajuan lain yang telah disetujui (APPROVED). Tanggal hanya terbuka kembali "
                    f"jika pengajuan tersebut dibatalkan."
                )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=detail_msg,
            )

    @staticmethod
    def _get_authorized_booking(booking_id: int, current_user: User, db: Session) -> Booking:
        booking = (
            BookingController._booking_query_with_relations(db)
            .filter(Booking.id == booking_id)
            .first()
        )
        if not booking:
            raise HTTPException(status_code=404, detail="Booking tidak ditemukan")

        is_customer = current_user.role == "customer" and booking.customer_id == current_user.id
        is_owner = current_user.role == "vendor" and booking.venue.owner_id == current_user.id
        if not (is_customer or is_owner):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda tidak memiliki izin untuk mengakses pengajuan booking ini.",
            )
        return booking

    @staticmethod
    def list_bookings(current_user: User, db: Session) -> List[Booking]:
        query = BookingController._booking_query_with_relations(db)
        if current_user.role == "customer":
            query = query.filter(Booking.customer_id == current_user.id)
        else:
            query = query.join(Venue).filter(Venue.owner_id == current_user.id)

        return query.order_by(Booking.created_at.desc()).all()

    @staticmethod
    def create_booking(
        payload: BookingCreateRequest,
        current_user: User,
        db: Session,
    ) -> Booking:
        venue = (
            db.query(Venue)
            .options(joinedload(Venue.owner), selectinload(Venue.bookings))
            .filter(Venue.id == payload.venue_id)
            .first()
        )
        if not venue:
            raise HTTPException(status_code=404, detail="Venue tidak ditemukan")
        if not venue.is_active:
            raise HTTPException(
                status_code=400,
                detail="Venue ini sedang dinonaktifkan oleh pemilik dan tidak menerima pemesanan baru.",
            )

        clean_date = payload.event_date.strip()
        BookingController._ensure_date_not_locked(venue.id, clean_date, db)

        booking = Booking(
            venue_id=venue.id,
            customer_id=current_user.id,
            customer_name=current_user.name,
            customer_phone=payload.customer_phone or current_user.phone,
            event_date=clean_date,
            guest_count=payload.guest_count,
            base_price=venue.base_price,
            current_offer_price=payload.offered_price,
            status="NEGOTIATING",
            last_offer_by="customer",
            payment_status="UNPAID",
            paid_amount=0,
        )
        db.add(booking)
        db.flush()

        first_msg = NegotiationMessage(
            booking_id=booking.id,
            sender_id=current_user.id,
            sender_role="customer",
            sender_name=current_user.name,
            message=payload.message,
            offered_price=payload.offered_price,
        )
        db.add(first_msg)
        db.commit()

        return BookingController._get_authorized_booking(booking.id, current_user, db)

    @staticmethod
    def negotiate(
        booking_id: int,
        payload: NegotiateRequest,
        current_user: User,
        db: Session,
    ) -> Booking:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "NEGOTIATING":
            raise HTTPException(status_code=400, detail="Negosiasi sudah ditutup")

        if payload.offered_price is not None:
            booking.current_offer_price = payload.offered_price
            booking.last_offer_by = current_user.role

        msg = NegotiationMessage(
            booking_id=booking.id,
            sender_id=current_user.id,
            sender_role=current_user.role,
            sender_name=current_user.name,
            message=payload.message,
            offered_price=payload.offered_price,
        )
        db.add(msg)
        db.commit()
        return BookingController._get_authorized_booking(booking.id, current_user, db)

    @staticmethod
    def approve(
        booking_id: int,
        payload: Optional[ApprovalRequest],
        current_user: User,
        db: Session,
    ) -> Booking:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "NEGOTIATING":
            raise HTTPException(status_code=400, detail="Booking tidak dalam status negosiasi")
        if current_user.role == booking.last_offer_by:
            raise HTTPException(
                status_code=400,
                detail="Anda tidak dapat menyetujui penawaran Anda sendiri. Tunggu persetujuan pihak lawan.",
            )

        BookingController._ensure_date_not_locked(
            booking.venue_id,
            booking.event_date,
            db,
            exclude_booking_id=booking.id,
        )

        booking.status = "APPROVED"
        booking.final_price = booking.current_offer_price
        if not booking.payment_status:
            booking.payment_status = "UNPAID"

        formatted_price = _format_rupiah(booking.final_price)
        note_text = f" ({payload.note})" if payload and payload.note else ""
        sys_msg = NegotiationMessage(
            booking_id=booking.id,
            sender_id=None,
            sender_role="system",
            sender_name="Sistem",
            message=(
                f"DEAL DISETUJUI oleh {current_user.name} ({current_user.role}) dengan harga final "
                f"{formatted_price}. Tanggal acara {booking.event_date} kini TERKUNCI menunggu pembayaran.{note_text}"
            ),
            offered_price=booking.final_price,
        )
        db.add(sys_msg)
        db.commit()
        return BookingController._get_authorized_booking(booking.id, current_user, db)

    @staticmethod
    def reject(booking_id: int, current_user: User, db: Session) -> Booking:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "NEGOTIATING":
            raise HTTPException(status_code=400, detail="Booking sudah ditutup")

        if current_user.role == "customer":
            booking.status = "CANCELLED"
            action_message = f"Pengajuan negosiasi dibatalkan oleh {current_user.name} ({current_user.role})."
        else:
            booking.status = "REJECTED"
            action_message = f"Penawaran ditolak oleh {current_user.name} ({current_user.role})."

        sys_msg = NegotiationMessage(
            booking_id=booking.id,
            sender_id=None,
            sender_role="system",
            sender_name="Sistem",
            message=action_message,
        )
        db.add(sys_msg)
        db.commit()
        return BookingController._get_authorized_booking(booking.id, current_user, db)

    @staticmethod
    def cancel_approved_payment(
        booking_id: int,
        current_user: User,
        db: Session,
    ) -> Booking:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "APPROVED":
            raise HTTPException(
                status_code=400,
                detail="Hanya pengajuan berstatus APPROVED yang dapat dibatalkan di menu pembayaran.",
            )
        if booking.payment_status == "PAID":
            raise HTTPException(
                status_code=400,
                detail="Pengajuan yang sudah lunas 100% tidak dapat dibatalkan dari menu pembayaran.",
            )

        already_paid = int(booking.paid_amount or 0)
        actor_label = "pemilik venue" if current_user.role == "vendor" else "calon pengantin"
        booking.status = "CANCELLED"
        booking.payment_message = f"Dibatalkan oleh {actor_label}"

        if already_paid > 0:
            cancel_note = (
                f"PEMBATALAN PESANAN oleh {current_user.name} ({actor_label}) setelah pembayaran DP "
                f"({_format_rupiah(already_paid)}). Tanggal acara {booking.event_date} dibuka kembali."
            )
        else:
            cancel_note = (
                f"PEMBATALAN PENGAJUAN APPROVED oleh {current_user.name} ({actor_label}) sebelum pembayaran. "
                f"Tanggal acara {booking.event_date} dibuka kembali di kalender ketersediaan."
            )

        db.add(
            NegotiationMessage(
                booking_id=booking.id,
                sender_id=current_user.id,
                sender_role="system",
                sender_name="Sistem Pembayaran",
                message=cancel_note,
            )
        )
        db.commit()
        return BookingController._get_authorized_booking(booking.id, current_user, db)

    @staticmethod
    def pay_booking(
        booking_id: int,
        payload: BookingPaymentRequest,
        current_user: User,
        db: Session,
    ) -> tuple[int, BookingPaymentResultView]:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "APPROVED":
            raise HTTPException(
                status_code=400,
                detail="Pembayaran hanya dapat dilakukan untuk pengajuan yang sudah berstatus APPROVED.",
            )

        approved_amount = int(booking.final_price or booking.current_offer_price or 0)
        already_paid = int(booking.paid_amount or 0)

        if booking.payment_status == "PAID" or already_paid >= approved_amount:
            raise HTTPException(
                status_code=400,
                detail="Pengajuan ini sudah dibayar lunas.",
            )

        # Pastikan tanggal belum dikunci oleh booking lain sebelum mengeksekusi pembayaran
        BookingController._ensure_date_not_locked(
            booking.venue_id,
            booking.event_date,
            db,
            exclude_booking_id=booking.id,
        )

        vendor = booking.venue.owner if booking.venue else None
        account_number = (vendor.bank_account_number or "").strip() if vendor else ""
        bank_code = (vendor.bank_code or "").strip().upper() or None if vendor else None

        if not account_number:
            raise HTTPException(
                status_code=400,
                detail="Profil vendor belum memasang nomor rekening tujuan. Silakan hubungi vendor.",
            )

        if approved_amount <= 0:
            raise HTTPException(status_code=400, detail="Nominal approved tidak valid.")

        clean_desc = payload.description.strip()

        # Tentukan skema pembayaran: DP, Pelunasan (SETTLEMENT), atau Bayar Penuh (FULL)
        if booking.payment_status == "DP_PAID" or (0 < already_paid < approved_amount):
            effective_type = "SETTLEMENT"
            charge_amount = approved_amount - already_paid
            reference_id = f"LITHANGS-{booking.id:04d}-LUNAS"
        elif payload.payment_type == "DP":
            effective_type = "DP"
            dp_pct = payload.dp_percentage
            charge_amount = max(1, round(approved_amount * dp_pct / 100))
            if charge_amount >= approved_amount:
                charge_amount = max(1, approved_amount - 1)
            reference_id = f"LITHANGS-{booking.id:04d}-DP{dp_pct}"
        else:
            effective_type = "FULL"
            charge_amount = approved_amount
            reference_id = f"LITHANGS-{booking.id:04d}-FULL"

        http_status, gateway_body = PaymentGatewayClient.send_payment(
            account_number=account_number,
            amount=charge_amount,
            bank_code=bank_code,
            reference_id=reference_id,
            description=clean_desc,
        )

        gateway_data = gateway_body.get("data") or {}
        trx_id = gateway_data.get("transaction_id")
        code = gateway_body.get("code", "UNKNOWN")
        message = gateway_body.get("message", "Respons diterima dari Payment Gateway")

        booking.payment_description = clean_desc
        now = datetime.now(timezone.utc)
        bank_prefix = f"{bank_code} " if bank_code else ""

        if http_status == 200 and gateway_body.get("status") == "success":
            if effective_type == "DP":
                booking.paid_amount = charge_amount
                booking.dp_percentage = payload.dp_percentage
                booking.dp_transaction_id = trx_id
                booking.dp_paid_at = now
                booking.payment_status = "DP_PAID"
                booking.payment_transaction_id = trx_id
                booking.payment_message = f"DP {payload.dp_percentage}% berhasil dibayar"

                remaining = max(0, approved_amount - charge_amount)
                sys_note = (
                    f"PEMBAYARAN DP ({payload.dp_percentage}%) BERHASIL melalui Payment Gateway ({trx_id}) "
                    f"sebesar {_format_rupiah(charge_amount)} ke rekening {bank_prefix}{account_number}. "
                    f"Sisa pelunasan: {_format_rupiah(remaining)}. Tanggal acara {booking.event_date} resmi TERKUNCI."
                )
            else:
                booking.paid_amount = approved_amount
                booking.payment_status = "PAID"
                booking.payment_transaction_id = trx_id
                booking.payment_message = message
                booking.paid_at = now

                if effective_type == "SETTLEMENT":
                    sys_note = (
                        f"PELUNASAN BERHASIL melalui Payment Gateway ({trx_id}) sebesar "
                        f"{_format_rupiah(charge_amount)} ke rekening {bank_prefix}{account_number}. "
                        f"Total pembayaran {_format_rupiah(approved_amount)} kini LUNAS 100%."
                    )
                else:
                    sys_note = (
                        f"PEMBAYARAN LUNAS (100%) melalui Payment Gateway ({trx_id}) sebesar "
                        f"{_format_rupiah(charge_amount)} ke rekening {bank_prefix}{account_number}. "
                        f"Tanggal acara {booking.event_date} resmi TERKUNCI."
                    )

            db.add(
                NegotiationMessage(
                    booking_id=booking.id,
                    sender_id=None,
                    sender_role="system",
                    sender_name="Sistem Pembayaran",
                    message=sys_note,
                    offered_price=charge_amount,
                )
            )
        else:
            # Jika sudah DP_PAID dan pelunasan gagal, pertahankan status DP_PAID agar progres DP tidak hilang
            if already_paid > 0:
                booking.payment_status = "DP_PAID"
                booking.payment_message = f"Pelunasan gagal: {message} ({code})"
            else:
                booking.payment_status = "FAILED"
                booking.payment_transaction_id = trx_id
                booking.payment_message = f"{message} ({code})"

        db.commit()
        updated_booking = BookingController._get_authorized_booking(booking.id, current_user, db)

        result = BookingPaymentResultView(
            gateway_http_status=http_status,
            status="success" if http_status == 200 and gateway_body.get("status") == "success" else "failed",
            code=code,
            message=message,
            payment_type=effective_type,
            transaction_id=trx_id,
            account_number=account_number,
            bank_code=bank_code,
            amount=charge_amount,
            paid_amount=int(updated_booking.paid_amount or 0),
            remaining_amount=updated_booking.remaining_amount,
            description=clean_desc,
            booking=BookingView.model_validate(updated_booking),
        )
        return http_status, result

    @staticmethod
    def generate_invoice_pdf(
        booking_id: int,
        current_user: User,
        db: Session,
    ) -> tuple[str, bytes]:
        booking = BookingController._get_authorized_booking(booking_id, current_user, db)
        if booking.status != "APPROVED" or (
            booking.payment_status not in ("DP_PAID", "PAID")
            and int(booking.paid_amount or 0) <= 0
        ):
            raise HTTPException(
                status_code=400,
                detail="Invoice PDF hanya tersedia setelah pembayaran DP atau pelunasan dilakukan.",
            )
        pdf_bytes = generate_booking_invoice_pdf(booking)
        filename = f"Invoice-Lithangs-{booking.id:04d}.pdf"
        return filename, pdf_bytes

    @staticmethod
    def list_transactions(
        current_user: User,
        db: Session,
        status_filter: Optional[str] = None,
    ) -> List[Booking]:
        completed_statuses = ["APPROVED", "REJECTED", "CANCELLED"]
        query = BookingController._booking_query_with_relations(db).filter(
            Booking.status.in_(completed_statuses)
        )

        if current_user.role == "customer":
            query = query.filter(Booking.customer_id == current_user.id)
        else:
            query = query.join(Venue).filter(Venue.owner_id == current_user.id)

        if status_filter:
            normalized = status_filter.strip().upper()
            if normalized == "APPROVED":
                query = query.filter(Booking.status == "APPROVED")
            elif normalized == "REJECTED":
                query = query.filter(Booking.status.in_(["REJECTED", "CANCELLED"]))
            elif normalized in completed_statuses:
                query = query.filter(Booking.status == normalized)

        return query.order_by(Booking.created_at.desc()).all()

    @staticmethod
    def get_vendor_report(current_user: User, db: Session) -> VendorTransactionReportView:
        vendor_venues = (
            db.query(Venue)
            .options(joinedload(Venue.owner), selectinload(Venue.bookings))
            .filter(Venue.owner_id == current_user.id)
            .order_by(Venue.name.asc())
            .all()
        )
        vendor_bookings = (
            BookingController._booking_query_with_relations(db)
            .join(Venue)
            .filter(Venue.owner_id == current_user.id)
            .order_by(Booking.created_at.desc())
            .all()
        )

        approved_bookings = [b for b in vendor_bookings if b.status == "APPROVED"]
        rejected_bookings = [
            b for b in vendor_bookings if b.status in ("REJECTED", "CANCELLED")
        ]
        negotiating_bookings = [b for b in vendor_bookings if b.status == "NEGOTIATING"]

        total_approved_income = sum(
            (b.final_price or b.current_offer_price or 0) for b in approved_bookings
        )

        venue_summaries: List[VenueIncomeSummaryView] = []
        for venue in vendor_venues:
            v_bookings = [b for b in vendor_bookings if b.venue_id == venue.id]
            v_approved = [b for b in v_bookings if b.status == "APPROVED"]
            v_rejected = [b for b in v_bookings if b.status in ("REJECTED", "CANCELLED")]
            v_income = sum(
                (b.final_price or b.current_offer_price or 0) for b in v_approved
            )
            venue_summaries.append(
                VenueIncomeSummaryView(
                    venue_id=venue.id,
                    venue_name=venue.name,
                    location=venue.location,
                    approved_count=len(v_approved),
                    rejected_count=len(v_rejected),
                    approved_income=v_income,
                )
            )

        return VendorTransactionReportView(
            total_approved_income=total_approved_income,
            approved_count=len(approved_bookings),
            rejected_count=len(rejected_bookings),
            negotiating_count=len(negotiating_bookings),
            venue_summaries=venue_summaries,
            approved_transactions=approved_bookings,
        )
