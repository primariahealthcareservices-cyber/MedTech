from ..extensions import db
from ..models import Invoice
from ..utils.helpers import generate_number

def create_invoice_from_sale(sale, user_id, paid_amount=0, payment_mode=None, due_date=None, notes=None):
    inv = Invoice(
        invoice_number=generate_number("INV", Invoice, "invoice_number"),
        invoice_type="sale", sale_id=sale.id, customer_id=sale.customer_id,
        invoice_date=sale.sale_date, due_date=due_date, subtotal=sale.subtotal,
        gst_amount=sale.gst_amount, discount=sale.discount, total_amount=sale.total_amount,
        paid_amount=paid_amount, payment_mode=payment_mode, notes=notes, created_by=user_id,
    )
    inv.payment_status = "paid" if paid_amount >= float(sale.total_amount or 0) else ("partial" if paid_amount > 0 else "pending")
    db.session.add(inv)
    db.session.flush()
    return inv
