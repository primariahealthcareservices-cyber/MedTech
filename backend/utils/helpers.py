from datetime import datetime
from ..extensions import db


def generate_number(prefix, model, field):
    """Generate sequential reference number like PUR-20240101-0001."""
    today = datetime.utcnow().strftime("%Y%m%d")
    like = f"{prefix}-{today}-%"
    last = (
        db.session.query(model)
        .filter(getattr(model, field).like(like))
        .order_by(getattr(model, field).desc())
        .first()
    )
    if last:
        seq = int(getattr(last, field).split("-")[-1]) + 1
    else:
        seq = 1
    return f"{prefix}-{today}-{seq:04d}"


def paginate(query, page, per_page):
    page = max(int(page or 1), 1)
    per_page = min(max(int(per_page or 20), 1), 200)
    return query.paginate(page=page, per_page=per_page, error_out=False)