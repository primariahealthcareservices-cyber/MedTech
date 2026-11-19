from marshmallow import Schema, fields
class PaymentSchema(Schema):
    payment_type = fields.Str()
    party_id = fields.Int()
    amount = fields.Decimal(as_string=False)
