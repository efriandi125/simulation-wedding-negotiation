from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.views.venue_view import VenueView


class NegotiationMessageView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sender_role: str
    sender_name: str
    message: str
    offered_price: Optional[int]
    created_at: datetime


class BookingCreateRequest(BaseModel):
    venue_id: int
    customer_phone: Optional[str] = None
    event_date: str
    guest_count: int = Field(..., gt=0)
    offered_price: int = Field(..., gt=0)
    message: str = Field(..., min_length=1)


class NegotiateRequest(BaseModel):
    message: str = Field(..., min_length=1)
    offered_price: Optional[int] = Field(None, gt=0)


class ApprovalRequest(BaseModel):
    note: Optional[str] = None


class BookingPaymentRequest(BaseModel):
    payment_type: Literal["FULL", "DP", "SETTLEMENT"] = "FULL"
    dp_percentage: int = Field(default=30, ge=10, le=90)
    description: str = Field(..., min_length=1, max_length=255)


class BookingView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    venue_id: int
    customer_id: int
    venue: VenueView
    customer_name: str
    customer_phone: str
    event_date: str
    guest_count: int
    base_price: int
    current_offer_price: int
    final_price: Optional[int]
    status: str
    last_offer_by: str
    payment_status: str = "UNPAID"
    paid_amount: int = 0
    remaining_amount: int = 0
    dp_percentage: Optional[int] = None
    dp_transaction_id: Optional[str] = None
    dp_paid_at: Optional[datetime] = None
    payment_transaction_id: Optional[str] = None
    payment_description: Optional[str] = None
    payment_message: Optional[str] = None
    paid_at: Optional[datetime] = None
    created_at: datetime
    messages: List[NegotiationMessageView] = []


class BookingPaymentResultView(BaseModel):
    gateway_http_status: int
    status: str
    code: str
    message: str
    payment_type: str
    transaction_id: Optional[str] = None
    account_number: str
    bank_code: Optional[str] = None
    amount: int
    paid_amount: int
    remaining_amount: int
    description: str
    booking: BookingView


class VenueIncomeSummaryView(BaseModel):
    venue_id: int
    venue_name: str
    location: str
    approved_count: int
    rejected_count: int
    approved_income: int


class VendorTransactionReportView(BaseModel):
    total_approved_income: int
    approved_count: int
    rejected_count: int
    negotiating_count: int
    venue_summaries: List[VenueIncomeSummaryView] = []
    approved_transactions: List[BookingView] = []
