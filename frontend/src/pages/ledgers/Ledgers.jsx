// frontend/src/pages/ledgers/Ledgers.jsx
import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import axiosClient, { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency, formatDate } from '../../utils/format';

const TYPES = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'distributor', label: 'Distributor' },
];

const STATUS_COLORS = { paid: '#059669', partial: '#d97706', unpaid: '#dc2626' };

const emptyData = { suppliers: [], history: [] };

export default function Ledgers() {
  const [type, setType] = useState('manufacturer');
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // Payment form
  const [paying, setPaying] = useState(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('cash');
  const [reference, setReference] = useState('');
  const [saving, setSaving] = useState(false);
  const [payError, setPayError] = useState('');

  const label = TYPES.find((t) => t.value === type).label;

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axiosClient.get(`/ledgers/suppliers/${type}`);
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) {
          setData(emptyData);
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [type, reload]);

  const changeType = (value) => {
    if (value === type) return;
    setPaying(null);
    setData(emptyData);
    setLoading(true);
    setType(value);
  };

  const openPayment = (supplier) => {
    setPaying(supplier);
    setAmount(String(supplier.balance));
    setMode('cash');
    setReference('');
    setPayError('');
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    const value = Number(amount);
    if (!(value > 0) || value > paying.balance) {
      setPayError(`Enter an amount up to ${formatCurrency(paying.balance)}`);
      return;
    }
    setSaving(true);
    setPayError('');
    try {
      await axiosClient.post(`/ledgers/suppliers/${type}/${paying.id}/payments`, {
        amount: value,
        mode,
        reference,
      });
      setPaying(null);
      setReload((n) => n + 1);
    } catch (err) {
      setPayError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="Ledgers" />

      <div className="btn-group mb-16">
        {TYPES.map((t) => (
          <button
            key={t.value}
            type="button"
            className={type === t.value ? 'btn-primary' : 'btn-secondary'}
            onClick={() => changeType(t.value)}
            disabled={saving}
          >
            {t.label} Payments
          </button>
        ))}
      </div>

      {error && <div className="alert-error mb-16">{error}</div>}

      {paying && (
        <form className="card mb-16" onSubmit={submitPayment}>
          <h3>Pay {paying.name}</h3>
          <p>Balance: {formatCurrency(paying.balance)}</p>
          {payError && <div className="alert-error mb-16">{payError}</div>}
          <div className="form-row">
            <label>Amount:</label>
            <input
              type="number"
              min="0.01"
              max={paying.balance}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Mode:</label>
            <select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="upi">UPI</option>
              <option value="cheque">Cheque</option>
            </select>
          </div>
          <div className="form-row">
            <label>Reference:</label>
            <input
              type="text"
              maxLength={100}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
          <div className="btn-group">
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Record Payment'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setPaying(null)}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card mb-16">
        <h3>Outstanding by {label}</h3>
        {loading ? (
          <p>Loading…</p>
        ) : data.suppliers.length === 0 ? (
          <p>No purchases found.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{label}</th>
                <th>Phone</th>
                <th>Products</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Balance</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.suppliers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.phone || '—'}</td>
                  <td>{s.products}</td>
                  <td>{formatCurrency(s.total)}</td>
                  <td style={{ color: STATUS_COLORS.paid }}>{formatCurrency(s.paid)}</td>
                  <td style={{ color: s.balance > 0 ? STATUS_COLORS.unpaid : undefined }}>
                    {formatCurrency(s.balance)}
                  </td>
                  <td style={{ color: STATUS_COLORS[s.status] }}>{s.status}</td>
                  <td>
                    {s.balance > 0 && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => openPayment(s)}
                        disabled={saving}
                      >
                        Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>Payment History</h3>
        {loading ? (
          <p>Loading…</p>
        ) : data.history.length === 0 ? (
          <p>No payments yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>{label}</th>
                <th>Mode</th>
                <th>Amount</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id}>
                  <td>{formatDate(h.date)}</td>
                  <td>{h.name}</td>
                  <td>{h.mode || '—'}</td>
                  <td>{formatCurrency(h.amount)}</td>
                  <td>{h.reference || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}