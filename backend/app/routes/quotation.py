# backend/app/routes/quotation.py
import json
import os
import uuid
from datetime import datetime

from flask import Blueprint, current_app, jsonify, request, send_from_directory
from flask_jwt_extended import get_jwt_identity
from sqlalchemy import func, or_
from werkzeug.utils import secure_filename

from ..extensions import db
from ..utils.decorators import role_required
from ..models import (
    Product,
    Customer,
    Quotation,
    QuotationItem,
    Requirement,
    StockMovement,
    User,
)

quotation_bp = Blueprint("quotation", __name__, url_prefix="/api/quotations")

ROLES = ("admin", "lead", "sales")
ALLOWED_EXT = {"pdf", "doc", "docx", "xls", "xlsx", "png", "jpg", "jpeg"}

# A quotation in one of these statuses does not hold any stock
RELEASED_STATUSES = {"rejected", "cancelled", "canceled", "expired"}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _next_number():
    year = datetime.utcnow().year
    last = (
        Quotation.query
        .filter(Quotation.number.like(f"QT-{year}-%"))
        .order_by(Quotation.id.desc())
        .first()
    )
    seq = 1
    if last:
        try:
            seq = int(last.number.split("-")[-1]) + 1
        except (ValueError, IndexError):
            seq = 1
    return f"QT-{year}-{seq:05d}"


def _norm(s):
    return (s or "").strip().lower()


def _upload_dir():
    folder = os.path.abspath(
        os.path.join(current_app.config["UPLOAD_FOLDER"], "quotations")
    )
    os.makedirs(folder, exist_ok=True)
    return folder


def _current_user():
    try:
        return User.query.get(int(get_jwt_identity()))
    except Exception:
        return None


def _find_product(item):
    """Find by id. If no id was sent, fall back to a unique name match."""
    pid = item.get("product_id")
    if pid:
        return Product.query.get(pid)

    name = _norm(item.get("product_name"))
    if not name:
        return None
    matches = (
        Product.query
        .filter(
            func.lower(Product.name) == name,
            or_(Product.is_active.is_(True), Product.is_active.is_(None)),
        )
        .limit(2)
        .all()
    )
    return matches[0] if len(matches) == 1 else None


def _prepare_items(raw_items):
    """Returns (prepared, subtotal, discount_total, error)."""
    prepared = []
    subtotal = 0.0
    disc_total = 0.0

    for it in raw_items:
        qty = int(it.get("quantity") or 0)
        if qty <= 0:
            return None, 0, 0, "Quantity must be greater than 0"
        unit = float(it.get("unit_price") or 0)
        pct = min(100.0, max(0.0, float(it.get("discount_pct") or 0)))

        product = _find_product(it)

        gross = qty * unit
        disc_amt = round(gross * pct / 100.0, 2)
        line = round(gross - disc_amt, 2)
        subtotal += line
        disc_total += disc_amt

        prepared.append({
            "product_id": product.id if product else None,
            "product_name": product.name if product else (it.get("product_name") or "Item"),
            "specification": product.specifications if product else it.get("specification"),
            "category": product.category if product else it.get("category"),
            "quantity": qty,
            "unit_price": unit,
            "discount_pct": pct,
            "purchase_price": float(product.purchase_price or 0) if product else 0.0,
            "gst_rate": 0,
            "line_total": line,
        })

    return prepared, round(subtotal, 2), round(disc_total, 2), None


# ---------------------------------------------------------------------------
# Stock
# ---------------------------------------------------------------------------
def _held_stock(qid):
    """{product_id: quantity this quotation has currently taken from stock}"""
    rows = (
        db.session.query(StockMovement.product_id, func.sum(StockMovement.quantity))
        .filter(
            StockMovement.reference_type == "quotation",
            StockMovement.reference_id == qid,
        )
        .group_by(StockMovement.product_id)
        .all()
    )
    return {pid: -int(total or 0) for pid, total in rows}


def _is_untracked(q):
    """True for quotations saved before stock tracking was added."""
    if _norm(q.status) in RELEASED_STATUSES:
        return False
    if not any(i.product_id for i in q.items):
        return False
    has_movement = StockMovement.query.filter_by(
        reference_type="quotation", reference_id=q.id
    ).first()
    return has_movement is None


def _sync_stock(q, items, user_id, release=False):
    """
    Make the stock taken by quotation `q` match `items`.
    items: list of (product_id, quantity).
    Only the difference is applied. Returns an error message or None.
    """
    wanted = {}
    if not release and _norm(q.status) not in RELEASED_STATUSES:
        for pid, qty in items:
            if pid:
                wanted[pid] = wanted.get(pid, 0) + int(qty or 0)

    held = _held_stock(q.id)

    for pid in sorted(set(wanted) | set(held)):
        diff = wanted.get(pid, 0) - held.get(pid, 0)  # + take, - give back
        if diff == 0:
            continue

        product = Product.query.get(pid)
        if not product:
            continue

        stock = func.coalesce(Product.current_stock, 0)
        query = Product.query.filter(Product.id == pid)
        if diff > 0:
            # Checked inside the UPDATE, so two users cannot oversell
            query = query.filter(stock >= diff)

        updated = query.update(
            {Product.current_stock: stock - diff}, synchronize_session=False
        )
        db.session.expire(product)

        if not updated:
            return (
                f"Not enough stock for '{product.name}'. "
                f"Available: {product.current_stock or 0}, needed: {diff}"
            )

        db.session.add(StockMovement(
            product_id=pid,
            movement_type="quotation" if diff > 0 else "quotation_return",
            quantity=-diff,
            reference_type="quotation",
            reference_id=q.id,
            notes=f"Quotation {q.number}",
            created_by=user_id,
        ))

    return None


# ---------------------------------------------------------------------------
# Customers for the quotation dropdown
# ---------------------------------------------------------------------------
@quotation_bp.route("/customers", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def list_customers_for_quotation():
    if request.method == "OPTIONS":
        return "", 200

    entries = {}
    by_name = {}

    reqs = Requirement.query.order_by(Requirement.created_at.desc()).all()
    for r in reqs:
        rd = r.to_dict()
        c = r.customer
        name = (c.name if c else None) or rd.get("customer_name")
        if not name:
            continue
        if c is not None and c.is_active is False:
            continue

        if r.customer_id and c is not None:
            key = f"c-{r.customer_id}"
        elif _norm(name) in by_name:
            key = by_name[_norm(name)]
        else:
            key = f"n-{_norm(name)}"

        e = entries.get(key)
        if e is None:
            e = {
                "key": key,
                "id": c.id if c else None,
                "name": name,
                "organization": c.organization if c else None,
                "contact_person": (c.contact_person if c else None) or r.contact_person,
                "mobile": (c.mobile if c else None) or r.mobile,
                "email": (c.email if c else None) or r.email,
                "gstin": c.gstin if c else None,
                "billing_address": c.billing_address if c else None,
                "requirements": [],
            }
            entries[key] = e
            by_name[_norm(name)] = key

        e["requirements"].append(rd)

    out = sorted(entries.values(), key=lambda x: _norm(x["name"]))
    return jsonify({"customers": out}), 200


# ---------------------------------------------------------------------------
# Products for quotation dropdown
# ---------------------------------------------------------------------------
@quotation_bp.route("/products", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def list_products_for_quotation():
    if request.method == "OPTIONS":
        return "", 200

    products = Product.query.filter(
        or_(Product.is_active.is_(True), Product.is_active.is_(None))
    ).all()
    data = []
    for p in products:
        data.append({
            "id": p.id,
            "name": p.name,
            "code": p.code,
            "category": p.category,
            "brand": p.brand,
            "specifications": p.specifications,
            "current_stock": int(p.current_stock or 0),
            "selling_price": float(p.selling_price or 0),
            "purchase_price": float(p.purchase_price or 0),
        })
    return jsonify({"products": data}), 200


# ---------------------------------------------------------------------------
# Approvers (users with the "lead" role)
# ---------------------------------------------------------------------------
@quotation_bp.route("/approvers", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def list_approvers():
    if request.method == "OPTIONS":
        return "", 200

    leads = (
        User.query
        .filter(User.role == "lead", or_(User.is_active.is_(True), User.is_active.is_(None)))
        .order_by(User.name)
        .all()
    )
    return jsonify({"approvers": [{"id": u.id, "name": u.name} for u in leads]}), 200


# ---------------------------------------------------------------------------
# List / get / create / update / delete / file
# ---------------------------------------------------------------------------
@quotation_bp.route("", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def list_quotations():
    if request.method == "OPTIONS":
        return "", 200

    try:
        quotations = Quotation.query.order_by(Quotation.created_at.desc()).all()
        return jsonify({"quotations": [q.to_dict() for q in quotations]}), 200
    except Exception as e:
        print("\n=== QUOTATION LIST ERROR ===")
        print(str(e))
        print("============================\n")
        return jsonify({"error": str(e)}), 500


@quotation_bp.route("/<int:qid>", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def get_quotation(qid):
    if request.method == "OPTIONS":
        return "", 200

    q = Quotation.query.get(qid)
    if not q:
        return jsonify({"error": "Quotation not found"}), 404
    return jsonify(q.to_dict()), 200


@quotation_bp.route("/<int:qid>/file", methods=["GET", "OPTIONS"])
@role_required(*ROLES)
def download_file(qid):
    if request.method == "OPTIONS":
        return "", 200

    q = Quotation.query.get(qid)
    if not q or not q.file_path:
        return jsonify({"error": "File not found"}), 404

    original = q.file_path.split("_", 1)[1] if "_" in q.file_path else q.file_path
    return send_from_directory(
        _upload_dir(), q.file_path, as_attachment=True, download_name=original
    )


@quotation_bp.route("", methods=["POST", "OPTIONS"])
@role_required(*ROLES)
def create_quotation():
    if request.method == "OPTIONS":
        return "", 200

    upload = None
    if (request.content_type or "").startswith("multipart/"):
        try:
            payload = json.loads(request.form.get("data") or "{}")
        except ValueError:
            return jsonify({"error": "Invalid form data"}), 400
        upload = request.files.get("file")
    else:
        payload = request.get_json(silent=True) or {}

    raw_items = payload.get("items") or []
    if not raw_items:
        return jsonify({"error": "At least one item is required"}), 400

    customer_id = payload.get("customer_id")
    customer = Customer.query.get(customer_id) if customer_id else None
    if customer_id and not customer:
        return jsonify({"error": "Customer not found"}), 404

    prepared, subtotal, disc_total, err = _prepare_items(raw_items)
    if err:
        return jsonify({"error": err}), 400

    saved_name = None
    if upload and upload.filename:
        safe = secure_filename(upload.filename)
        ext = safe.rsplit(".", 1)[-1].lower() if "." in safe else ""
        if ext not in ALLOWED_EXT:
            return jsonify({
                "error": "File type not allowed. Use: " + ", ".join(sorted(ALLOWED_EXT))
            }), 400
        saved_name = f"{uuid.uuid4().hex[:8]}_{safe}"
        upload.save(os.path.join(_upload_dir(), saved_name))

    additional = float(payload.get("additional_charges") or 0)
    total = max(0.0, subtotal + additional)

    user = _current_user()

    q = Quotation(
        number=_next_number(),
        customer_id=customer.id if customer else None,
        customer_name=payload.get("customer_name") or (customer.name if customer else None),
        customer_phone=payload.get("customer_phone") or (customer.mobile if customer else None),
        customer_address=payload.get("customer_address") or (customer.billing_address if customer else None),
        subtotal=subtotal,
        gst_amount=0,
        discount=disc_total,
        additional_charges=additional,
        total=total,
        sales_person=payload.get("sales_person") or (user.name if user else None),
        approved_by=payload.get("approved_by"),
        file_path=saved_name,
        notes=payload.get("notes"),
        status=payload.get("status") or "draft",
        created_by=user.id if user else None,
    )
    db.session.add(q)
    db.session.flush()

    for it in prepared:
        db.session.add(QuotationItem(quotation_id=q.id, **it))

    err = _sync_stock(
        q,
        [(it["product_id"], it["quantity"]) for it in prepared],
        user.id if user else None,
    )
    if err:
        db.session.rollback()
        if saved_name:
            try:
                os.remove(os.path.join(_upload_dir(), saved_name))
            except OSError:
                pass
        return jsonify({"error": err}), 400

    db.session.commit()
    return jsonify(q.to_dict()), 201


@quotation_bp.route("/<int:qid>", methods=["PUT", "OPTIONS"])
@role_required(*ROLES)
def update_quotation(qid):
    if request.method == "OPTIONS":
        return "", 200

    q = Quotation.query.get(qid)
    if not q:
        return jsonify({"error": "Quotation not found"}), 404

    payload = request.get_json(silent=True) or {}

    # Check these before anything is changed
    untracked = _is_untracked(q)
    stock_items = [(i.product_id, i.quantity) for i in q.items]

    if "notes" in payload:
        q.notes = payload["notes"]
    if "status" in payload:
        q.status = payload["status"]
    if "approved_by" in payload:
        q.approved_by = payload["approved_by"]
    if "additional_charges" in payload:
        q.additional_charges = float(payload["additional_charges"] or 0)

    if "items" in payload:
        prepared, subtotal, disc_total, err = _prepare_items(payload["items"])
        if err:
            db.session.rollback()
            return jsonify({"error": err}), 400
        for old in list(q.items):
            db.session.delete(old)
        db.session.flush()
        for it in prepared:
            db.session.add(QuotationItem(quotation_id=q.id, **it))
        q.subtotal = subtotal
        q.discount = disc_total
        stock_items = [(it["product_id"], it["quantity"]) for it in prepared]

    q.total = max(
        0.0,
        float(q.subtotal or 0) + float(q.additional_charges or 0),
    )

    # Old quotations never took stock, so leave stock alone for them
    if not untracked:
        user = _current_user()
        err = _sync_stock(q, stock_items, user.id if user else None)
        if err:
            db.session.rollback()
            return jsonify({"error": err}), 400

    db.session.commit()
    return jsonify(q.to_dict()), 200


@quotation_bp.route("/<int:qid>", methods=["DELETE", "OPTIONS"])
@role_required(*ROLES)
def delete_quotation(qid):
    if request.method == "OPTIONS":
        return "", 200

    q = Quotation.query.get(qid)
    if not q:
        return jsonify({"error": "Quotation not found"}), 404

    # Give back whatever this quotation had taken
    user = _current_user()
    _sync_stock(q, [], user.id if user else None, release=True)

    file_path = q.file_path
    db.session.delete(q)
    db.session.commit()

    if file_path:
        try:
            os.remove(os.path.join(_upload_dir(), file_path))
        except OSError:
            pass

    return jsonify({"message": "Deleted"}), 200