import io
from reportlab.pdfgen import canvas
def generate_invoice_pdf(invoice_data):
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer)
    c.drawString(50, 800, f"Invoice: {invoice_data.get('invoice_number', '')}")
    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer
