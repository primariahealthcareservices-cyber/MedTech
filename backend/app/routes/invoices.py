import os
import re
from flask import Blueprint, request, jsonify, send_file, current_app
from werkzeug.utils import secure_filename
from ..models import Invoice, Customer
from ..extensions import db
from ..utils.decorators import role_required

invoices_bp = Blueprint("invoices", __name__)


def _safe_customer_filename(customer_name, invoice_id):
    safe = re.sub(r"[^A-Za-z0-9_\- ]", "", customer_name or "").strip()
    safe = safe.replace(" ", "_")
    if not safe:
        safe = f"customer_{invoice_id}"
    return f"Invoice_{safe}_{invoice_id}.pdf"


def _uploads_root():
    return os.path.abspath(
        os.path.join(current_app.root_path, "..", "uploads", "invoices")
    )


@invoices_bp.route("", methods=["GET", "OPTIONS"])
@role_required("admin", "lead", "sales")
def list_invoices():
    if request.method == "OPTIONS":
        return "", 200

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


@invoices_bp.route("/<int:invoice_id>", methods=["GET", "OPTIONS"])
@role_required("admin", "lead", "sales")
def get_invoice(invoice_id):
    if request.method == "OPTIONS":
        return "", 200
    inv = Invoice.query.get(invoice_id)
    if not inv:
        return jsonify({
            "error": f"Invoice {invoice_id} does not exist",
            "code": "invoice_not_found",
            "hint": "Run `python seed_data.py` to insert sample data.",
        }), 404
    return jsonify(inv.to_dict()), 200


@invoices_bp.route("/<int:invoice_id>/pdf", methods=["POST", "OPTIONS"])
@role_required("admin", "lead", "sales")
def upload_invoice_pdf(invoice_id):
    if request.method == "OPTIONS":
        return "", 200

    inv = Invoice.query.get(invoice_id)
    if not inv:
        return jsonify({
            "error": f"Invoice {invoice_id} does not exist",
            "code": "invoice_not_found",
        }), 404

    if "file" not in request.files:
        return jsonify({"error": "No file provided", "code": "no_file"}), 400

    file = request.files["file"]
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        return jsonify({"error": "Only PDF files are allowed", "code": "bad_file"}), 400

    customer = Customer.query.get(inv.customer_id) if inv.customer_id else None
    customer_name = customer.name if customer else f"customer_{inv.customer_id or inv.id}"
    filename = _safe_customer_filename(customer_name, inv.id)

    upload_dir = _uploads_root()
    os.makedirs(upload_dir, exist_ok=True)
    save_path = os.path.join(upload_dir, secure_filename(filename))

    if inv.pdf_path:
        old_path = os.path.abspath(
            os.path.join(current_app.root_path, "..", inv.pdf_path)
        )
        if os.path.exists(old_path) and old_path != save_path:
            try:
                os.remove(old_path)
            except OSError:
                pass

    file.save(save_path)
    inv.pdf_path = f"uploads/invoices/{filename}"
    db.session.commit()

    return jsonify({
        "message": "Invoice PDF saved",
        "filename": filename,
        "path": inv.pdf_path,
        "invoice": inv.to_dict(),
    }), 201


@invoices_bp.route("/<int:invoice_id>/pdf", methods=["GET", "OPTIONS"])
@role_required("admin", "lead", "sales")
def download_invoice_pdf(invoice_id):
    if request.method == "OPTIONS":
        return "", 200

    inv = Invoice.query.get(invoice_id)
    if not inv:
        return jsonify({
            "error": f"Invoice {invoice_id} does not exist",
            "code": "invoice_not_found",
            "hint": "Run `python seed_data.py` to insert sample data.",
        }), 404

    if not inv.pdf_path:
        return jsonify({
            "error": "This invoice has no PDF uploaded yet",
            "code": "pdf_not_uploaded",
            "hint": "Use the Upload PDF button on the Invoices page.",
        }), 404

    full_path = os.path.abspath(
        os.path.join(current_app.root_path, "..", inv.pdf_path)
    )
    if not os.path.exists(full_path):
        return jsonify({
            "error": "PDF record exists but the file is missing on disk",
            "code": "pdf_file_missing",
            "expected_path": full_path,
        }), 404

    return send_file(
        full_path,
        as_attachment=True,
        download_name=os.path.basename(full_path),
        mimetype="application/pdf",
    )