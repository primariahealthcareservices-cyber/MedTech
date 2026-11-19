import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { purchasesApi, productsApi, manufacturersApi, distributorsApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency, formatDate, statusBadgeClass } from '../../utils/format';

const newItem = () => ({ product_id: '', quantity: '', unit_price: '', gst_rate: '', batch_no: '' });

// ✅ Helper to safely extract arrays
const extractArray = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
};

export default function Purchases() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({ supplier_type: 'manufacturer', manufacturer_id: '', distributor_id: '', supplier_invoice_no: '', purchase_date: '', paid_amount: '', notes: '' });
  const [items, setItems] = useState([newItem()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [p, pr, m, d] = await Promise.all([
        purchasesApi.list().catch(() => []), 
        productsApi.list().catch(() => []),
        manufacturersApi.list().catch(() => []), 
        distributorsApi.list().catch(() => []),
      ]);
      
      // ✅ Safely set all arrays
      setRows(extractArray(p)); 
      setProducts(extractArray(pr)); 
      setManufacturers(extractArray(m)); 
      setDistributors(extractArray(d));
    } catch (err) {
      console.error(err);
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { load(); }, []);

  const updateItem = (idx, field, value) => {
    const next = [...items];
    next[idx] = { ...next[idx], [field]: value };
    if (field === 'product_id' && value) {
      const prod = products.find((p) => p.id === parseInt(value, 10));
      if (prod) {
        next[idx].unit_price = prod.purchase_price;
        next[idx].gst_rate = prod.gst_rate;
      }
    }
    setItems(next);
  };

  const addRow = () => setItems([...items, newItem()]);
  const removeRow = (i) => setItems(items.filter((_, idx) => idx !== i));

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      const payload = {
        supplier_type: form.supplier_type,
        supplier_invoice_no: form.supplier_invoice_no || null,
        purchase_date: form.purchase_date || null,
        paid_amount: parseFloat(form.paid_amount) || 0,
        notes: form.notes || null,
        items: items
          .filter((i) => i.product_id && i.quantity && i.unit_price)
          .map((i) => ({
            product_id: parseInt(i.product_id, 10),
            quantity: parseInt(i.quantity, 10),
            unit_price: parseFloat(i.unit_price),
            gst_rate: parseFloat(i.gst_rate) || 0,
            batch_no: i.batch_no || null,
          })),
      };
      if (form.supplier_type === 'manufacturer') payload.manufacturer_id = parseInt(form.manufacturer_id, 10);
      else payload.distributor_id = parseInt(form.distributor_id, 10);

      await purchasesApi.create(payload);
      setShowCreate(false);
      setForm({ supplier_type: 'manufacturer', manufacturer_id: '', distributor_id: '', supplier_invoice_no: '', purchase_date: '', paid_amount: '', notes: '' });
      setItems([newItem()]);
      load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const columns = [
    { key: 'purchase_number', label: 'Purchase No' },
    { key: 'purchase_date', label: 'Date', render: (r) => formatDate(r.purchase_date) },
    { key: 'total_amount', label: 'Amount', render: (r) => formatCurrency(r.total_amount) },
    { key: 'payment_status', label: 'Payment', render: (r) => <span className={`badge ${statusBadgeClass(r.payment_status)}`}>{r.payment_status}</span> },
    { key: 'actions', label: '', render: (r) => (
      <button className="btn-secondary btn-sm" onClick={() => setDetail(r)}>View</button>
    ) },
  ];

  return (
    <>
      <PageHeader title="Purchases" actions={<button className="btn-primary" onClick={() => { setShowCreate(true); setError(''); }}>+ New Purchase</button>} />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No purchases yet" />

      {/* Create modal */}
      <Modal
        isOpen={showCreate}
        title="New Purchase"
        onClose={() => setShowCreate(false)}
        size="lg"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowCreate(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save Purchase'}</button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-grid">
          <div className="form-group"><label>Supplier Type</label>
            <select value={form.supplier_type} onChange={(e) => setForm({ ...form, supplier_type: e.target.value })}>
              <option value="manufacturer">Manufacturer</option>
              <option value="distributor">Distributor</option>
            </select>
          </div>
          {form.supplier_type === 'manufacturer' ? (
            <div className="form-group"><label>Manufacturer *</label>
              <select value={form.manufacturer_id} onChange={(e) => setForm({ ...form, manufacturer_id: e.target.value })}>
                <option value="">— Select —</option>
                {manufacturers.map((m) => <option key={m.id} value={m.id}>{m.company_name}</option>)}
              </select>
            </div>
          ) : (
            <div className="form-group"><label>Distributor *</label>
              <select value={form.distributor_id} onChange={(e) => setForm({ ...form, distributor_id: e.target.value })}>
                <option value="">— Select —</option>
                {distributors.map((d) => <option key={d.id} value={d.id}>{d.company_name}</option>)}
              </select>
            </div>
          )}
          <div className="form-group"><label>Supplier Invoice No</label>
            <input value={form.supplier_invoice_no} onChange={(e) => setForm({ ...form, supplier_invoice_no: e.target.value })} />
          </div>
          <div className="form-group"><label>Purchase Date</label>
            <input type="date" value={form.purchase_date} onChange={(e) => setForm({ ...form, purchase_date: e.target.value })} />
          </div>
          <div className="form-group"><label>Paid Amount</label>
            <input type="number" step="0.01" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
          </div>
        </div>

        <h3 style={{ margin: '20px 0 12px' }}>Items</h3>
        {items.map((it, idx) => (
          <div key={idx} className="form-grid" style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12 }}>
            <div className="form-group"><label>Product *</label>
              <select value={it.product_id} onChange={(e) => updateItem(idx, 'product_id', e.target.value)}>
                <option value="">— Select —</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Qty *</label>
              <input type="number" value={it.quantity} onChange={(e) => updateItem(idx, 'quantity', e.target.value)} />
            </div>
            <div className="form-group"><label>Unit Price *</label>
              <input type="number" step="0.01" value={it.unit_price} onChange={(e) => updateItem(idx, 'unit_price', e.target.value)} />
            </div>
            <div className="form-group"><label>GST %</label>
              <input type="number" step="0.01" value={it.gst_rate} onChange={(e) => updateItem(idx, 'gst_rate', e.target.value)} />
            </div>
            <div className="form-group"><label>Batch No</label>
              <input value={it.batch_no} onChange={(e) => updateItem(idx, 'batch_no', e.target.value)} />
            </div>
            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="btn-danger btn-sm" onClick={() => removeRow(idx)}>Remove</button>
            </div>
          </div>
        ))}
        <button className="btn-secondary btn-sm mt-16" onClick={addRow}>+ Add Item</button>

        <div className="form-group mt-16"><label>Notes</label>
          <textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Modal>

      {/* Detail modal */}
      <Modal isOpen={!!detail} title={detail ? `Purchase ${detail.purchase_number}` : ''} onClose={() => setDetail(null)} size="lg">
        {detail && (
          <>
            <p><strong>Date:</strong> {formatDate(detail.purchase_date)}</p>
            <p><strong>Payment Status:</strong> <span className={`badge ${statusBadgeClass(detail.payment_status)}`}>{detail.payment_status}</span></p>
            <p><strong>Total:</strong> {formatCurrency(detail.total_amount)}</p>
            <p><strong>Paid:</strong> {formatCurrency(detail.paid_amount)}</p>
            <h3 style={{ margin: '16px 0 12px' }}>Items</h3>
            <table>
              <thead><tr><th>Product</th><th>Qty</th><th>Unit Price</th><th>GST</th><th>Line Total</th></tr></thead>
              <tbody>
                {detail.items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.product_name}</td><td>{i.quantity}</td>
                    <td>{formatCurrency(i.unit_price)}</td>
                    <td>{formatCurrency(i.gst_amount)}</td>
                    <td>{formatCurrency(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Modal>
    </>
  );
}