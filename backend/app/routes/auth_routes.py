from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers.auth_controller import AuthController
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.views.auth_view import (
    AuthResponseView,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    UserView,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=AuthResponseView, status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    return AuthController.register(payload, db)


@router.post("/login", response_model=AuthResponseView)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    return AuthController.login(payload, db)


@router.get("/me", response_model=UserView)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/profile", response_model=UserView)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return AuthController.update_profile(payload, current_user, db)
