import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { customersApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';

const emptyForm = { name: '', organization: '', contact_person: '', mobile: '', email: '', gstin: '', billing_address: '', opening_balance: '' };

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // ✅ FIX: Safely extract the array from whatever the API returns
  const load = async () => {
    setLoading(true);
    try {
      const res = await customersApi.list();
      
      // If it's already an array, use it.
      if (Array.isArray(res)) {
        setRows(res);
      } 
      // If it's wrapped in { data: [...] }
      else if (res && Array.isArray(res.data)) {
        setRows(res.data);
      } 
      // Fallback
      else {
        setRows([]);
      }
    } catch (err) {
      console.error("Failed to load customers:", err);
      setRows([]); // Prevent crash on API error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setShowModal(true); };
  const openEdit = (row) => { setEditing(row); setForm({ ...row, opening_balance: row.opening_balance ?? '' }); setError(''); setShowModal(true); };

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      if (editing) await customersApi.update(editing.id, form);
      else await customersApi.create(form);
      setShowModal(false); load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Deactivate "${row.name}"?`)) return;
    try { await customersApi.remove(row.id); load(); }
    catch (err) { alert(getErrorMessage(err)); }
  };

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'organization', label: 'Organization' },
    { key: 'contact_person', label: 'Contact' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'email', label: 'Email' },
    { key: 'actions', label: '', width: 160,
      render: (r) => (
        <div className="flex gap-8">
          <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
          <button className="btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
        </div>
      ) },
  ];

  return (
    <>
      <PageHeader title="Customers" actions={<button className="btn-primary" onClick={openCreate}>+ Add Customer</button>} />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No customers" />
      <Modal
        isOpen={showModal}
        title={editing ? `Edit: ${editing.name}` : 'Add Customer'}
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-grid">
          <div className="form-group"><label>Name *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="form-group"><label>Organization</label>
            <input value={form.organization} onChange={(e) => setForm({ ...form, organization: e.target.value })} /></div>
          <div className="form-group"><label>Contact Person</label>
            <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
          <div className="form-group"><label>Mobile</label>
            <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
          <div className="form-group"><label>Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="form-group"><label>GSTIN</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></div>
          <div className="form-group full"><label>Billing Address</label>
            <textarea rows="2" value={form.billing_address} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} /></div>
        </div>
      </Modal>
    </>
  );
}