from marshmallow import Schema, fields
class PurchaseItemSchema(Schema):
    product_id = fields.Int()
    quantity = fields.Int()
    unit_price = fields.Decimal(as_string=False)
class PurchaseSchema(Schema):
    supplier_type = fields.Str()
    manufacturer_id = fields.Int(allow_none=True)
    distributor_id = fields.Int(allow_none=True)
    items = fields.List(fields.Nested(PurchaseItemSchema))
