"""Donation routes — categories, donations, receipts."""

import os
import uuid
import logging
from datetime import datetime, date
from typing import Optional
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import func, and_

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    PDF_AVAILABLE = True
except ImportError:
    PDF_AVAILABLE = False

from app.dependencies import get_db
from app.core.security import get_current_user

logger = logging.getLogger("hibacu")
from app.core.permissions import require_church_membership, is_member_of_church
from app.models.user import User
from app.models.member_profile import MemberProfile
from app.models.family import Family
from app.models.church import Church
from app.models.donation import DonationCategory, Donation, DonationReceipt
from app.schemas.schemas import (
    DonationCategoryCreate, DonationCategoryUpdate, DonationCategoryOut,
    DonationCreate, DonationUpdate, DonationOut, MyDonationOut,
    DonationReceiptOut, DonationStatsOut
)

router = APIRouter(prefix="/api/donations", tags=["Donations"])

RECEIPTS_DIR = Path("receipts")
RECEIPTS_DIR.mkdir(exist_ok=True)


def generate_receipt_number() -> str:
    timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
    return f"RCP-{timestamp}-{uuid.uuid4().hex[:6].upper()}"


def check_admin_role(db: Session, user_id: int, church_id: int) -> bool:
    from app.models.user_church_role import UserChurchRole
    from app.models.role import Role
    from app.models.user import User
    
    user = db.query(User).filter(User.id == user_id).first()
    if user and getattr(user, "is_superadmin", False):
        return True
    
    user_role = (
        db.query(Role.name)
        .join(UserChurchRole, UserChurchRole.role_id == Role.id)
        .filter(UserChurchRole.user_id == user_id, UserChurchRole.church_id == church_id)
        .first()
    )
    return user_role is not None and user_role[0] in ["Super Admin", "Church Admin", "Priest"]


def create_pdf_receipt(receipt_data: dict, output_path: Path) -> str:
    if not PDF_AVAILABLE:
        raise RuntimeError("PDF generation requires reportlab. Install with: pip install reportlab")
    
    doc = SimpleDocTemplate(str(output_path), pagesize=A4)
    story = []
    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=18,
        spaceAfter=20,
        alignment=1
    )
    
    header_style = ParagraphStyle(
        'CustomHeader',
        parent=styles['Heading2'],
        fontSize=14,
        spaceAfter=10,
        alignment=1
    )
    
    normal_style = styles['Normal']
    
    story.append(Paragraph("Hibacu Church Management", title_style))
    story.append(Spacer(1, 0.1 * inch))
    story.append(Paragraph("DONATION RECEIPT", header_style))
    story.append(Spacer(1, 0.3 * inch))
    
    data = [
        ["Receipt Number:", receipt_data.get("receipt_number", "")],
        ["Date:", receipt_data.get("date", "")],
        ["Church Name:", receipt_data.get("church_name", "")],
        ["Member Name:", receipt_data.get("member_name", "")],
        ["Family:", receipt_data.get("family_name", "N/A")],
        ["Donation Category:", receipt_data.get("category_name", "")],
        ["Amount:", f"₹ {receipt_data.get('amount', 0):,.2f}"],
        ["Payment Method:", receipt_data.get("payment_method", "").upper()],
        ["Payment Status:", receipt_data.get("payment_status", "").upper()],
    ]
    
    if receipt_data.get("transaction_id"):
        data.append(["Transaction ID:", receipt_data.get("transaction_id", "")])
    
    table = Table(data, colWidths=[2 * inch, 4 * inch])
    table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (0, -1), colors.Color(0.95, 0.95, 0.95)),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    story.append(table)
    story.append(Spacer(1, 0.5 * inch))
    story.append(Paragraph("Thank you for your generous donation!", normal_style))
    story.append(Spacer(1, 0.3 * inch))
    story.append(Paragraph("This receipt is generated automatically and does not require a signature.", normal_style))
    
    doc.build(story)
    return str(output_path)


@router.get("/categories")
def list_categories(
    church_id: int = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    categories = (
        db.query(DonationCategory)
        .filter(DonationCategory.church_id == church_id)
        .order_by(DonationCategory.name)
        .all()
    )
    return [
        {
            "id": str(c.id),
            "church_id": c.church_id,
            "name": c.name,
            "description": c.description,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c in categories
    ]


@router.post("/categories", response_model=DonationCategoryOut)
def create_category(
    data: DonationCategoryCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    church_id = data.church_id
    if not church_id:
        raise HTTPException(status_code=400, detail="church_id is required")
    
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can create categories")
    
    category = DonationCategory(
        church_id=church_id,
        name=data.name,
        description=data.description,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/categories/{category_id}")
def update_category(
    category_id: str,
    data: DonationCategoryUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    church_id = data.church_id
    if not church_id:
        raise HTTPException(status_code=400, detail="church_id is required")
    
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can update categories")
    
    category = db.query(DonationCategory).filter(
        DonationCategory.id == category_id,
        DonationCategory.church_id == church_id
    ).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    if data.name is not None:
        category.name = data.name
    if data.description is not None:
        category.description = data.description
    
    db.commit()
    db.refresh(category)
    return {
        "id": str(category.id),
        "church_id": category.church_id,
        "name": category.name,
        "description": category.description,
        "created_at": category.created_at.isoformat() if category.created_at else None,
    }


@router.delete("/categories/{category_id}")
def delete_category(
    category_id: str,
    church_id: int = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can delete categories")
    
    category = db.query(DonationCategory).filter(
        DonationCategory.id == category_id,
        DonationCategory.church_id == church_id
    ).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    donation_count = db.query(Donation).filter(Donation.category_id == category_id).count()
    if donation_count > 0:
        raise HTTPException(status_code=400, detail="Cannot delete category with existing donations")
    
    db.delete(category)
    db.commit()
    return {"message": "Category deleted"}


@router.get("", response_model=dict)
def list_donations(
    church_id: int = Query(...),
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    member_id: int = Query(None),
    category_id: str = Query(None),
    start_date: str = Query(None),
    end_date: str = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can view all donations")
    
    query = db.query(Donation).filter(Donation.church_id == church_id)
    
    if member_id:
        query = query.filter(Donation.member_id == member_id)
    if category_id:
        query = query.filter(Donation.category_id == category_id)
    if start_date:
        try:
            start = datetime.strptime(start_date, "%Y-%m-%d").date()
            query = query.filter(func.date(Donation.created_at) >= start)
        except ValueError:
            pass
    if end_date:
        try:
            end = datetime.strptime(end_date, "%Y-%m-%d").date()
            query = query.filter(func.date(Donation.created_at) <= end)
        except ValueError:
            pass
    
    total = query.count()
    
    donations = (
        query
        .options(
            joinedload(Donation.member).joinedload(MemberProfile.user),
            joinedload(Donation.category),
            joinedload(Donation.creator),
            joinedload(Donation.receipts),
        )
        .order_by(Donation.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
        .all()
    )
    
    result = []
    for d in donations:
        member_name = d.member.user.name if d.member and d.member.user else None
        category_name = d.category.name if d.category else None
        creator_name = d.creator.name if d.creator else None
        receipt = d.receipts[0] if d.receipts else None
        
        result.append({
            "id": str(d.id),
            "church_id": d.church_id,
            "member_id": d.member_id,
            "member_name": member_name,
            "family_name": None,
            "category_id": str(d.category_id),
            "category_name": category_name,
            "amount": float(d.amount),
            "payment_method": d.payment_method.value if d.payment_method else "cash",
            "payment_status": d.payment_status.value if d.payment_status else "completed",
            "transaction_id": d.transaction_id,
            "notes": d.notes,
            "created_by": d.created_by,
            "creator_name": creator_name,
            "created_at": str(d.created_at) if d.created_at else None,
            "has_receipt": receipt is not None,
            "receipt_number": receipt.receipt_number if receipt else None,
        })
    
    return {"items": result, "total": total, "page": page, "per_page": per_page}


@router.post("")
def create_donation(
    data: DonationCreate,
    church_id: int = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not is_member_of_church(user.id, church_id, db) and not getattr(user, "is_superadmin", False):
        raise HTTPException(status_code=403, detail="You are not a member of this church")
    
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can create donations")
    
    member_profile = db.query(MemberProfile).filter(
        MemberProfile.user_id == data.member_id,
        MemberProfile.church_id == church_id
    ).first()
    
    if not member_profile:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member_user = db.query(User).filter(User.id == data.member_id).first()
    member_name = member_user.name if member_user else "Unknown"
    
    category = db.query(DonationCategory).filter(
        DonationCategory.id == data.category_id,
        DonationCategory.church_id == church_id
    ).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    
    donation = Donation(
        church_id=church_id,
        member_id=data.member_id,
        category_id=data.category_id,
        amount=data.amount,
        payment_method=data.payment_method,
        payment_status=data.payment_status,
        transaction_id=data.transaction_id,
        notes=data.notes,
        created_by=user.id,
    )
    db.add(donation)
    db.commit()
    db.refresh(donation)
    
    receipt_number = generate_receipt_number()
    church = db.query(Church).filter(Church.id == church_id).first()
    
    receipt = DonationReceipt(
        donation_id=donation.id,
        receipt_number=receipt_number,
    )
    db.add(receipt)
    
    pdf_filename = f"{receipt_number}.pdf"
    pdf_path = RECEIPTS_DIR / pdf_filename
    
    receipt_data = {
        "receipt_number": receipt_number,
        "date": datetime.now().strftime("%B %d, %Y"),
        "church_name": church.name if church else "Church",
        "member_name": member_name,
        "family_name": "N/A",
        "category_name": category.name,
        "amount": float(donation.amount),
        "payment_method": donation.payment_method.value if donation.payment_method else "cash",
        "payment_status": donation.payment_status.value if donation.payment_status else "completed",
        "transaction_id": donation.transaction_id,
    }
    
    try:
        file_url = create_pdf_receipt(receipt_data, pdf_path)
        receipt.file_path = str(pdf_path)
        receipt.file_url = f"/api/donations/receipts/{pdf_filename}"
        db.commit()
    except Exception as e:
        logger.warning(f"PDF receipt generation failed: {e}")
    
    return {
        "id": str(donation.id),
        "church_id": donation.church_id,
        "member_id": donation.member_id,
        "member_name": member_name,
        "family_name": None,
        "category_id": str(donation.category_id),
        "category_name": category.name,
        "amount": float(donation.amount),
        "payment_method": donation.payment_method.value if donation.payment_method else "cash",
        "payment_status": donation.payment_status.value if donation.payment_status else "completed",
        "transaction_id": donation.transaction_id,
        "notes": donation.notes,
        "created_by": donation.created_by,
        "creator_name": user.name,
        "created_at": str(donation.created_at) if donation.created_at else None,
        "has_receipt": True,
        "receipt_number": receipt_number,
    }


@router.put("/{donation_id}", response_model=DonationOut)
def update_donation(
    church_id: int,
    donation_id: str,
    data: DonationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can update donations")
    
    donation = db.query(Donation).filter(
        Donation.id == donation_id,
        Donation.church_id == church_id
    ).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    
    if data.category_id is not None:
        category = db.query(DonationCategory).filter(
            DonationCategory.id == data.category_id,
            DonationCategory.church_id == church_id
        ).first()
        if not category:
            raise HTTPException(status_code=404, detail="Category not found")
        donation.category_id = data.category_id
    
    if data.amount is not None:
        donation.amount = data.amount
    if data.payment_method is not None:
        donation.payment_method = data.payment_method
    if data.payment_status is not None:
        donation.payment_status = data.payment_status
    if data.transaction_id is not None:
        donation.transaction_id = data.transaction_id
    if data.notes is not None:
        donation.notes = data.notes
    
    db.commit()
    db.refresh(donation)
    
    member = db.query(MemberProfile, User.name).join(User, User.id == MemberProfile.user_id).filter(MemberProfile.id == donation.member_id).first()
    category = db.query(DonationCategory).filter(DonationCategory.id == donation.category_id).first()
    
    return {
        "id": str(donation.id),
        "church_id": donation.church_id,
        "member_id": donation.member_id,
        "member_name": member[1] if member else None,
        "family_name": None,
        "category_id": str(donation.category_id),
        "category_name": category.name if category else None,
        "amount": float(donation.amount),
        "payment_method": donation.payment_method.value if donation.payment_method else "cash",
        "payment_status": donation.payment_status.value if donation.payment_status else "completed",
        "transaction_id": donation.transaction_id,
        "notes": donation.notes,
        "created_by": donation.created_by,
        "creator_name": user.name,
        "created_at": str(donation.created_at) if donation.created_at else None,
        "has_receipt": True,
        "receipt_number": None,
    }


@router.delete("/{donation_id}")
def delete_donation(
    donation_id: str,
    church_id: int = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    logger.info(f"Delete donation: id={donation_id}, church_id={church_id}, user={user.id}")
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can delete donations")
    
    import uuid
    try:
        donation_uuid = uuid.UUID(donation_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid donation ID format")
    
    donation = db.query(Donation).filter(
        Donation.id == donation_uuid,
        Donation.church_id == church_id
    ).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    
    try:
        receipt = db.query(DonationReceipt).filter(DonationReceipt.donation_id == donation.id).first()
        if receipt:
            if receipt.file_path:
                try:
                    Path(receipt.file_path).unlink(missing_ok=True)
                except Exception:
                    pass
            db.delete(receipt)
        
        db.delete(donation)
        db.commit()
        return {"message": "Donation deleted"}
    except Exception as e:
        logger.error(f"Error deleting donation: {e}")
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/my-donations", response_model=dict)
def my_donations(
    church_id: int,
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    member = db.query(MemberProfile).filter(
        MemberProfile.user_id == user.id,
        MemberProfile.church_id == church_id
    ).first()
    if not member:
        return {"items": [], "total": 0, "page": page, "per_page": per_page}
    
    query = (
        db.query(Donation, DonationCategory.name)
        .join(DonationCategory, Donation.category_id == DonationCategory.id)
        .filter(Donation.member_id == member.id)
        .order_by(Donation.created_at.desc())
    )
    
    total = query.count()
    results = query.offset((page - 1) * per_page).limit(per_page).all()
    
    items = []
    for donation, category_name in results:
        receipt = db.query(DonationReceipt).filter(DonationReceipt.donation_id == donation.id).first()
        items.append({
            "id": str(donation.id),
            "category_name": category_name,
            "amount": float(donation.amount),
            "payment_method": donation.payment_method.value if donation.payment_method else "cash",
            "payment_status": donation.payment_status.value if donation.payment_status else "completed",
            "created_at": str(donation.created_at) if donation.created_at else None,
            "has_receipt": receipt is not None,
            "receipt_number": receipt.receipt_number if receipt else None,
        })
    
    return {"items": items, "total": total, "page": page, "per_page": per_page}


@router.get("/receipts/{filename}")
def get_receipt(
    filename: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Invalid file")
    
    receipt = db.query(DonationReceipt).filter(
        DonationReceipt.receipt_number == filename.replace(".pdf", "")
    ).first()
    if not receipt:
        raise HTTPException(status_code=404, detail="Receipt not found")
    
    donation = db.query(Donation).filter(Donation.id == receipt.donation_id).first()
    if not donation:
        raise HTTPException(status_code=404, detail="Donation not found")
    
    member = db.query(MemberProfile, User.name).join(User, User.id == MemberProfile.user_id).filter(MemberProfile.id == donation.member_id).first()
    if not member:
        if not check_admin_role(db, user.id, donation.church_id):
            raise HTTPException(status_code=403, detail="Not authorized")
    elif member[0].user_id != user.id:
        if not check_admin_role(db, user.id, donation.church_id):
            raise HTTPException(status_code=403, detail="Not authorized")
    
    if receipt.file_path and Path(receipt.file_path).exists():
        return FileResponse(
            receipt.file_path,
            media_type="application/pdf",
            filename=filename
        )
    
    church = db.query(Church).filter(Church.id == donation.church_id).first()
    category = db.query(DonationCategory).filter(DonationCategory.id == donation.category_id).first()
    
    pdf_filename = f"{receipt.receipt_number}.pdf"
    pdf_path = RECEIPTS_DIR / pdf_filename
    
    member_name = member[1] if member else "Member"
    
    receipt_data = {
        "receipt_number": receipt.receipt_number,
        "date": donation.created_at.strftime("%B %d, %Y") if donation.created_at else datetime.now().strftime("%B %d, %Y"),
        "church_name": church.name if church else "Church",
        "member_name": member_name,
        "family_name": "N/A",
        "category_name": category.name if category else "Donation",
        "amount": float(donation.amount),
        "payment_method": donation.payment_method.value if donation.payment_method else "cash",
        "payment_status": donation.payment_status.value if donation.payment_status else "completed",
        "transaction_id": donation.transaction_id,
    }
    
    create_pdf_receipt(receipt_data, pdf_path)
    receipt.file_path = str(pdf_path)
    db.commit()
    
    return FileResponse(str(pdf_path), media_type="application/pdf", filename=pdf_filename)


@router.get("/stats", response_model=DonationStatsOut)
def get_stats(
    church_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not check_admin_role(db, user.id, church_id):
        raise HTTPException(status_code=403, detail="Only admins can view stats")
    
    today = date.today()
    first_of_month = today.replace(day=1)
    
    total = db.query(func.count(Donation.id)).filter(Donation.church_id == church_id).scalar() or 0
    total_amount = db.query(func.sum(Donation.amount)).filter(
        Donation.church_id == church_id,
        Donation.payment_status == "completed"
    ).scalar() or 0
    
    this_month_count = db.query(func.count(Donation.id)).filter(
        Donation.church_id == church_id,
        func.date(Donation.created_at) >= first_of_month
    ).scalar() or 0
    this_month_amount = db.query(func.sum(Donation.amount)).filter(
        Donation.church_id == church_id,
        Donation.payment_status == "completed",
        func.date(Donation.created_at) >= first_of_month
    ).scalar() or 0
    
    return {
        "total_donations": total,
        "total_amount": float(total_amount),
        "this_month": this_month_count,
        "this_month_amount": float(this_month_amount),
    }
