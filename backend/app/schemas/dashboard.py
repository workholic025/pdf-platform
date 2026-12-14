import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr


class UpdateProfileRequest(BaseModel):
    full_name: str | None = None
    avatar_url: str | None = None
    preferred_language: str | None = None
    processing_region: str | None = None


class SessionOut(BaseModel):
    id: uuid.UUID
    ip_address: str
    user_agent: str
    created_at: datetime
    last_used_at: datetime
    expires_at: datetime

    model_config = {"from_attributes": True}


class TeamCreate(BaseModel):
    name: str
    description: str | None = None


class TeamOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    plan_tier: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TeamMemberOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID | None
    invited_email: str
    role: str
    status: str
    joined_at: datetime

    model_config = {"from_attributes": True}


class InviteMemberRequest(BaseModel):
    email: EmailStr
    role: str = "member"


class SignatureCreate(BaseModel):
    sig_type: str  # draw | type | upload
    data: str
    name: str | None = None
    is_default: bool = False


class SignatureOut(BaseModel):
    id: uuid.UUID
    sig_type: str
    data: str
    name: str | None
    is_default: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SignatureRequestCreate(BaseModel):
    title: str
    document_name: str
    recipients: list[dict]
    message: str | None = None
    due_date: datetime | None = None


class SignatureRequestOut(BaseModel):
    id: uuid.UUID
    title: str
    document_name: str
    status: str
    recipients_json: list
    message: str | None
    due_date: datetime | None
    completed_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class TemplateCreate(BaseModel):
    name: str
    description: str | None = None
    fields: dict = {}


class TemplateOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    fields_json: dict
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ContactCreate(BaseModel):
    email: EmailStr
    name: str
    company: str | None = None
    phone: str | None = None


class ContactOut(BaseModel):
    id: uuid.UUID
    email: str
    name: str
    company: str | None
    phone: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class BillingProfileUpdate(BaseModel):
    company_name: str | None = None
    tax_id: str | None = None
    address: str | None = None
    billing_email: str | None = None


class BillingProfileOut(BaseModel):
    company_name: str | None
    tax_id: str | None
    address: str | None
    billing_email: str | None

    model_config = {"from_attributes": True}


class InvoiceOut(BaseModel):
    id: uuid.UUID
    invoice_number: str
    amount: float
    currency: str
    status: str
    description: str
    paid_at: datetime | None
    created_at: datetime

    model_config = {"from_attributes": True}


class ActivityLogOut(BaseModel):
    id: uuid.UUID
    action: str
    description: str
    ip_address: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PreferencesUpdate(BaseModel):
    compression_quality: str | None = None
    ocr_language: str | None = None
    auto_purge_days: int | None = None
    email_notifications: bool | None = None
    signature_reminder_days: int | None = None


class PreferencesOut(BaseModel):
    compression_quality: str
    ocr_language: str
    auto_purge_days: int
    email_notifications: bool
    signature_reminder_days: int

    model_config = {"from_attributes": True}
