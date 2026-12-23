"""
Dashboard API — profile, preferences, teams, signatures, billing, activity.
All routes require authentication via require_user.
"""

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import String, cast, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.deps import get_client_ip, require_user
from app.db.models import (
    ActivityLog,
    BillingProfile,
    Invoice,
    SignatureContact,
    SignatureRequest,
    SignatureTemplate,
    Team,
    TeamMember,
    User,
    UserPreferences,
    UserSession,
    UsageLog,
    UserSignature,
    Workflow,
)
from app.db.session import get_db
from app.schemas.auth import UserOut
from app.schemas.dashboard import (
    ActivityLogOut,
    BillingProfileOut,
    BillingProfileUpdate,
    ContactCreate,
    ContactOut,
    InviteMemberRequest,
    InvoiceOut,
    PreferencesOut,
    PreferencesUpdate,
    SignatureCreate,
    SignatureOut,
    SignatureRequestCreate,
    SignatureRequestOut,
    TeamCreate,
    TeamMemberOut,
    TeamOut,
    TemplateCreate,
    TemplateOut,
    UpdateProfileRequest,
)

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


def utcnow():
    return datetime.now(timezone.utc)


# ── Profile ───────────────────────────────────────────────────────────────────

@router.get("/profile", response_model=UserOut)
async def get_profile(user: User = Depends(require_user)):
    return UserOut.model_validate(user)


@router.patch("/profile", response_model=UserOut)
async def update_profile(
    body: UpdateProfileRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if body.full_name is not None:
        user.full_name = body.full_name
    if body.avatar_url is not None:
        user.avatar_url = body.avatar_url
    if body.preferred_language is not None:
        user.preferred_language = body.preferred_language
    if body.processing_region is not None:
        user.processing_region = body.processing_region
    await db.commit()
    await db.refresh(user)
    return UserOut.model_validate(user)


@router.delete("/profile")
async def delete_account(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(UserSession).where(UserSession.user_id == user.id, UserSession.is_active == True)
    )
    for session in result.scalars().all():
        session.is_active = False
    user.is_active = False
    user.email = f"deleted_{user.id}@deleted"
    await db.commit()
    return {"message": "Account deactivated."}


# ── Preferences ───────────────────────────────────────────────────────────────

async def _get_or_create_prefs(user_id: uuid.UUID, db: AsyncSession) -> UserPreferences:
    result = await db.execute(select(UserPreferences).where(UserPreferences.user_id == user_id))
    prefs = result.scalar_one_or_none()
    if not prefs:
        prefs = UserPreferences(user_id=user_id)
        db.add(prefs)
        await db.commit()
        await db.refresh(prefs)
    return prefs


@router.get("/preferences", response_model=PreferencesOut)
async def get_preferences(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    prefs = await _get_or_create_prefs(user.id, db)
    return PreferencesOut.model_validate(prefs)


@router.patch("/preferences", response_model=PreferencesOut)
async def update_preferences(
    body: PreferencesUpdate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    prefs = await _get_or_create_prefs(user.id, db)
    if body.compression_quality is not None:
        prefs.compression_quality = body.compression_quality
    if body.ocr_language is not None:
        prefs.ocr_language = body.ocr_language
    if body.auto_purge_days is not None:
        prefs.auto_purge_days = body.auto_purge_days
    if body.email_notifications is not None:
        prefs.email_notifications = body.email_notifications
    if body.signature_reminder_days is not None:
        prefs.signature_reminder_days = body.signature_reminder_days
    await db.commit()
    await db.refresh(prefs)
    return PreferencesOut.model_validate(prefs)


# ── Activity Log ──────────────────────────────────────────────────────────────

@router.get("/activity", response_model=list[ActivityLogOut])
async def get_activity(
    limit: int = 20,
    offset: int = 0,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ActivityLog)
        .where(ActivityLog.user_id == user.id)
        .order_by(ActivityLog.created_at.desc())
        .limit(min(limit, 100))
        .offset(offset)
    )
    return [ActivityLogOut.model_validate(r) for r in result.scalars().all()]


# ── Browser-only tool usage ───────────────────────────────────────────────────
# Tools that run entirely in the browser never reach the backend, so the client
# reports a completed run here. Only the tool slug and an optional size are sent
# — never file content. Values are self-reported, so only known slugs are accepted.

CLIENT_TOOLS = {
    "merge-pdf", "split-pdf", "remove-pages", "reorder-pages", "organize-pdf",
    "rotate-pdf", "jpg-to-pdf", "pdf-to-jpg", "edit-pdf", "add-page-numbers",
    "watermark-pdf", "crop-pdf", "pdf-forms", "copy-pdf",
    "compress-image", "upscale-image", "remove-background", "photo-editor",
    "meme-generator", "resize-image", "crop-image", "rotate-image",
    "convert-to-jpg", "convert-from-jpg", "html-to-image", "watermark-image",
    "blur-face",
}


class ClientUsageIn(BaseModel):
    tool_type: str = Field(min_length=2, max_length=50)
    file_size_bytes: int = Field(default=0, ge=0, le=2_000_000_000)


@router.post("/log-usage", status_code=204)
async def log_client_usage(
    body: ClientUsageIn,
    request: Request,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if body.tool_type not in CLIENT_TOOLS:
        raise HTTPException(400, "Unknown browser tool.")
    ip = get_client_ip(request)
    db.add(UsageLog(
        user_id=user.id,
        ip_address=ip,
        tool_type=body.tool_type,
        file_size_bytes=body.file_size_bytes,
    ))
    name = body.tool_type.replace("-", " ").title()
    db.add(ActivityLog(
        user_id=user.id,
        action=body.tool_type,
        description=f"{name} completed in browser",
        ip_address=ip,
        metadata_json={"engine": "client"},
    ))
    await db.commit()


# ── Teams ─────────────────────────────────────────────────────────────────────

@router.get("/teams", response_model=list[TeamOut])
async def get_teams(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Team).where(Team.owner_id == user.id))
    return [TeamOut.model_validate(t) for t in result.scalars().all()]


@router.post("/teams", response_model=TeamOut, status_code=201)
async def create_team(
    body: TeamCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    team = Team(owner_id=user.id, name=body.name, description=body.description)
    db.add(team)
    await db.commit()
    await db.refresh(team)
    # Add owner as member
    db.add(TeamMember(team_id=team.id, user_id=user.id, invited_email=user.email, role="owner", status="active"))
    await db.commit()
    return TeamOut.model_validate(team)


@router.get("/teams/{team_id}/members", response_model=list[TeamMemberOut])
async def get_team_members(
    team_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == team_id, Team.owner_id == user.id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, "Team not found.")
    members = await db.execute(select(TeamMember).where(TeamMember.team_id == team_id))
    return [TeamMemberOut.model_validate(m) for m in members.scalars().all()]


@router.post("/teams/{team_id}/members", status_code=201)
async def invite_member(
    team_id: uuid.UUID,
    body: InviteMemberRequest,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == team_id, Team.owner_id == user.id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, "Team not found.")
    member = TeamMember(team_id=team_id, invited_email=body.email.lower(), role=body.role, status="pending")
    db.add(member)
    await db.commit()

    from app.api.v1.auth import _send_email
    invite_link = f"{settings.FRONTEND_URL}/dashboard/invitations"
    sender_name = user.full_name or user.email
    _send_email(
        body.email.lower(),
        f"You've been invited to join {team.name} on DoxPDF",
        f"Hi,\n\n{sender_name} has invited you to join the team \"{team.name}\" on DoxPDF.\n\n"
        f"Sign in or create an account to accept:\n{invite_link}\n\n"
        f"— DoxPDF",
    )
    return {"message": f"Invitation sent to {body.email}."}


@router.delete("/teams/{team_id}/members/{member_id}")
async def remove_member(
    team_id: uuid.UUID,
    member_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == team_id, Team.owner_id == user.id))
    if not result.scalar_one_or_none():
        raise HTTPException(404, "Team not found.")
    res = await db.execute(select(TeamMember).where(TeamMember.id == member_id, TeamMember.team_id == team_id))
    member = res.scalar_one_or_none()
    if not member:
        raise HTTPException(404, "Member not found.")
    await db.delete(member)
    await db.commit()
    return {"message": "Member removed."}


@router.delete("/teams/{team_id}")
async def delete_team(
    team_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Team).where(Team.id == team_id, Team.owner_id == user.id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, "Team not found.")
    await db.delete(team)
    await db.commit()
    return {"message": "Team deleted."}


# ── Signatures ────────────────────────────────────────────────────────────────

@router.get("/signatures", response_model=list[SignatureOut])
async def get_signatures(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(UserSignature).where(UserSignature.user_id == user.id))
    return [SignatureOut.model_validate(s) for s in result.scalars().all()]


@router.post("/signatures", response_model=SignatureOut, status_code=201)
async def create_signature(
    body: SignatureCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if body.is_default:
        existing = await db.execute(
            select(UserSignature).where(UserSignature.user_id == user.id, UserSignature.is_default == True)
        )
        for s in existing.scalars().all():
            s.is_default = False
    sig = UserSignature(user_id=user.id, **body.model_dump())
    db.add(sig)
    await db.commit()
    await db.refresh(sig)
    return SignatureOut.model_validate(sig)


@router.delete("/signatures/{sig_id}")
async def delete_signature(
    sig_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(UserSignature).where(UserSignature.id == sig_id, UserSignature.user_id == user.id)
    )
    sig = result.scalar_one_or_none()
    if not sig:
        raise HTTPException(404, "Signature not found.")
    await db.delete(sig)
    await db.commit()
    return {"message": "Signature deleted."}


# ── Signature Requests ────────────────────────────────────────────────────────

@router.get("/signature-requests", response_model=list[SignatureRequestOut])
async def get_sig_requests(
    status: str | None = None,
    folder: str = "sent",  # sent | inbox | signed
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    if folder == "inbox":
        # Recipients see requests where their email appears in recipients_json
        q = select(SignatureRequest).where(
            cast(SignatureRequest.recipients_json, String).ilike(f"%{user.email}%")
        )
    else:
        q = select(SignatureRequest).where(SignatureRequest.sender_id == user.id)
        if folder == "signed":
            q = q.where(SignatureRequest.status == "completed")
    if status:
        q = q.where(SignatureRequest.status == status)
    result = await db.execute(q.order_by(SignatureRequest.created_at.desc()))
    return [SignatureRequestOut.model_validate(r) for r in result.scalars().all()]


@router.post("/signature-requests", response_model=SignatureRequestOut, status_code=201)
async def create_sig_request(
    body: SignatureRequestCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    req = SignatureRequest(
        sender_id=user.id,
        title=body.title,
        document_name=body.document_name,
        recipients_json=body.recipients,
        message=body.message,
        due_date=body.due_date,
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return SignatureRequestOut.model_validate(req)


@router.delete("/signature-requests/{req_id}")
async def cancel_sig_request(
    req_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SignatureRequest).where(SignatureRequest.id == req_id, SignatureRequest.sender_id == user.id)
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(404, "Request not found.")
    req.status = "cancelled"
    await db.commit()
    return {"message": "Request cancelled."}


# ── Signature Templates ───────────────────────────────────────────────────────

@router.get("/signature-templates", response_model=list[TemplateOut])
async def get_templates(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SignatureTemplate).where(SignatureTemplate.user_id == user.id))
    return [TemplateOut.model_validate(t) for t in result.scalars().all()]


@router.post("/signature-templates", response_model=TemplateOut, status_code=201)
async def create_template(
    body: TemplateCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    tmpl = SignatureTemplate(user_id=user.id, name=body.name, description=body.description, fields_json=body.fields)
    db.add(tmpl)
    await db.commit()
    await db.refresh(tmpl)
    return TemplateOut.model_validate(tmpl)


@router.delete("/signature-templates/{tmpl_id}")
async def delete_template(
    tmpl_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SignatureTemplate).where(SignatureTemplate.id == tmpl_id, SignatureTemplate.user_id == user.id)
    )
    tmpl = result.scalar_one_or_none()
    if not tmpl:
        raise HTTPException(404, "Template not found.")
    await db.delete(tmpl)
    await db.commit()
    return {"message": "Template deleted."}


# ── Contacts ──────────────────────────────────────────────────────────────────

@router.get("/contacts", response_model=list[ContactOut])
async def get_contacts(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SignatureContact).where(SignatureContact.user_id == user.id))
    return [ContactOut.model_validate(c) for c in result.scalars().all()]


@router.post("/contacts", response_model=ContactOut, status_code=201)
async def create_contact(
    body: ContactCreate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    contact = SignatureContact(user_id=user.id, **body.model_dump())
    db.add(contact)
    await db.commit()
    await db.refresh(contact)
    return ContactOut.model_validate(contact)


@router.delete("/contacts/{contact_id}")
async def delete_contact(
    contact_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SignatureContact).where(SignatureContact.id == contact_id, SignatureContact.user_id == user.id)
    )
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(404, "Contact not found.")
    await db.delete(c)
    await db.commit()
    return {"message": "Contact deleted."}


# ── Billing ───────────────────────────────────────────────────────────────────

@router.get("/billing/profile", response_model=BillingProfileOut)
async def get_billing_profile(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(BillingProfile).where(BillingProfile.user_id == user.id))
    bp = result.scalar_one_or_none()
    if not bp:
        return BillingProfileOut(company_name=None, tax_id=None, address=None, billing_email=None)
    return BillingProfileOut.model_validate(bp)


@router.patch("/billing/profile", response_model=BillingProfileOut)
async def update_billing_profile(
    body: BillingProfileUpdate,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(BillingProfile).where(BillingProfile.user_id == user.id))
    bp = result.scalar_one_or_none()
    if not bp:
        bp = BillingProfile(user_id=user.id)
        db.add(bp)
    if body.company_name is not None:
        bp.company_name = body.company_name
    if body.tax_id is not None:
        bp.tax_id = body.tax_id
    if body.address is not None:
        bp.address = body.address
    if body.billing_email is not None:
        bp.billing_email = body.billing_email
    await db.commit()
    await db.refresh(bp)
    return BillingProfileOut.model_validate(bp)


@router.get("/billing/invoices", response_model=list[InvoiceOut])
async def get_invoices(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Invoice).where(Invoice.user_id == user.id).order_by(Invoice.created_at.desc())
    )
    return [InvoiceOut.model_validate(i) for i in result.scalars().all()]


# ── Workflows ─────────────────────────────────────────────────────────────────

@router.get("/workflows")
async def get_workflows(user: User = Depends(require_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Workflow).where(Workflow.user_id == user.id))
    workflows = result.scalars().all()
    return [
        {
            "id": str(w.id),
            "name": w.name,
            "steps": w.steps_jsonb,
            "created_at": w.created_at.isoformat(),
            "updated_at": w.updated_at.isoformat(),
        }
        for w in workflows
    ]


@router.post("/workflows", status_code=201)
async def create_workflow(
    body: dict,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    wf = Workflow(user_id=user.id, name=body.get("name", "Untitled"), steps_jsonb=body.get("steps", []))
    db.add(wf)
    await db.commit()
    await db.refresh(wf)
    return {"id": str(wf.id), "name": wf.name, "steps": wf.steps_jsonb}


@router.delete("/workflows/{wf_id}")
async def delete_workflow(
    wf_id: uuid.UUID,
    user: User = Depends(require_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Workflow).where(Workflow.id == wf_id, Workflow.user_id == user.id))
    wf = result.scalar_one_or_none()
    if not wf:
        raise HTTPException(404, "Workflow not found.")
    await db.delete(wf)
    await db.commit()
    return {"message": "Workflow deleted."}
