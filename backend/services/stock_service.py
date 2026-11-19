from ..extensions import db
from ..models import Product, StockMovement


def add_stock(product_id, quantity, movement_type, reference_type=None,
              reference_id=None, batch_no=None, expiry_date=None,
              notes=None, user_id=None):
    product = Product.query.get(product_id)
    if not product:
        raise ValueError(f"Product {product_id} not found")

    product.current_stock = (product.current_stock or 0) + quantity
    if product.current_stock < 0:
        raise ValueError(f"Insufficient stock for product {product.name}")

    movement = StockMovement(
        product_id=product_id,
        movement_type=movement_type,
        quantity=quantity,
        reference_type=reference_type,
        reference_id=reference_id,
        batch_no=batch_no,
        expiry_date=expiry_date,
        notes=notes,
        created_by=user_id,
    )
    db.session.add(movement)
    db.session.add(product)
    return movement


def check_availability(product_id, quantity):
    product = Product.query.get(product_id)
    if not product:
        return False, "Product not found"
    if product.current_stock < quantity:
        return False, f"Only {product.current_stock} available"
    return True, "Available"