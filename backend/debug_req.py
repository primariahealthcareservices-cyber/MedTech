from app import create_app
from app.extensions import db
from app.models import Requirement

app = create_app()
with app.app_context():
    try:
        print("Total requirements:", Requirement.query.count())
        last = Requirement.query.order_by(Requirement.id.desc()).first()
        if last:
            print("Last id:", last.id, "/ number:", last.requirement_number)
        else:
            print("No requirements yet")
    except Exception as e:
        import traceback
        traceback.print_exc()