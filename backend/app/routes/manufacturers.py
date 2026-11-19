from flask import Blueprint, request, jsonify
from ..extensions import db
from ..models import Manufacturer
from ..utils.decorators import role_required

manufacturers_bp = Blueprint("manufacturers", __name__)

FIELDS = ["company_name", "contact_person", "mobile", "email",
          "address", "gstin", "opening_balance"]


@manufacturers_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_manufacturers():
    items = (Manufacturer.query.filter(Manufacturer.is_active.is_(True))
             .order_by(Manufacturer.company_name).all())
    return jsonify([m.to_dict() for m in items]), 200


@manufacturers_bp.route("", methods=["POST"])
@role_required("admin", "lead")
def create_manufacturer():
    data = request.get_json() or {}
    if not (data.get("company_name") or "").strip():
        return jsonify({"error": "company_name is required"}), 400
    m = Manufacturer(**{f: data[f] for f in FIELDS if data.get(f) not in (None, "")})
    db.session.add(m)
    db.session.commit()
    return jsonify(m.to_dict()), 201


@manufacturers_bp.route("/<int:mid>", methods=["PUT", "PATCH"])
@role_required("admin", "lead")
def update_manufacturer(mid):
    m = Manufacturer.query.get_or_404(mid)
    data = request.get_json() or {}
    for f in FIELDS:
        if f in data:
            setattr(m, f, data[f] if data[f] != "" else None)
    db.session.commit()
    return jsonify(m.to_dict()), 200


@manufacturers_bp.route("/<int:mid>", methods=["DELETE"])
@role_required("admin")
def delete_manufacturer(mid):
    m = Manufacturer.query.get_or_404(mid)
    m.is_active = False
    db.session.commit()
    return jsonify({"message": "Manufacturer deactivated"}), 200