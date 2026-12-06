from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers.venue_controller import VenueController
from app.core.database import get_db
from app.core.security import get_optional_user, require_role
from app.models.user import User
from app.views.venue_view import (
    VenueAvailabilityView,
    VenueCreateRequest,
    VenueStatusPatchRequest,
    VenueUpdateRequest,
    VenueView,
)

router = APIRouter(prefix="/venues", tags=["Venues"])


@router.get("", response_model=List[VenueView])
def get_venues(
    location: Optional[str] = Query(default=None, description="Filter venue berdasarkan lokasi"),
    search: Optional[str] = Query(default=None, description="Cari venue berdasarkan nama tempat"),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return VenueController.list_venues(
        db,
        location=location,
        search=search,
        current_user=current_user,
    )


@router.get("/{venue_id}/availability", response_model=VenueAvailabilityView)
def get_venue_availability(
    venue_id: int,
    db: Session = Depends(get_db),
):
    return VenueController.get_availability(venue_id, db)


@router.post("", response_model=VenueView, status_code=201)
def create_venue(
    payload: VenueCreateRequest,
    current_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    return VenueController.create_venue(payload, current_user, db)


@router.put("/{venue_id}", response_model=VenueView)
def update_venue(
    venue_id: int,
    payload: VenueUpdateRequest,
    current_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    return VenueController.update_venue(venue_id, payload, current_user, db)


@router.patch("/{venue_id}/status", response_model=VenueView)
def patch_venue_status(
    venue_id: int,
    payload: VenueStatusPatchRequest,
    current_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    return VenueController.set_venue_status(
        venue_id, payload.is_active, current_user, db
    )


@router.delete("/{venue_id}", status_code=204)
def delete_venue(
    venue_id: int,
    current_user: User = Depends(require_role("vendor")),
    db: Session = Depends(get_db),
):
    VenueController.delete_venue(venue_id, current_user, db)
