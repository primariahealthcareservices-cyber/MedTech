from flask import Blueprint, request, jsonify
from ..extensions import db
from ..models import Distributor
from ..utils.decorators import role_required

distributors_bp = Blueprint("distributors", __name__)

FIELDS = ["company_name", "contact_person", "mobile", "email",
          "address", "gstin", "opening_balance"]


@distributors_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_distributors():
    items = (Distributor.query.filter(Distributor.is_active.is_(True))
             .order_by(Distributor.company_name).all())
    return jsonify([d.to_dict() for d in items]), 200


@distributors_bp.route("", methods=["POST"])
@role_required("admin", "lead")
def create_distributor():
    data = request.get_json() or {}
    if not (data.get("company_name") or "").strip():
        return jsonify({"error": "company_name is required"}), 400
    d = Distributor(**{f: data[f] for f in FIELDS if data.get(f) not in (None, "")})
    db.session.add(d)
    db.session.commit()
    return jsonify(d.to_dict()), 201


@distributors_bp.route("/<int:did>", methods=["PUT", "PATCH"])
@role_required("admin", "lead")
def update_distributor(did):
    d = Distributor.query.get_or_404(did)
    data = request.get_json() or {}
    for f in FIELDS:
        if f in data:
            setattr(d, f, data[f] if data[f] != "" else None)
    db.session.commit()
    return jsonify(d.to_dict()), 200


@distributors_bp.route("/<int:did>", methods=["DELETE"])
@role_required("admin")
def delete_distributor(did):
    d = Distributor.query.get_or_404(did)
    d.is_active = False
    db.session.commit()
    return jsonify({"message": "Distributor deactivated"}), 200