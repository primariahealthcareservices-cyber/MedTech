import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { inventoryApi, productsApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDateTime, statusBadgeClass } from '../../utils/format';

export default function Inventory() {
  const [movements, setMovements] = useState([]);
  const [alerts, setAlerts] = useState({ low_stock: [], out_of_stock: [] });
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ product_id: '', quantity: '', movement_type: 'adjustment', notes: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [mv, al, pr] = await Promise.all([
        inventoryApi.movements(),
        inventoryApi.alerts(),
        productsApi.list(),
      ]);
      setMovements(mv);
      setAlerts(al);
      setProducts(pr);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleAdjust = async () => {
    setSaving(true); setError('');
    try {
      await inventoryApi.adjust({
        product_id: parseInt(form.product_id, 10),
        quantity: parseInt(form.quantity, 10),
        movement_type: form.movement_type,
        notes: form.notes,
      });
      setShowModal(false);
      setForm({ product_id: '', quantity: '', movement_type: 'adjustment', notes: '' });
      load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const movementColumns = [
    { key: 'created_at', label: 'Date', render: (r) => formatDateTime(r.created_at) },
    { key: 'product_name', label: 'Product' },
    { key: 'movement_type', label: 'Type', render: (r) => <span className={`badge ${statusBadgeClass(r.movement_type)}`}>{r.movement_type}</span> },
    { key: 'quantity', label: 'Qty', render: (r) => <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>{r.quantity > 0 ? '+' : ''}{r.quantity}</span> },
    { key: 'notes', label: 'Notes' },
  ];

  return (
    <>
      <PageHeader
        title="Inventory"
        actions={<button className="btn-primary" onClick={() => { setShowModal(true); setError(''); }}>+ Stock Adjustment</button>}
      />

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Low Stock Items</div>
          <div className="stat-value warning">{alerts.low_stock.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Out of Stock</div>
          <div className="stat-value danger">{alerts.out_of_stock.length}</div>
        </div>
      </div>

      <div className="card mb-16">
        <h3 style={{ marginBottom: 12 }}>Low Stock Products</h3>
        <table>
          <thead><tr><th>Code</th><th>Product</th><th>Stock</th><th>Threshold</th></tr></thead>
          <tbody>
            {alerts.low_stock.map((p) => (
              <tr key={p.id}>
                <td>{p.code}</td><td>{p.name}</td>
                <td className="text-danger">{p.current_stock}</td>
                <td>{p.low_stock_threshold}</td>
              </tr>
            ))}
            {alerts.low_stock.length === 0 && <tr><td colSpan="4" className="empty">No low stock items</td></tr>}
          </tbody>
        </table>
      </div>

      <h3 style={{ marginBottom: 12 }}>Recent Stock Movements</h3>
      <Table columns={movementColumns} rows={movements} loading={loading} emptyText="No movements yet" />

      <Modal
        isOpen={showModal}
        title="Stock Adjustment"
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleAdjust} disabled={saving}>{saving ? 'Saving…' : 'Apply'}</button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-group"><label>Product *</label>
          <select value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
            <option value="">— Select —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name} (stock: {p.current_stock})</option>)}
          </select>
        </div>
        <div className="form-group"><label>Quantity (positive to add, negative to remove) *</label>
          <input type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
        </div>
        <div className="form-group"><label>Movement Type</label>
          <select value={form.movement_type} onChange={(e) => setForm({ ...form, movement_type: e.target.value })}>
            <option value="adjustment">Adjustment</option>
            <option value="return">Return</option>
          </select>
        </div>
        <div className="form-group"><label>Notes</label>
          <textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </Modal>
    </>
  );
}