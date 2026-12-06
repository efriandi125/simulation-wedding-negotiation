from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.booking import Booking
from app.models.user import User
from app.views.auth_view import (
    AuthResponseView,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)


class AuthController:
    @staticmethod
    def register(payload: RegisterRequest, db: Session) -> AuthResponseView:
        normalized_email = payload.email.strip().lower()
        existing = db.query(User).filter(User.email == normalized_email).first()
        if existing:
            raise HTTPException(status_code=400, detail="Email sudah terdaftar")

        user = User(
            name=payload.name.strip(),
            email=normalized_email,
            phone=payload.phone.strip(),
            password_hash=hash_password(payload.password),
            role=payload.role,
            bank_code=payload.bank_code if payload.role == "vendor" else None,
            bank_account_number=(
                payload.bank_account_number if payload.role == "vendor" else None
            ),
            bank_account_name=(
                (payload.bank_account_name or payload.name).strip()
                if payload.role == "vendor" and payload.bank_account_number
                else None
            ),
        )
        db.add(user)
        db.commit()
        db.refresh(user)

        token = create_access_token(user.id, user.role)
        return AuthResponseView(access_token=token, user=user)

    @staticmethod
    def login(payload: LoginRequest, db: Session) -> AuthResponseView:
        normalized_email = payload.email.strip().lower()
        user = db.query(User).filter(User.email == normalized_email).first()
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Email atau password salah")

        token = create_access_token(user.id, user.role)
        return AuthResponseView(access_token=token, user=user)

    @staticmethod
    def update_profile(
        payload: ProfileUpdateRequest, current_user: User, db: Session
    ) -> User:
        normalized_email = payload.email.strip().lower()
        if "@" not in normalized_email or "." not in normalized_email.split("@")[-1]:
            raise HTTPException(status_code=400, detail="Format email tidak valid")

        if normalized_email != current_user.email:
            email_taken = (
                db.query(User)
                .filter(User.email == normalized_email, User.id != current_user.id)
                .first()
            )
            if email_taken:
                raise HTTPException(
                    status_code=400,
                    detail="Email sudah digunakan oleh akun lain",
                )
            current_user.email = normalized_email

        new_name = payload.name.strip()
        current_user.name = new_name

        if payload.phone and payload.phone.strip():
            cleaned_phone = payload.phone.strip()
            if len(cleaned_phone) < 8:
                raise HTTPException(
                    status_code=400,
                    detail="Nomor HP minimal 8 karakter",
                )
            current_user.phone = cleaned_phone

        if payload.password:
            current_user.password_hash = hash_password(payload.password)

        if current_user.role == "customer":
            # Sinkronkan nama customer pada booking miliknya agar tampilan tetap konsisten
            db.query(Booking).filter(Booking.customer_id == current_user.id).update(
                {Booking.customer_name: new_name},
                synchronize_session=False,
            )
        elif current_user.role == "vendor":
            current_user.bank_code = payload.bank_code
            current_user.bank_account_number = payload.bank_account_number
            cleaned_holder = (payload.bank_account_name or "").strip()
            current_user.bank_account_name = (
                cleaned_holder or current_user.name
                if payload.bank_account_number
                else None
            )

        db.commit()
        db.refresh(current_user)
        return current_user
