from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class VenueCreateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    location: str = Field(..., min_length=3, max_length=200)
    capacity: int = Field(..., gt=0)
    base_price: int = Field(..., gt=0)
    description: str = Field(..., min_length=10)
    image_url: str = Field(
        default="https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=900&q=80"
    )
    is_active: bool = True


class VenueUpdateRequest(BaseModel):
    name: str = Field(..., min_length=3, max_length=200)
    location: str = Field(..., min_length=3, max_length=200)
    capacity: int = Field(..., gt=0)
    base_price: int = Field(..., gt=0)
    description: str = Field(..., min_length=10)
    image_url: str = Field(..., min_length=5)
    is_active: bool = True


class VenueStatusPatchRequest(BaseModel):
    is_active: bool


class VenueAvailabilityView(BaseModel):
    venue_id: int
    venue_name: str
    is_active: bool
    booked_dates: List[str] = []
    pending_dates: List[str] = []


class VenueView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    owner_id: int
    owner_name: str
    owner_bank_code: Optional[str] = None
    owner_account_number: Optional[str] = None
    owner_account_name: Optional[str] = None
    name: str
    location: str
    capacity: int
    base_price: int
    description: str
    image_url: str
    is_active: bool = True
    booked_dates: List[str] = []
    pending_dates: List[str] = []
