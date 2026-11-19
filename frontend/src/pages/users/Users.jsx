import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { usersApi } from '../../api';
import { getErrorMessage } from '../../api/axiosClient';
import { ROLE_LABELS } from '../../utils/constants';

const emptyForm = { name: '', email: '', password: '', role: 'sales' };

export default function Users() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => { setLoading(true); try { setRows(await usersApi.list()); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setError(''); setShowModal(true); };
  const openEdit = (row) => {
    setEditing(row);
    setForm({ name: row.name, email: row.email, password: '', role: row.role });
    setError(''); setShowModal(true);
  };

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      if (editing) {
        const payload = { name: form.name, role: form.role };
        if (form.password) payload.password = form.password;
        await usersApi.update(editing.id, payload);
      } else {
        await usersApi.create(form);
      }
      setShowModal(false); load();
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  const handleDeactivate = async (row) => {
    if (!window.confirm(`Deactivate user "${row.name}"?`)) return;
    try { await usersApi.remove(row.id); load(); }
    catch (err) { alert(getErrorMessage(err)); }
  };

  const columns = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (r) => <span className={`role-chip role-${r.role}`}>{ROLE_LABELS[r.role]}</span> },
    { key: 'is_active', label: 'Status', render: (r) => <span className={`badge ${r.is_active ? 'badge-success' : 'badge-danger'}`}>{r.is_active ? 'Active' : 'Inactive'}</span> },
    { key: 'actions', label: '', width: 200, render: (r) => (
      <div className="flex gap-8">
        <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
        {r.is_active && <button className="btn-danger btn-sm" onClick={() => handleDeactivate(r)}>Deactivate</button>}
      </div>
    ) },
  ];

  return (
    <>
      <PageHeader title="Users" actions={<button className="btn-primary" onClick={openCreate}>+ Add User</button>} />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No users" />

      <Modal
        isOpen={showModal}
        title={editing ? `Edit: ${editing.name}` : 'Add User'}
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-group"><label>Name *</label>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div className="form-group"><label>Email *</label>
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!editing} /></div>
        <div className="form-group"><label>{editing ? 'New Password (leave blank to keep)' : 'Password *'}</label>
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
        <div className="form-group"><label>Role *</label>
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="admin">Admin</option>
            <option value="lead">Lead</option>
            <option value="sales">Sales</option>
          </select>
        </div>
      </Modal>
    </>
  );
}