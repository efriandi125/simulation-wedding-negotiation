from datetime import date, datetime, timedelta, timezone
from io import BytesIO
from typing import Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.models.booking import Booking

WIB = timezone(timedelta(hours=7))

DAY_NAMES_ID = [
    "Senin",
    "Selasa",
    "Rabu",
    "Kamis",
    "Jumat",
    "Sabtu",
    "Minggu",
]

MONTH_NAMES_ID = [
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
]


def format_rupiah(amount: Optional[int]) -> str:
    value = int(amount or 0)
    return f"Rp {value:,.0f}".replace(",", ".")


def _terbilang_int(n: int) -> str:
    satuan = [
        "",
        "Satu",
        "Dua",
        "Tiga",
        "Empat",
        "Lima",
        "Enam",
        "Tujuh",
        "Delapan",
        "Sembilan",
        "Sepuluh",
        "Sebelas",
    ]
    if n < 12:
        return satuan[n]
    if n < 20:
        return f"{_terbilang_int(n - 10)} Belas"
    if n < 100:
        sisa = f" {_terbilang_int(n % 10)}" if n % 10 else ""
        return f"{_terbilang_int(n // 10)} Puluh{sisa}"
    if n < 200:
        sisa = f" {_terbilang_int(n - 100)}" if n > 100 else ""
        return f"Seratus{sisa}"
    if n < 1000:
        sisa = f" {_terbilang_int(n % 100)}" if n % 100 else ""
        return f"{_terbilang_int(n // 100)} Ratus{sisa}"
    if n < 2000:
        sisa = f" {_terbilang_int(n - 1000)}" if n > 1000 else ""
        return f"Seribu{sisa}"
    if n < 1_000_000:
        sisa = f" {_terbilang_int(n % 1000)}" if n % 1000 else ""
        return f"{_terbilang_int(n // 1000)} Ribu{sisa}"
    if n < 1_000_000_000:
        sisa = f" {_terbilang_int(n % 1_000_000)}" if n % 1_000_000 else ""
        return f"{_terbilang_int(n // 1_000_000)} Juta{sisa}"
    if n < 1_000_000_000_000:
        sisa = f" {_terbilang_int(n % 1_000_000_000)}" if n % 1_000_000_000 else ""
        return f"{_terbilang_int(n // 1_000_000_000)} Miliar{sisa}"
    sisa = f" {_terbilang_int(n % 1_000_000_000_000)}" if n % 1_000_000_000_000 else ""
    return f"{_terbilang_int(n // 1_000_000_000_000)} Triliun{sisa}"


def terbilang_rupiah(amount: Optional[int]) -> str:
    val = max(0, int(amount or 0))
    if val == 0:
        return "Nol Rupiah"
    return f"{_terbilang_int(val).strip()} Rupiah"


def format_iso_date_id(iso_str: Optional[str]) -> str:
    if not iso_str:
        return "-"
    cleaned = iso_str.strip()
    try:
        dt = date.fromisoformat(cleaned)
        day_name = DAY_NAMES_ID[dt.weekday()]
        month_name = MONTH_NAMES_ID[dt.month]
        return f"{day_name}, {dt.day:02d} {month_name} {dt.year}"
    except ValueError:
        return cleaned


def format_datetime_wib(dt: Optional[datetime]) -> str:
    if not dt:
        return "-"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    local_dt = dt.astimezone(WIB)
    month_name = MONTH_NAMES_ID[local_dt.month]
    return f"{local_dt.day:02d} {month_name} {local_dt.year}, {local_dt.strftime('%H:%M')} WIB"


def _safe(value: Optional[str], fallback: str = "-") -> str:
    if value is None:
        return fallback
    cleaned = str(value).strip()
    return escape(cleaned) if cleaned else fallback


def generate_booking_invoice_pdf(booking: Booking) -> bytes:
    """Membuat dokumen PDF Invoice & Kwitansi resmi untuk Booking berstatus APPROVED."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title=f"Invoice Lithangs #{booking.id:04d}",
        author="Lithangs Wedding Venue Platform",
    )

    usable_width = A4[0] - (32 * mm)
    base_styles = getSampleStyleSheet()

    # Palet warna
    slate_900 = colors.HexColor("#0F172A")
    slate_700 = colors.HexColor("#334155")
    slate_500 = colors.HexColor("#64748B")
    slate_200 = colors.HexColor("#E2E8F0")
    slate_100 = colors.HexColor("#F1F5F9")
    slate_50 = colors.HexColor("#F8FAFC")
    blue_700 = colors.HexColor("#1D4ED8")
    blue_600 = colors.HexColor("#2563EB")
    blue_50 = colors.HexColor("#EFF6FF")
    emerald_700 = colors.HexColor("#047857")
    emerald_50 = colors.HexColor("#ECFDF5")
    amber_700 = colors.HexColor("#B45309")
    amber_50 = colors.HexColor("#FFFBEB")

    # Tentukan status badge dokumen
    payment_status = (booking.payment_status or "UNPAID").upper()
    approved_price = int(booking.final_price or booking.current_offer_price or 0)
    paid_amount = int(booking.paid_amount or 0)
    remaining_amount = max(0, approved_price - paid_amount)
    base_price = int(booking.base_price or approved_price)

    if payment_status == "PAID" or (approved_price > 0 and remaining_amount == 0):
        doc_label = "INVOICE & KWITANSI LUNAS"
        badge_text = "LUNAS 100% (PAID)"
        badge_fg = emerald_700
        badge_bg = emerald_50
    elif payment_status == "DP_PAID" or paid_amount > 0:
        dp_pct_label = f" {booking.dp_percentage}%" if booking.dp_percentage else ""
        doc_label = "INVOICE & BUKTI PEMBAYARAN DP"
        badge_text = f"DP{dp_pct_label} TERBAYAR • TANGGAL TERKUNCI"
        badge_fg = blue_700
        badge_bg = blue_50
    else:
        doc_label = "INVOICE TAGIHAN PEMESANAN"
        badge_text = "MENUNGGU BAYAR • TANGGAL TERKUNCI"
        badge_fg = amber_700
        badge_bg = amber_50

    # Styles
    s_brand = ParagraphStyle(
        "Brand",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=20,
        leading=24,
        textColor=blue_600,
    )
    s_brand_sub = ParagraphStyle(
        "BrandSub",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12,
        textColor=slate_500,
    )
    s_doc_title = ParagraphStyle(
        "DocTitle",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=12.5,
        leading=16,
        alignment=TA_RIGHT,
        textColor=slate_900,
    )
    s_meta_right = ParagraphStyle(
        "MetaRight",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=8.5,
        leading=12.5,
        alignment=TA_RIGHT,
        textColor=slate_700,
    )
    s_badge = ParagraphStyle(
        "Badge",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        alignment=TA_CENTER,
        textColor=badge_fg,
    )
    s_section_label = ParagraphStyle(
        "SectionLabel",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8,
        leading=11,
        textColor=slate_500,
    )
    s_body = ParagraphStyle(
        "Body",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=slate_700,
    )
    s_body_bold = ParagraphStyle(
        "BodyBold",
        parent=s_body,
        fontName="Helvetica-Bold",
        textColor=slate_900,
    )
    s_right = ParagraphStyle(
        "Right",
        parent=s_body,
        alignment=TA_RIGHT,
    )
    s_right_bold = ParagraphStyle(
        "RightBold",
        parent=s_body_bold,
        alignment=TA_RIGHT,
    )
    s_table_header = ParagraphStyle(
        "TableHeader",
        parent=base_styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=8.5,
        leading=11,
        textColor=slate_700,
    )
    s_table_header_right = ParagraphStyle(
        "TableHeaderRight",
        parent=s_table_header,
        alignment=TA_RIGHT,
    )
    s_small = ParagraphStyle(
        "Small",
        parent=base_styles["Normal"],
        fontName="Helvetica",
        fontSize=8,
        leading=11.5,
        textColor=slate_500,
    )
    s_center_small = ParagraphStyle(
        "CenterSmall",
        parent=s_small,
        alignment=TA_CENTER,
    )

    created_year = (booking.created_at.year if booking.created_at else datetime.now(WIB).year)
    invoice_number = f"INV/LITHANGS/{created_year}/{booking.id:04d}"
    booking_code = f"#TRX-{booking.id:04d}"
    printed_at = format_datetime_wib(datetime.now(WIB))

    venue = booking.venue
    vendor = venue.owner if venue else None
    customer = booking.customer

    story = []

    # 1. HEADER: Brand kiri & Nomor Invoice kanan
    badge_box = Table(
        [[Paragraph(escape(badge_text), s_badge)]],
        colWidths=[68 * mm],
    )
    badge_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), badge_bg),
                ("BOX", (0, 0), (-1, -1), 0.75, badge_fg),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )

    left_header = [
        Paragraph("LITHANGS", s_brand),
        Paragraph("Wedding Venue Booking &amp; Price Negotiation Platform", s_brand_sub),
        Spacer(1, 3 * mm),
        Paragraph(
            f"Tanggal Cetak: <b>{escape(printed_at)}</b>",
            s_small,
        ),
    ]

    right_header = [
        Paragraph(escape(doc_label), s_doc_title),
        Spacer(1, 1 * mm),
        Paragraph(f"No. Invoice: <b>{escape(invoice_number)}</b>", s_meta_right),
        Paragraph(f"Kode Booking: <b>{escape(booking_code)}</b>", s_meta_right),
        Spacer(1, 2 * mm),
        badge_box,
    ]

    header_table = Table(
        [[left_header, right_header]],
        colWidths=[usable_width - 72 * mm, 72 * mm],
    )
    header_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("ALIGN", (1, 0), (1, 0), "RIGHT"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(header_table)
    story.append(Spacer(1, 3 * mm))
    story.append(HRFlowable(width="100%", thickness=1, color=slate_200))
    story.append(Spacer(1, 3 * mm))

    # 2. INFO PARA PIHAK: Penyedia Venue (Vendor) & Ditagihkan Kepada (Calon Pengantin)
    vendor_name = _safe(vendor.name if vendor else (venue.owner_name if venue else None))
    vendor_email = _safe(vendor.email if vendor else None)
    vendor_phone = _safe(vendor.phone if vendor else None)
    venue_name = _safe(venue.name if venue else None)
    venue_location = _safe(venue.location if venue else None)

    cust_name = _safe(booking.customer_name)
    cust_phone = _safe(booking.customer_phone)
    cust_email = _safe(customer.email if customer else None)

    vendor_card = [
        Paragraph("DITERBITKAN OLEH (PENYEDIA VENUE)", s_section_label),
        Spacer(1, 1.5 * mm),
        Paragraph(f"<b>{venue_name}</b>", s_body_bold),
        Paragraph(f"PIC / Pemilik: {vendor_name}", s_body),
        Paragraph(f"Lokasi: {venue_location}", s_body),
        Paragraph(f"Kontak: {vendor_phone} • {vendor_email}", s_small),
    ]

    customer_card = [
        Paragraph("DITAGIHKAN KEPADA (CALON PENGANTIN)", s_section_label),
        Spacer(1, 1.5 * mm),
        Paragraph(f"<b>{cust_name}</b>", s_body_bold),
        Paragraph(f"No. Telepon / WA: {cust_phone}", s_body),
        Paragraph(f"Email: {cust_email}", s_body),
        Paragraph(
            f"Tanggal Pengajuan: {escape(format_datetime_wib(booking.created_at))}",
            s_small,
        ),
    ]

    half_w = (usable_width - 4 * mm) / 2
    parties_table = Table(
        [[vendor_card, "", customer_card]],
        colWidths=[half_w, 4 * mm, half_w],
    )
    parties_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("BACKGROUND", (0, 0), (0, 0), slate_50),
                ("BACKGROUND", (2, 0), (2, 0), slate_50),
                ("BOX", (0, 0), (0, 0), 0.6, slate_200),
                ("BOX", (2, 0), (2, 0), 0.6, slate_200),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(parties_table)
    story.append(Spacer(1, 3 * mm))

    # 3. RINGKASAN ACARA PERNIKAHAN
    is_date_locked = payment_status in ("DP_PAID", "PAID") or paid_amount > 0
    calendar_status_text = (
        "TERKUNCI RESMI" if is_date_locked else "TERKUNCI (MENUNGGU BAYAR)"
    )
    max_cap_str = f" (Maks. {venue.capacity} Tamu)" if venue and venue.capacity else ""

    event_summary = Table(
        [
            [
                Paragraph("TANGGAL ACARA PERNIKAHAN", s_section_label),
                Paragraph("ESTIMASI TAMU UNDANGAN", s_section_label),
                Paragraph("STATUS JADWAL KALENDER", s_section_label),
            ],
            [
                Paragraph(f"<b>{escape(format_iso_date_id(booking.event_date))}</b>", s_body_bold),
                Paragraph(f"<b>{booking.guest_count} Tamu</b>{escape(max_cap_str)}", s_body),
                Paragraph(
                    f"<b>{escape(calendar_status_text)}</b>",
                    ParagraphStyle(
                        "LockStatus",
                        parent=s_body_bold,
                        textColor=emerald_700 if is_date_locked else amber_700,
                    ),
                ),
            ],
        ],
        colWidths=[usable_width * 0.40, usable_width * 0.30, usable_width * 0.30],
    )
    event_summary.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), blue_50),
                ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#BFDBFE")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, 0), 7),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 2),
                ("TOPPADDING", (0, 1), (-1, 1), 2),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 7),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(event_summary)
    story.append(Spacer(1, 4 * mm))

    # 4. TABEL RINCIAN HARGA SEWA & NEGOSIASI
    story.append(Paragraph("RINCIAN BIAYA SEWA &amp; KESEPAKATAN NEGOSIASI", s_section_label))
    story.append(Spacer(1, 1.5 * mm))

    item_rows = [
        [
            Paragraph("Deskripsi Layanan", s_table_header),
            Paragraph("Keterangan", s_table_header),
            Paragraph("Jumlah (IDR)", s_table_header_right),
        ],
        [
            Paragraph(
                f"<b>Sewa Wedding Venue — {venue_name}</b><br/>"
                f"<font size='8' color='#64748B'>Lokasi: {venue_location} • Acara: {escape(booking.event_date)}</font>",
                s_body,
            ),
            Paragraph("Harga Publikasi Awal", s_body),
            Paragraph(escape(format_rupiah(base_price)), s_right),
        ],
    ]

    price_diff = base_price - approved_price
    if price_diff > 0:
        item_rows.append(
            [
                Paragraph("Potongan Harga Kesepakatan Negosiasi", s_body),
                Paragraph("Diskon Disetujui Bersama", s_body),
                Paragraph(
                    f"- {escape(format_rupiah(price_diff))}",
                    ParagraphStyle("DiscText", parent=s_right, textColor=emerald_700),
                ),
            ]
        )
    elif price_diff < 0:
        item_rows.append(
            [
                Paragraph("Penyesuaian Paket / Kapasitas Hasil Negosiasi", s_body),
                Paragraph("Tambahan Disetujui Bersama", s_body),
                Paragraph(f"+ {escape(format_rupiah(abs(price_diff)))}", s_right),
            ]
        )

    item_rows.append(
        [
            Paragraph("<b>TOTAL HARGA KESEPAKATAN FINAL (APPROVED)</b>", s_body_bold),
            Paragraph("", s_body),
            Paragraph(f"<b>{escape(format_rupiah(approved_price))}</b>", s_right_bold),
        ]
    )

    items_table = Table(
        item_rows,
        colWidths=[usable_width * 0.48, usable_width * 0.27, usable_width * 0.25],
    )
    items_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), slate_100),
                ("BACKGROUND", (0, -1), (-1, -1), slate_50),
                ("BOX", (0, 0), (-1, -1), 0.6, slate_200),
                ("LINEBELOW", (0, 0), (-1, 0), 0.8, slate_200),
                ("LINEABOVE", (0, -1), (-1, -1), 0.8, slate_200),
                ("INNERGRID", (0, 1), (-1, -2), 0.4, slate_200),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 5.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5.5),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(items_table)
    story.append(Spacer(1, 1.5 * mm))
    story.append(
        Paragraph(
            f"<i>Terbilang (Harga Kesepakatan): <b>{escape(terbilang_rupiah(approved_price))}</b></i>",
            s_small,
        )
    )
    story.append(Spacer(1, 4 * mm))

    # 5. TABEL RIWAYAT PEMBAYARAN & SISA TAGIHAN
    story.append(Paragraph("RIWAYAT PEMBAYARAN &amp; STATUS PELUNASAN", s_section_label))
    story.append(Spacer(1, 1.5 * mm))

    pay_rows = [
        [
            Paragraph("Tahap Pembayaran", s_table_header),
            Paragraph("ID Transaksi Gateway", s_table_header),
            Paragraph("Waktu Pembayaran", s_table_header),
            Paragraph("Nominal Dibayar", s_table_header_right),
        ]
    ]

    has_dp_record = bool(booking.dp_transaction_id or booking.dp_paid_at or booking.dp_percentage)
    if paid_amount <= 0:
        pay_rows.append(
            [
                Paragraph("Belum ada pembayaran tercatat", s_body),
                Paragraph("-", s_body),
                Paragraph("-", s_body),
                Paragraph(escape(format_rupiah(0)), s_right),
            ]
        )
    elif payment_status == "DP_PAID" or (0 < paid_amount < approved_price):
        dp_pct = booking.dp_percentage or round(paid_amount * 100 / max(1, approved_price))
        pay_rows.append(
            [
                Paragraph(f"Down Payment (DP {dp_pct}%)", s_body_bold),
                Paragraph(_safe(booking.dp_transaction_id or booking.payment_transaction_id), s_body),
                Paragraph(escape(format_datetime_wib(booking.dp_paid_at or booking.paid_at)), s_body),
                Paragraph(escape(format_rupiah(paid_amount)), s_right_bold),
            ]
        )
    else:
        # Status PAID (100% Lunas) - cek apakah melalui DP terlebih dahulu atau langsung FULL
        if has_dp_record and booking.dp_percentage:
            dp_nominal = max(1, round(approved_price * booking.dp_percentage / 100))
            if dp_nominal >= approved_price:
                dp_nominal = max(1, approved_price - 1)
            settlement_nominal = max(0, approved_price - dp_nominal)
            pay_rows.append(
                [
                    Paragraph(f"Tahap 1 — Down Payment (DP {booking.dp_percentage}%)", s_body),
                    Paragraph(_safe(booking.dp_transaction_id), s_body),
                    Paragraph(escape(format_datetime_wib(booking.dp_paid_at)), s_body),
                    Paragraph(escape(format_rupiah(dp_nominal)), s_right),
                ]
            )
            pay_rows.append(
                [
                    Paragraph("Tahap 2 — Pelunasan Sisa Tagihan", s_body_bold),
                    Paragraph(_safe(booking.payment_transaction_id), s_body),
                    Paragraph(escape(format_datetime_wib(booking.paid_at)), s_body),
                    Paragraph(escape(format_rupiah(settlement_nominal)), s_right_bold),
                ]
            )
        else:
            pay_rows.append(
                [
                    Paragraph("Pembayaran Langsung Lunas (100%)", s_body_bold),
                    Paragraph(_safe(booking.payment_transaction_id), s_body),
                    Paragraph(escape(format_datetime_wib(booking.paid_at)), s_body),
                    Paragraph(escape(format_rupiah(paid_amount)), s_right_bold),
                ]
            )

    # Baris ringkasan total dibayar & sisa tagihan
    pay_rows.append(
        [
            Paragraph("<b>Total Sudah Dibayar</b>", s_body_bold),
            Paragraph("", s_body),
            Paragraph("", s_body),
            Paragraph(
                f"<b>{escape(format_rupiah(paid_amount))}</b>",
                ParagraphStyle("PaidAmt", parent=s_right_bold, textColor=emerald_700),
            ),
        ]
    )
    pay_rows.append(
        [
            Paragraph("<b>Sisa Tagihan Pelunasan</b>", s_body_bold),
            Paragraph("", s_body),
            Paragraph("", s_body),
            Paragraph(
                f"<b>{escape(format_rupiah(remaining_amount))}</b>",
                ParagraphStyle(
                    "RemAmt",
                    parent=s_right_bold,
                    textColor=emerald_700 if remaining_amount == 0 else amber_700,
                ),
            ),
        ]
    )

    pay_table = Table(
        pay_rows,
        colWidths=[
            usable_width * 0.34,
            usable_width * 0.22,
            usable_width * 0.22,
            usable_width * 0.22,
        ],
    )
    pay_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), slate_100),
                ("BACKGROUND", (0, -2), (-1, -1), slate_50),
                ("SPAN", (0, -2), (2, -2)),
                ("SPAN", (0, -1), (2, -1)),
                ("BOX", (0, 0), (-1, -1), 0.6, slate_200),
                ("INNERGRID", (0, 0), (-1, -3), 0.4, slate_200),
                ("LINEABOVE", (0, -2), (-1, -2), 0.8, slate_200),
                ("LINEABOVE", (0, -1), (-1, -1), 0.5, slate_200),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 5.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5.5),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    story.append(pay_table)
    story.append(Spacer(1, 4 * mm))

    # 6. REKENING TUJUAN VENDOR & CATATAN TRANSAKSI
    bank_code = _safe(vendor.bank_code if vendor else (venue.owner_bank_code if venue else None), "BANK")
    acc_num = _safe(
        vendor.bank_account_number if vendor else (venue.owner_account_number if venue else None),
        "Belum dipasang oleh vendor",
    )
    acc_holder = _safe(
        (vendor.bank_account_name or vendor.name)
        if vendor
        else (venue.owner_account_name if venue else None)
    )

    notes_lines = [
        Paragraph("INFORMASI REKENING TUJUAN &amp; CATATAN", s_section_label),
        Spacer(1, 1.5 * mm),
        Paragraph(
            f"Rekening Penyedia Venue: <b>{bank_code} • {acc_num}</b> (a.n. <b>{acc_holder}</b>)",
            s_body,
        ),
    ]
    if booking.payment_description:
        notes_lines.append(
            Paragraph(
                f"Keterangan Pembayaran Terakhir: <i>{_safe(booking.payment_description)}</i>",
                s_small,
            )
        )
    notes_lines.append(
        Paragraph(
            "Catatan: Dokumen ini diterbitkan secara elektronik oleh sistem Lithangs berdasarkan "
            "persetujuan harga negosiasi kedua belah pihak dan pencatatan Payment Gateway.",
            s_small,
        )
    )

    notes_box = Table([[notes_lines]], colWidths=[usable_width])
    notes_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), slate_50),
                ("BOX", (0, 0), (-1, -1), 0.6, slate_200),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 9),
                ("RIGHTPADDING", (0, 0), (-1, -1), 9),
            ]
        )
    )
    story.append(notes_box)

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
