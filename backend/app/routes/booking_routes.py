from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse, Response
from sqlalchemy.orm import Session

from app.controllers.booking_controller import BookingController
from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User
from app.views.booking_view import (
    ApprovalRequest,
    BookingCreateRequest,
    BookingPaymentRequest,
    BookingPaymentResultView,
    BookingView,
    NegotiateRequest,
    VendorTransactionReportView,
)

router = APIRouter(prefix="/bookings", tags=["Bookings & Negotiations"])


@router.get("", response_model=List[BookingView])
def get_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.list_bookings(current_user, db)


@router.get("/transactions", response_model=List[BookingView])
def get_transactions(
    status_filter: Optional[str] = Query(
        default=None,
        description="Filter status transaksi: APPROVED, REJECTED, atau CANCELLED",
    ),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.list_transactions(current_user, db, status_filter=status_filter)


@router.get("/vendor-report", response_model=VendorTransactionReportView)
def get_vendor_transaction_report(
    current_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    return BookingController.get_vendor_report(current_user, db)


@router.post("", response_model=BookingView, status_code=201)
def create_booking(
    payload: BookingCreateRequest,
    current_user: User = Depends(require_role("customer")),
    db: Session = Depends(get_db),
):
    return BookingController.create_booking(payload, current_user, db)


@router.post("/{booking_id}/negotiate", response_model=BookingView)
def send_negotiation(
    booking_id: int,
    payload: NegotiateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.negotiate(booking_id, payload, current_user, db)


@router.post("/{booking_id}/approve", response_model=BookingView)
def approve_price(
    booking_id: int,
    payload: Optional[ApprovalRequest] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.approve(booking_id, payload, current_user, db)


@router.post("/{booking_id}/reject", response_model=BookingView)
def reject_booking(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.reject(booking_id, current_user, db)


@router.post("/{booking_id}/cancel-payment", response_model=BookingView)
def cancel_approved_payment(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return BookingController.cancel_approved_payment(booking_id, current_user, db)


@router.post(
    "/{booking_id}/pay",
    response_model=BookingPaymentResultView,
    responses={
        404: {"model": BookingPaymentResultView},
        422: {"model": BookingPaymentResultView},
    },
)
def pay_approved_booking(
    booking_id: int,
    payload: BookingPaymentRequest,
    current_user: User = Depends(require_role("customer")),
    db: Session = Depends(get_db),
):
    http_status, result = BookingController.pay_booking(
        booking_id, payload, current_user, db
    )
    if http_status != 200:
        return JSONResponse(
            status_code=http_status,
            content=result.model_dump(mode="json"),
        )
    return result


@router.get(
    "/{booking_id}/invoice",
    response_class=Response,
    responses={
        200: {
            "content": {"application/pdf": {}},
            "description": "Unduh dokumen Invoice & Kwitansi resmi dalam format PDF",
        }
    },
)
def download_booking_invoice(
    booking_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    filename, pdf_bytes = BookingController.generate_invoice_pdf(
        booking_id, current_user, db
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
    )
