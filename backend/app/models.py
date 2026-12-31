# backend/app/models.py
from datetime import datetime, date
from werkzeug.security import generate_password_hash, check_password_hash
from .extensions import db


# ---------------------------------------------------------------------------
# USER
# ---------------------------------------------------------------------------
class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="sales")  # admin | lead | sales
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# PRODUCT
# ---------------------------------------------------------------------------
class Product(db.Model):
    __tablename__ = "products"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    code = db.Column(db.String(80), unique=True, nullable=False, index=True)
    category = db.Column(db.String(120))
    brand = db.Column(db.String(120))
    description = db.Column(db.Text)
    specifications = db.Column(db.Text)

    purchase_price = db.Column(db.Numeric(12, 2), default=0)
    selling_price = db.Column(db.Numeric(12, 2), default=0)
    gst_rate = db.Column(db.Numeric(5, 2), default=0)
    unit_price = db.Column(db.Numeric(12, 2))  # price before GST (from import)
    gst_value = db.Column(db.Numeric(12, 2))   # GST amount (from import)

    opening_stock = db.Column(db.Integer, default=0)
    current_stock = db.Column(db.Integer, default=0)
    low_stock_threshold = db.Column(db.Integer, default=10)

    image_path = db.Column(db.String(255))
    
    # ADD THIS LINE:
    invoice_file_path = db.Column(db.String(255), nullable=True)
    
    manufacturer_id = db.Column(db.Integer, db.ForeignKey("manufacturers.id"))
    distributor_id = db.Column(db.Integer, db.ForeignKey("distributors.id"))

    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    manufacturer = db.relationship("Manufacturer", backref="products")
    distributor = db.relationship("Distributor", backref="products")

    @property
    def is_low_stock(self):
        return self.current_stock <= self.low_stock_threshold

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "code": self.code,
            "category": self.category,
            "brand": self.brand,
            "description": self.description,
            "specifications": self.specifications,
            "purchase_price": float(self.purchase_price or 0),
            "selling_price": float(self.selling_price or 0),
            "gst_rate": float(self.gst_rate or 0),
            "unit_price": float(self.unit_price) if self.unit_price is not None else None,
            "gst_value": float(self.gst_value) if self.gst_value is not None else None,
            "opening_stock": self.opening_stock,
            "current_stock": self.current_stock,
            "low_stock_threshold": self.low_stock_threshold,
            "is_low_stock": self.is_low_stock,
            "image_path": self.image_path,
            
            # ADD THIS LINE:
            "invoice_file_path": self.invoice_file_path,
            
            "manufacturer_id": self.manufacturer_id,
            "distributor_id": self.distributor_id,
            "manufacturer_name": self.manufacturer.company_name if self.manufacturer else None,
            "distributor_name": self.distributor.company_name if self.distributor else None,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

# ---------------------------------------------------------------------------
# MANUFACTURER
# ---------------------------------------------------------------------------
class Manufacturer(db.Model):
    __tablename__ = "manufacturers"

    id = db.Column(db.Integer, primary_key=True)
    company_name = db.Column(db.String(200), nullable=False)
    contact_person = db.Column(db.String(120))
    mobile = db.Column(db.String(30))
    email = db.Column(db.String(120))
    address = db.Column(db.Text)
    gstin = db.Column(db.String(30))
    opening_balance = db.Column(db.Numeric(12, 2), default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "company_name": self.company_name,
            "contact_person": self.contact_person,
            "mobile": self.mobile,
            "email": self.email,
            "address": self.address,
            "gstin": self.gstin,
            "opening_balance": float(self.opening_balance or 0),
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# DISTRIBUTOR
# ---------------------------------------------------------------------------
class Distributor(db.Model):
    __tablename__ = "distributors"

    id = db.Column(db.Integer, primary_key=True)
    company_name = db.Column(db.String(200), nullable=False)
    contact_person = db.Column(db.String(120))
    mobile = db.Column(db.String(30))
    email = db.Column(db.String(120))
    address = db.Column(db.Text)
    gstin = db.Column(db.String(30))
    opening_balance = db.Column(db.Numeric(12, 2), default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "company_name": self.company_name,
            "contact_person": self.contact_person,
            "mobile": self.mobile,
            "email": self.email,
            "address": self.address,
            "gstin": self.gstin,
            "opening_balance": float(self.opening_balance or 0),
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# CUSTOMER
# ---------------------------------------------------------------------------
class Customer(db.Model):
    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    organization = db.Column(db.String(200))
    contact_person = db.Column(db.String(120))
    mobile = db.Column(db.String(30))
    email = db.Column(db.String(120))
    gstin = db.Column(db.String(30))
    billing_address = db.Column(db.Text)
    opening_balance = db.Column(db.Numeric(12, 2), default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "organization": self.organization,
            "contact_person": self.contact_person,
            "mobile": self.mobile,
            "email": self.email,
            "gstin": self.gstin,
            "billing_address": self.billing_address,
            "opening_balance": float(self.opening_balance or 0),
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# PURCHASE
# ---------------------------------------------------------------------------
class Purchase(db.Model):
    __tablename__ = "purchases"

    id = db.Column(db.Integer, primary_key=True)
    purchase_number = db.Column(db.String(50), unique=True, nullable=False)
    supplier_type = db.Column(db.String(20), default="manufacturer")
    manufacturer_id = db.Column(db.Integer, db.ForeignKey("manufacturers.id"))
    distributor_id = db.Column(db.Integer, db.ForeignKey("distributors.id"))
    supplier_invoice_no = db.Column(db.String(80))
    purchase_date = db.Column(db.Date, default=date.today)
    subtotal = db.Column(db.Numeric(12, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    discount = db.Column(db.Numeric(12, 2), default=0)
    total_amount = db.Column(db.Numeric(12, 2), default=0)
    paid_amount = db.Column(db.Numeric(12, 2), default=0)
    payment_status = db.Column(db.String(20), default="pending")
    notes = db.Column(db.Text)
    invoice_file_path = db.Column(db.String(255))  # supplier invoice for this purchase
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    manufacturer = db.relationship("Manufacturer")
    distributor = db.relationship("Distributor")
    items = db.relationship("PurchaseItem", backref="purchase", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "purchase_number": self.purchase_number,
            "supplier_type": self.supplier_type,
            "manufacturer_id": self.manufacturer_id,
            "distributor_id": self.distributor_id,
            "supplier_invoice_no": self.supplier_invoice_no,
            "purchase_date": self.purchase_date.isoformat() if self.purchase_date else None,
            "subtotal": float(self.subtotal or 0),
            "gst_amount": float(self.gst_amount or 0),
            "discount": float(self.discount or 0),
            "total_amount": float(self.total_amount or 0),
            "paid_amount": float(self.paid_amount or 0),
            "payment_status": self.payment_status,
            "notes": self.notes,
            "items": [i.to_dict() for i in self.items],
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class PurchaseItem(db.Model):
    __tablename__ = "purchase_items"

    id = db.Column(db.Integer, primary_key=True)
    purchase_id = db.Column(db.Integer, db.ForeignKey("purchases.id"), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    batch_no = db.Column(db.String(80))
    expiry_date = db.Column(db.Date)
    quantity = db.Column(db.Integer, nullable=False, default=0)
    unit_price = db.Column(db.Numeric(12, 2), default=0)
    gst_rate = db.Column(db.Numeric(5, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    line_total = db.Column(db.Numeric(12, 2), default=0)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "batch_no": self.batch_no,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "quantity": self.quantity,
            "unit_price": float(self.unit_price or 0),
            "gst_rate": float(self.gst_rate or 0),
            "gst_amount": float(self.gst_amount or 0),
            "line_total": float(self.line_total or 0),
        }


# ---------------------------------------------------------------------------
# SALE
# ---------------------------------------------------------------------------
class Sale(db.Model):
    __tablename__ = "sales"

    id = db.Column(db.Integer, primary_key=True)
    sale_number = db.Column(db.String(50), unique=True, nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"), nullable=False)
    sale_date = db.Column(db.Date, default=date.today)
    status = db.Column(db.String(20), default="pending")
    subtotal = db.Column(db.Numeric(12, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    discount = db.Column(db.Numeric(12, 2), default=0)
    total_amount = db.Column(db.Numeric(12, 2), default=0)
    paid_amount = db.Column(db.Numeric(12, 2), default=0)
    payment_status = db.Column(db.String(20), default="pending")
    notes = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    customer = db.relationship("Customer")
    items = db.relationship("SaleItem", backref="sale", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "sale_number": self.sale_number,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "sale_date": self.sale_date.isoformat() if self.sale_date else None,
            "status": self.status,
            "subtotal": float(self.subtotal or 0),
            "gst_amount": float(self.gst_amount or 0),
            "discount": float(self.discount or 0),
            "total_amount": float(self.total_amount or 0),
            "paid_amount": float(self.paid_amount or 0),
            "payment_status": self.payment_status,
            "notes": self.notes,
            "items": [i.to_dict() for i in self.items],
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class SaleItem(db.Model):
    __tablename__ = "sale_items"

    id = db.Column(db.Integer, primary_key=True)
    sale_id = db.Column(db.Integer, db.ForeignKey("sales.id"), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=0)
    unit_price = db.Column(db.Numeric(12, 2), default=0)
    gst_rate = db.Column(db.Numeric(5, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    line_total = db.Column(db.Numeric(12, 2), default=0)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "quantity": self.quantity,
            "unit_price": float(self.unit_price or 0),
            "gst_rate": float(self.gst_rate or 0),
            "gst_amount": float(self.gst_amount or 0),
            "line_total": float(self.line_total or 0),
        }


# ---------------------------------------------------------------------------
# INVOICE
# ---------------------------------------------------------------------------
class Invoice(db.Model):
    __tablename__ = "invoices"

    id = db.Column(db.Integer, primary_key=True)
    invoice_number = db.Column(db.String(50), unique=True, nullable=False)
    invoice_type = db.Column(db.String(20), default="sale")
    sale_id = db.Column(db.Integer, db.ForeignKey("sales.id"))
    purchase_id = db.Column(db.Integer, db.ForeignKey("purchases.id"))
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"))
    invoice_date = db.Column(db.Date, default=date.today)
    due_date = db.Column(db.Date)
    subtotal = db.Column(db.Numeric(12, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    discount = db.Column(db.Numeric(12, 2), default=0)
    total_amount = db.Column(db.Numeric(12, 2), default=0)
    paid_amount = db.Column(db.Numeric(12, 2), default=0)
    payment_status = db.Column(db.String(20), default="pending")
    payment_mode = db.Column(db.String(30))
    notes = db.Column(db.Text)
    pdf_path = db.Column(db.String(255), nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    customer = db.relationship("Customer")
    sale = db.relationship("Sale")

    def to_dict(self):
        return {
            "id": self.id,
            "invoice_number": self.invoice_number,
            "invoice_type": self.invoice_type,
            "sale_id": self.sale_id,
            "purchase_id": self.purchase_id,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else None,
            "invoice_date": self.invoice_date.isoformat() if self.invoice_date else None,
            "due_date": self.due_date.isoformat() if self.due_date else None,
            "subtotal": float(self.subtotal or 0),
            "gst_amount": float(self.gst_amount or 0),
            "discount": float(self.discount or 0),
            "total_amount": float(self.total_amount or 0),
            "paid_amount": float(self.paid_amount or 0),
            "payment_status": self.payment_status,
            "payment_mode": self.payment_mode,
            "notes": self.notes,
            "pdf_path": self.pdf_path,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# STOCK MOVEMENT
# ---------------------------------------------------------------------------
class StockMovement(db.Model):
    __tablename__ = "stock_movements"

    id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=False)
    movement_type = db.Column(db.String(30), nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    reference_type = db.Column(db.String(30))
    reference_id = db.Column(db.Integer)
    batch_no = db.Column(db.String(80))
    expiry_date = db.Column(db.Date)
    notes = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else None,
            "movement_type": self.movement_type,
            "quantity": self.quantity,
            "reference_type": self.reference_type,
            "reference_id": self.reference_id,
            "batch_no": self.batch_no,
            "expiry_date": self.expiry_date.isoformat() if self.expiry_date else None,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# LEDGER
# ---------------------------------------------------------------------------
class LedgerEntry(db.Model):
    __tablename__ = "ledger_entries"

    id = db.Column(db.Integer, primary_key=True)
    ledger_type = db.Column(db.String(20), nullable=False)
    party_id = db.Column(db.Integer)
    entry_date = db.Column(db.Date, default=date.today)
    description = db.Column(db.String(255))
    debit = db.Column(db.Numeric(12, 2), default=0)
    credit = db.Column(db.Numeric(12, 2), default=0)
    balance = db.Column(db.Numeric(12, 2), default=0)
    reference_type = db.Column(db.String(30))
    reference_id = db.Column(db.Integer)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "ledger_type": self.ledger_type,
            "party_id": self.party_id,
            "entry_date": self.entry_date.isoformat() if self.entry_date else None,
            "description": self.description,
            "debit": float(self.debit or 0),
            "credit": float(self.credit or 0),
            "balance": float(self.balance or 0),
            "reference_type": self.reference_type,
            "reference_id": self.reference_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# PAYMENT
# ---------------------------------------------------------------------------
class Payment(db.Model):
    __tablename__ = "payments"

    id = db.Column(db.Integer, primary_key=True)
    payment_type = db.Column(db.String(20), nullable=False)
    party_id = db.Column(db.Integer, nullable=False)
    invoice_id = db.Column(db.Integer, db.ForeignKey("invoices.id"))
    amount = db.Column(db.Numeric(12, 2), nullable=False)
    payment_mode = db.Column(db.String(30))
    payment_date = db.Column(db.Date, default=date.today)
    reference_no = db.Column(db.String(80))
    notes = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "payment_type": self.payment_type,
            "party_id": self.party_id,
            "invoice_id": self.invoice_id,
            "amount": float(self.amount or 0),
            "payment_mode": self.payment_mode,
            "payment_date": self.payment_date.isoformat() if self.payment_date else None,
            "reference_no": self.reference_no,
            "notes": self.notes,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# AUDIT LOG
# ---------------------------------------------------------------------------
class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"))
    action = db.Column(db.String(20), nullable=False)
    entity = db.Column(db.String(50), nullable=False)
    entity_id = db.Column(db.Integer)
    details = db.Column(db.Text)
    ip_address = db.Column(db.String(50))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else None,
            "action": self.action,
            "entity": self.entity,
            "entity_id": self.entity_id,
            "details": self.details,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# ---------------------------------------------------------------------------
# REQUIREMENT
# ---------------------------------------------------------------------------
class Requirement(db.Model):
    __tablename__ = "requirements"

    id = db.Column(db.Integer, primary_key=True)
    requirement_number = db.Column(db.String(50), unique=True, nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"), nullable=True)
    customer_name = db.Column(db.String(200))
    contact_person = db.Column(db.String(120))
    mobile = db.Column(db.String(30))
    email = db.Column(db.String(120))

    requirement_date = db.Column(db.Date, default=date.today)
    expected_delivery_date = db.Column(db.Date)
    priority = db.Column(db.String(20), default="medium")
    status = db.Column(db.String(30), default="open")

    notes = db.Column(db.Text)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = db.relationship("Customer")
    items = db.relationship("RequirementItem", backref="requirement",
                            cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "requirement_number": self.requirement_number,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else self.customer_name,
            "contact_person": self.contact_person,
            "mobile": self.mobile,
            "email": self.email,
            "requirement_date": self.requirement_date.isoformat() if self.requirement_date else None,
            "expected_delivery_date": self.expected_delivery_date.isoformat() if self.expected_delivery_date else None,
            "priority": self.priority,
            "status": self.status,
            "notes": self.notes,
            "items": [i.to_dict() for i in self.items],
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class RequirementItem(db.Model):
    __tablename__ = "requirement_items"

    id = db.Column(db.Integer, primary_key=True)
    requirement_id = db.Column(db.Integer, db.ForeignKey("requirements.id"), nullable=False)
    product_id = db.Column(db.Integer, db.ForeignKey("products.id"), nullable=True)
    product_name = db.Column(db.String(200))
    quantity = db.Column(db.Integer, nullable=False, default=1)
    unit = db.Column(db.String(30), default="pcs")
    expected_price = db.Column(db.Numeric(12, 2), default=0)
    remarks = db.Column(db.Text)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else self.product_name,
            "quantity": self.quantity,
            "unit": self.unit,
            "expected_price": float(self.expected_price or 0),
            "remarks": self.remarks,
        }


# ---------------------------------------------------------------------------
# QUOTATION
# ---------------------------------------------------------------------------
class Quotation(db.Model):
    __tablename__ = "quotations"

    id = db.Column(db.Integer, primary_key=True)
    number = db.Column(db.String(50), unique=True, nullable=False, index=True)
    customer_id = db.Column(
        db.Integer,
        db.ForeignKey("customers.id", ondelete="SET NULL"),
        nullable=True,
    )
    customer_name = db.Column(db.String(200))
    customer_phone = db.Column(db.String(30))
    customer_address = db.Column(db.Text)

    quotation_date = db.Column(db.Date, default=date.today)
    valid_until = db.Column(db.Date)

    subtotal = db.Column(db.Numeric(12, 2), default=0)
    gst_amount = db.Column(db.Numeric(12, 2), default=0)
    discount = db.Column(db.Numeric(12, 2), default=0)
    additional_charges = db.Column(db.Numeric(12, 2), default=0)
    total = db.Column(db.Numeric(12, 2), default=0)

    sales_person = db.Column(db.String(120))
    approved_by = db.Column(db.String(120))
    file_path = db.Column(db.String(255))

    notes = db.Column(db.Text)
    status = db.Column(db.String(20), default="draft")
    created_by = db.Column(db.Integer, db.ForeignKey("users.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = db.relationship("Customer")
    items = db.relationship(
        "QuotationItem",
        backref="quotation",
        cascade="all, delete-orphan",
        lazy="joined",
    )

    def to_dict(self):
        fp = self.file_path
        return {
            "id": self.id,
            "number": self.number,
            "customer_id": self.customer_id,
            "customer_name": self.customer.name if self.customer else self.customer_name,
            "customer_phone": self.customer_phone,
            "customer_address": self.customer_address,
            "quotation_date": self.quotation_date.isoformat() if self.quotation_date else None,
            "valid_until": self.valid_until.isoformat() if self.valid_until else None,
            "subtotal": float(self.subtotal or 0),
            "gst_amount": float(self.gst_amount or 0),
            "discount": float(self.discount or 0),
            "additional_charges": float(self.additional_charges or 0),
            "total": float(self.total or 0),
            "sales_person": self.sales_person,
            "approved_by": self.approved_by,
            "has_file": bool(fp),
            "file_name": (fp.split("_", 1)[1] if fp and "_" in fp else fp),
            "notes": self.notes,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "items": [i.to_dict() for i in self.items],
        }


class QuotationItem(db.Model):
    __tablename__ = "quotation_items"

    id = db.Column(db.Integer, primary_key=True)
    quotation_id = db.Column(
        db.Integer, db.ForeignKey("quotations.id"), nullable=False
    )
    product_id = db.Column(
        db.Integer,
        db.ForeignKey("products.id", ondelete="SET NULL"),
        nullable=True,
    )
    product_name = db.Column(db.String(200))
    specification = db.Column(db.Text)
    category = db.Column(db.String(120))
    quantity = db.Column(db.Integer, default=1)
    unit_price = db.Column(db.Numeric(12, 2), default=0)
    discount_pct = db.Column(db.Numeric(5, 2), default=0)
    purchase_price = db.Column(db.Numeric(12, 2), default=0)
    gst_rate = db.Column(db.Numeric(5, 2), default=0)
    line_total = db.Column(db.Numeric(12, 2), default=0)

    product = db.relationship("Product")

    def to_dict(self):
        return {
            "id": self.id,
            "product_id": self.product_id,
            "product_name": self.product.name if self.product else self.product_name,
            "specification": self.specification,
            "category": self.category,
            "quantity": self.quantity,
            "unit_price": float(self.unit_price or 0),
            "discount_pct": float(self.discount_pct or 0),
            "purchase_price": float(self.purchase_price or 0),
            "gst_rate": float(self.gst_rate or 0),
            "line_total": float(self.line_total or 0),
        }