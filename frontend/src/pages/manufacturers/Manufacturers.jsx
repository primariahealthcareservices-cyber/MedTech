import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { manufacturersApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';

const emptyForm = { company_name: '', contact_person: '', mobile: '', email: '', address: '', gstin: '', opening_balance: '' };

export default function Manufacturers() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => { setLoading(true); try { setRows(await manufacturersApi.list()); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setShowModal(true); };
  const openEdit = (row) => {
    setEditing(row);
    setForm({ ...row, opening_balance: row.opening_balance ?? '' });
    setError('');
    setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      if (editing) await manufacturersApi.update(editing.id, form);
      else await manufacturersApi.create(form);
      setShowModal(false); load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Deactivate "${row.company_name}"?`)) return;
    try { await manufacturersApi.remove(row.id); load(); }
    catch (err) { alert(getErrorMessage(err)); }
  };

  const columns = [
    { key: 'company_name', label: 'Company' },
    { key: 'contact_person', label: 'Contact' },
    { key: 'mobile', label: 'Mobile' },
    { key: 'email', label: 'Email' },
    { key: 'gstin', label: 'GSTIN' },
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
      <PageHeader title="Manufacturers" actions={<button className="btn-primary" onClick={openCreate}>+ Add Manufacturer</button>} />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No manufacturers" />

      <Modal
        isOpen={showModal}
        title={editing ? `Edit: ${editing.company_name}` : 'Add Manufacturer'}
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
          <div className="form-group full"><label>Company Name *</label>
            <input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} /></div>
          <div className="form-group"><label>Contact Person</label>
            <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
          <div className="form-group"><label>Mobile</label>
            <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></div>
          <div className="form-group"><label>Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="form-group"><label>GSTIN</label>
            <input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} /></div>
          <div className="form-group full"><label>Address</label>
            <textarea rows="2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        </div>
      </Modal>
    </>
  );
}