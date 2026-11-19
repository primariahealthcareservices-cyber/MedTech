"""
MedTech Portal — Database Seed Script
Creates 3 role-based users + sample business data.

Usage (from backend/ folder):
    python seed.py

Credentials created:
    admin@medtech.com / admin123   (Admin)
    lead@medtech.com  / lead123    (Lead)
    sales@medtech.com / sales123   (Sales)
"""

from datetime import date, timedelta
from app import create_app
from app.extensions import db
from app.models import (
    User, Manufacturer, Distributor, Customer, Product,
    Purchase, PurchaseItem, Sale, SaleItem, Invoice,
    StockMovement, LedgerEntry, Payment,
)


def upsert_user(name, email, password, role):
    user = User.query.filter_by(email=email).first()
    if user:
        print(f"  ↺ User exists: {email} ({role})")
        return user
    user = User(name=name, email=email, role=role, is_active=True)
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    print(f"  ✓ Created user: {email} / {password} ({role})")
    return user


def seed_users():
    print("\n[1/6] Seeding users (3 roles)...")
    admin = upsert_user("System Admin",  "admin@medtech.com", "admin123", "admin")
    lead  = upsert_user("Product Lead",  "lead@medtech.com",  "lead123",  "lead")
    sales = upsert_user("Sales Executive","sales@medtech.com","sales123", "sales")
    db.session.commit()
    return admin, lead, sales


def seed_manufacturers():
    print("\n[2/6] Seeding manufacturers...")
    if Manufacturer.query.count() > 0:
        print("  ↺ Manufacturers already exist — skipping")
        return Manufacturer.query.all()

    rows = [
        Manufacturer(
            company_name="Medtronic India Pvt Ltd",
            contact_person="Rajesh Kumar",
            mobile="9876543210",
            email="rajesh@medtronic.in",
            address="Plot 12, Electronics City, Bengaluru 560100",
            gstin="29ABCDE1234F1Z5",
            opening_balance=0,
        ),
        Manufacturer(
            company_name="Philips Healthcare",
            contact_person="Anita Sharma",
            mobile="9876543211",
            email="anita@philips.in",
            address="DLF Cyber City, Gurugram 122002",
            gstin="06PHILI5678G2Z3",
            opening_balance=0,
        ),
        Manufacturer(
            company_name="Omron Healthcare",
            contact_person="Vikram Patel",
            mobile="9876543212",
            email="vikram@omron.in",
            address="Andheri East, Mumbai 400069",
            gstin="27OMRON9012H3Z1",
            opening_balance=0,
        ),
    ]
    db.session.add_all(rows)
    db.session.commit()
    print(f"  ✓ Created {len(rows)} manufacturers")
    return rows


def seed_distributors():
    print("\n[3/6] Seeding distributors...")
    if Distributor.query.count() > 0:
        print("  ↺ Distributors already exist — skipping")
        return Distributor.query.all()

    rows = [
        Distributor(
            company_name="HealthSupply Co",
            contact_person="Priya Nair",
            mobile="9876500000",
            email="priya@healthsupply.com",
            address="Sector 18, Noida 201301",
            gstin="09HSUPP3456J1Z8",
            opening_balance=0,
        ),
        Distributor(
            company_name="MediLink Distributors",
            contact_person="Suresh Reddy",
            mobile="9876500001",
            email="suresh@medilink.com",
            address="Banjara Hills, Hyderabad 500034",
            gstin="36MEDLK7890K2Z4",
            opening_balance=0,
        ),
    ]
    db.session.add_all(rows)
    db.session.commit()
    print(f"  ✓ Created {len(rows)} distributors")
    return rows


def seed_customers():
    print("\n[4/6] Seeding customers...")
    if Customer.query.count() > 0:
        print("  ↺ Customers already exist — skipping")
        return Customer.query.all()

    rows = [
        Customer(
            name="Apollo Hospital",
            organization="Apollo Group",
            contact_person="Dr. Suresh Menon",
            mobile="9999911111",
            email="suresh@apollo.com",
            gstin="29APOLL1234F1Z5",
            billing_address="Bannerghatta Road, Bengaluru 560076",
        ),
        Customer(
            name="Fortis Healthcare",
            organization="Fortis Group",
            contact_person="Dr. Ravi Shankar",
            mobile="9999922222",
            email="ravi@fortis.com",
            gstin="07FORTI5678G2Z3",
            billing_address="Sector 62, Noida 201309",
        ),
        Customer(
            name="Manipal Hospital",
            organization="Manipal Group",
            contact_person="Dr. Kavita Rao",
            mobile="9999933333",
            email="kavita@manipal.com",
            gstin="29MANIP9012H3Z1",
            billing_address="Old Airport Road, Bengaluru 560017",
        ),
    ]
    db.session.add_all(rows)
    db.session.commit()
    print(f"  ✓ Created {len(rows)} customers")
    return rows


def seed_products(manufacturers, distributors):
    print("\n[5/6] Seeding products...")
    if Product.query.count() > 0:
        print("  ↺ Products already exist — skipping")
        return Product.query.all()

    medtronic = next((m for m in manufacturers if "Medtronic" in m.company_name), manufacturers[0])
    philips   = next((m for m in manufacturers if "Philips"   in m.company_name), manufacturers[0])
    omron     = next((m for m in manufacturers if "Omron"     in m.company_name), manufacturers[0])
    dist1     = distributors[0]
    dist2     = distributors[1] if len(distributors) > 1 else distributors[0]

    rows = [
        Product(
            name="ECG Monitor 12-Lead",
            code="ECG-001",
            category="Cardiology",
            brand="Medtronic",
            description="12-lead ECG machine with touchscreen display",
            specifications="12 leads, 10.1 inch touchscreen, built-in printer",
            purchase_price=25000,
            selling_price=40000,
            gst_rate=12,
            opening_stock=5,
            current_stock=5,
            low_stock_threshold=3,
            manufacturer_id=medtronic.id,
        ),
        Product(
            name="Pulse Oximeter Pro",
            code="POX-001",
            category="Diagnostics",
            brand="Philips",
            description="Fingertip pulse oximeter with OLED display",
            specifications="SpO2 range 70-100%, pulse rate 30-250 bpm",
            purchase_price=1200,
            selling_price=2200,
            gst_rate=12,
            opening_stock=50,
            current_stock=50,
            low_stock_threshold=10,
            manufacturer_id=philips.id,
            distributor_id=dist1.id,
        ),
        Product(
            name="Digital Thermometer",
            code="THR-001",
            category="Diagnostics",
            brand="Omron",
            description="Fast-read digital thermometer",
            specifications="Measurement in 10s, °C/°F switchable",
            purchase_price=150,
            selling_price=350,
            gst_rate=5,
            opening_stock=100,
            current_stock=100,
            low_stock_threshold=20,
            manufacturer_id=omron.id,
            distributor_id=dist2.id,
        ),
        Product(
            name="Blood Pressure Monitor",
            code="BPM-001",
            category="Cardiology",
            brand="Omron",
            description="Automatic upper-arm BP monitor",
            specifications="Clinically validated, 2-user memory",
            purchase_price=1800,
            selling_price=3200,
            gst_rate=12,
            opening_stock=30,
            current_stock=30,
            low_stock_threshold=8,
            manufacturer_id=omron.id,
        ),
        Product(
            name="Infusion Pump",
            code="INF-001",
            category="Critical Care",
            brand="Medtronic",
            description="Volumetric infusion pump",
            specifications="Flow rate 0.1-1200 ml/h, battery backup",
            purchase_price=18000,
            selling_price=29000,
            gst_rate=12,
            opening_stock=10,
            current_stock=10,
            low_stock_threshold=5,
            manufacturer_id=medtronic.id,
        ),
    ]
    db.session.add_all(rows)
    db.session.commit()
    print(f"  ✓ Created {len(rows)} products")

    # Create opening stock movements for audit trail
    for p in rows:
        db.session.add(StockMovement(
            product_id=p.id,
            movement_type="opening",
            quantity=p.opening_stock,
            reference_type="opening",
            notes=f"Opening stock for {p.code}",
        ))
    db.session.commit()
    return rows


def seed_purchases_sales(users, products, customers, manufacturers, distributors):
    print("\n[6/6] Seeding purchases, sales, invoices...")
    if Purchase.query.count() > 0 or Sale.query.count() > 0:
        print("  ↺ Purchases/Sales already exist — skipping")
        return

    admin = next(u for u in users if u.role == "admin")
    sales_user = next(u for u in users if u.role == "sales")
    medtronic = next((m for m in manufacturers if "Medtronic" in m.company_name), manufacturers[0])
    dist1 = distributors[0]

    # ---------- Purchase 1 (from manufacturer) ----------
    p1_products = [p for p in products if p.manufacturer_id == medtronic.id][:2]
    if p1_products:
        purchase1 = Purchase(
            purchase_number="PUR-SEED-0001",
            supplier_type="manufacturer",
            manufacturer_id=medtronic.id,
            supplier_invoice_no="MED-INV-1001",
            purchase_date=date.today() - timedelta(days=20),
            discount=0,
            paid_amount=50000,
            notes="Seed purchase from Medtronic",
            created_by=admin.id,
        )
        subtotal = 0.0
        gst_total = 0.0
        for prod in p1_products:
            qty = 5
            unit = float(prod.purchase_price)
            rate = float(prod.gst_rate)
            line = qty * unit
            gst = line * rate / 100
            purchase1.items.append(PurchaseItem(
                product_id=prod.id,
                quantity=qty,
                unit_price=unit,
                gst_rate=rate,
                gst_amount=gst,
                line_total=line + gst,
                batch_no=f"BATCH-{prod.code}",
                expiry_date=date.today() + timedelta(days=365),
            ))
            subtotal += line
            gst_total += gst
        purchase1.subtotal = subtotal
        purchase1.gst_amount = gst_total
        purchase1.total_amount = subtotal + gst_total
        purchase1.payment_status = "partial" if 50000 < purchase1.total_amount else "paid"
        db.session.add(purchase1)

    # ---------- Sale 1 ----------
    cust1 = customers[0]
    sale_product = next((p for p in products if "Pulse" in p.name), products[0])
    sale1 = Sale(
        sale_number="SAL-SEED-0001",
        customer_id=cust1.id,
        sale_date=date.today() - timedelta(days=5),
        status="delivered",
        discount=0,
        paid_amount=5000,
        notes="Seed sale to Apollo",
        created_by=sales_user.id,
    )
    qty = 3
    unit = float(sale_product.selling_price)
    rate = float(sale_product.gst_rate)
    line = qty * unit
    gst = line * rate / 100
    sale1.items.append(SaleItem(
        product_id=sale_product.id,
        quantity=qty,
        unit_price=unit,
        gst_rate=rate,
        gst_amount=gst,
        line_total=line + gst,
    ))
    sale1.subtotal = line
    sale1.gst_amount = gst
    sale1.total_amount = line + gst
    sale1.payment_status = "partial"
    db.session.add(sale1)

    # ---------- Sale 2 ----------
    cust2 = customers[1] if len(customers) > 1 else customers[0]
    sale_product2 = next((p for p in products if "Thermometer" in p.name), products[-1])
    sale2 = Sale(
        sale_number="SAL-SEED-0002",
        customer_id=cust2.id,
        sale_date=date.today() - timedelta(days=2),
        status="confirmed",
        discount=0,
        paid_amount=0,
        notes="Seed sale to Fortis",
        created_by=sales_user.id,
    )
    qty = 10
    unit = float(sale_product2.selling_price)
    rate = float(sale_product2.gst_rate)
    line = qty * unit
    gst = line * rate / 100
    sale2.items.append(SaleItem(
        product_id=sale_product2.id,
        quantity=qty,
        unit_price=unit,
        gst_rate=rate,
        gst_amount=gst,
        line_total=line + gst,
    ))
    sale2.subtotal = line
    sale2.gst_amount = gst
    sale2.total_amount = line + gst
    sale2.payment_status = "pending"
    db.session.add(sale2)

    db.session.flush()

    # ---------- Stock movements for sales ----------
    db.session.add(StockMovement(
        product_id=sale_product.id, movement_type="sale", quantity=-3,
        reference_type="sale", reference_id=sale1.id, created_by=sales_user.id,
    ))
    sale_product.current_stock -= 3

    db.session.add(StockMovement(
        product_id=sale_product2.id, movement_type="sale", quantity=-10,
        reference_type="sale", reference_id=sale2.id, created_by=sales_user.id,
    ))
    sale_product2.current_stock -= 10

    # ---------- Invoices ----------
    inv1 = Invoice(
        invoice_number="INV-SEED-0001",
        invoice_type="sale",
        sale_id=sale1.id,
        customer_id=cust1.id,
        invoice_date=sale1.sale_date,
        due_date=sale1.sale_date + timedelta(days=30),
        subtotal=sale1.subtotal,
        gst_amount=sale1.gst_amount,
        discount=0,
        total_amount=sale1.total_amount,
        paid_amount=5000,
        payment_status="partial",
        payment_mode="bank",
        created_by=sales_user.id,
    )
    inv2 = Invoice(
        invoice_number="INV-SEED-0002",
        invoice_type="sale",
        sale_id=sale2.id,
        customer_id=cust2.id,
        invoice_date=sale2.sale_date,
        due_date=sale2.sale_date + timedelta(days=30),
        subtotal=sale2.subtotal,
        gst_amount=sale2.gst_amount,
        discount=0,
        total_amount=sale2.total_amount,
        paid_amount=0,
        payment_status="pending",
        created_by=sales_user.id,
    )
    db.session.add_all([inv1, inv2])

    # ---------- Ledger entries ----------
    db.session.add(LedgerEntry(
        ledger_type="customer", party_id=cust1.id,
        entry_date=sale1.sale_date,
        description=f"Sale {sale1.sale_number}",
        debit=float(sale1.total_amount), credit=0,
        balance=float(sale1.total_amount),
        reference_type="sale", reference_id=sale1.id,
        created_by=sales_user.id,
    ))
    db.session.add(LedgerEntry(
        ledger_type="customer", party_id=cust2.id,
        entry_date=sale2.sale_date,
        description=f"Sale {sale2.sale_number}",
        debit=float(sale2.total_amount), credit=0,
        balance=float(sale2.total_amount),
        reference_type="sale", reference_id=sale2.id,
        created_by=sales_user.id,
    ))
    if p1_products:
        db.session.add(LedgerEntry(
            ledger_type="manufacturer", party_id=medtronic.id,
            entry_date=purchase1.purchase_date,
            description=f"Purchase {purchase1.purchase_number}",
            debit=0, credit=float(purchase1.total_amount),
            balance=-float(purchase1.total_amount),
            reference_type="purchase", reference_id=purchase1.id,
            created_by=admin.id,
        ))

    # ---------- Payment record ----------
    db.session.add(Payment(
        payment_type="customer", party_id=cust1.id, invoice_id=inv1.id,
        amount=5000, payment_mode="bank", payment_date=date.today() - timedelta(days=3),
        reference_no="UPI-SEED-0001", notes="Partial payment from Apollo",
        created_by=sales_user.id,
    ))

    db.session.commit()
    print("  ✓ Created purchases, sales, invoices, ledger entries, payments")


def main():
    app = create_app()
    with app.app_context():
        print("=" * 60)
        print("  MEDTECH PORTAL — SEED DATA")
        print("=" * 60)

        users = seed_users()
        manufacturers = seed_manufacturers()
        distributors = seed_distributors()
        customers = seed_customers()
        products = seed_products(manufacturers, distributors)
        seed_purchases_sales(users, products, customers, manufacturers, distributors)

        print("\n" + "=" * 60)
        print("  ✅ SEED COMPLETE")
        print("=" * 60)
        print("\n  LOGIN CREDENTIALS:")
        print("  ┌─────────────┬──────────────────────┬──────────┐")
        print("  │ Role        │ Email                │ Password │")
        print("  ├─────────────┼──────────────────────┼──────────┤")
        print("  │ Admin       │ admin@medtech.com    │ admin123 │")
        print("  │ Lead        │ lead@medtech.com     │ lead123  │")
        print("  │ Sales       │ sales@medtech.com    │ sales123 │")
        print("  └─────────────┴──────────────────────┴──────────┘")
        print("\n  Next: python run.py   →  http://localhost:5000")
        print()


if __name__ == "__main__":
    main()