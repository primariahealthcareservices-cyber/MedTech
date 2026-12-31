# backend/app/__init__.py
import os

from flask import Flask, jsonify

from .config import config_by_name
from .extensions import db, migrate, jwt, cors


def create_app(config_name=None):
    if config_name is None:
        config_name = os.getenv("FLASK_ENV", "development")

    app = Flask(__name__)
    app.url_map.strict_slashes = False
    app.config.from_object(
        config_by_name.get(config_name, config_by_name["development"])
    )

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)

    cors.init_app(
        app,
        resources={
            r"/api/*": {
                "origins": [
                    "http://localhost:5173",
                    "http://127.0.0.1:5173",
                    "http://localhost:5174",
                    "http://127.0.0.1:5174",
                ]
            }
        },
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        supports_credentials=True,
        expose_headers=["Content-Type", "Authorization"],
        max_age=600,
    )

    from . import models  # noqa: F401

    from .routes.auth import auth_bp
    from .routes.users import users_bp
    from .routes.products import products_bp
    from .routes.manufacturers import manufacturers_bp
    from .routes.distributors import distributors_bp
    from .routes.customers import customers_bp
    from .routes.purchases import purchases_bp
    from .routes.dashboard import dashboard_bp
    from .routes.sales import sales_bp
    from .routes.invoices import invoices_bp
    from .routes.inventory import inventory_bp
    from .routes.ledgers import ledgers_bp
    from .routes.reports import reports_bp
    from .routes.requirements import requirements_bp
    from .routes.quotation import quotation_bp
    from .routes.pharmacy import pharmacy_bp          # existing
    from .routes.dental import dental_bp              # ✅ NEW

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(users_bp, url_prefix="/api/users")
    app.register_blueprint(products_bp, url_prefix="/api/products")
    app.register_blueprint(manufacturers_bp, url_prefix="/api/manufacturers")
    app.register_blueprint(distributors_bp, url_prefix="/api/distributors")
    app.register_blueprint(customers_bp, url_prefix="/api/customers")
    app.register_blueprint(purchases_bp, url_prefix="/api/purchases")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")
    app.register_blueprint(sales_bp, url_prefix="/api/sales")
    app.register_blueprint(invoices_bp, url_prefix="/api/invoices")
    app.register_blueprint(inventory_bp, url_prefix="/api/inventory")
    app.register_blueprint(ledgers_bp, url_prefix="/api/ledgers")
    app.register_blueprint(reports_bp, url_prefix="/api/reports")
    app.register_blueprint(pharmacy_bp, url_prefix="/api/pharmacy")
    app.register_blueprint(dental_bp, url_prefix="/api/dental")   # ✅ NEW

    app.register_blueprint(requirements_bp)   # /api/requirements
    app.register_blueprint(quotation_bp)      # /api/quotations

    @app.route("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "medtech-portal"}), 200

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Resource not found"}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({"error": "Internal server error"}), 500

    @jwt.unauthorized_loader
    def missing_token(reason):
        return jsonify({"error": "Authorization required", "detail": reason}), 401

    @jwt.invalid_token_loader
    def invalid_token(reason):
        return jsonify({"error": "Invalid token", "detail": reason}), 401

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return jsonify({"error": "Token expired"}), 401

    return app