from ..extensions import db
from ..models import LedgerEntry


def add_ledger_entry(ledger_type, party_id, entry_date, description,
                     debit=0, credit=0, reference_type=None,
                     reference_id=None, user_id=None):
    last = (
        LedgerEntry.query
        .filter_by(ledger_type=ledger_type, party_id=party_id)
        .order_by(LedgerEntry.id.desc())
        .first()
    )
    prev_balance = float(last.balance) if last else 0.0
    new_balance = prev_balance + float(debit or 0) - float(credit or 0)

    entry = LedgerEntry(
        ledger_type=ledger_type,
        party_id=party_id,
        entry_date=entry_date,
        description=description,
        debit=debit,
        credit=credit,
        balance=new_balance,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=user_id,
    )
    db.session.add(entry)
    return entry