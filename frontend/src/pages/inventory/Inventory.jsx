import { useEffect, useMemo, useRef, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { inventoryApi, productsApi, manufacturersApi, distributorsApi } from '../../api';
import axiosClient, { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency, formatDateTime, statusBadgeClass } from '../../utils/format';

// 2026-11-27 -> 27-11-2026
const formatDay = (d) => (d ? d.split('-').reverse().join('-') : '—');

export default function Inventory() {
  const [movements, setMovements] = useState([]);
  const [alerts, setAlerts] = useState({ low_stock: [], out_of_stock: [] });
  const [products, setProducts] = useState([]);
  const [summary, setSummary] = useState({
    total_units: 0,
    total_value_purchase: 0,
    total_value_selling: 0,
    product_count: 0,
  });
  const [loading, setLoading] = useState(true);

  // --- Adjustment modal ---
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    product_id: '',
    quantity: '',
    movement_type: 'adjustment',
    notes: '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // --- Supplier search ---
  const [supplierQuery, setSupplierQuery] = useState('');
  const [suggestions, setSuggestions] = useState({ manufacturers: [], distributors: [] });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [purchases, setPurchases] = useState([]);
  const [canSeePurchases, setCanSeePurchases] = useState(true);
  const [purchaseError, setPurchaseError] = useState('');
  const searchTimer = useRef(null);
  const latestPick = useRef(0); // ignores replies for a supplier picked earlier

  // --- Manufacturer / Distributor buttons ---
  const [listType, setListType] = useState('');
  const [supplierList, setSupplierList] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState('');
  const latestList = useRef('');
  const searchWrapRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const [mv, al, pr, sm] = await Promise.all([
        inventoryApi.movements(),
        inventoryApi.alerts(),
        productsApi.list(),
        inventoryApi.summary(),
      ]);
      setMovements(mv);
      setAlerts(al);
      setProducts(pr);
      setSummary(sm);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Close the suggestion dropdown on outside click
  useEffect(() => {
    const onClick = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Debounced supplier search
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    // No new search once a supplier has been picked
    if (selectedSupplier) return;
    if (!supplierQuery.trim()) {
      setSuggestions({ manufacturers: [], distributors: [] });
      return;
    }
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await inventoryApi.searchSuppliers(supplierQuery.trim());
        setSuggestions(res);
        setShowSuggestions(true);
      } catch {
        setSuggestions({ manufacturers: [], distributors: [] });
      }
    }, 250);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [supplierQuery, selectedSupplier]);

  const showSupplierList = async (type) => {
    clearSupplier();
    setListType(type);
    setSupplierList([]);
    setListError('');
    setListLoading(true);
    latestList.current = type;
    try {
      const api = type === 'manufacturer' ? manufacturersApi : distributorsApi;
      const list = await api.list();
      if (latestList.current !== type) return;
      setSupplierList([...list].sort((a, b) => a.company_name.localeCompare(b.company_name)));
    } catch (err) {
      if (latestList.current === type) setListError(getErrorMessage(err));
    } finally {
      if (latestList.current === type) setListLoading(false);
    }
  };

  const pickSupplier = async (s) => {
    const pick = ++latestPick.current;
    setSelectedSupplier(s);
    setSupplierQuery(s.company_name);
    setShowSuggestions(false);
    setRelatedLoading(true);
    setRelatedProducts([]);
    setPurchases([]);
    setPurchaseError('');
    setCanSeePurchases(true);
    try {
      const res = await axiosClient.get('/inventory/purchases-by-supplier', {
        params: { type: s.type, id: s.id },
      });
      if (latestPick.current !== pick) return;
      setPurchases(res.data);
    } catch (err) {
      if (latestPick.current !== pick) return;
      if (err.response?.status === 403) {
        // Sales logins see the product list instead of purchase amounts
        setCanSeePurchases(false);
        try {
          const list = await inventoryApi.productsBySupplier(s.type, s.id);
          if (latestPick.current === pick) setRelatedProducts(list);
        } catch {
          setRelatedProducts([]);
        }
      } else {
        setPurchaseError(getErrorMessage(err));
      }
    } finally {
      if (latestPick.current === pick) setRelatedLoading(false);
    }
  };

  const handleViewInvoice = async (file) => {
    setPurchaseError('');
    // Open the tab right on click, otherwise the popup blocker may stop it
    const tab = window.open('', '_blank');
    try {
      const res = await axiosClient.get(`/inventory/purchases/${file.purchase_id}/invoice-file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const canPreview = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(res.data.type);

      if (canPreview && tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        tab?.close();
        const a = document.createElement('a');
        a.href = url;
        a.download = file.file_name;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } catch {
      tab?.close();
      setPurchaseError('Could not open the invoice file.');
    }
  };

  const clearSupplier = () => {
    latestPick.current += 1;
    setSelectedSupplier(null);
    setSupplierQuery('');
    setRelatedProducts([]);
    setPurchases([]);
    setPurchaseError('');
    setSuggestions({ manufacturers: [], distributors: [] });
  };

  const handleAdjust = async () => {
    setSaving(true);
    setError('');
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
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const movementColumns = [
    { key: 'created_at', label: 'Date', render: (r) => formatDateTime(r.created_at) },
    { key: 'product_name', label: 'Product' },
    {
      key: 'movement_type',
      label: 'Type',
      render: (r) => (
        <span className={`badge ${statusBadgeClass(r.movement_type)}`}>{r.movement_type}</span>
      ),
    },
    {
      key: 'quantity',
      label: 'Qty',
      render: (r) => (
        <span className={r.quantity < 0 ? 'text-danger' : 'text-success'}>
          {r.quantity > 0 ? '+' : ''}
          {r.quantity}
        </span>
      ),
    },
    { key: 'notes', label: 'Notes' },
  ];

  const relatedColumns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Product' },
    { key: 'category', label: 'Category' },
    { key: 'brand', label: 'Brand' },
    {
      key: 'current_stock', label: 'Stock',
      render: (r) => (
        <span className={r.is_low_stock ? 'text-danger' : ''}>
          {r.current_stock} {r.is_low_stock && '⚠'}
        </span>
      ),
    },
    {
      key: 'purchase_price', label: 'Purchase Price',
      render: (r) => formatCurrency(r.purchase_price),
    },
    {
      key: 'stock_value', label: 'Stock Value',
      render: (r) => formatCurrency((r.current_stock || 0) * (r.purchase_price || 0)),
    },
  ];

  const purchaseColumns = [
    { key: 'purchase_date', label: 'Date', render: (r) => formatDay(r.purchase_date) },
    {
      key: 'supplier_name',
      label: selectedSupplier?.type === 'distributor' ? 'Distributor Name' : 'Manufacturer Name',
    },
    { key: 'total_amount', label: 'Total Amount', render: (r) => formatCurrency(r.total_amount) },
    { key: 'paid_amount', label: 'Amount Paid', render: (r) => formatCurrency(r.paid_amount) },
    {
      key: 'balance_amount', label: 'Balance Amount',
      render: (r) => (
        <span className={r.balance_amount > 0 ? 'text-danger' : 'text-success'}>
          {formatCurrency(r.balance_amount)}
        </span>
      ),
    },
    {
      key: 'invoice_files', label: 'Invoice File',
      render: (r) => (
        r.invoice_files.length === 0 ? '—' : (
          <div className="flex gap-8">
            {r.invoice_files.map((file) => (
              <button
                key={file.purchase_id}
                type="button"
                className="btn-secondary btn-sm"
                title={file.file_name}
                onClick={() => handleViewInvoice(file)}
              >
                View
              </button>
            ))}
          </div>
        )
      ),
    },
  ];

  const flatSuggestions = useMemo(() => {
    const m = (suggestions.manufacturers || []).map((x) => ({ ...x, type: 'manufacturer' }));
    const d = (suggestions.distributors || []).map((x) => ({ ...x, type: 'distributor' }));
    return [...m, ...d];
  }, [suggestions]);

  return (
    <>
      <PageHeader
        title="Inventory"
        actions={
          <button
            className="btn-primary"
            onClick={() => {
              setShowModal(true);
              setError('');
            }}
          >
            + Stock Adjustment
          </button>
        }
      />

      {/* ---------- SUMMARY STATS ---------- */}
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Stock (units)</div>
          <div className="stat-value">{summary.total_units}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Stock Value (purchase)</div>
          <div className="stat-value">{formatCurrency(summary.total_value_purchase)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Stock Value (selling)</div>
          <div className="stat-value">{formatCurrency(summary.total_value_selling)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Products</div>
          <div className="stat-value">{summary.product_count}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Low Stock Items</div>
          <div className="stat-value warning">{alerts.low_stock.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Out of Stock</div>
          <div className="stat-value danger">{alerts.out_of_stock.length}</div>
        </div>
      </div>

      {/* ---------- SUPPLIER SEARCH ---------- */}
      {/* 
        FIX: We use `position: relative` on the wrapping div and ensure it has enough
        `z-index` so the dropdown sits above sibling cards. We also set `overflow: visible`
        so the dropdown is not clipped.
      */}
      <div className="card mb-16" style={{ overflow: 'visible', position: 'relative', zIndex: 10 }}>
        <h3 style={{ marginBottom: 12 }}>Search by Manufacturer / Distributor</h3>

        <div className="flex gap-8" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={listType === 'manufacturer' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => showSupplierList('manufacturer')}
          >
            Manufacturers
          </button>
          <button
            type="button"
            className={listType === 'distributor' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => showSupplierList('distributor')}
          >
            Distributors
          </button>
        </div>

        {listType && (
          <div style={{ marginBottom: 12 }}>
            {listError ? (
              <div className="login-error">{listError}</div>
            ) : listLoading ? (
              <p>Loading…</p>
            ) : supplierList.length === 0 ? (
              <p style={{ color: '#64748b' }}>No {listType}s found.</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, maxHeight: 200, overflowY: 'auto' }}>
                {supplierList.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={
                      selectedSupplier?.type === listType && selectedSupplier?.id === s.id
                        ? 'btn-primary btn-sm'
                        : 'btn-secondary btn-sm'
                    }
                    onClick={() => pickSupplier({ id: s.id, company_name: s.company_name, type: listType })}
                  >
                    {s.company_name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div ref={searchWrapRef} style={{ position: 'relative', maxWidth: 480 }}>
          <input
            type="text"
            placeholder="Type a manufacturer or distributor name…"
            value={supplierQuery}
            onChange={(e) => {
              setSupplierQuery(e.target.value);
              if (selectedSupplier) setSelectedSupplier(null);
              if (e.target.value.trim()) setShowSuggestions(true);
            }}
            onFocus={() => {
              if (supplierQuery.trim()) setShowSuggestions(true);
            }}
            style={{ width: '100%' }}
          />
          {supplierQuery && (
            <button
              type="button"
              onClick={clearSupplier}
              style={{
                position: 'absolute',
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#64748b',
                fontSize: 16,
              }}
              title="Clear"
            >
              ✕
            </button>
          )}

          {showSuggestions && flatSuggestions.length > 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                zIndex: 50,
                maxHeight: '400px', /* increased height */
                overflowY: 'auto',
                marginTop: 4,
              }}
            >
              {flatSuggestions.map((s) => (
                <div
                  key={`${s.type}-${s.id}`}
                  onClick={() => pickSupplier(s)}
                  style={{
                    padding: '10px 14px', /* more padding for visibility */
                    cursor: 'pointer',
                    borderBottom: '1px solid #f1f5f9',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = '#fff')}
                >
                  <span style={{ fontSize: '14px', color: '#0f172a', wordBreak: 'break-word' }}>
                    {s.company_name}
                  </span>
                  <span
                    className="badge"
                    style={{
                      fontSize: 11,
                      background: s.type === 'manufacturer' ? '#dbeafe' : '#dcfce7',
                      color: s.type === 'manufacturer' ? '#1e40af' : '#166534',
                      marginLeft: 12,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {s.type}
                  </span>
                </div>
              ))}
            </div>
          )}
          {showSuggestions && supplierQuery.trim() && flatSuggestions.length === 0 && (
            <div
              style={{
                position: 'absolute',
                top: '100%',
                left: 0,
                right: 0,
                background: '#fff',
                border: '1px solid #e2e8f0',
                borderRadius: 6,
                padding: '10px 14px',
                color: '#64748b',
                zIndex: 50,
                marginTop: 4,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
              }}
            >
              No matches
            </div>
          )}
        </div>

        {selectedSupplier && (
          <div style={{ marginTop: 12, color: '#334155' }}>
            Showing {canSeePurchases ? 'purchases' : 'products'} for{' '}
            <strong>{selectedSupplier.company_name}</strong>{' '}
            <span
              className="badge"
              style={{
                fontSize: 11,
                background: selectedSupplier.type === 'manufacturer' ? '#dbeafe' : '#dcfce7',
                color: selectedSupplier.type === 'manufacturer' ? '#1e40af' : '#166534',
                marginLeft: 6,
              }}
            >
              {selectedSupplier.type}
            </span>
          </div>
        )}

        {selectedSupplier && (
          <div style={{ marginTop: 12 }}>
            {purchaseError && <div className="login-error">{purchaseError}</div>}
            <Table
              columns={canSeePurchases ? purchaseColumns : relatedColumns}
              rows={canSeePurchases ? purchases : relatedProducts}
              loading={relatedLoading}
              emptyText={`No ${canSeePurchases ? 'purchases' : 'products'} found for ${selectedSupplier.company_name}`}
            />
          </div>
        )}
      </div>

      {/* ---------- LOW STOCK ---------- */}
      <div className="card mb-16">
        <h3 style={{ marginBottom: 12 }}>Low Stock Products</h3>
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Product</th>
              <th>Stock</th>
              <th>Threshold</th>
            </tr>
          </thead>
          <tbody>
            {alerts.low_stock.map((p) => (
              <tr key={p.id}>
                <td>{p.code}</td>
                <td>{p.name}</td>
                <td className="text-danger">{p.current_stock}</td>
                <td>{p.low_stock_threshold}</td>
              </tr>
            ))}
            {alerts.low_stock.length === 0 && (
              <tr>
                <td colSpan="4" className="empty">
                  No low stock items
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ---------- MOVEMENTS ---------- */}
      <h3 style={{ marginBottom: 12 }}>Recent Stock Movements</h3>
      <Table
        columns={movementColumns}
        rows={movements}
        loading={loading}
        emptyText="No movements yet"
      />

      {/* ---------- ADJUST MODAL ---------- */}
      <Modal
        isOpen={showModal}
        title="Stock Adjustment"
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>
              Cancel
            </button>
            <button className="btn-primary" onClick={handleAdjust} disabled={saving}>
              {saving ? 'Saving…' : 'Apply'}
            </button>
          </>
        }
      >
        {error && <div className="login-error">{error}</div>}
        <div className="form-group">
          <label>Product *</label>
          <select
            value={form.product_id}
            onChange={(e) => setForm({ ...form, product_id: e.target.value })}
          >
            <option value="">— Select —</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name} (stock: {p.current_stock})
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>Quantity (positive to add, negative to remove) *</label>
          <input
            type="number"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>Movement Type</label>
          <select
            value={form.movement_type}
            onChange={(e) => setForm({ ...form, movement_type: e.target.value })}
          >
            <option value="adjustment">Adjustment</option>
            <option value="return">Return</option>
          </select>
        </div>
        <div className="form-group">
          <label>Notes</label>
          <textarea
            rows="2"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
      </Modal>
    </>
  );
}