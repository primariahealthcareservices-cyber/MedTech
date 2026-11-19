from flask import Blueprint, request, jsonify
from ..extensions import db
from ..models import Product, StockMovement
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

    # direction: explicit type wins, otherwise the sign of quantity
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