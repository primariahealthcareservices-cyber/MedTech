from datetime import datetime, timedelta
from flask import Blueprint, jsonify
from sqlalchemy import func
from ..extensions import db
from ..utils.decorators import role_required
from ..models import Invoice, Quotation, Customer

dashboard_bp = Blueprint("dashboard", __name__)

@dashboard_bp.route("/admin", methods=["GET"])
@role_required("admin", "lead", "sales")
def admin_stats():
    today = datetime.utcnow().date()
    
    try:
        # --- INVOICES ---
        total_invoices = db.session.query(func.count(Invoice.id)).scalar() or 0
        total_invoice_amount = db.session.query(func.sum(Invoice.total_amount)).scalar() or 0
        
        today_invoices = db.session.query(func.count(Invoice.id)).filter(
            Invoice.invoice_date == today
        ).scalar() or 0
        today_invoice_amount = db.session.query(func.sum(Invoice.total_amount)).filter(
            Invoice.invoice_date == today
        ).scalar() or 0

        # --- QUOTATIONS ---
        total_quotations = db.session.query(func.count(Quotation.id)).scalar() or 0
        total_quotation_amount = db.session.query(func.sum(Quotation.total)).scalar() or 0
        
        today_quotations = db.session.query(func.count(Quotation.id)).filter(
            Quotation.quotation_date == today
        ).scalar() or 0
        today_quotation_amount = db.session.query(func.sum(Quotation.total)).filter(
            Quotation.quotation_date == today
        ).scalar() or 0

        # --- RECENT INVOICES (Last 5) ---
        recent_invoices_query = (
            db.session.query(
                Invoice.id,
                Invoice.invoice_number,
                Invoice.total_amount,
                Customer.name.label("customer_name"),
                Invoice.invoice_date
            )
            .outerjoin(Customer, Customer.id == Invoice.customer_id)
            .order_by(Invoice.id.desc())
            .limit(5)
            .all()
        )
        recent_invoices = [
            {
                "id": r.id,
                "invoice_number": r.invoice_number,
                "amount": float(r.total_amount or 0),
                "customer_name": r.customer_name or "N/A",
                "date": r.invoice_date.strftime("%Y-%m-%d") if r.invoice_date else ""
            } for r in recent_invoices_query
        ]

        # --- RECENT QUOTATIONS (Last 5) ---
        recent_quotations_query = (
            db.session.query(
                Quotation.id,
                Quotation.number,
                Quotation.total,
                Customer.name.label("customer_name"),
                Quotation.quotation_date
            )
            .outerjoin(Customer, Customer.id == Quotation.customer_id)
            .order_by(Quotation.id.desc())
            .limit(5)
            .all()
        )
        recent_quotations = [
            {
                "id": r.id,
                "quotation_number": r.number,
                "amount": float(r.total or 0),
                "customer_name": r.customer_name or "N/A",
                "date": r.quotation_date.strftime("%Y-%m-%d") if r.quotation_date else ""
            } for r in recent_quotations_query
        ]

        return jsonify({
            "invoices": {
                "total_count": total_invoices,
                "total_amount": float(total_invoice_amount),
                "today_count": today_invoices,
                "today_amount": float(today_invoice_amount),
                "recent": recent_invoices,
            },
            "quotations": {
                "total_count": total_quotations,
                "total_amount": float(total_quotation_amount),
                "today_count": today_quotations,
                "today_amount": float(today_quotation_amount),
                "recent": recent_quotations,
            }
        }), 200
        
    except Exception as e:
        print(f"Dashboard Error: {str(e)}")
        return jsonify({"error": "Failed to load dashboard", "details": str(e)}), 500