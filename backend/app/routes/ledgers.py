from flask import Blueprint, request, jsonify
from ..models import LedgerEntry
from ..utils.decorators import role_required

ledgers_bp = Blueprint("ledgers", __name__)

VALID_TYPES = {"customer", "manufacturer", "distributor", "cash", "bank"}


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