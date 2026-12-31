# backend/app/routes/__init__.py
from flask import Blueprint

# ---- Blueprints exported from this package ----
from .auth import auth_bp
from .invoices import invoices_bp
from .quotation import quotation_bp          # ✅ added — fixes the /api/quotations 404
from .requirements import requirements_bp    # ✅ added — already working, exported for consistency

# Config lives one package up (app/config.py), NOT inside routes/.
# The old line `from .config import Config` caused:
#   ModuleNotFoundError: No module named 'app.routes.config'
from ..config import Config

__all__ = [
    "auth_bp",
    "invoices_bp",
    "quotation_bp",
    "requirements_bp",
    "Config",
]