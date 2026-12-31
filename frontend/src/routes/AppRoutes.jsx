// frontend/src/routes/AppRoutes.jsx
import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import MainLayout from '../components/layout/MainLayout';
import axiosClient, { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';

import Login from '../pages/auth/Login';
import Dashboard from '../pages/dashboard/Dashboard';
import Products from '../pages/products/Products';
import Inventory from '../pages/inventory/Inventory';
import Manufacturers from '../pages/manufacturers/Manufacturers';
import Distributors from '../pages/distributors/Distributors';
import Customers from '../pages/customers/Customers';
import Purchases from '../pages/purchases/Purchases';
import Sales from '../pages/sales/Sales';
import Reports from '../pages/reports/Reports';
import Users from '../pages/users/Users';
import RequirementsList from '../pages/sales/RequirementsList';
import RequirementForm from '../pages/sales/RequirementForm';
import Ledgers from '../pages/ledgers/Ledgers';
import QuotationInvoice from '../pages/invoices/QuotationInvoice';

// ✅ FIXED: pages is a sibling of routes, so ../pages not ./pages
import Pharmacy from '../pages/Pharmacy';
import Dental from '../pages/Dental';

function listFrom(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

const emptyRow = () => ({
  product_id: '',
  custom_name: '',
  specification: '',
  category: '',
  quantity: 1,
  unit_price: 0,
  discount_pct: 0,
});

const lineTotal = (it) => {
  const qty = Number(it.quantity || 0);
  const unit = Number(it.unit_price || 0);
  const pct = Math.min(100, Math.max(0, Number(it.discount_pct || 0)));
  return Math.max(0, qty * unit * (1 - pct / 100));
};

/* ============================================================
   Quotation Page Component — UNCHANGED
   ============================================================ */
function Quotation() {
  const { user } = useAuth();

  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [approvers, setApprovers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [customerKey, setCustomerKey] = useState('');
  const [requirementId, setRequirementId] = useState('');
  const [items, setItems] = useState([emptyRow()]);
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [approvedBy, setApprovedBy] = useState('');
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [notes, setNotes] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'saved' ? 'saved' : 'create';
  const setActiveTab = (tab) =>
    setSearchParams(tab === 'saved' ? { tab } : {}, { replace: true });

  const [saved, setSaved] = useState([]);
  const [saving, setSaving] = useState(false);

  const selected = customers.find((c) => c.key === customerKey) || null;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const results = await Promise.allSettled([
        axiosClient.get('/quotations/customers'),
        axiosClient.get('/quotations/products'),
        axiosClient.get('/quotations'),
        axiosClient.get('/quotations/approvers'),
      ]);
      if (cancelled) return;

      const [cRes, pRes, qRes, aRes] = results;
      const errors = [];

      if (cRes.status === 'fulfilled') {
        setCustomers(listFrom(cRes.value.data, 'customers'));
      } else {
        errors.push('Customers: ' + getErrorMessage(cRes.reason));
      }
      if (pRes.status === 'fulfilled') {
        setProducts(listFrom(pRes.value.data, 'products'));
      } else {
        errors.push('Products: ' + getErrorMessage(pRes.reason));
      }
      if (qRes.status === 'fulfilled') {
        setSaved(listFrom(qRes.value.data, 'quotations'));
      } else {
        errors.push('Saved quotations: ' + getErrorMessage(qRes.reason));
      }
      if (aRes.status === 'fulfilled') {
        const list = listFrom(aRes.value.data, 'approvers');
        setApprovers(list);
        if (list.length) setApprovedBy(list[0].name);
      }

      if (errors.length) setError(errors.join(' | '));
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshQuotations = async () => {
    try {
      const res = await axiosClient.get('/quotations');
      setSaved(listFrom(res.data, 'quotations'));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const addItem = () => setItems((prev) => [...prev, emptyRow()]);
  const removeItem = (idx) => setItems((prev) => prev.filter((_, i) => i !== idx));
  const updateItem = (idx, field, value) =>
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it))
    );

  const onProductChange = (idx, productId) => {
    const prod = products.find((p) => String(p.id) === String(productId));
    setItems((prev) =>
      prev.map((it, i) =>
        i === idx
          ? {
              ...it,
              product_id: productId,
              custom_name: '',
              specification: prod?.specifications || '',
              category: prod?.category || '',
              unit_price: Number(prod?.selling_price ?? 0),
            }
          : it
      )
    );
  };

  const applyRequirement = (req) => {
    const rows = (req.items || []).map((ri) => {
      const prod = ri.product_id
        ? products.find((p) => String(p.id) === String(ri.product_id))
        : null;
      const expected = Number(ri.expected_price || 0);

      let unit = expected;
      let disc = 0;
      if (prod) {
        unit = Number(prod.selling_price || 0);
        if (unit > 0 && expected > 0 && expected < unit) {
          disc = Math.round((1 - expected / unit) * 10000) / 100;
        }
        if (unit === 0) unit = expected;
      }

      return {
        product_id: prod ? String(prod.id) : '',
        custom_name: prod ? '' : ri.product_name || '',
        specification: prod?.specifications || '',
        category: prod?.category || '',
        quantity: Number(ri.quantity || 1),
        unit_price: unit,
        discount_pct: disc,
      };
    });
    setItems(rows.length ? rows : [emptyRow()]);
    setNotes(`Ref: ${req.requirement_number}`);
  };

  const onCustomerChange = (key) => {
    setCustomerKey(key);
    const c = customers.find((x) => x.key === key);
    const reqs = c?.requirements || [];
    if (reqs.length) {
      setRequirementId(String(reqs[0].id));
      applyRequirement(reqs[0]);
    } else {
      setRequirementId('');
      setItems([emptyRow()]);
      setNotes('');
    }
  };

  const onRequirementChange = (rid) => {
    setRequirementId(rid);
    const req = (selected?.requirements || []).find(
      (r) => String(r.id) === String(rid)
    );
    if (req) applyRequirement(req);
  };

  const subtotal = items.reduce((s, it) => s + lineTotal(it), 0);
  const finalPrice = Math.max(0, subtotal + Number(additionalCharges || 0));

  const resetForm = () => {
    setCustomerKey('');
    setRequirementId('');
    setItems([emptyRow()]);
    setAdditionalCharges(0);
    setNotes('');
    setFile(null);
    setFileKey((k) => k + 1);
  };

  const handleSave = async () => {
    if (!selected) {
      setError('Please select a customer.');
      return;
    }
    const validItems = items.filter(
      (it) => (it.product_id || it.custom_name) && Number(it.quantity) > 0
    );
    if (!validItems.length) {
      setError('Add at least one product.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const data = {
        customer_id: selected.id ? Number(selected.id) : null,
        customer_name: selected.name,
        customer_phone: selected.mobile || null,
        customer_address: selected.billing_address || null,
        sales_person: user?.name || null,
        approved_by: approvedBy || null,
        additional_charges: Number(additionalCharges || 0),
        notes,
        items: validItems.map((it) => ({
          product_id: it.product_id ? Number(it.product_id) : null,
          product_name: it.custom_name || undefined,
          specification: it.specification || undefined,
          category: it.category || undefined,
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          discount_pct: Number(it.discount_pct || 0),
        })),
      };

      const fd = new FormData();
      fd.append('data', JSON.stringify(data));
      if (file) fd.append('file', file);

      await axiosClient.post('/quotations', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      await refreshQuotations();
      resetForm();
      setActiveTab('saved');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this quotation?')) return;
    try {
      await axiosClient.delete(`/quotations/${id}`);
      await refreshQuotations();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDownload = async (q) => {
    try {
      const res = await axiosClient.get(`/quotations/${q.id}/file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = q.file_name || 'quotation-file';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError('Could not download the file.');
    }
  };

  const handlePrint = () => window.print();

  if (loading) {
    return (
      <div className="page">
        <p>Loading…</p>
      </div>
    );
  }

  const selectedReqs = selected?.requirements || [];

  return (
    <div className="page">
      <div className="page-header">
        <h1>Quotations</h1>
        <div className="btn-group">
          <button
            className={activeTab === 'create' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setActiveTab('create')}
          >
            Create
          </button>
          <button
            className={activeTab === 'saved' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setActiveTab('saved')}
          >
            Saved ({saved.length})
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      {activeTab === 'create' && (
        <div className="card">
          <div className="form-row">
            <label>Customer Name:</label>
            <select
              value={customerKey}
              onChange={(e) => onCustomerChange(e.target.value)}
            >
              <option value="">Select customer…</option>
              {customers.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name}
                  {c.mobile ? ` — ${c.mobile}` : ''}
                </option>
              ))}
            </select>
            {customers.length === 0 && (
              <small style={{ color: '#6b7280' }}>
                No customers with requirements yet. Add one under Requirement
                Details.
              </small>
            )}
          </div>

          {selectedReqs.length > 1 && (
            <div className="form-row">
              <label>Requirement:</label>
              <select
                value={requirementId}
                onChange={(e) => onRequirementChange(e.target.value)}
              >
                {selectedReqs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.requirement_number} · {r.requirement_date || '—'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row">
            <label>Sales Person Name:</label>
            <input type="text" value={user?.name || ''} readOnly />
          </div>

          <h3>Products</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Specification</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Discount (%)</th>
                <th>Total Price</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((it, idx) => (
                <tr key={idx}>
                  <td>
                    <select
                      value={it.product_id}
                      onChange={(e) => onProductChange(idx, e.target.value)}
                    >
                      <option value="">
                        {it.custom_name
                          ? `Custom: ${it.custom_name}`
                          : 'Select…'}
                      </option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{it.specification || '—'}</td>
                  <td>{it.category || '—'}</td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      value={it.quantity}
                      onChange={(e) =>
                        updateItem(idx, 'quantity', e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={it.unit_price}
                      onChange={(e) =>
                        updateItem(idx, 'unit_price', e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={it.discount_pct}
                      onChange={(e) =>
                        updateItem(idx, 'discount_pct', e.target.value)
                      }
                    />
                  </td>
                  <td>{lineTotal(it).toFixed(2)}</td>
                  <td>
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => removeItem(idx)}
                      disabled={items.length === 1}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn-secondary btn-sm" onClick={addItem}>
            + Add Item
          </button>

          <h3>Quotation Details</h3>
          <div className="form-row">
            <label>Additional Charges:</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={additionalCharges}
              onChange={(e) => setAdditionalCharges(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Final Price:</label>
            <input type="text" value={finalPrice.toFixed(2)} readOnly />
          </div>
          <div className="form-row">
            <label>Approved By:</label>
            {approvers.length > 0 ? (
              <select
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
              >
                {approvers.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={approvedBy}
                onChange={(e) => setApprovedBy(e.target.value)}
              />
            )}
          </div>
          <div className="form-row">
            <label>Upload Quotation File:</label>
            <input
              key={fileKey}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          <div className="btn-group">
            <button
              className="btn-primary"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving…' : 'Save Quotation'}
            </button>
            <button className="btn-secondary" onClick={handlePrint}>
              Print
            </button>
          </div>
        </div>
      )}

      {activeTab === 'saved' && (
        <div className="card">
          {saved.length === 0 ? (
            <p>No saved quotations yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Sales Person</th>
                  <th>Approved By</th>
                  <th>Final Price</th>
                  <th>File</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {saved.map((q) => (
                  <tr key={q.id}>
                    <td>{q.number}</td>
                    <td>
                      {q.created_at
                        ? new Date(q.created_at).toLocaleDateString()
                        : '—'}
                    </td>
                    <td>{q.customer_name || '—'}</td>
                    <td>{q.sales_person || '—'}</td>
                    <td>{q.approved_by || '—'}</td>
                    <td>{Number(q.total).toFixed(2)}</td>
                    <td>
                      {q.has_file ? (
                        <button
                          className="btn-secondary btn-sm"
                          onClick={() => handleDownload(q)}
                        >
                          Download
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <button
                        className="btn-danger btn-sm"
                        onClick={() => handleDelete(q.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================
   App Routes — FIXED (no duplicate paths)
   Each path is declared ONCE with the union of roles allowed
   to access it. This matches the `roles` arrays in Sidebar.jsx.
   ============================================================ */
export default function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading…</div>;
  }

  return (
    <Routes>
      {/* Public route */}
      <Route
        path="/login"
        element={user ? <Navigate to="/dashboard" replace /> : <Login />}
      />

      {/* Everything else requires auth */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          {/* Default landing */}
          <Route
            path="/"
            element={
              <Navigate
                to={user?.role === 'admin' ? '/products' : '/dashboard'}
                replace
              />
            }
          />
          <Route path="/dashboard" element={<Dashboard />} />

          {/* ---------- ADMIN only ---------- */}
          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/users" element={<Users />} />
          </Route>

          {/* ---------- ADMIN + LEAD ---------- */}
          <Route element={<ProtectedRoute allowedRoles={['admin', 'lead']} />}>
            <Route path="/products" element={<Products />} />
            <Route path="/pharmacy" element={<Pharmacy />} />
            <Route path="/dental" element={<Dental />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/manufacturers" element={<Manufacturers />} />
            <Route path="/distributors" element={<Distributors />} />
            <Route path="/purchases" element={<Purchases />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/ledger" element={<Ledgers />} />
          </Route>

          {/* ---------- LEAD + SALES (shared) ---------- */}
          <Route element={<ProtectedRoute allowedRoles={['lead', 'sales']} />}>
            <Route
              path="/requirements"
              element={<Navigate to="/sales/requirements" replace />}
            />
            <Route
              path="/sales/requirements"
              element={<RequirementsList />}
            />
            <Route
              path="/sales/requirements/new"
              element={<RequirementForm />}
            />
            <Route
              path="/sales/requirements/:id/edit"
              element={<RequirementForm />}
            />
            <Route path="/quotations" element={<Quotation />} />
            <Route path="/invoice" element={<QuotationInvoice />} />
          </Route>

          {/* ---------- ADMIN + SALES ---------- */}
          <Route
            element={<ProtectedRoute allowedRoles={['admin', 'sales']} />}
          >
            <Route path="/customers" element={<Customers />} />
          </Route>

          {/* ---------- SALES only ---------- */}
          <Route element={<ProtectedRoute allowedRoles={['sales']} />}>
            <Route path="/sales" element={<Sales />} />
          </Route>
        </Route>
      </Route>

      {/* Unauthorized (shown when a role tries a page it isn't allowed on) */}
      <Route
        path="/unauthorized"
        element={
          <div className="page">
            <h2>Access denied</h2>
            <p>Your account doesn’t have permission to view that page.</p>
          </div>
        }
      />

      {/* Unknown paths */}
      <Route
        path="*"
        element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}