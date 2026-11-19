import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { invoicesApi, downloadInvoicePdf } from '../../api';
import { formatCurrency, formatDate, statusBadgeClass } from '../../utils/format';
import { getErrorMessage } from '../../api/axiosClient';

export default function Invoices() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await invoicesApi.list();
      // ✅ Safely extract array from API response
      if (Array.isArray(res)) setRows(res);
      else if (res && Array.isArray(res.data)) setRows(res.data);
      else if (res && Array.isArray(res.invoices)) setRows(res.invoices);
      else setRows([]);
    } catch (err) {
      console.error("Failed to load invoices", err);
      setError(getErrorMessage(err));
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDownload = async (invoice) => {
    try {
      await downloadInvoicePdf(invoice.id, invoice.invoice_number || invoice.id);
    } catch (err) {
      alert('Failed to download PDF');
    }
  };

  const columns = [
    { key: 'invoice_number', label: 'Invoice No' },
    { key: 'customer_name', label: 'Customer', render: (r) => r.customer_name || 'Walk-in' },
    { key: 'invoice_date', label: 'Date', render: (r) => formatDate(r.invoice_date || r.created_at) },
    { key: 'total_amount', label: 'Amount', render: (r) => formatCurrency(r.total_amount) },
    { key: 'payment_status', label: 'Status', render: (r) => (
      <span className={`badge ${statusBadgeClass(r.payment_status)}`}>
        {r.payment_status || 'Unpaid'}
      </span>
    )},
    { key: 'actions', label: '', width: 200,
      render: (r) => (
        <div className="flex gap-8">
          <button className="btn-secondary btn-sm" onClick={() => setDetail(r)}>View</button>
          <button className="btn-secondary btn-sm" onClick={() => handleDownload(r)}>PDF</button>
        </div>
      ) },
  ];

  return (
    <>
      <PageHeader title="Invoices" />
      {error && <div className="login-error mb-16">{error}</div>}
      <Table columns={columns} rows={rows} loading={loading} emptyText="No invoices found" />

      {/* Detail Modal */}
      <Modal 
        isOpen={!!detail} 
        title={detail ? `Invoice ${detail.invoice_number}` : ''} 
        onClose={() => setDetail(null)}
        size="lg"
      >
        {detail && (
          <>
            <div className="form-grid mb-16">
              <div>
                <p><strong>Customer:</strong> {detail.customer_name || 'Walk-in'}</p>
                <p><strong>Date:</strong> {formatDate(detail.invoice_date || detail.created_at)}</p>
                <p><strong>Status:</strong> <span className={`badge ${statusBadgeClass(detail.payment_status)}`}>{detail.payment_status}</span></p>
              </div>
              <div>
                <p><strong>Total Amount:</strong> {formatCurrency(detail.total_amount)}</p>
                <p><strong>Amount Paid:</strong> {formatCurrency(detail.paid_amount)}</p>
                <p><strong>Balance:</strong> {formatCurrency((detail.total_amount || 0) - (detail.paid_amount || 0))}</p>
              </div>
            </div>
            
            <h3 style={{ margin: '16px 0 12px' }}>Items</h3>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Unit Price</th>
                  <th>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(detail.items || []).map((item) => (
                  <tr key={item.id}>
                    <td>{item.product_name}</td>
                    <td>{item.quantity}</td>
                    <td>{formatCurrency(item.unit_price)}</td>
                    <td>{formatCurrency(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div className="flex justify-end gap-8 mt-16">
              <button className="btn-secondary" onClick={() => setDetail(null)}>Close</button>
              <button className="btn-primary" onClick={() => handleDownload(detail)}>Download PDF</button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}