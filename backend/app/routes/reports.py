from datetime import date, timedelta

from flask import Blueprint, request, jsonify
from sqlalchemy import func
from ..extensions import db
from ..models import Sale, SaleItem, Product
from ..utils.decorators import role_required

reports_bp = Blueprint("reports", __name__)


def _parse_date(value, default):
    try:
        return date.fromisoformat(value) if value else default
    except ValueError:
        return default


@reports_bp.route("/sales", methods=["GET"])
@role_required("admin", "lead")
def sales_report():
    end = _parse_date(request.args.get("to"), date.today())
    start = _parse_date(request.args.get("from"), end - timedelta(days=29))

    base = [Sale.sale_date >= start, Sale.sale_date <= end, Sale.status != "cancelled"]

    totals = db.session.query(
        func.count(Sale.id), func.coalesce(func.sum(Sale.total_amount), 0),
        func.coalesce(func.sum(Sale.paid_amount), 0),
    ).filter(*base).one()

    daily = (db.session.query(Sale.sale_date, func.count(Sale.id),
                              func.sum(Sale.total_amount))
             .filter(*base).group_by(Sale.sale_date).order_by(Sale.sale_date).all())

    by_product = (db.session.query(Product.name, func.sum(SaleItem.quantity),
                                   func.sum(SaleItem.line_total))
                  .join(SaleItem, SaleItem.product_id == Product.id)
                  .join(Sale, Sale.id == SaleItem.sale_id)
                  .filter(*base).group_by(Product.id, Product.name)
                  .order_by(func.sum(SaleItem.line_total).desc()).limit(20).all())

    return jsonify({
        "from": start.isoformat(), "to": end.isoformat(),
        "total_orders": totals[0],
        "total_sales": float(totals[1]),
        "total_paid": float(totals[2]),
        "total_outstanding": float(totals[1] - totals[2]),
        "daily": [{"date": d.isoformat(), "orders": n, "total": float(t or 0)}
                  for d, n, t in daily],
        "by_product": [{"product": n, "quantity": int(q or 0), "total": float(t or 0)}
                       for n, q, t in by_product],
    }), 200