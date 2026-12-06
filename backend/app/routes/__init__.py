from fastapi import APIRouter

from app.routes.auth_routes import router as auth_router
from app.routes.venue_routes import router as venue_router
from app.routes.booking_routes import router as booking_router

api_router = APIRouter(prefix="/api")
api_router.include_router(auth_router)
api_router.include_router(venue_router)
api_router.include_router(booking_router)
