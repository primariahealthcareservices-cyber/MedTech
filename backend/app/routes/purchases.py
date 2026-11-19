from datetime import date

from flask import Blueprint, request, jsonify
from ..extensions import db
from ..models import Purchase, PurchaseItem, Product, StockMovement
from ..utils.decorators import role_required, get_current_user_id

purchases_bp = Blueprint("purchases", __name__)


def _next_number():
    last = Purchase.query.order_by(Purchase.id.desc()).first()
    n = (last.id + 1) if last else 1
    return f"PUR-{date.today():%Y%m}-{n:05d}"


def _num(value, default=0):
    try:
        return float(value) if value not in (None, "") else default
    except (TypeError, ValueError):
        raise ValueError(f"'{value}' is not a valid number")


@purchases_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_purchases():
    query = Purchase.query
    status = request.args.get("payment_status")
    if status:
        query = query.filter_by(payment_status=status)
    limit = request.args.get("limit", type=int)
    query = query.order_by(Purchase.id.desc())
    if limit:
        query = query.limit(limit)
    return jsonify([p.to_dict() for p in query.all()]), 200


@purchases_bp.route("/<int:purchase_id>", methods=["GET"])
@role_required("admin", "lead", "sales")
def get_purchase(purchase_id):
    return jsonify(Purchase.query.get_or_404(purchase_id).to_dict()), 200


@purchases_bp.route("", methods=["POST"])
@role_required("admin", "lead")
def create_purchase():
    data = request.get_json() or {}
    items = data.get("items") or []
    if not items:
        return jsonify({"error": "at least one item is required"}), 400

    supplier_type = data.get("supplier_type", "manufacturer")
    if supplier_type not in ("manufacturer", "distributor"):
        return jsonify({"error": "supplier_type must be manufacturer or distributor"}), 400

    try:
        user_id = get_current_user_id()
        purchase = Purchase(
            purchase_number=_next_number(),
            supplier_type=supplier_type,
            manufacturer_id=data.get("manufacturer_id") or None,
            distributor_id=data.get("distributor_id") or None,
            supplier_invoice_no=data.get("supplier_invoice_no"),
            notes=data.get("notes"),
            created_by=user_id,
        )
        if data.get("purchase_date"):
            purchase.purchase_date = date.fromisoformat(data["purchase_date"])

        subtotal = gst_total = 0.0
        movements = []

        for row in items:
            product = db.session.get(Product, row.get("product_id"))
            if not product:
                db.session.rollback()
                return jsonify({"error": f"product {row.get('product_id')} not found"}), 404

            qty = int(_num(row.get("quantity")))
            if qty <= 0:
                db.session.rollback()
                return jsonify({"error": f"quantity for {product.name} must be > 0"}), 400

            price = _num(row.get("unit_price"), float(product.purchase_price or 0))
            rate = _num(row.get("gst_rate"), float(product.gst_rate or 0))
            base = qty * price
            gst = round(base * rate / 100, 2)
            expiry = date.fromisoformat(row["expiry_date"]) if row.get("expiry_date") else None

            purchase.items.append(PurchaseItem(
                product_id=product.id, batch_no=row.get("batch_no"), expiry_date=expiry,
                quantity=qty, unit_price=price, gst_rate=rate,
                gst_amount=gst, line_total=round(base + gst, 2),
            ))
            subtotal += base
            gst_total += gst

            product.current_stock = (product.current_stock or 0) + qty
            movements.append(StockMovement(
                product_id=product.id, movement_type="purchase", quantity=qty,
                reference_type="purchase", batch_no=row.get("batch_no"),
                expiry_date=expiry, created_by=user_id,
            ))

        discount = _num(data.get("discount"))
        paid = _num(data.get("paid_amount"))
        total = round(subtotal + gst_total - discount, 2)

        purchase.subtotal = round(subtotal, 2)
        purchase.gst_amount = round(gst_total, 2)
        purchase.discount = discount
        purchase.total_amount = total
        purchase.paid_amount = paid
        purchase.payment_status = (
            "paid" if paid >= total else "partial" if paid > 0 else "pending"
        )

        db.session.add(purchase)
        db.session.flush()                      # gets purchase.id
        for mv in movements:
            mv.reference_id = purchase.id
            db.session.add(mv)
        db.session.commit()

    except (ValueError, TypeError) as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400
    except Exception:
        db.session.rollback()
        raise

    return jsonify(purchase.to_dict()), 201