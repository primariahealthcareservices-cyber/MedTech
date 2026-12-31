from app import create_app
from app.models import Quotation, Customer, Product, Requirement

app = create_app()
with app.app_context():
    for model in (Customer, Product, Requirement, Quotation):
        try:
            rows = model.query.all()
            for r in rows:
                r.to_dict()
            print(model.__name__, "OK", len(rows))
        except Exception as e:
            print(model.__name__, "FAILED:", e)
            model.query.session.rollback()