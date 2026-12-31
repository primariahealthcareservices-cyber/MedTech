# backend/app/routes/products.py
import csv
import io
import json
import math
import os
import re
import time
import uuid
from datetime import date, datetime

from flask import Blueprint, request, jsonify, send_file, send_from_directory, current_app
from openpyxl import Workbook, load_workbook
from sqlalchemy import or_
from sqlalchemy.orm import joinedload
from werkzeug.utils import secure_filename

from ..extensions import db
from ..models import Product, StockMovement, Purchase, PurchaseItem, Manufacturer, Distributor
from ..schemas import ProductSchema
from ..utils.decorators import role_required, get_current_user_id

products_bp = Blueprint("products", __name__)
schema = ProductSchema()

NUMERIC_FIELDS = {
    "purchase_price": float, "selling_price": float, "gst_rate": float,
    "opening_stock": int, "low_stock_threshold": int,
    "manufacturer_id": int, "distributor_id": int,
    "unit_price": float, "gst_value": float,
}

EDITABLE = ["name", "category", "brand", "description", "specifications",
            "purchase_price", "selling_price", "gst_rate", "low_stock_threshold",
            "manufacturer_id", "distributor_id", "invoice_file_path"]

ALLOWED_INVOICE_TYPES = (".pdf", ".png", ".jpg", ".jpeg", ".webp")

# normalised header -> field
IMPORT_HEADERS = {
    "productdescription": "name",
    "unitprice": "unit_price",
    "gst%": "gst_rate",
    "gstvalues": "gst_value",
    "amtzprice": "purchase_price",
}


def _upload_dir():
    folder = os.path.abspath(
        os.path.join(current_app.config["UPLOAD_FOLDER"], "products")
    )
    os.makedirs(folder, exist_ok=True)
    return folder


def clean_payload(data):
    cleaned = {}
    for key, value in data.items():
        if value == "" or value is None:
            continue
        if key in NUMERIC_FIELDS:
            try:
                value = NUMERIC_FIELDS[key](float(value))
            except (TypeError, ValueError, OverflowError):
                raise ValueError(f"{key} must be a number")
        cleaned[key] = value
    return cleaned


def _new_code():
    return f"PRD-{uuid.uuid4().hex[:8].upper()}"


def _save_invoice(upload):
    safe = secure_filename(upload.filename)
    if not safe.lower().endswith(ALLOWED_INVOICE_TYPES):
        raise ValueError("Only PDF or image files are allowed")
    saved_name = f"{uuid.uuid4().hex[:8]}_{safe}"
    upload.save(os.path.join(_upload_dir(), saved_name))
    return saved_name


def _build_product(data, **extra):
    opening = data.get("opening_stock", 0)
    return Product(
        name=data.get("name") or "Unnamed Product",
        code=data.get("code") or _new_code(),
        category=data.get("category"),
        brand=data.get("brand"),
        description=data.get("description"),
        specifications=data.get("specifications"),
        purchase_price=data.get("purchase_price", 0),
        selling_price=data.get("selling_price", 0),
        gst_rate=data.get("gst_rate", 0),
        opening_stock=opening, current_stock=opening,
        low_stock_threshold=data.get("low_stock_threshold", 10),
        manufacturer_id=data.get("manufacturer_id"),
        distributor_id=data.get("distributor_id"),
        **extra,
    )


def _add_opening_movement(product):
    if product.opening_stock:
        db.session.add(StockMovement(
            product_id=product.id,
            movement_type="opening",
            quantity=product.opening_stock,
            reference_type="opening",
            notes="Opening stock",
            created_by=get_current_user_id(),
        ))


def _filtered_products():
    query = Product.query.options(
        joinedload(Product.manufacturer), joinedload(Product.distributor)
    ).filter(Product.is_active.is_(True))
    search = (request.args.get("search") or "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(or_(
            Product.name.ilike(like), Product.code.ilike(like), Product.brand.ilike(like),
        ))
    return query.order_by(Product.id.desc()).all()


def _parse_supplier(source):
    """Returns ({manufacturer_id or distributor_id: id}, supplier_type)."""
    supplier_type = source.get("supplier_type")
    if supplier_type not in ("manufacturer", "distributor"):
        raise ValueError("Select a supplier type")
    model = Manufacturer if supplier_type == "manufacturer" else Distributor
    try:
        supplier_id = int(source.get(f"{supplier_type}_id"))
    except (TypeError, ValueError):
        raise ValueError(f"Select a {supplier_type}")
    if not db.session.get(model, supplier_id):
        raise ValueError(f"The selected {supplier_type} does not exist")
    return {f"{supplier_type}_id": supplier_id}, supplier_type


# ---------------------------------------------------------------------------
# LIST / CREATE
# ---------------------------------------------------------------------------
@products_bp.route("", methods=["GET"])
@role_required("admin", "lead", "sales")
def list_products():
    return jsonify([p.to_dict() for p in _filtered_products()]), 200


@products_bp.route("", methods=["POST"])
@role_required("admin", "lead")
def create_product():
    if (request.content_type or "").startswith("multipart/"):
        try:
            data = json.loads(request.form.get("data") or "{}")
        except ValueError:
            return jsonify({"error": "Invalid form data"}), 400
        upload = request.files.get("invoice_file")
    else:
        data = request.get_json() or {}
        upload = None

    try:
        data = clean_payload(data)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    errors = schema.validate(data)
    if errors:
        return jsonify({"errors": errors}), 400

    if not data.get("code"):
        data["code"] = f"PRD-{int(time.time())}"

    if Product.query.filter_by(code=data["code"]).first():
        return jsonify({"error": f"Product code '{data['code']}' already exists"}), 409

    saved_name = None
    if upload and upload.filename:
        try:
            saved_name = _save_invoice(upload)
        except ValueError as e:
            return jsonify({"error": str(e)}), 400

    product = _build_product(data, invoice_file_path=saved_name)
    db.session.add(product)
    db.session.flush()
    _add_opening_movement(product)
    db.session.commit()
    return jsonify(product.to_dict()), 201


@products_bp.route("/batch", methods=["POST"])
@role_required("admin", "lead")
def create_products_with_purchase():
    """Saves all products plus one purchase record. All or nothing."""
    try:
        if (request.content_type or "").startswith("multipart/"):
            body = json.loads(request.form.get("data") or "{}")
        else:
            body = request.get_json() or {}
        upload = request.files.get("invoice_file")

        supplier, supplier_type = _parse_supplier(body.get("supplier") or {})

        rows = body.get("products") or []
        if not rows:
            return jsonify({"error": "Add at least one product"}), 400

        # Products this supplier already has, so a repeat purchase is not duplicated
        existing = {
            p.name.strip().lower(): p
            for p in Product.query.filter_by(is_active=True, **supplier)
            .order_by(Product.id).all()
        }

        cleaned, errors, codes = [], [], set()
        for number, row in enumerate(rows, start=1):
            try:
                row = {k: v for k, v in row.items()
                       if k not in ("manufacturer_id", "distributor_id")}
                data = clean_payload({**row, **supplier})
            except ValueError as e:
                errors.append(f"Product #{number}: {e}")
                continue
            extra = {k: data.pop(k, None) for k in ("unit_price", "gst_value")}
            problems = schema.validate(data)
            if problems:
                errors.append(f"Product #{number}: {json.dumps(problems)}")
                continue
            price = data.get("purchase_price", 0)
            if not math.isfinite(price) or price < 0:
                errors.append(f"Product #{number}: purchase price must be 0 or more")
                continue
            name = str(data.get("name") or "").strip()
            if not name:
                errors.append(f"Product #{number}: name is required")
                continue
            data["name"] = name
            code = data.get("code")
            if code:
                match = existing.get(name.lower())
                owner = Product.query.filter_by(code=code).first()
                if (owner and owner is not match) or (not owner and code in codes):
                    errors.append(f"Product #{number}: code '{code}' already exists")
                    continue
                codes.add(code)
            cleaned.append({**data, **extra})

        if errors:
            return jsonify({"error": "Nothing was saved", "details": errors}), 400

        purchase_info = body.get("purchase") or {}
        raw_date = purchase_info.get("purchase_date")
        purchase_date = (datetime.strptime(raw_date, "%Y-%m-%d").date()
                         if raw_date else date.today())

        # Total = sum of purchase prices, calculated on the server
        total = round(sum(d.get("purchase_price", 0) for d in cleaned), 2)
        paid = round(float(purchase_info.get("paid_amount") or 0), 2)
        if not math.isfinite(paid) or paid < 0 or paid > total:
            return jsonify({"error": "Paid amount must be between 0 and the total amount"}), 400

        saved_name = _save_invoice(upload) if upload and upload.filename else None
    except (ValueError, TypeError) as e:
        return jsonify({"error": str(e)}), 400

    try:
        purchase = Purchase(
            purchase_number=f"PUR-{datetime.now():%Y%m%d%H%M%S}-{uuid.uuid4().hex[:4].upper()}",
            supplier_type=supplier_type,
            purchase_date=purchase_date,
            subtotal=total,
            total_amount=total,
            paid_amount=paid,
            payment_status="paid" if paid >= total else "partial" if paid > 0 else "pending",
            invoice_file_path=saved_name,
            created_by=get_current_user_id(),
            **supplier,
        )
        db.session.add(purchase)

        products = []
        for data in cleaned:
            quantity = data.get("opening_stock", 0)
            key = data["name"].lower()
            product = existing.get(key)

            if product:
                # Repeat purchase: update the prices and add the stock
                for field in ("category", "brand", "description", "specifications",
                              "selling_price", "gst_rate"):
                    if field in data:
                        setattr(product, field, data[field])
                product.purchase_price = data.get("purchase_price", product.purchase_price)
                if saved_name:
                    product.invoice_file_path = saved_name
                if quantity:
                    product.current_stock = (product.current_stock or 0) + quantity
                    db.session.add(StockMovement(
                        product_id=product.id,
                        movement_type="purchase",
                        quantity=quantity,
                        reference_type="purchase",
                        notes=f"Purchase {purchase.purchase_number}",
                        created_by=get_current_user_id(),
                    ))
            else:
                product = _build_product(data, invoice_file_path=saved_name)
                db.session.add(product)
                db.session.flush()
                _add_opening_movement(product)
                existing[key] = product

            product.unit_price = data.get("unit_price")
            product.gst_value = data.get("gst_value")
            purchase.items.append(PurchaseItem(
                product_id=product.id,
                quantity=quantity,
                unit_price=data.get("purchase_price", 0),
                gst_rate=data.get("gst_rate", 0),
                line_total=data.get("purchase_price", 0),
            ))
            if product not in products:
                products.append(product)

        db.session.commit()
    except Exception:
        db.session.rollback()
        current_app.logger.exception("Saving products failed")
        return jsonify({"error": "Could not save. Check the server log."}), 500

    return jsonify({
        "products": [p.to_dict() for p in products],
        "purchase": purchase.to_dict(),
    }), 201


# ---------------------------------------------------------------------------
# IMPORT / EXPORT
# ---------------------------------------------------------------------------
def _read_rows(upload):
    """Returns a list of rows; each cell is (value, is_percent_formatted)."""
    name = upload.filename.lower()
    if name.endswith(".csv"):
        text = upload.read().decode("utf-8-sig", errors="replace")
        return [[(v, False) for v in row] for row in csv.reader(io.StringIO(text))]
    if name.endswith(".xlsx"):
        sheet = load_workbook(io.BytesIO(upload.read()), data_only=True).active
        return [[(c.value, "%" in (c.number_format or "")) for c in row]
                for row in sheet.iter_rows()]
    raise ValueError("Upload an .xlsx or .csv file")


def _number(value, label):
    text = re.sub(r"[,%₹\s]", "", str(value if value is not None else ""))
    if not text:
        return None
    try:
        number = float(text)
    except ValueError:
        raise ValueError(f"{label} '{value}' is not a number")
    if not math.isfinite(number) or number < 0:
        raise ValueError(f"{label} must be 0 or more")
    return number


def _parse_import(rows):
    header_at, columns = None, {}
    for index, row in enumerate(rows[:10]):
        found = {}
        for position, (value, _) in enumerate(row):
            key = re.sub(r"[^a-z%]", "", str(value or "").lower())
            if key in IMPORT_HEADERS:
                found[IMPORT_HEADERS[key]] = position
        if "name" in found and "purchase_price" in found:
            header_at, columns = index, found
            break
    if header_at is None:
        raise ValueError("Header row needs 'Product Description' and 'AMTZ Price' columns")

    items, errors = [], []
    for line, row in enumerate(rows[header_at + 1:], start=header_at + 2):
        def cell(field):
            position = columns.get(field)
            if position is None or position >= len(row):
                return None, False
            return row[position]

        name = str(cell("name")[0] or "").strip()
        if not name and cell("purchase_price")[0] in (None, ""):
            continue  # blank row
        try:
            if not name:
                raise ValueError("Product Description is empty")
            if len(name) > 200:
                raise ValueError("Product Description is longer than 200 characters")

            gst_raw, is_percent = cell("gst_rate")
            gst_rate = _number(gst_raw, "GST %")
            if gst_rate is not None and is_percent and isinstance(gst_raw, (int, float)):
                gst_rate = round(gst_rate * 100, 2)  # Excel stores 5% as 0.05

            item = {
                "name": name,
                "purchase_price": _number(cell("purchase_price")[0], "AMTZ Price"),
                "unit_price": _number(cell("unit_price")[0], "Unit Price"),
                "gst_rate": gst_rate,
                "gst_value": _number(cell("gst_value")[0], "GST Values"),
            }
            if item["purchase_price"] is None:
                raise ValueError("AMTZ Price is empty")
            items.append(item)
        except ValueError as e:
            errors.append(f"Row {line}: {e}")
    return items, errors


@products_bp.route("/import/preview", methods=["POST"])
@role_required("admin", "lead")
def preview_import():
    """Reads the Excel/CSV rows for the Add Products form. Saves nothing."""
    upload = request.files.get("file")
    if not upload or not upload.filename:
        return jsonify({"error": "No file selected"}), 400

    try:
        items, errors = _parse_import(_read_rows(upload))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception:
        current_app.logger.exception("Import file could not be read")
        return jsonify({"error": "Could not read the file"}), 400

    if errors:
        return jsonify({"error": "Nothing was imported", "details": errors}), 400
    if not items:
        return jsonify({"error": "The file has no product rows"}), 400
    return jsonify({"items": items}), 200


@products_bp.route("/export", methods=["GET"])
@role_required("admin", "lead")
def export_products():
    book = Workbook()
    sheet = book.active
    sheet.title = "Products"
    sheet.append(["S.No", "Product Description", "Unit Price", "GST %", "GST Values",
                  "AMTZ Price", "Code", "Manufacturer / Distributor",
                  "Selling Price", "Stock"])

    for number, p in enumerate(_filtered_products(), start=1):
        price = float(p.purchase_price or 0)
        rate = float(p.gst_rate or 0)
        # Imported values are used as they are; otherwise AMTZ price includes GST
        unit = float(p.unit_price) if p.unit_price is not None else round(price / (1 + rate / 100), 2)
        gst = float(p.gst_value) if p.gst_value is not None else round(price - unit, 2)
        supplier = p.manufacturer or p.distributor

        sheet.append([number, p.name, unit, rate / 100, gst, price, p.code,
                      supplier.company_name if supplier else "",
                      float(p.selling_price or 0), p.current_stock])
        row = sheet.max_row
        sheet.cell(row, 4).number_format = "0.##%" if rate % 1 else "0%"
        for column in (2, 7, 8):  # keep text starting with "=" as text
            if sheet.cell(row, column).value:
                sheet.cell(row, column).data_type = "s"

    for letter, width in zip("ABCDEFGHIJ", (7, 45, 12, 8, 12, 12, 16, 30, 13, 8)):
        sheet.column_dimensions[letter].width = width

    output = io.BytesIO()
    book.save(output)
    output.seek(0)
    return send_file(
        output,
        as_attachment=True,
        download_name=f"products_{date.today():%d-%m-%Y}.xlsx",
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


# ---------------------------------------------------------------------------
# SINGLE PRODUCT
# ---------------------------------------------------------------------------
@products_bp.route("/<int:product_id>/invoice-file", methods=["GET"])
@role_required("admin", "lead")
def download_product_invoice(product_id):
    product = db.session.get(Product, product_id)
    if not product or not product.invoice_file_path:
        return jsonify({"error": "File not found"}), 404

    original = product.invoice_file_path.split("_", 1)[1] if "_" in product.invoice_file_path else product.invoice_file_path
    return send_from_directory(
        _upload_dir(), product.invoice_file_path, as_attachment=True, download_name=original
    )


@products_bp.route("/<int:product_id>/invoice-file", methods=["POST"])
@role_required("admin", "lead")
def upload_product_invoice(product_id):
    product = Product.query.get_or_404(product_id)

    upload = request.files.get("invoice_file")
    if not upload or not upload.filename:
        return jsonify({"error": "No file selected"}), 400

    try:
        product.invoice_file_path = _save_invoice(upload)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400

    db.session.commit()
    return jsonify(product.to_dict()), 200


@products_bp.route("/<int:product_id>/invoice-file", methods=["DELETE"])
@role_required("admin", "lead")
def remove_product_invoice(product_id):
    product = Product.query.get_or_404(product_id)
    product.invoice_file_path = None
    db.session.commit()
    return jsonify(product.to_dict()), 200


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

    # Imported Unit Price / GST Value no longer apply if price or GST changes
    price_changed = any(
        f in data and data[f] != float(getattr(product, f) or 0)
        for f in ("purchase_price", "gst_rate")
    )

    for field in EDITABLE:
        if field in data:
            setattr(product, field, data[field])

    # A product has one supplier: clear the other one
    if "manufacturer_id" in data:
        product.distributor_id = None
    elif "distributor_id" in data:
        product.manufacturer_id = None

    if price_changed:
        product.unit_price = None
        product.gst_value = None

    db.session.commit()
    return jsonify(product.to_dict()), 200


@products_bp.route("/<int:product_id>/stock", methods=["PATCH", "POST"])
@role_required("admin", "lead")
def update_product_stock(product_id):
    product = db.session.get(Product, product_id)
    if not product:
        return jsonify({"error": "product not found"}), 404

    data = request.get_json() or {}
    try:
        qty = int(float(data.get("quantity")))
    except (TypeError, ValueError):
        return jsonify({"error": "quantity must be a number"}), 400

    mode = str(data.get("mode") or "").lower()
    if not mode:
        legacy = str(data.get("type") or "").lower()
        if legacy in ("out", "remove", "decrease"):
            mode = "remove"
        else:
            mode = "add"

    current = product.current_stock or 0

    if mode == "set":
        delta = qty - current
    elif mode == "remove":
        delta = -abs(qty)
    else:
        delta = abs(qty)

    if delta == 0:
        return jsonify({"error": "quantity change is 0 — nothing to adjust"}), 400

    new_stock = current + delta
    if new_stock < 0:
        return jsonify({"error": f"stock cannot go below 0 (current: {current})"}), 400

    product.current_stock = new_stock
    db.session.add(StockMovement(
        product_id=product.id,
        movement_type="adjustment",
        quantity=delta,
        reference_type="manual",
        notes=data.get("notes") or data.get("reason") or f"Stock {mode}",
        created_by=get_current_user_id(),
    ))
    db.session.commit()
    return jsonify(product.to_dict()), 200


@products_bp.route("/<int:product_id>", methods=["DELETE"])
@role_required("admin")
def delete_product(product_id):
    product = Product.query.get_or_404(product_id)
    product.is_active = False
    db.session.commit()
    return jsonify({"message": "Product deactivated"}), 200