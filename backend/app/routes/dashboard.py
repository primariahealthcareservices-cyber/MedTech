from datetime import datetime, timedelta

from flask import Blueprint, jsonify
from sqlalchemy import func

from ..extensions import db
from ..utils.decorators import role_required
from ..models import Sale, SaleItem, Product, Purchase, PurchaseItem

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/admin", methods=["GET"])
@role_required("admin", "lead", "sales")
def admin_stats():
    today = datetime.utcnow().date()
    not_cancelled = Sale.status != "cancelled"

    # 1. Today's sales & profit
    today_sales = db.session.query(func.sum(Sale.total_amount)).filter(
        Sale.sale_date == today, not_cancelled
    ).scalar() or 0

    # Profit = sum(qty * (selling unit price - product purchase price))
    today_profit = (
        db.session.query(
            func.sum(SaleItem.quantity * (SaleItem.unit_price - Product.purchase_price))
        )
        .join(Sale, Sale.id == SaleItem.sale_id)
        .join(Product, Product.id == SaleItem.product_id)
        .filter(Sale.sale_date == today, not_cancelled)
        .scalar()
        or 0
    )

    # 2. Low stock alerts
    low_stock_count = Product.query.filter(
        Product.is_active.is_(True),
        Product.current_stock <= Product.low_stock_threshold,
    ).count()

    # 3. Expiring soon (next 90 days), based on purchased batches
    expiring_soon = PurchaseItem.query.filter(
        PurchaseItem.expiry_date >= today,
        PurchaseItem.expiry_date <= today + timedelta(days=90),
        PurchaseItem.quantity > 0,
    ).count()

    # 4. Sales vs purchases (last 7 days)
    sales_chart = []
    for i in range(6, -1, -1):
        day = today - timedelta(days=i)
        s_total = db.session.query(func.sum(Sale.total_amount)).filter(
            Sale.sale_date == day, not_cancelled
        ).scalar() or 0
        p_total = db.session.query(func.sum(Purchase.total_amount)).filter(
            Purchase.purchase_date == day
        ).scalar() or 0
        sales_chart.append({
            "name": day.strftime("%a"),
            "sales": float(s_total),
            "purchases": float(p_total),
        })

    # 5. Top selling products
    rows = (
        db.session.query(
            Product.name.label("medicine_name"),
            func.sum(SaleItem.quantity).label("total_sold"),
        )
        .join(SaleItem, SaleItem.product_id == Product.id)
        .join(Sale, Sale.id == SaleItem.sale_id)
        .filter(not_cancelled)
        .group_by(Product.id, Product.name)
        .order_by(func.sum(SaleItem.quantity).desc())
        .limit(5)
        .all()
    )
    top_medicines = [
        {"medicine_name": r.medicine_name, "total_sold": int(r.total_sold or 0)}
        for r in rows
    ]

    return jsonify({
        "today_sales": float(today_sales),
        "today_profit": float(today_profit),
        "low_stock": low_stock_count,
        "expiring_soon": expiring_soon,
        "sales_chart": sales_chart,
        "top_medicines": top_medicines,
    }), 200