import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, field_validator


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str | None = None

    @field_validator("password")
    @classmethod
    def _strong(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class GoogleAuthRequest(BaseModel):
    id_token: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def _strong(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("New password must be at least 8 characters")
        return v


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def _strong(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class TotpVerifyRequest(BaseModel):
    code: str


class TotpDisableRequest(BaseModel):
    code: str
    password: str


class TotpValidateRequest(BaseModel):
    pending_token: str
    code: str = ""
    backup_code: str | None = None


class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str | None = None
    avatar_url: str | None = None
    plan_tier: str
    is_active: bool
    is_verified: bool
    auth_provider: str
    totp_enabled: bool
    preferred_language: str
    processing_region: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None = None
    token_type: str = "bearer"
    totp_required: bool = False
    pending_token: str | None = None
    user: UserOut | None = None


class AccessTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TotpSetupResponse(BaseModel):
    secret: str
    uri: str
    backup_codes: list[str] = []


class UsageStatsOut(BaseModel):
    total_tasks: int
    tasks_by_tool: dict[str, int]
    plan_tier: str
    max_file_mb: int
    max_batch_files: int
    daily_tasks_limit: str
