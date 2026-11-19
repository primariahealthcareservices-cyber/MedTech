from flask import request, has_request_context
from ..extensions import db
from ..models import AuditLog


def log_action(user_id, action, entity, entity_id=None, details=None):
    try:
        log = AuditLog(
            user_id=user_id,
            action=action,
            entity=entity,
            entity_id=entity_id,
            details=details,
            ip_address=request.remote_addr if has_request_context() else None,
        )
        db.session.add(log)
        db.session.commit()
    except Exception:
        db.session.rollback()