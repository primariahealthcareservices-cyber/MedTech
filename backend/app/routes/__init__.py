# backend/app/routes/__init__.py
"""
Routes package initializer.

Only blueprint registration belongs here.
Extensions (db, migrate, jwt, cors) and config live in `app/__init__.py`
and must NOT be imported from this package initializer.
"""

from .auth import auth_bp

# Uncomment these as you add the corresponding route files:
# from .users import users_bp
# from .products import products_bp
# from .manufacturers import manufacturers_bp
# from .distributors import distributors_bp
# from .customers import customers_bp
# from .purchases import purchases_bp
# from .sales import sales_bp
# from .invoices import invoices_bp
# from .stock import stock_bp
# from .payments import payments_bp
# from .ledger import ledger_bp
# from .dashboard import dashboard_bp


def register_blueprints(app):
    """Attach every blueprint to the Flask app under /api/*."""
    app.register_blueprint(auth_bp, url_prefix="/api/auth")

    # app.register_blueprint(users_bp, url_prefix="/api/users")
    # app.register_blueprint(products_bp, url_prefix="/api/products")
    # app.register_blueprint(manufacturers_bp, url_prefix="/api/manufacturers")
    # app.register_blueprint(distributors_bp, url_prefix="/api/distributors")
    # app.register_blueprint(customers_bp, url_prefix="/api/customers")
    # app.register_blueprint(purchases_bp, url_prefix="/api/purchases")
    # app.register_blueprint(sales_bp, url_prefix="/api/sales")
    # app.register_blueprint(invoices_bp, url_prefix="/api/invoices")
    # app.register_blueprint(stock_bp, url_prefix="/api/stock")
    # app.register_blueprint(payments_bp, url_prefix="/api/payments")
    # app.register_blueprint(ledger_bp, url_prefix="/api/ledger")
    # app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")