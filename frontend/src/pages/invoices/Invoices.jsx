import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { invoicesApi, recordInvoicePayment, downloadInvoicePdf } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency, formatDate, statusBadgeClass } from '../../utils/format';
import { PAYMENT_MODES } from '../../utils/constants';

export default function Invoices() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_mode: 'cash' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try { setRows(await invoicesApi.list()); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handlePay = async () => {
    setSaving(true); setError('');
    try {
      await recordInvoicePayment(payModal.id, {
        amount: parseFloat(payForm.amount),
        payment_mode: payForm.payment_mode,
      });
      setPayModal(null);
      setPayForm({ amount: '', payment_mode: 'cash' });
      load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handlePdf = async (inv) => {
    try { await downloadInvoicePdf(inv.id, inv.invoice_number); }
    catch (err) { alert(getErrorMessage(err)); }
  };

  const columns = [
    { key: 'invoice_number', label: 'Invoice No' },
    { key: 'customer_name', label: 'Customer' },
    { key: 'invoice_date', label: 'Date', render: (r) => formatDate(r.invoice_date) },
    { key: 'total_amount', label: 'Total', render: (r) => formatCurrency(r.total_amount) },
    { key: 'paid_amount', label: 'Paid', render: (r) => formatCurrency(r.paid_amount) },
    { key: 'payment_status', label: 'Status', render: (r) => <span className={`badge ${statusBadgeClass(r.payment_status)}`}>{r.payment_status}</span> },
    { key: 'actions', label: '', width: 220, render: (r) => (
      <div className="flex gap-8">
        <button className="btn-secondary btn-sm" onClick={() => handlePdf(r)}>PDF</button>
        {r.payment_status !== 'paid' && (
          <button className="btn-primary btn-sm" onClick={() => { setPayModal(r); setPayForm({ amount: '', payment_mode: 'cash' }); setError(''); }}>Pay</button>
        )}
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Invoices" />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No invoices yet" />

      <Modal
        isOpen={!!payModal} title={payModal ? `Record Payment — ${payModal.invoice_number}` : ''}
        onClose={() => setPayModal(null)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPayModal(null)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handlePay} disabled={saving}>{saving ? 'Saving…' : 'Record'}</button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        {payModal && (
          <p className="text-muted mb-16">
            Total: <strong>{formatCurrency(payModal.total_amount)}</strong> · Paid: <strong>{formatCurrency(payModal.paid_amount)}</strong>
          </p>
        )}
        <div className="form-group"><label>Amount *</label>
          <input type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
        </div>
        <div className="form-group"><label>Payment Mode</label>
          <select value={payForm.payment_mode} onChange={(e) => setPayForm({ ...payForm, payment_mode: e.target.value })}>
            {PAYMENT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      </Modal>
    </>
  );
}