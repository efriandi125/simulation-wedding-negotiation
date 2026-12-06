from datetime import datetime, timezone

from sqlalchemy import BigInteger, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, index=True)
    venue_id = Column(Integer, ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    customer_name = Column(String(150), nullable=False)
    customer_phone = Column(String(50), nullable=False)
    event_date = Column(String(20), nullable=False, index=True)
    guest_count = Column(Integer, nullable=False)
    base_price = Column(BigInteger, nullable=False)
    current_offer_price = Column(BigInteger, nullable=False)
    final_price = Column(BigInteger, nullable=True)
    status = Column(String(30), default="NEGOTIATING", nullable=False, index=True)
    last_offer_by = Column(String(20), default="customer", nullable=False)

    # Status pembayaran bertahap (UNPAID -> DP_PAID -> PAID | FAILED) via Mock Payment Gateway
    payment_status = Column(String(30), default="UNPAID", nullable=False)
    paid_amount = Column(BigInteger, default=0, nullable=False)
    dp_percentage = Column(Integer, nullable=True)
    dp_transaction_id = Column(String(80), nullable=True)
    dp_paid_at = Column(DateTime(timezone=True), nullable=True)
    payment_transaction_id = Column(String(80), nullable=True)
    payment_description = Column(Text, nullable=True)
    payment_message = Column(String(255), nullable=True)
    paid_at = Column(DateTime(timezone=True), default=None, nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    venue = relationship("Venue", back_populates="bookings")
    customer = relationship("User", back_populates="bookings")
    messages = relationship(
        "NegotiationMessage",
        back_populates="booking",
        cascade="all, delete-orphan",
        order_by="NegotiationMessage.created_at",
    )

    @property
    def remaining_amount(self) -> int:
        target = int(self.final_price or self.current_offer_price or 0)
        paid = int(self.paid_amount or 0)
        return max(0, target - paid)


class NegotiationMessage(Base):
    __tablename__ = "negotiation_messages"

    id = Column(Integer, primary_key=True, index=True)
    booking_id = Column(Integer, ForeignKey("bookings.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    sender_role = Column(String(20), nullable=False)  # customer | vendor | system
    sender_name = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    offered_price = Column(BigInteger, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    booking = relationship("Booking", back_populates="messages")
