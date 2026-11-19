from marshmallow import Schema, fields
class ManufacturerSchema(Schema):
    id = fields.Int(dump_only=True)
    company_name = fields.Str(required=True)
class DistributorSchema(Schema):
    id = fields.Int(dump_only=True)
    company_name = fields.Str(required=True)
class CustomerSchema(Schema):
    id = fields.Int(dump_only=True)
    name = fields.Str(required=True)
