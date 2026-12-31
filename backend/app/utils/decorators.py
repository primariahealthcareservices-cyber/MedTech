from functools import wraps

from flask import jsonify, request  # <--- Added 'request' import
from flask_jwt_extended import (
    get_jwt,
    get_jwt_identity,
    verify_jwt_in_request,
)


def role_required(*allowed_roles):
    """
    Restrict endpoint access based on JWT role claims.

    Example:
        @role_required("admin")
        @role_required("admin", "lead")
    """

    def decorator(fn):

        @wraps(fn)
        def wrapper(*args, **kwargs):

            # 1. ALWAYS allow OPTIONS requests to bypass JWT checks
            # so the browser's CORS preflight can succeed.
            if request.method == "OPTIONS":
                return jsonify({}), 200

            # Verify JWT authentication
            verify_jwt_in_request()

            # Read authenticated user's JWT claims
            claims = get_jwt()

            # Get user's role
            role = claims.get("role")

            # Check permissions
            if role not in allowed_roles:
                return jsonify({
                    "error": "Forbidden: insufficient permissions"
                }), 403

            return fn(*args, **kwargs)

        return wrapper

    return decorator


def get_current_user_id():
    """
    Return the authenticated user's ID from JWT identity.
    """

    user_id = get_jwt_identity()

    if user_id is None:
        return None

    try:
        return int(user_id)
    except (TypeError, ValueError):
        return None