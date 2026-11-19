from flask import Blueprint, request, jsonify
from sqlalchemy import or_
from ..extensions import db
from ..models import Customer
from ..utils.decorators import role_required

customers_bp = Blueprint("customers", __name__)

FIELDS = ["name", "organization", "contact_person", "mobile", "email",
          "gstin", "billing_address", "opening_balance"]


@customers_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_customers():
    query = Customer.query.filter(Customer.is_active.is_(True))
    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(or_(
            Customer.name.ilike(like),
            Customer.organization.ilike(like),
            Customer.mobile.ilike(like),
        ))
    items = query.order_by(Customer.name).all()
    return jsonify([c.to_dict() for c in items]), 200


@customers_bp.route("/<int:cid>", methods=["GET"])
@role_required("admin", "lead", "sales")
def get_customer(cid):
    return jsonify(Customer.query.get_or_404(cid).to_dict()), 200


@customers_bp.route("", methods=["POST"])
@role_required("admin", "lead", "sales")
def create_customer():
    data = request.get_json() or {}
    if not (data.get("name") or "").strip():
        return jsonify({"error": "name is required"}), 400
    c = Customer(**{f: data[f] for f in FIELDS if data.get(f) not in (None, "")})
    db.session.add(c)
    db.session.commit()
    return jsonify(c.to_dict()), 201


@customers_bp.route("/<int:cid>", methods=["PUT", "PATCH"])
@role_required("admin", "lead", "sales")
def update_customer(cid):
    c = Customer.query.get_or_404(cid)
    data = request.get_json() or {}
    for f in FIELDS:
        if f in data:
            setattr(c, f, data[f] if data[f] != "" else None)
    db.session.commit()
    return jsonify(c.to_dict()), 200


@customers_bp.route("/<int:cid>", methods=["DELETE"])
@role_required("admin", "lead")
def delete_customer(cid):
    c = Customer.query.get_or_404(cid)
    c.is_active = False
    db.session.commit()
    return jsonify({"message": "Customer deactivated"}), 200