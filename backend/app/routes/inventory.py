import os

from flask import Blueprint, request, jsonify, send_from_directory, current_app
from sqlalchemy import or_, func
from ..extensions import db
from ..models import Product, StockMovement, Manufacturer, Distributor, Purchase
from ..utils.decorators import role_required, get_current_user_id

inventory_bp = Blueprint("inventory", __name__)


@inventory_bp.route("/movements", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_movements():
    query = StockMovement.query
    product_id = request.args.get("product_id", type=int)
    if product_id:
        query = query.filter_by(product_id=product_id)
    limit = request.args.get("limit", default=100, type=int)
    items = query.order_by(StockMovement.id.desc()).limit(limit).all()
    return jsonify([m.to_dict() for m in items]), 200


@inventory_bp.route("/alerts", methods=["GET"])
@role_required("admin", "lead", "sales")
def stock_alerts():
    active = Product.query.filter(Product.is_active.is_(True))
    out_of_stock = active.filter(Product.current_stock <= 0).all()
    low_stock = active.filter(
        Product.current_stock > 0,
        Product.current_stock <= Product.low_stock_threshold,
    ).all()
    return jsonify({
        "low_stock": [p.to_dict() for p in low_stock],
        "out_of_stock": [p.to_dict() for p in out_of_stock],
    }), 200


# ---------- NEW: overall inventory summary ----------
@inventory_bp.route("/summary", methods=["GET"])
@role_required("admin", "lead", "sales")
def inventory_summary():
    active = Product.query.filter(Product.is_active.is_(True))
    total_units = active.with_entities(
        func.coalesce(func.sum(Product.current_stock), 0)
    ).scalar() or 0

    # value at purchase_price
    total_value_purchase = active.with_entities(
        func.coalesce(func.sum(Product.current_stock * Product.purchase_price), 0)
    ).scalar() or 0

    # value at selling_price
    total_value_selling = active.with_entities(
        func.coalesce(func.sum(Product.current_stock * Product.selling_price), 0)
    ).scalar() or 0

    product_count = active.count()

    return jsonify({
        "total_units": int(total_units),
        "total_value_purchase": float(total_value_purchase),
        "total_value_selling": float(total_value_selling),
        "product_count": product_count,
    }), 200


# ---------- NEW: supplier autocomplete ----------
@inventory_bp.route("/search-suppliers", methods=["GET"])
@role_required("admin", "lead", "sales")
def search_suppliers():
    q = (request.args.get("q") or "").strip()
    if not q:
        return jsonify({"manufacturers": [], "distributors": []}), 200

    like = f"%{q}%"
    manufacturers = Manufacturer.query.filter(
        Manufacturer.company_name.ilike(like)
    ).order_by(Manufacturer.company_name).limit(10).all()
    distributors = Distributor.query.filter(
        Distributor.company_name.ilike(like)
    ).order_by(Distributor.company_name).limit(10).all()

    return jsonify({
        "manufacturers": [
            {"id": m.id, "company_name": m.company_name, "type": "manufacturer"}
            for m in manufacturers
        ],
        "distributors": [
            {"id": d.id, "company_name": d.company_name, "type": "distributor"}
            for d in distributors
        ],
    }), 200


# ---------- NEW: products for a given supplier ----------
@inventory_bp.route("/products-by-supplier", methods=["GET"])
@role_required("admin", "lead", "sales")
def products_by_supplier():
    supplier_type = (request.args.get("type") or "").lower()
    supplier_id = request.args.get("id", type=int)
    if supplier_type not in ("manufacturer", "distributor") or not supplier_id:
        return jsonify({"error": "type and id are required"}), 400

    query = Product.query.filter(Product.is_active.is_(True))
    if supplier_type == "manufacturer":
        query = query.filter(Product.manufacturer_id == supplier_id)
    else:
        query = query.filter(Product.distributor_id == supplier_id)

    items = query.order_by(Product.name).all()
    return jsonify([p.to_dict() for p in items]), 200


def _original_name(path):
    return path.split("_", 1)[1] if "_" in path else path


@inventory_bp.route("/purchases/<int:purchase_id>/invoice-file", methods=["GET"])
@role_required("admin", "lead")
def download_purchase_invoice(purchase_id):
    purchase = db.session.get(Purchase, purchase_id)
    if not purchase or not purchase.invoice_file_path:
        return jsonify({"error": "File not found"}), 404

    folder = os.path.abspath(os.path.join(current_app.config["UPLOAD_FOLDER"], "products"))
    return send_from_directory(
        folder, purchase.invoice_file_path, as_attachment=True,
        download_name=_original_name(purchase.invoice_file_path),
    )


# ---------- purchase history for a given supplier ----------
@inventory_bp.route("/purchases-by-supplier", methods=["GET"])
@role_required("admin", "lead")
def purchases_by_supplier():
    """One row per purchase (date, amounts, invoice file). Read only."""
    supplier_type = (request.args.get("type") or "").lower()
    supplier_id = request.args.get("id", type=int)
    if supplier_type not in ("manufacturer", "distributor") or not supplier_id:
        return jsonify({"error": "type and id are required"}), 400

    column = (Purchase.manufacturer_id if supplier_type == "manufacturer"
              else Purchase.distributor_id)
    purchases = (
        Purchase.query
        .filter(column == supplier_id)
        .order_by(Purchase.purchase_date.desc(), Purchase.id.desc())
        .all()
    )

    rows = []
    for purchase in purchases:
        supplier = (purchase.manufacturer if supplier_type == "manufacturer"
                    else purchase.distributor)

        files = []
        path = purchase.invoice_file_path
        if path:
            files.append({"purchase_id": purchase.id, "file_name": _original_name(path)})

        total = float(purchase.total_amount or 0)
        paid = float(purchase.paid_amount or 0)
        rows.append({
            "id": purchase.id,
            "purchase_date": purchase.purchase_date.isoformat() if purchase.purchase_date else None,
            "supplier_name": supplier.company_name if supplier else None,
            "total_amount": total,
            "paid_amount": paid,
            "balance_amount": round(total - paid, 2),
            "invoice_files": files,
        })

    return jsonify(rows), 200


@inventory_bp.route("/adjust", methods=["POST"])
@role_required("admin", "lead")
def adjust_stock():
    data = request.get_json() or {}
    try:
        product_id = int(data.get("product_id"))
        qty = int(float(data.get("quantity")))
    except (TypeError, ValueError):
        return jsonify({"error": "product_id and quantity must be numbers"}), 400
    if qty == 0:
        return jsonify({"error": "quantity cannot be 0"}), 400

    kind = str(data.get("type") or data.get("adjustment_type") or "").lower()
    if kind in ("out", "remove", "decrease", "subtract", "reduce"):
        qty = -abs(qty)
    elif kind in ("in", "add", "increase"):
        qty = abs(qty)

    product = db.session.get(Product, product_id)
    if not product:
        return jsonify({"error": "product not found"}), 404

    new_stock = (product.current_stock or 0) + qty
    if new_stock < 0:
        return jsonify({"error": f"stock cannot go below 0 (current: {product.current_stock})"}), 400

    product.current_stock = new_stock
    db.session.add(StockMovement(
        product_id=product.id, movement_type="adjustment", quantity=qty,
        reference_type="manual",
        notes=data.get("notes") or data.get("reason"),
        created_by=get_current_user_id(),
    ))
    db.session.commit()
    return jsonify(product.to_dict()), 200