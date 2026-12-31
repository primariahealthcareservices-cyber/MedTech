from decimal import Decimal, InvalidOperation
from ..extensions import db
from ..models import Invoice
from ..utils.helpers import generate_number


def _to_decimal(value, default="0"):
    """Convert str/None/int/float/Decimal to Decimal safely."""
    if value is None or value == "":
        return Decimal(default)
    if isinstance(value, Decimal):
        return value
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return Decimal(default)


def create_invoice_from_sale(
    sale,
    user_id,
    paid_amount=0,
    payment_mode=None,
    due_date=None,
    notes=None,
):
    paid_dec = _to_decimal(paid_amount, "0")
    total_dec = _to_decimal(sale.total_amount, "0")

    if paid_dec < Decimal("0"):
        paid_dec = Decimal("0")

    if total_dec > Decimal("0") and paid_dec >= total_dec:
        payment_status = "paid"
    elif paid_dec > Decimal("0"):
        payment_status = "partial"
    else:
        payment_status = "pending"

    inv = Invoice(
        invoice_number=generate_number("INV", Invoice, "invoice_number"),
        invoice_type="sale",
        sale_id=sale.id,
        customer_id=sale.customer_id,
        invoice_date=sale.sale_date,
        due_date=due_date,
        subtotal=sale.subtotal,
        gst_amount=sale.gst_amount,
        discount=sale.discount,
        total_amount=sale.total_amount,
        paid_amount=paid_dec,
        payment_mode=payment_mode,
        notes=notes,
        created_by=user_id,
        pdf_path=None,
    )
    inv.payment_status = payment_status

    db.session.add(inv)
    db.session.flush()
    return inv