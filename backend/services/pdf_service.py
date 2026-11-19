import io
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


def generate_invoice_pdf(invoice_data):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    y = height - 50
    c.setFont("Helvetica-Bold", 16)
    c.drawString(50, y, f"Invoice: {invoice_data.get('invoice_number', '')}")
    y -= 30
    c.setFont("Helvetica", 11)
    c.drawString(50, y, f"Customer: {invoice_data.get('customer_name', '')}")
    y -= 18
    c.drawString(50, y, f"Date: {invoice_data.get('invoice_date', '')}")
    y -= 18
    c.drawString(50, y, f"Subtotal: {invoice_data.get('subtotal', 0)}")
    y -= 18
    c.drawString(50, y, f"GST: {invoice_data.get('gst_amount', 0)}")
    y -= 18
    c.drawString(50, y, f"Discount: {invoice_data.get('discount', 0)}")
    y -= 18
    c.setFont("Helvetica-Bold", 12)
    c.drawString(50, y, f"Total: {invoice_data.get('total_amount', 0)}")
    y -= 18
    c.setFont("Helvetica", 11)
    c.drawString(50, y, f"Paid: {invoice_data.get('paid_amount', 0)}")
    y -= 18
    c.drawString(50, y, f"Status: {invoice_data.get('payment_status', '')}")

    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer