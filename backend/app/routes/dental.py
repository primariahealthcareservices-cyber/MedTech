# backend/app/routes/dental.py
import csv
import io
import json
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from ..extensions import db

dental_bp = Blueprint("dental", __name__)


# ------------------------------------------------------------------
# SQLAlchemy model — mirrors the dental_items table
# (If your models live in app/models.py, move this class there and
#  import it instead. Adjust __tablename__ if you prefer.)
# ------------------------------------------------------------------
class DentalItem(db.Model):
    __tablename__ = "dental_items"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False, unique=True)
    specifications = db.Column(db.Text)
    category = db.Column(db.String(255))
    selling_price = db.Column(db.Numeric(12, 2), default=0)
    stock = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, server_default=db.func.now())

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "specifications": self.specifications,
            "category": self.category,
            "selling_price": float(self.selling_price or 0),
            "stock": self.stock or 0,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ------------------------------------------------------------------
# File parsing helpers
# ------------------------------------------------------------------
def _parse_rows(filename: str, content: bytes) -> List[Dict[str, Any]]:
    name = (filename or "").lower()

    if name.endswith(".json"):
        data = json.loads(content.decode("utf-8"))
        return data if isinstance(data, list) else data.get("items", [])

    if name.endswith(".csv"):
        text = content.decode("utf-8-sig")
        return list(csv.DictReader(io.StringIO(text)))

    if name.endswith((".xlsx", ".xlsm")):
        try:
            from openpyxl import load_workbook
        except ImportError:
            raise ValueError("openpyxl is not installed. Run: pip install openpyxl")
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        rows_iter = ws.iter_rows(values_only=True)
        try:
            headers = [str(h).strip() if h is not None else "" for h in next(rows_iter)]
        except StopIteration:
            return []
        return [
            {headers[i]: v for i, v in enumerate(row) if i < len(headers)}
            for row in rows_iter
        ]

    raise ValueError("Unsupported file type. Use .csv, .xlsx, or .json")


def _pick(row: Dict[str, Any], *keys, default=None):
    for k in keys:
        if k in row and row[k] not in (None, ""):
            return row[k]
    return default


def _to_decimal(value, default=Decimal("0")):
    if value is None or value == "":
        return default
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return default


def _to_int(value, default=0):
    if value is None or value == "":
        return default
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return default


# ------------------------------------------------------------------
# Routes
# ------------------------------------------------------------------
@dental_bp.get("/")
@dental_bp.get("")   # tolerate /api/dental (no trailing slash)
@jwt_required()
def list_dental():
    items = DentalItem.query.order_by(DentalItem.id.desc()).all()
    return jsonify({"items": [i.to_dict() for i in items]}), 200


@dental_bp.post("/import")
@jwt_required()
def import_dental():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    f = request.files["file"]
    if not f or not f.filename:
        return jsonify({"error": "Empty filename"}), 400

    try:
        rows = _parse_rows(f.filename, f.read())
    except Exception as e:
        return jsonify({"error": f"Parse error: {e}"}), 400

    inserted = updated = skipped = 0
    errors: List[str] = []

    for i, r in enumerate(rows, start=2):  # row 1 = header
        name = _pick(r, "name", "Name")
        if not name:
            skipped += 1
            errors.append(f"Row {i}: missing name")
            continue

        spec = _pick(r, "specifications", "specification", "Specification")
        category = _pick(r, "category", "Category")
        price = _to_decimal(_pick(r, "selling_price", "price", default=0))
        stock = _to_int(_pick(r, "stock", "quantity", default=0))

        try:
            existing = DentalItem.query.filter_by(name=str(name)).first()
            if existing:
                existing.specifications = spec
                existing.category = category
                existing.selling_price = price
                existing.stock = stock
                updated += 1
            else:
                db.session.add(
                    DentalItem(
                        name=str(name),
                        specifications=spec,
                        category=category,
                        selling_price=price,
                        stock=stock,
                    )
                )
                inserted += 1
        except Exception as e:
            skipped += 1
            errors.append(f"Row {i}: {e}")

    try:
        db.session.commit()
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"DB commit failed: {e}"}), 500

    return (
        jsonify(
            {
                "inserted": inserted,
                "updated": updated,
                "skipped": skipped,
                "errors": errors,
            }
        ),
        200,
    )


@dental_bp.delete("/<int:item_id>")
@jwt_required()
def delete_dental(item_id: int):
    item = DentalItem.query.get(item_id)
    if not item:
        return jsonify({"error": "Not found"}), 404
    db.session.delete(item)
    db.session.commit()
    return jsonify({"ok": True}), 200