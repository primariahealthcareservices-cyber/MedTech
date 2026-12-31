# backend/app/schemas/product_schema.py
from marshmallow import Schema, fields

class ProductSchema(Schema):
    id = fields.Int(dump_only=True)
    name = fields.Str(required=False, allow_none=True)  # Changed to False
    code = fields.Str(required=False, allow_none=True)  # Changed to False
    category = fields.Str(allow_none=True)
    brand = fields.Str(allow_none=True)
    description = fields.Str(allow_none=True)
    specifications = fields.Str(allow_none=True)
    purchase_price = fields.Decimal(as_string=False, allow_none=True)
    selling_price = fields.Decimal(as_string=False, allow_none=True)
    gst_rate = fields.Decimal(as_string=False, allow_none=True)
    opening_stock = fields.Int(allow_none=True)
    low_stock_threshold = fields.Int(allow_none=True)
    manufacturer_id = fields.Int(allow_none=True)
    distributor_id = fields.Int(allow_none=True)