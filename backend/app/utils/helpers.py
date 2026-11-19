from datetime import datetime
from ..extensions import db

def generate_number(prefix, model, field):
    today = datetime.utcnow().strftime("%Y%m%d")
    like = f"{prefix}-{today}-%"
    last = (
        db.session.query(model)
        .filter(getattr(model, field).like(like))
        .order_by(getattr(model, field).desc())
        .first()
    )
    seq = int(getattr(last, field).split("-")[-1]) + 1 if last else 1
    return f"{prefix}-{today}-{seq:04d}"
