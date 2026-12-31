from marshmallow import Schema, fields


class InvoiceSchema(Schema):
    id = fields.Int(dump_only=True)
    invoice_number = fields.Str()
    invoice_type = fields.Str()
    sale_id = fields.Int(allow_none=True)
    purchase_id = fields.Int(allow_none=True)
    customer_id = fields.Int(allow_none=True)
    customer_name = fields.Str(allow_none=True)
    invoice_date = fields.Date(allow_none=True)
    due_date = fields.Date(allow_none=True)
    subtotal = fields.Float()
    gst_amount = fields.Float()
    discount = fields.Float()
    total_amount = fields.Float()
    paid_amount = fields.Float()
    payment_status = fields.Str()
    payment_mode = fields.Str(allow_none=True)
    notes = fields.Str(allow_none=True)
    pdf_path = fields.Str(allow_none=True)
    created_by = fields.Int(allow_none=True)
    created_at = fields.DateTime(dump_only=True)