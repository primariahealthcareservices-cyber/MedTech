from functools import wraps
from flask import jsonify, request
from flask_jwt_extended import get_jwt, verify_jwt_in_request


def role_required(*allowed_roles):
    """Decorator to restrict endpoint to specific roles."""
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            # 1. ALWAYS allow OPTIONS requests to bypass JWT checks
            # so the browser's CORS preflight can succeed.
            if request.method == "OPTIONS":
                return jsonify({}), 200

            # 2. Verify JWT for actual requests (GET, POST, etc.)
            verify_jwt_in_request()
            claims = get_jwt()
            role = claims.get("role")
            
            if role not in allowed_roles:
                return jsonify({"error": "Forbidden: insufficient permissions"}), 403
                
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def get_current_user_id():
    from flask_jwt_extended import get_jwt_identity
    return int(get_jwt_identity())