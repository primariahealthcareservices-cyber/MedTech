from marshmallow import Schema, fields
class InvoiceSchema(Schema):
    invoice_number = fields.Str(dump_only=True)
