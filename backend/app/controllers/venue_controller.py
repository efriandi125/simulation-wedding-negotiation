from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models.user import User
from app.models.venue import Venue
from app.views.venue_view import (
    VenueAvailabilityView,
    VenueCreateRequest,
    VenueUpdateRequest,
)


class VenueController:
    @staticmethod
    def _get_venue_with_relations(venue_id: int, db: Session) -> Venue:
        venue = (
            db.query(Venue)
            .options(joinedload(Venue.owner), selectinload(Venue.bookings))
            .filter(Venue.id == venue_id)
            .first()
        )
        if not venue:
            raise HTTPException(status_code=404, detail="Venue tidak ditemukan")
        return venue

    @staticmethod
    def _get_owned_venue(venue_id: int, current_user: User, db: Session) -> Venue:
        venue = VenueController._get_venue_with_relations(venue_id, db)
        if venue.owner_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Anda hanya dapat mengelola venue milik Anda sendiri.",
            )
        return venue

    @staticmethod
    def list_venues(
        db: Session,
        location: Optional[str] = None,
        search: Optional[str] = None,
        current_user: Optional[User] = None,
    ) -> List[Venue]:
        query = db.query(Venue).options(
            joinedload(Venue.owner),
            selectinload(Venue.bookings),
        )

        # Vendor dapat melihat venue miliknya yang nonaktif agar bisa dikelola kembali,
        # sedangkan publik & customer hanya melihat venue yang berstatus aktif.
        if current_user and current_user.role == "vendor":
            query = query.filter(
                or_(Venue.is_active.is_(True), Venue.owner_id == current_user.id)
            )
        else:
            query = query.filter(Venue.is_active.is_(True))

        if location and location.strip():
            query = query.filter(Venue.location.ilike(f"%{location.strip()}%"))
        if search and search.strip():
            query = query.filter(Venue.name.ilike(f"%{search.strip()}%"))
        return query.order_by(Venue.id.desc()).all()

    @staticmethod
    def get_availability(venue_id: int, db: Session) -> VenueAvailabilityView:
        venue = VenueController._get_venue_with_relations(venue_id, db)
        return VenueAvailabilityView(
            venue_id=venue.id,
            venue_name=venue.name,
            is_active=venue.is_active,
            booked_dates=venue.booked_dates,
            pending_dates=venue.pending_dates,
        )

    @staticmethod
    def create_venue(payload: VenueCreateRequest, current_user: User, db: Session) -> Venue:
        venue = Venue(
            owner_id=current_user.id,
            name=payload.name.strip(),
            location=payload.location.strip(),
            capacity=payload.capacity,
            base_price=payload.base_price,
            description=payload.description.strip(),
            image_url=payload.image_url.strip(),
            is_active=payload.is_active,
        )
        db.add(venue)
        db.commit()
        return VenueController._get_venue_with_relations(venue.id, db)

    @staticmethod
    def update_venue(
        venue_id: int,
        payload: VenueUpdateRequest,
        current_user: User,
        db: Session,
    ) -> Venue:
        venue = VenueController._get_owned_venue(venue_id, current_user, db)
        venue.name = payload.name.strip()
        venue.location = payload.location.strip()
        venue.capacity = payload.capacity
        venue.base_price = payload.base_price
        venue.description = payload.description.strip()
        venue.image_url = payload.image_url.strip()
        venue.is_active = payload.is_active
        db.commit()
        return VenueController._get_venue_with_relations(venue.id, db)

    @staticmethod
    def set_venue_status(
        venue_id: int,
        is_active: bool,
        current_user: User,
        db: Session,
    ) -> Venue:
        venue = VenueController._get_owned_venue(venue_id, current_user, db)
        venue.is_active = is_active
        db.commit()
        return VenueController._get_venue_with_relations(venue.id, db)

    @staticmethod
    def delete_venue(venue_id: int, current_user: User, db: Session) -> None:
        venue = VenueController._get_owned_venue(venue_id, current_user, db)
        db.delete(venue)
        db.commit()
