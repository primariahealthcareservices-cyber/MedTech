from flask import Blueprint, request, jsonify
from ..models import Invoice
from ..utils.decorators import role_required

invoices_bp = Blueprint("invoices", __name__)


@invoices_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_invoices():
    query = Invoice.query
    for field in ("invoice_type", "payment_status"):
        value = request.args.get(field)
        if value:
            query = query.filter(getattr(Invoice, field) == value)
    customer_id = request.args.get("customer_id", type=int)
    if customer_id:
        query = query.filter_by(customer_id=customer_id)
    items = query.order_by(Invoice.id.desc()).all()
    return jsonify([i.to_dict() for i in items]), 200


@invoices_bp.route("/<int:invoice_id>", methods=["GET"])
@role_required("admin", "lead", "sales")
def get_invoice(invoice_id):
    return jsonify(Invoice.query.get_or_404(invoice_id).to_dict()), 200