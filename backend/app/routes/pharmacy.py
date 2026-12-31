# backend/app/routes/pharmacy.py
from flask import Blueprint, request, jsonify
from sqlalchemy import text
from ..extensions import db

pharmacy_bp = Blueprint("pharmacy", __name__, url_prefix="/pharmacy")

# Columns that map 1:1 from the frontend payload
COLUMNS = [
    "barcode", "base_unit", "brand_name", "category_id", "category_name",
    "composition", "cost_price", "default_base_unit", "description",
    "dosage_form", "generic_name", "gst_rate", "hsn_code", "external_id",
    "is_active", "is_prescription", "is_simple_unit", "low_stock",
    "manufacturer_id", "manufacturer_name", "max_level", "medicine_type",
    "min_selling_price", "mrp", "name", "pack_type", "rack_location",
    "reorder_level", "selling_price", "sku", "stock", "stock_breakdown",
    "stock_value", "strength", "strips_per_box", "units_per_box",
    "units_per_strip", "wholesale_price",
]

BOOL_COLS = {"is_active", "is_prescription", "is_simple_unit", "low_stock"}
INT_COLS = {
    "category_id", "manufacturer_id", "max_level", "reorder_level",
    "stock", "strips_per_box", "units_per_box", "units_per_strip",
}
DECIMAL_COLS = {
    "cost_price", "gst_rate", "min_selling_price", "mrp", "selling_price",
    "stock_value", "wholesale_price",
}


def _clean_row(src: dict) -> dict:
    """Normalise types before hitting MySQL."""
    out = {}
    for c in COLUMNS:
        v = src.get(c, None)

        if c in BOOL_COLS:
            if isinstance(v, bool):
                out[c] = 1 if v else 0
            else:
                s = str(v).strip().lower() if v is not None else ""
                out[c] = 1 if s in ("true", "1", "yes", "y") else 0

        elif c in INT_COLS:
            try:
                out[c] = int(v) if v not in (None, "") else 0
            except (TypeError, ValueError):
                out[c] = 0

        elif c in DECIMAL_COLS:
            try:
                out[c] = float(v) if v not in (None, "") else 0
            except (TypeError, ValueError):
                out[c] = 0

        else:
            out[c] = None if v is None else str(v).strip()

    # name is required
    if not out.get("name"):
        out["name"] = (out.get("sku") or "Unnamed")
    return out


# ---------------------------------------------------------------------------
# GET /api/pharmacy
# ---------------------------------------------------------------------------
@pharmacy_bp.get("/")
def list_pharmacy():
    try:
        rows = db.session.execute(
            text("SELECT * FROM pharmacy_items ORDER BY id DESC LIMIT 5000")
        ).mappings().all()
        return jsonify({"data": [dict(r) for r in rows]})
    except Exception as e:
        return jsonify({"message": str(e)}), 500


# ---------------------------------------------------------------------------
# POST /api/pharmacy/import  { items: [ {...}, ... ] }
# ---------------------------------------------------------------------------
@pharmacy_bp.post("/import")
def import_pharmacy():
    payload = request.get_json(silent=True) or {}
    items = payload.get("items") or []
    if not isinstance(items, list) or not items:
        return jsonify({"message": "No items provided"}), 400

    inserted = 0
    updated = 0
    errors = []

    col_list = ", ".join(f"`{c}`" for c in COLUMNS)
    placeholders = ", ".join(f":{c}" for c in COLUMNS)

    # ON DUPLICATE KEY UPDATE every column except unique key
    update_clause = ", ".join(
        f"`{c}` = VALUES(`{c}`)" for c in COLUMNS if c != "sku"
    )

    sql = text(
        f"INSERT INTO pharmacy_items ({col_list}) VALUES ({placeholders}) "
        f"ON DUPLICATE KEY UPDATE {update_clause}"
    )

    for i, raw in enumerate(items):
        try:
            row = _clean_row(raw)
            result = db.session.execute(sql, row)
            # rowcount is 1 (insert) or 2 (update) for ON DUPLICATE KEY
            if result.rowcount == 1:
                inserted += 1
            else:
                updated += 1
        except Exception as e:
            errors.append(f"Row {i + 1}: {e}")
            # do not abort the whole import
            db.session.rollback()
            continue

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": f"Commit failed: {e}"}), 500

    return jsonify({
        "total": len(items),
        "inserted": inserted,
        "updated": updated,
        "errors": errors[:20],  # cap
    })


# ---------------------------------------------------------------------------
# DELETE /api/pharmacy/<id>   (optional but handy)
# ---------------------------------------------------------------------------
@pharmacy_bp.delete("/<int:item_id>")
def delete_pharmacy(item_id):
    try:
        db.session.execute(
            text("DELETE FROM pharmacy_items WHERE id = :id"),
            {"id": item_id},
        )
        db.session.commit()
        return jsonify({"ok": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"message": str(e)}), 500