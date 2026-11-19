from flask import Blueprint, request, jsonify
from ..extensions import db
from ..models import User
from ..utils.decorators import role_required, get_current_user_id
from ..utils.audit import log_action

users_bp = Blueprint("users", __name__)

@users_bp.route("", methods=["GET"])
@role_required("admin")
def list_users():
    users = User.query.order_by(User.id.desc()).all()
    return jsonify([u.to_dict() for u in users]), 200

@users_bp.route("", methods=["POST"])
@role_required("admin")
def create_user():
    data = request.get_json() or {}
    email = (data.get("email") or "").strip().lower()
    name = data.get("name")
    password = data.get("password")
    role = data.get("role", "sales")

    if not email or not name or not password:
        return jsonify({"error": "name, email, password required"}), 400
    if role not in ("admin", "lead", "sales"):
        return jsonify({"error": "invalid role"}), 400
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "email already exists"}), 409

    user = User(name=name, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.commit()
    log_action(get_current_user_id(), "create", "user", user.id)
    return jsonify(user.to_dict()), 201

@users_bp.route("/<int:user_id>", methods=["PUT"])
@role_required("admin")
def update_user(user_id):
    user = User.query.get_or_404(user_id)
    data = request.get_json() or {}

    if "name" in data:
        user.name = data["name"]
    if "role" in data and data["role"] in ("admin", "lead", "sales"):
        user.role = data["role"]
    if "is_active" in data:
        user.is_active = bool(data["is_active"])
    if "password" in data and data["password"]:
        user.set_password(data["password"])

    db.session.commit()
    log_action(get_current_user_id(), "update", "user", user.id)
    return jsonify(user.to_dict()), 200

@users_bp.route("/<int:user_id>", methods=["DELETE"])
@role_required("admin")
def delete_user(user_id):
    user = User.query.get_or_404(user_id)
    user.is_active = False
    db.session.commit()
    log_action(get_current_user_id(), "deactivate", "user", user.id)
    return jsonify({"message": "User deactivated"}), 200
