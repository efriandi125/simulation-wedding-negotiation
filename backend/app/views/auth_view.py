from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _validate_optional_account_number(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not cleaned.isdigit() or not (5 <= len(cleaned) <= 20):
        raise ValueError("Nomor rekening harus berupa angka (5-20 digit)")
    return cleaned


def _normalize_optional_bank(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = value.strip().upper()
    return cleaned or None


def _validate_optional_password(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    if value == "":
        return None
    if len(value) < 6 or len(value) > 72:
        raise ValueError("Password baru harus terdiri dari 6 hingga 72 karakter")
    return value


class UserView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    phone: str
    role: str
    bank_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_account_name: Optional[str] = None


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., min_length=5, max_length=200)
    phone: str = Field(..., min_length=8, max_length=50)
    password: str = Field(..., min_length=6, max_length=72)
    role: Literal["customer", "vendor"]
    bank_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_account_name: Optional[str] = None

    @field_validator("bank_account_number")
    @classmethod
    def check_account_number(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_account_number(v)

    @field_validator("bank_code")
    @classmethod
    def check_bank_code(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_optional_bank(v)


class ProfileUpdateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., min_length=5, max_length=200)
    phone: Optional[str] = Field(None, max_length=50)
    password: Optional[str] = None
    bank_code: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_account_name: Optional[str] = None

    @field_validator("password")
    @classmethod
    def check_password(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_password(v)

    @field_validator("bank_account_number")
    @classmethod
    def check_account_number(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_account_number(v)

    @field_validator("bank_code")
    @classmethod
    def check_bank_code(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_optional_bank(v)


class LoginRequest(BaseModel):
    email: str
    password: str = Field(..., max_length=72)


class AuthResponseView(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserView
