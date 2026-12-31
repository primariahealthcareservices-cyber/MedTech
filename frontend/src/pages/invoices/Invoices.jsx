import { useEffect, useRef, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import { invoicesApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [uploadingId, setUploadingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const fileInputRef = useRef(null);
  const pendingInvoiceId = useRef(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await invoicesApi.list();
      setInvoices(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
      setInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const triggerUpload = (invoiceId) => {
    pendingInvoiceId.current = invoiceId;
    if (fileInputRef.current) fileInputRef.current.value = '';
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    const invoiceId = pendingInvoiceId.current;
    if (!file || !invoiceId) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please choose a PDF file.');
      return;
    }

    setUploadingId(invoiceId);
    setError('');
    setInfo('');
    try {
      const res = await invoicesApi.uploadPdf(invoiceId, file);
      setInfo(`Saved as: ${res.data.filename}`);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploadingId(null);
      pendingInvoiceId.current = null;
    }
  };

  const handleDownload = async (invoice) => {
    if (!invoice.pdf_path) {
      setError('This invoice has no PDF saved yet. Click Upload PDF first.');
      return;
    }
    setDownloadingId(invoice.id);
    setError('');
    try {
      await invoicesApi.downloadPdf(invoice.id, `Invoice_${invoice.id}.pdf`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDownloadingId(null);
    }
  };

  const columns = [
    { key: 'id', label: 'ID' },
    { key: 'invoice_number', label: 'Invoice #' },
    { key: 'customer_name', label: 'Customer' },
    { key: 'invoice_type', label: 'Type' },
    { key: 'payment_status', label: 'Status' },
    {
      key: 'total_amount',
      label: 'Total',
      render: (r) =>
        r.total_amount != null ? `₹${Number(r.total_amount).toFixed(2)}` : '—',
    },
    {
      key: 'actions',
      label: 'Invoice PDF',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn-primary"
            onClick={() => triggerUpload(r.id)}
            disabled={uploadingId === r.id}
          >
            {uploadingId === r.id
              ? 'Uploading…'
              : r.pdf_path
              ? 'Replace PDF'
              : 'Upload PDF'}
          </button>
          {r.pdf_path && (
            <button
              className="btn-secondary"
              onClick={() => handleDownload(r)}
              disabled={downloadingId === r.id}
            >
              {downloadingId === r.id ? 'Downloading…' : 'Download'}
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Invoices" />

      {error && <div className="login-error">{error}</div>}
      {info && (
        <div
          className="card mb-16"
          style={{ padding: 12, color: '#0a7a3d', background: '#e8f7ee' }}
        >
          {info}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        style={{ display: 'none' }}
        onChange={handleFileSelected}
      />

      <Table
        columns={columns}
        rows={invoices}
        loading={loading}
        emptyText="No invoices yet. Run `python seed_data.py` on the backend."
      />
    </>
  );
}