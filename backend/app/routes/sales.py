from flask import Blueprint, request, jsonify
from ..models import Sale
from ..utils.decorators import role_required

sales_bp = Blueprint("sales", __name__)


@sales_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_sales():
    query = Sale.query
    status = request.args.get("status")
    if status:
        query = query.filter_by(status=status)
    limit = request.args.get("limit", type=int)
    query = query.order_by(Sale.id.desc())
    if limit:
        query = query.limit(limit)
    return jsonify([s.to_dict() for s in query.all()]), 200


@sales_bp.route("/<int:sale_id>", methods=["GET"])
@role_required("admin", "lead", "sales")
def get_sale(sale_id):
    return jsonify(Sale.query.get_or_404(sale_id).to_dict()), 200