
from flask import Blueprint, request, jsonify

from ..extensions import db
from ..models import User
from ..utils.decorators import (
    role_required,
    get_current_user_id
)
from ..utils.audit import log_action


users_bp = Blueprint("users", __name__)

ALLOWED_ROLES = ("admin", "lead", "sales")


# --------------------------------------------------
# GET ALL USERS
# Admin only
# --------------------------------------------------

@users_bp.route("", methods=["GET"])
@role_required("admin")
def list_users():

    users = User.query.order_by(User.id.desc()).all()

    return jsonify([
        user.to_dict() for user in users
    ]), 200


# --------------------------------------------------
# CREATE USER
# Admin only
# --------------------------------------------------

@users_bp.route("", methods=["POST"])
@role_required("admin")
def create_user():

    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    name = (data.get("name") or "").strip()
    password = data.get("password")
    role = data.get("role", "sales")

    if not email or not name or not password:
        return jsonify({
            "error": "name, email, password required"
        }), 400

    if not isinstance(role, str) or role not in ALLOWED_ROLES:
        return jsonify({
            "error": "invalid role"
        }), 400

    if User.query.filter_by(email=email).first():
        return jsonify({
            "error": "email already exists"
        }), 409

    user = User(
        name=name,
        email=email,
        role=role
    )

    user.set_password(password)

    db.session.add(user)
    db.session.commit()

    log_action(
        get_current_user_id(),
        "create",
        "user",
        user.id
    )

    return jsonify(user.to_dict()), 201


# --------------------------------------------------
# UPDATE USER
# Admin only
# --------------------------------------------------

@users_bp.route("/<int:user_id>", methods=["PUT"])
@role_required("admin")
def update_user(user_id):

    user = User.query.get_or_404(user_id)

    data = request.get_json(silent=True) or {}

    if "name" in data:

        name = data["name"]

        if not isinstance(name, str) or not name.strip():
            return jsonify({
                "error": "invalid name"
            }), 400

        user.name = name.strip()

    if "role" in data:

        role = data["role"]

        if not isinstance(role, str) or role not in ALLOWED_ROLES:
            return jsonify({
                "error": "invalid role"
            }), 400

        user.role = role

    if "is_active" in data:

        if not isinstance(data["is_active"], bool):
            return jsonify({
                "error": "is_active must be boolean"
            }), 400

        user.is_active = data["is_active"]

    if "password" in data and data["password"]:

        user.set_password(data["password"])

    db.session.commit()

    log_action(
        get_current_user_id(),
        "update",
        "user",
        user.id
    )

    return jsonify(user.to_dict()), 200


# --------------------------------------------------
# DEACTIVATE USER
# Admin only
# --------------------------------------------------

@users_bp.route("/<int:user_id>", methods=["DELETE"])
@role_required("admin")
def delete_user(user_id):

    user = User.query.get_or_404(user_id)

    user.is_active = False

    db.session.commit()

    log_action(
        get_current_user_id(),
        "deactivate",
        "user",
        user.id
    )

    return jsonify({
        "message": "User deactivated"
    }), 200
