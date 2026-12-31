# backend/app/routes/requirements.py
from datetime import date
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from ..extensions import db
from ..models import Requirement, RequirementItem, AuditLog
from ..utils.decorators import role_required

requirements_bp = Blueprint("requirements", __name__, url_prefix="/api/requirements")


def _next_number():
    last = Requirement.query.order_by(Requirement.id.desc()).first()
    n = (last.id + 1) if last else 1
    return f"REQ-{date.today().year}-{n:04d}"


def _parse_date(v):
    if not v:
        return None
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(v)
    except (ValueError, TypeError):
        return None


@requirements_bp.get("")
@role_required("admin", "lead", "sales")
def list_requirements():
    q = Requirement.query
    status = request.args.get("status")
    if status:
        q = q.filter_by(status=status)
    rows = q.order_by(Requirement.created_at.desc()).all()
    return jsonify([r.to_dict() for r in rows])


@requirements_bp.get("/<int:rid>")
@role_required("admin", "sales")
def get_requirement(rid):
    r = Requirement.query.get_or_404(rid)
    return jsonify(r.to_dict())


@requirements_bp.post("")
@role_required("admin", "sales")
def create_requirement():
    data = request.get_json() or {}
    uid = int(get_jwt_identity())

    r = Requirement(
        requirement_number=_next_number(),
        customer_id=data.get("customer_id"),
        customer_name=data.get("customer_name"),
        contact_person=data.get("contact_person"),
        mobile=data.get("mobile"),
        email=data.get("email"),
        expected_delivery_date=_parse_date(data.get("expected_delivery_date")),
        priority=data.get("priority", "medium"),
        status=data.get("status", "open"),
        notes=data.get("notes"),
        created_by=uid,
    )
    db.session.add(r)
    db.session.flush()

    for it in data.get("items", []):
        db.session.add(RequirementItem(
            requirement_id=r.id,
            product_id=it.get("product_id"),
            product_name=it.get("product_name"),
            quantity=it.get("quantity", 1),
            unit=it.get("unit", "pcs"),
            expected_price=it.get("expected_price", 0),
            remarks=it.get("remarks"),
        ))

    db.session.add(AuditLog(
        user_id=uid, action="create", entity="requirement",
        entity_id=r.id, details=r.requirement_number,
        ip_address=request.remote_addr,
    ))
    db.session.commit()
    return jsonify(r.to_dict()), 201


@requirements_bp.put("/<int:rid>")
@role_required("admin", "sales")
def update_requirement(rid):
    r = Requirement.query.get_or_404(rid)
    data = request.get_json() or {}
    uid = int(get_jwt_identity())

    for f in ("customer_id", "customer_name", "contact_person", "mobile",
              "email", "priority", "status", "notes"):
        if f in data:
            setattr(r, f, data[f])

    if "expected_delivery_date" in data:
        r.expected_delivery_date = _parse_date(data.get("expected_delivery_date"))

    if "items" in data:
        RequirementItem.query.filter_by(requirement_id=r.id).delete()
        for it in data["items"]:
            db.session.add(RequirementItem(
                requirement_id=r.id,
                product_id=it.get("product_id"),
                product_name=it.get("product_name"),
                quantity=it.get("quantity", 1),
                unit=it.get("unit", "pcs"),
                expected_price=it.get("expected_price", 0),
                remarks=it.get("remarks"),
            ))

    db.session.add(AuditLog(
        user_id=uid, action="update", entity="requirement",
        entity_id=r.id, details=r.requirement_number,
        ip_address=request.remote_addr,
    ))
    db.session.commit()
    return jsonify(r.to_dict())


@requirements_bp.delete("/<int:rid>")
@role_required("admin", "sales")
def delete_requirement(rid):
    r = Requirement.query.get_or_404(rid)
    uid = int(get_jwt_identity())
    num = r.requirement_number
    db.session.delete(r)
    db.session.add(AuditLog(
        user_id=uid, action="delete", entity="requirement",
        entity_id=rid, details=num,
        ip_address=request.remote_addr,
    ))
    db.session.commit()
    return jsonify({"ok": True})