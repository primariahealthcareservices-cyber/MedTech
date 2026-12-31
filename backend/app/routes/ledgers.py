# backend/app/routes/ledgers.py
import uuid
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify, current_app

from ..extensions import db
from ..models import LedgerEntry, Purchase, Manufacturer, Distributor
from ..utils.decorators import role_required, get_current_user_id

ledgers_bp = Blueprint("ledgers", __name__)

VALID_TYPES = {"customer", "manufacturer", "distributor", "cash", "bank"}
SUPPLIER_MODELS = {"manufacturer": Manufacturer, "distributor": Distributor}
PAYMENT_MODES = {"cash", "bank", "upi", "cheque"}
ZERO = Decimal("0.00")


class SupplierPayment(db.Model):
    """One row per purchase that a payment was applied to."""
    __tablename__ = "supplier_payments"

    id = db.Column(db.Integer, primary_key=True)
    batch_id = db.Column(db.String(32), nullable=False)  # one payment = one batch
    supplier_type = db.Column(db.String(20), nullable=False)
    supplier_id = db.Column(db.Integer, nullable=False)
    purchase_id = db.Column(db.Integer, nullable=False)
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    mode = db.Column(db.String(20), nullable=False)
    reference = db.Column(db.String(100))
    paid_at = db.Column(db.DateTime, nullable=False, default=datetime.now)
    created_by = db.Column(db.Integer)


def _ensure_table():
    SupplierPayment.__table__.create(db.engine, checkfirst=True)


def _money(value):
    return Decimal(str(value or 0)).quantize(Decimal("0.01"))


def _status(paid, balance):
    if balance <= 0:
        return "paid"
    return "partial" if paid > 0 else "unpaid"


def _supplier_name(supplier):
    return getattr(supplier, "company_name", None) or getattr(supplier, "name", None)


def _supplier_phone(supplier):
    for field in ("phone", "mobile", "contact_number", "phone_number"):
        if getattr(supplier, field, None):
            return getattr(supplier, field)
    return None


@ledgers_bp.route("/suppliers/<supplier_type>", methods=["GET"])
@role_required("admin", "lead")
def supplier_ledger(supplier_type):
    model = SUPPLIER_MODELS.get(supplier_type)
    if model is None:
        return jsonify({"error": "type must be manufacturer or distributor"}), 400
    _ensure_table()

    id_field = f"{supplier_type}_id"
    purchases = Purchase.query.filter(
        Purchase.supplier_type == supplier_type,
        getattr(Purchase, id_field).isnot(None),
    ).all()
    payments = SupplierPayment.query.filter_by(supplier_type=supplier_type).all()

    totals, products = {}, {}
    for p in purchases:
        supplier_id = getattr(p, id_field)
        row = totals.setdefault(supplier_id, {"total": ZERO, "paid": ZERO})
        row["total"] += _money(p.total_amount)
        row["paid"] += _money(p.paid_amount)
        products.setdefault(supplier_id, set()).update(i.product_id for i in p.items)

    ids = set(totals) | {x.supplier_id for x in payments}
    found = {s.id: s for s in model.query.filter(model.id.in_(list(ids))).all()}

    def name_of(supplier_id):
        return _supplier_name(found.get(supplier_id)) or f"Unknown (#{supplier_id})"

    suppliers = []
    for supplier_id, row in totals.items():
        balance = max(row["total"] - row["paid"], ZERO)
        suppliers.append({
            "id": supplier_id,
            "name": name_of(supplier_id),
            "phone": _supplier_phone(found.get(supplier_id)),
            "products": len(products[supplier_id]),
            "total": float(row["total"]),
            "paid": float(row["paid"]),
            "balance": float(balance),
            "status": _status(row["paid"], balance),
        })
    suppliers.sort(key=lambda s: s["balance"], reverse=True)

    # Payments recorded on this page, one history line per payment
    history, applied = {}, {}
    for x in payments:
        line = history.setdefault(x.batch_id, {
            "id": x.batch_id,
            "date": x.paid_at.isoformat(),
            "name": name_of(x.supplier_id),
            "mode": x.mode,
            "amount": ZERO,
            "reference": x.reference,
        })
        line["amount"] += _money(x.amount)
        applied[x.purchase_id] = applied.get(x.purchase_id, ZERO) + _money(x.amount)

    # Money paid when the purchase was entered
    for p in purchases:
        initial = _money(p.paid_amount) - applied.get(p.id, ZERO)
        if initial > 0:
            history[f"purchase-{p.id}"] = {
                "id": f"purchase-{p.id}",
                "date": (p.purchase_date or date.min).isoformat(),
                "name": name_of(getattr(p, id_field)),
                "mode": None,
                "amount": initial,
                "reference": f"At purchase {p.purchase_number}",
            }

    lines = sorted(history.values(), key=lambda h: h["date"], reverse=True)
    for line in lines:
        line["amount"] = float(line["amount"])

    return jsonify({"suppliers": suppliers, "history": lines}), 200


@ledgers_bp.route("/suppliers/<supplier_type>/<int:supplier_id>/payments", methods=["POST"])
@role_required("admin", "lead")
def pay_supplier(supplier_type, supplier_id):
    if supplier_type not in SUPPLIER_MODELS:
        return jsonify({"error": "type must be manufacturer or distributor"}), 400
    _ensure_table()

    data = request.get_json(silent=True) or {}
    try:
        amount = Decimal(str(data.get("amount")))
        if not amount.is_finite():
            raise InvalidOperation
        amount = amount.quantize(Decimal("0.01"))
    except InvalidOperation:
        return jsonify({"error": "Enter a valid amount"}), 400
    if amount <= 0:
        return jsonify({"error": "Amount must be more than 0"}), 400

    mode = str(data.get("mode") or "cash").lower()
    if mode not in PAYMENT_MODES:
        return jsonify({"error": "Invalid payment mode"}), 400
    reference = str(data.get("reference") or "").strip()[:100] or None

    try:
        # Oldest purchases are paid first
        purchases = (
            Purchase.query
            .filter_by(supplier_type=supplier_type, **{f"{supplier_type}_id": supplier_id})
            .order_by(Purchase.purchase_date, Purchase.id)
            .with_for_update()
            .all()
        )
        due = [(p, _money(p.total_amount) - _money(p.paid_amount)) for p in purchases]
        due = [(p, d) for p, d in due if d > 0]
        balance = sum((d for _, d in due), ZERO)

        if amount > balance:
            db.session.rollback()
            return jsonify({"error": f"Amount cannot be more than the balance ({balance})"}), 400

        batch_id, now, remaining = uuid.uuid4().hex, datetime.now(), amount
        for purchase, outstanding in due:
            if remaining <= 0:
                break
            part = min(outstanding, remaining)
            purchase.paid_amount = _money(purchase.paid_amount) + part
            purchase.payment_status = "paid" if part == outstanding else "partial"
            db.session.add(SupplierPayment(
                batch_id=batch_id, supplier_type=supplier_type, supplier_id=supplier_id,
                purchase_id=purchase.id, amount=part, mode=mode,
                reference=reference, paid_at=now, created_by=get_current_user_id(),
            ))
            remaining -= part

        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Supplier payment failed")
        return jsonify({"error": "Could not save the payment. Check the server log."}), 500

    return jsonify({"message": "Payment recorded"}), 201


@ledgers_bp.route("/<ledger_type>", methods=["GET"])
@role_required("admin", "lead")
def list_ledger(ledger_type):
    if ledger_type not in VALID_TYPES:
        return jsonify({"error": f"ledger type must be one of {sorted(VALID_TYPES)}"}), 400

    query = LedgerEntry.query.filter_by(ledger_type=ledger_type)
    party_id = request.args.get("party_id", type=int)
    if party_id:
        query = query.filter_by(party_id=party_id)
    items = query.order_by(LedgerEntry.entry_date.desc(), LedgerEntry.id.desc()).all()
    return jsonify([e.to_dict() for e in items]), 200