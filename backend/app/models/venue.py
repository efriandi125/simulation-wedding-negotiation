from typing import List, Optional

from sqlalchemy import BigInteger, Boolean, Column, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.core.database import Base


class Venue(Base):
    __tablename__ = "venues"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(200), nullable=False)
    location = Column(String(200), nullable=False)
    capacity = Column(Integer, nullable=False)
    base_price = Column(BigInteger, nullable=False)
    description = Column(Text, nullable=False)
    image_url = Column(String(500), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    owner = relationship("User", back_populates="venues")
    bookings = relationship(
        "Booking",
        back_populates="venue",
        cascade="all, delete-orphan",
    )

    @property
    def owner_name(self) -> str:
        return self.owner.name if self.owner else "-"

    @property
    def owner_bank_code(self) -> Optional[str]:
        return self.owner.bank_code if self.owner else None

    @property
    def owner_account_number(self) -> Optional[str]:
        return self.owner.bank_account_number if self.owner else None

    @property
    def owner_account_name(self) -> Optional[str]:
        if not self.owner:
            return None
        return self.owner.bank_account_name or self.owner.name

    @property
    def booked_dates(self) -> List[str]:
        """Tanggal yang sudah terkunci karena booking APPROVED dan sudah dibayar (DP_PAID / PAID)."""
        if not self.bookings:
            return []
        locked = {
            b.event_date
            for b in self.bookings
            if b.status == "APPROVED" and b.payment_status in ("DP_PAID", "PAID") and b.event_date
        }
        return sorted(locked)

    @property
    def pending_dates(self) -> List[str]:
        """Tanggal pengajuan APPROVED yang masih menunggu pembayaran pertama."""
        if not self.bookings:
            return []
        locked_set = set(self.booked_dates)
        pending = {
            b.event_date
            for b in self.bookings
            if b.status == "APPROVED"
            and b.payment_status not in ("DP_PAID", "PAID")
            and b.event_date
            and b.event_date not in locked_set
        }
        return sorted(pending)
