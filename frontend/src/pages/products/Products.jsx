import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import Modal from '../../components/common/Modal';
import { productsApi, manufacturersApi, distributorsApi } from '../../api';
import axiosClient, { getErrorMessage } from '../../api/axiosClient';
import { formatCurrency } from '../../utils/format';

// A single product row.
const emptyProduct = () => ({
  name: '', code: '', category: '', brand: '', description: '', specifications: '',
  purchase_price: '', selling_price: '', gst_rate: '', opening_stock: '',
  low_stock_threshold: '10',
});

const emptyStockForm = () => ({
  mode: 'add',
  quantity: '',
  notes: '',
});

const emptySupplier = () => ({
  supplier_type: 'manufacturer',
  manufacturer_id: '',
  distributor_id: '',
});

// Today's date in local time, as YYYY-MM-DD
const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const emptyPurchase = () => ({ purchase_date: today(), paid_amount: '' });

const round2 = (n) => Math.round(n * 100) / 100;

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

const errorText = (err) => {
  const d = err.response?.data;
  return d?.error || (d?.errors ? JSON.stringify(d.errors) : getErrorMessage(err));
};

// Supplier type + supplier dropdowns
function SupplierFields({ supplier, onChange, manufacturers, distributors }) {
  const isMfg = supplier.supplier_type === 'manufacturer';
  const idKey = isMfg ? 'manufacturer_id' : 'distributor_id';

  return (
    <>
      <div className="form-group">
        <label>Supplier Type</label>
        <select
          value={supplier.supplier_type}
          onChange={(e) => onChange({ ...emptySupplier(), supplier_type: e.target.value })}
        >
          <option value="manufacturer">Manufacturer</option>
          <option value="distributor">Distributor</option>
        </select>
      </div>
      <div className="form-group">
        <label>{isMfg ? 'Manufacturer' : 'Distributor'}</label>
        <select value={supplier[idKey]} onChange={(e) => onChange({ ...supplier, [idKey]: e.target.value })}>
          <option value="">— Select —</option>
          {(isMfg ? manufacturers : distributors).map((s) => (
            <option key={s.id} value={s.id}>{s.company_name}</option>
          ))}
        </select>
      </div>
    </>
  );
}

export default function Products() {
  const [rows, setRows] = useState([]);
  const [manufacturers, setManufacturers] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [supplier, setSupplier] = useState(emptySupplier());
  const [forms, setForms] = useState([emptyProduct()]);
  const [purchase, setPurchase] = useState(emptyPurchase());

  const [invoiceFile, setInvoiceFile] = useState(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [fileInputKey, setFileInputKey] = useState(0); // changing it clears the file input

  const [errors, setErrors] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState('');

  const [showStockModal, setShowStockModal] = useState(false);
  const [stockTarget, setStockTarget] = useState(null);
  const [stockForm, setStockForm] = useState(emptyStockForm());
  const [stockError, setStockError] = useState('');
  const [stockSaving, setStockSaving] = useState(false);

  // Amounts for the Add Products form
  const totalAmount = round2(forms.reduce((sum, f) => sum + Number(f.purchase_price || 0), 0));
  const paidAmount = Number(purchase.paid_amount || 0);
  const balanceAmount = round2(totalAmount - paidAmount);

  const load = async () => {
    setLoading(true);
    try {
      const [p, m, d] = await Promise.all([
        productsApi.list(search ? { search } : {}),
        manufacturersApi.list().catch(() => []),
        distributorsApi.list().catch(() => []),
      ]);
      setRows(p);
      setManufacturers(m);
      setDistributors(d);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [search]);

  const resetModal = () => {
    setEditing(null);
    setSupplier(emptySupplier());
    setForms([emptyProduct()]);
    setPurchase(emptyPurchase());
    setInvoiceFile(null);
    setRemoveFile(false);
    setErrors([]);
    setError('');
    setImportNote('');
  };

  const openCreate = () => {
    resetModal();
    setShowModal(true);
  };

  const openEdit = (row) => {
    resetModal();
    setEditing(row);
    setSupplier({
      supplier_type: row.distributor_id ? 'distributor' : 'manufacturer',
      manufacturer_id: row.manufacturer_id ? String(row.manufacturer_id) : '',
      distributor_id: row.distributor_id ? String(row.distributor_id) : '',
    });
    setForms([{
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
    }]);
    setShowModal(true);
  };

  const updateForm = (index, patch) => {
    setForms((prev) => prev.map((f, i) => {
      if (i !== index) return f;
      const next = { ...f, ...patch };
      // Imported Unit Price / GST Value no longer apply once price or GST is edited
      if ('purchase_price' in patch || 'gst_rate' in patch) {
        delete next.unit_price;
        delete next.gst_value;
      }
      return next;
    }));
  };

  const addProduct = () => {
    setForms((prev) => [...prev, emptyProduct()]);
  };

  const removeProduct = (index) => {
    setForms((prev) => prev.filter((_, i) => i !== index));
  };

  const buildPayload = (product, isEdit) => {
    const payload = { ...product };

    if (isEdit) delete payload.opening_stock;

    if (supplier.supplier_type === 'manufacturer') {
      if (supplier.manufacturer_id) payload.manufacturer_id = Number(supplier.manufacturer_id);
      delete payload.distributor_id;
    } else {
      if (supplier.distributor_id) payload.distributor_id = Number(supplier.distributor_id);
      delete payload.manufacturer_id;
    }

    const numFields = ['purchase_price', 'selling_price', 'gst_rate', 'opening_stock', 'low_stock_threshold'];
    numFields.forEach((k) => {
      if (payload[k] === '' || payload[k] === undefined) delete payload[k];
      else payload[k] = Number(payload[k]);
    });

    return payload;
  };

  const handleSave = async () => {
    setError('');
    setErrors([]);

    if (!editing) {
      if (!supplier[`${supplier.supplier_type}_id`]) {
        setError(`Please select a ${supplier.supplier_type}.`);
        return;
      }
      const unnamed = forms.findIndex((p) => !p.name.trim());
      if (unnamed !== -1) {
        setError(`Please enter a name for Product #${unnamed + 1}.`);
        return;
      }
      if (!purchase.purchase_date) {
        setError('Please select the date.');
        return;
      }
      if (paidAmount < 0 || paidAmount > totalAmount) {
        setError('Paid amount must be between 0 and the total amount.');
        return;
      }
    }

    setSaving(true);
    try {
      if (editing) {
        await productsApi.update(editing.id, buildPayload(forms[0], true));

        // The file itself is sent (or removed) with a separate request
        if (invoiceFile) {
          const body = new FormData();
          body.append('invoice_file', invoiceFile);
          await axiosClient.post(`/products/${editing.id}/invoice-file`, body, multipart);
        } else if (removeFile) {
          await axiosClient.delete(`/products/${editing.id}/invoice-file`);
        }
      } else {
        const data = {
          supplier,
          products: forms.map((f) => buildPayload(f, false)),
          purchase: { purchase_date: purchase.purchase_date, paid_amount: paidAmount },
        };

        if (invoiceFile) {
          const body = new FormData();
          body.append('data', JSON.stringify(data));
          body.append('invoice_file', invoiceFile);
          await axiosClient.post('/products/batch', body, multipart);
        } else {
          await axiosClient.post('/products/batch', data);
        }
        setNotice(`Saved ${forms.length} product(s). Balance amount: ${formatCurrency(balanceAmount)}`);
      }
      setShowModal(false);
      load();
    } catch (err) {
      setError(errorText(err));
      setErrors(err.response?.data?.details || []);
    } finally {
      setSaving(false);
    }
  };

  // Reads the Excel file and fills the product rows. Nothing is saved yet.
  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allows choosing the same file again
    if (!file) return;

    setImporting(true);
    setError('');
    setErrors([]);
    setImportNote('');
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await axiosClient.post('/products/import/preview', body, multipart);

      const imported = res.data.items.map((item) => ({
        ...emptyProduct(),
        name: item.name,
        purchase_price: item.purchase_price, // AMTZ Price
        gst_rate: item.gst_rate ?? '',
        unit_price: item.unit_price,
        gst_value: item.gst_value,
      }));

      // Keep rows already typed in; drop untouched empty ones
      setForms((prev) => [
        ...prev.filter((p) => p.name || p.code || p.purchase_price !== '' || p.selling_price !== ''),
        ...imported,
      ]);
      setImportNote(`${imported.length} product(s) added from ${file.name}. Check them, then click Save.`);
    } catch (err) {
      setError(errorText(err));
      setErrors(err.response?.data?.details || []);
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await axiosClient.get('/products/export', {
        params: search ? { search } : {},
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `products_${today()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      alert('Could not export the products.');
    } finally {
      setExporting(false);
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

  const openStock = (row) => {
    setStockTarget(row);
    setStockForm(emptyStockForm());
    setStockError('');
    setShowStockModal(true);
  };

  const closeStock = () => {
    setShowStockModal(false);
    setStockTarget(null);
    setStockForm(emptyStockForm());
    setStockError('');
  };

  const handleStockSave = async () => {
    if (!stockTarget) return;
    const qty = Number(stockForm.quantity);
    if (!Number.isFinite(qty) || qty < 0) {
      setStockError('Enter a valid quantity (0 or more).');
      return;
    }
    if (stockForm.mode !== 'set' && qty === 0) {
      setStockError('Quantity must be greater than 0.');
      return;
    }
    setStockSaving(true);
    setStockError('');
    try {
      await productsApi.updateStock(stockTarget.id, {
        mode: stockForm.mode,
        quantity: qty,
        notes: stockForm.notes || undefined,
      });
      closeStock();
      load();
    } catch (err) {
      const d = err.response?.data;
      setStockError(d?.error || getErrorMessage(err));
    } finally {
      setStockSaving(false);
    }
  };

  const columns = [
    { key: 'code', label: 'Code' },
    { key: 'name', label: 'Product' },
    {
      key: 'supplier', label: 'Manufacturer / Distributor',
      render: (r) => {
        const name = r.manufacturer_name || r.distributor_name;
        if (!name) return '—';
        return (
          <div>
            {name}
            <small style={{ display: 'block', color: '#64748b' }}>
              {r.manufacturer_name ? 'Manufacturer' : 'Distributor'}
            </small>
          </div>
        );
      },
    },
    { key: 'category', label: 'Category' },
    { key: 'brand', label: 'Brand' },
    { key: 'purchase_price', label: 'Purchase Price', render: (r) => formatCurrency(r.purchase_price) },
    { key: 'selling_price', label: 'Selling Price', render: (r) => formatCurrency(r.selling_price) },
    {
      key: 'current_stock', label: 'Stock',
      render: (r) => (
        <span className={r.is_low_stock ? 'text-danger' : ''}>
          {r.current_stock} {r.is_low_stock && '⚠'}
        </span>
      ),
    },
    {
      key: 'actions', label: '', width: 230,
      render: (r) => (
        <div className="flex gap-8">
          <button className="btn-secondary btn-sm" onClick={() => openStock(r)}>Adjust Stock</button>
          <button className="btn-secondary btn-sm" onClick={() => openEdit(r)}>Edit</button>
          <button className="btn-danger btn-sm" onClick={() => handleDelete(r)}>Delete</button>
        </div>
      ),
    },
  ];

  const renderProductFields = (form, index) => {
    const isEdit = !!editing;
    return (
      <div key={index} className="product-card" style={{ border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginBottom: 16 }}>
        <div className="flex justify-between align-center" style={{ marginBottom: 12 }}>
          <h4 style={{ margin: 0 }}>{isEdit ? 'Product Details' : `Product #${index + 1}`}</h4>
          {!isEdit && forms.length > 1 && (
            <button type="button" className="btn-danger btn-sm" onClick={() => removeProduct(index)}>Remove</button>
          )}
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Name</label>
            <input value={form.name} onChange={(e) => updateForm(index, { name: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Code</label>
            <input value={form.code} onChange={(e) => updateForm(index, { code: e.target.value })} disabled={isEdit} />
          </div>

          <div className="form-group">
            <label>Category</label>
            <input value={form.category} onChange={(e) => updateForm(index, { category: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Brand</label>
            <input value={form.brand} onChange={(e) => updateForm(index, { brand: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Purchase Price</label>
            <input type="number" min="0" step="0.01" value={form.purchase_price} onChange={(e) => updateForm(index, { purchase_price: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Selling Price</label>
            <input type="number" step="0.01" value={form.selling_price} onChange={(e) => updateForm(index, { selling_price: e.target.value })} />
          </div>
          <div className="form-group">
            <label>GST Rate (%)</label>
            <input type="number" step="0.01" value={form.gst_rate} onChange={(e) => updateForm(index, { gst_rate: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Low Stock Threshold</label>
            <input type="number" value={form.low_stock_threshold} onChange={(e) => updateForm(index, { low_stock_threshold: e.target.value })} />
          </div>

          {!isEdit && (
            <div className="form-group">
              <label>Quantity (added to stock)</label>
              <input type="number" value={form.opening_stock} onChange={(e) => updateForm(index, { opening_stock: e.target.value })} />
            </div>
          )}

          {isEdit && (
            <div className="form-group">
              <label>Current Stock (read-only)</label>
              <input value={editing.current_stock ?? ''} disabled />
              <small style={{ color: '#64748b' }}>Use “Adjust Stock” on the row to change this.</small>
            </div>
          )}

          <div className="form-group full">
            <label>Description</label>
            <textarea rows="2" value={form.description} onChange={(e) => updateForm(index, { description: e.target.value })} />
          </div>
          <div className="form-group full">
            <label>Specifications</label>
            <textarea rows="2" value={form.specifications} onChange={(e) => updateForm(index, { specifications: e.target.value })} />
          </div>
        </div>
      </div>
    );
  };

  const supplierName = (supplier.supplier_type === 'manufacturer' ? manufacturers : distributors)
    .find((s) => String(s.id) === String(supplier[`${supplier.supplier_type}_id`]))?.company_name;
  const supplierLabel = supplier.supplier_type === 'manufacturer' ? 'Manufacturer' : 'Distributor';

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
            <button className="btn-secondary" onClick={handleExport} disabled={exporting}>
              {exporting ? 'Exporting…' : 'Export'}
            </button>
            <button className="btn-primary" onClick={openCreate}>+ Add Product</button>
          </>
        }
      />

      {notice && (
        <div style={{ marginBottom: 12, padding: 10, borderRadius: 6, background: '#dcfce7', color: '#166534', display: 'flex', justifyContent: 'space-between' }}>
          <span>{notice}</span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => setNotice('')}>✕</button>
        </div>
      )}

      <Table columns={columns} rows={rows} loading={loading} emptyText="No products found" />

      <Modal
        isOpen={showModal}
        title={
          editing
            ? `Edit Product: ${editing.name}`
            : `Add Products — ${supplierLabel}${supplierName ? `: ${supplierName}` : ''}`
        }
        onClose={() => setShowModal(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setShowModal(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" onClick={handleSave} disabled={saving || importing}>
              {saving ? 'Saving…' : editing ? 'Save' : `Save ${forms.length} Product${forms.length > 1 ? 's' : ''}`}
            </button>
          </>
        }
        size="lg"
      >
        {error && <div className="login-error">{error}</div>}
        {errors.length > 0 && (
          <div className="login-error">
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {errors.map((msg, i) => <li key={i}>{msg}</li>)}
            </ul>
          </div>
        )}

        <div style={{ maxHeight: '65vh', overflowY: 'auto' }}>
          <div style={{ border: '1px solid #cbd5e1', background: '#f8fafc', borderRadius: 8, padding: 12, marginBottom: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 8, color: '#0f172a' }}>
              Supplier & Invoice (applies to all products below)
            </div>
            <div className="form-grid">
              <SupplierFields supplier={supplier} onChange={setSupplier} manufacturers={manufacturers} distributors={distributors} />

              <div className="form-group full">
                <label>Invoice File (Optional)</label>

                {/* Existing file when editing */}
                {editing?.invoice_file_path && !invoiceFile && (
                  <div style={{ marginBottom: 8, padding: 8, background: '#e2e8f0', borderRadius: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span>
                      {removeFile ? 'Will be removed on Save: ' : 'Current File: '}
                      <strong>{editing.invoice_file_path}</strong>
                    </span>
                    <button type="button" className={removeFile ? 'btn-secondary btn-sm' : 'btn-danger btn-sm'} onClick={() => setRemoveFile(!removeFile)}>
                      {removeFile ? 'Undo' : 'Remove'}
                    </button>
                  </div>
                )}

                <input
                  key={fileInputKey}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setInvoiceFile(e.target.files[0] || null)}
                  style={{ fontSize: '13px', padding: '6px' }}
                />
                {invoiceFile && (
                  <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <small style={{ color: '#16a34a' }}>Selected: {invoiceFile.name}</small>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => { setInvoiceFile(null); setFileInputKey((k) => k + 1); }}>
                      Clear
                    </button>
                  </div>
                )}
                {editing?.invoice_file_path && (
                  <small style={{ color: '#64748b', marginTop: 4, display: 'block' }}>
                    (Choose a new file to replace the existing one)
                  </small>
                )}
              </div>
            </div>
          </div>

          {!editing && (
            <div style={{ marginBottom: 16 }}>
              <label className="btn-secondary" style={{ display: 'inline-block', cursor: 'pointer' }}>
                {importing ? 'Importing…' : 'Import from Excel'}
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleImportFile}
                  disabled={importing || saving}
                  style={{ display: 'none' }}
                />
              </label>
              <small style={{ display: 'block', color: '#64748b', marginTop: 4 }}>
                Columns: S.No, Product Description, Unit Price, GST %, GST Values, AMTZ Price (used as Purchase Price)
              </small>
              {importNote && <small style={{ display: 'block', color: '#16a34a' }}>{importNote}</small>}
            </div>
          )}

          {forms.map((form, i) => renderProductFields(form, i))}

          {!editing && (
            <>
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                <button type="button" className="btn-secondary" onClick={addProduct}>+ Add Another Product</button>
              </div>

              <div style={{ border: '1px solid #cbd5e1', background: '#f8fafc', borderRadius: 8, padding: 12 }}>
                <div style={{ fontWeight: 600, marginBottom: 8, color: '#0f172a' }}>Payment Details</div>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Date</label>
                    <input type="date" value={purchase.purchase_date} onChange={(e) => setPurchase({ ...purchase, purchase_date: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Total Amount</label>
                    <input value={totalAmount.toFixed(2)} readOnly />
                  </div>
                  <div className="form-group">
                    <label>Paid Amount</label>
                    <input type="number" min="0" step="0.01" value={purchase.paid_amount} onChange={(e) => setPurchase({ ...purchase, paid_amount: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Balance Amount</label>
                    <input value={balanceAmount.toFixed(2)} readOnly />
                    {balanceAmount < 0 && <small className="text-danger">Paid amount is more than the total.</small>}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </Modal>

      <Modal
        isOpen={showStockModal}
        title={stockTarget ? `Adjust Stock — ${stockTarget.name}` : 'Adjust Stock'}
        onClose={closeStock}
        footer={
          <>
            <button className="btn-secondary" onClick={closeStock} disabled={stockSaving}>Cancel</button>
            <button className="btn-primary" onClick={handleStockSave} disabled={stockSaving}>
              {stockSaving ? 'Saving…' : 'Apply'}
            </button>
          </>
        }
      >
        {stockError && <div className="login-error">{stockError}</div>}
        {stockTarget && (
          <div style={{ marginBottom: 12, color: '#334155' }}>
            Current stock: <strong>{stockTarget.current_stock ?? 0}</strong>
          </div>
        )}
        <div className="form-grid">
          <div className="form-group">
            <label>Action</label>
            <select
              value={stockForm.mode}
              onChange={(e) => setStockForm({ ...stockForm, mode: e.target.value })}
            >
              <option value="add">Add (increase)</option>
              <option value="remove">Remove (decrease)</option>
              <option value="set">Set to (overwrite)</option>
            </select>
          </div>
          <div className="form-group">
            <label>Quantity *</label>
            <input
              type="number"
              min="0"
              value={stockForm.quantity}
              onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })}
            />
          </div>
          <div className="form-group full">
            <label>Reason / Notes</label>
            <textarea
              rows="2"
              value={stockForm.notes}
              onChange={(e) => setStockForm({ ...stockForm, notes: e.target.value })}
              placeholder="e.g. Received from supplier, damaged, count correction…"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}