import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { productsApi, manufacturersApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency } from '../../utils/format';

const emptyForm = {
  name: '', code: '', category: '', brand: '', description: '', specifications: '',
  purchase_price: '', selling_price: '', gst_rate: '', opening_stock: '', low_stock_threshold: '10',
  manufacturer_id: '',
};

export default function Products() {
  const [rows, setRows] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [p, m] = await Promise.all([
        productsApi.list(search ? { search } : {}),
        manufacturersApi.list().catch(() => []),
      ]);
      setRows(p);
      setManufacturers(m);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setShowModal(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name || '',
      code: row.code || '',
      category: row.category || '',
      brand: row.brand || '',
      description: row.description || '',
      specifications: row.specifications || '',
      purchase_price: row.purchase_price ?? '',
      selling_price: row.selling_price ?? '',
      gst_rate: row.gst_rate ?? '',
      opening_stock: row.opening_stock ?? '',
      low_stock_threshold: row.low_stock_threshold ?? '10',
      manufacturer_id: row.manufacturer_id || '',
    });
    setError('');
    setShowModal(true);
  };
  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const payload = { ...form };
      if (editing) delete payload.opening_stock;
      if (!payload.manufacturer_id) delete payload.manufacturer_id;

      const numFields = ['purchase_price', 'selling_price', 'gst_rate', 'opening_stock', 'low_stock_threshold'];
      numFields.forEach((k) => {
        if (payload[k] === '' || payload[k] === undefined) delete payload[k];
        else payload[k] = Number(payload[k]);
      });
      if (payload.manufacturer_id) payload.manufacturer_id = Number(payload.manufacturer_id);

      if (editing) await productsApi.update(editing.id, payload);
      else await productsApi.create(payload);
      setShowModal(false);
      load();
    } catch (err) {
      const d = err.response?.data;
      setError(d?.error || (d?.errors ? JSON.stringify(d.errors) : getErrorMessage(err)));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Deactivate product "${row.name}"?`)) return;
    try {
      await productsApi.remove(row.id);
      load();
    } catch (err) {
      alert(getErrorMessage(err));
    }
  };

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Product' },
    { key: 'category', label: 'Category' },
    { key: 'brand', label: 'Brand' },
    { key: 'selling_price', label: 'Price', render: (r) => formatCurrency(r.selling_price) },
    {
      key: 'current_stock', label: 'Stock',
      render: (r) => (
        <span className={r.is_low_stock ? 'text-danger' : ''}>
          {r.current_stock} {r.is_low_stock && '⚠'}
        </span>
      ),
    },
    {
      key: 'actions', label: '', width: 160,
      render: (r) => (
        <div className="flex gap-8">
          <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
          <button className="btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Products"
        actions={
          <>
            <input
              placeholder="Search by name, code, brand…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 280 }}
            />
            <button className="btn-primary" onClick={openCreate}>+ Add Product</button>
          </>
        }
      />

      <Table columns={columns} rows={rows} loading={loading} emptyText="No products found" />

      <Modal
        isOpen={showModal}
        title={editing ? `Edit Product: ${editing.name}` : 'Add Product'}
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </>
        }
        size="lg"
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-grid">
          <div className="form-group"><label>Name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label>Code *</label>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} disabled={!!editing} /></div>
          <div className="form-group"><label>Category</label>
            <input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
          <div className="form-group"><label>Brand</label>
            <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
          <div className="form-group"><label>Purchase Price</label>
            <input type="number" step="0.01" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} /></div>
          <div className="form-group"><label>Selling Price</label>
            <input type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} /></div>
          <div className="form-group"><label>GST Rate (%)</label>
            <input type="number" step="0.01" value={form.gst_rate} onChange={(e) => setForm({ ...form, gst_rate: e.target.value })} /></div>
          <div className="form-group"><label>Low Stock Threshold</label>
            <input type="number" value={form.low_stock_threshold} onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })} /></div>
          {!editing && (
            <div className="form-group"><label>Opening Stock</label>
              <input type="number" value={form.opening_stock} onChange={(e) => setForm({ ...form, opening_stock: e.target.value })} /></div>
          )}
          <div className="form-group"><label>Manufacturer</label>
            <select value={form.manufacturer_id} onChange={(e) => setForm({ ...form, manufacturer_id: e.target.value })}>
              <option value="">— None —</option>
              {manufacturers.map((m) => <option key={m.id} value={m.id}>{m.company_name}</option>)}
            </select></div>
          <div className="form-group full"><label>Description</label>
            <textarea rows="2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="form-group full"><label>Specifications</label>
            <textarea rows="2" value={form.specifications} onChange={(e) => setForm({ ...form, specifications: e.target.value })} /></div>
        </div>
      </Modal>
    </>
  );
}