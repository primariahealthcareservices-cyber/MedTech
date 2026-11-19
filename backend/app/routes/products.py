from flask import Blueprint, request, jsonify
from sqlalchemy import or_
from ..extensions import db
from ..models import Product
from ..schemas import ProductSchema
from ..utils.decorators import role_required

products_bp = Blueprint("products", __name__)
schema = ProductSchema()

NUMERIC_FIELDS = {
    "purchase_price": float, "selling_price": float, "gst_rate": float,
    "opening_stock": int, "low_stock_threshold": int,
    "manufacturer_id": int, "distributor_id": int,
}
EDITABLE = ["name", "category", "brand", "description", "specifications",
            "purchase_price", "selling_price", "gst_rate", "low_stock_threshold",
            "manufacturer_id", "distributor_id"]


def clean_payload(data):
    cleaned = {}
    for key, value in data.items():
        if value == "" or value is None:
            continue
        if key in NUMERIC_FIELDS:
            try:
                value = NUMERIC_FIELDS[key](float(value))
            except (TypeError, ValueError):
                raise ValueError(f"{key} must be a number")
        cleaned[key] = value
    return cleaned


@products_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_products():
    query = Product.query.filter(Product.is_active.is_(True))
    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(or_(
            Product.name.ilike(like), Product.code.ilike(like), Product.brand.ilike(like),
        ))
    items = query.order_by(Product.id.desc()).all()
    return jsonify([p.to_dict() for p in items]), 200


@products_bp.route("", methods=["POST"])
@role_required("admin", "lead")
def create_product():
    try:
        data = clean_payload(request.get_json() or {})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    errors = schema.validate(data)
    if errors:
        return jsonify({"errors": errors}), 400

    if Product.query.filter_by(code=data["code"]).first():
        return jsonify({"error": f"Product code '{data['code']}' already exists"}), 409

    opening = data.get("opening_stock", 0)
    product = Product(
        name=data["name"], code=data["code"], category=data.get("category"),
        brand=data.get("brand"), description=data.get("description"),
        specifications=data.get("specifications"),
        purchase_price=data.get("purchase_price", 0),
        selling_price=data.get("selling_price", 0),
        gst_rate=data.get("gst_rate", 0),
        opening_stock=opening, current_stock=opening,
        low_stock_threshold=data.get("low_stock_threshold", 10),
        manufacturer_id=data.get("manufacturer_id"),
        distributor_id=data.get("distributor_id"),
    )
    db.session.add(product)
    db.session.commit()
    return jsonify(product.to_dict()), 201


@products_bp.route("/<int:product_id>", methods=["GET"])
@role_required("admin", "lead", "sales")
def get_product(product_id):
    return jsonify(Product.query.get_or_404(product_id).to_dict()), 200


@products_bp.route("/<int:product_id>", methods=["PUT", "PATCH"])
@role_required("admin", "lead")
def update_product(product_id):
    product = Product.query.get_or_404(product_id)
    try:
        data = clean_payload(request.get_json() or {})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    if not (data.get("name") or product.name):
        return jsonify({"error": "name is required"}), 400

    for field in EDITABLE:
        if field in data:
            setattr(product, field, data[field])
    db.session.commit()
    return jsonify(product.to_dict()), 200


@products_bp.route("/<int:product_id>", methods=["DELETE"])
@role_required("admin")
def delete_product(product_id):
    product = Product.query.get_or_404(product_id)
    product.is_active = False
    db.session.commit()
    return jsonify({"message": "Product deactivated"}), 200