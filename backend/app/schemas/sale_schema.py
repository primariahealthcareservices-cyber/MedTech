from marshmallow import Schema, fields
class SaleItemSchema(Schema):
    product_id = fields.Int()
    quantity = fields.Int()
    unit_price = fields.Decimal(as_string=False)
class SaleSchema(Schema):
    customer_id = fields.Int()
    items = fields.List(fields.Nested(SaleItemSchema))
