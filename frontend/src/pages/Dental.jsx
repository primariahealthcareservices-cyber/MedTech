// frontend/src/pages/Dental.jsx
import { useEffect, useRef, useState } from 'react';
import axiosClient, { getErrorMessage } from '../api/axiosClient';

export default function Dental() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [uploading, setUploading] = useState(false);
  const [importSummary, setImportSummary] = useState(null);
  const fileInputRef = useRef(null);

  const fetchItems = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axiosClient.get('/dental');
      const list = Array.isArray(res.data)
        ? res.data
        : res.data?.items || res.data?.data || [];
      setItems(list);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    setSuccess('');
    setImportSummary(null);

    try {
      const fd = new FormData();
      fd.append('file', file);

      const res = await axiosClient.post('/dental/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const summary = res.data || {};
      setImportSummary(summary);
      setSuccess(
        `Import complete: ${summary.inserted ?? 0} inserted, ${
          summary.updated ?? 0
        } updated, ${summary.skipped ?? 0} skipped.`
      );
      await fetchItems();
    } catch (err) {
      setError('Import failed: ' + getErrorMessage(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this dental item?')) return;
    try {
      await axiosClient.delete(`/dental/${id}`);
      await fetchItems();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Dental</h1>
        <div className="btn-group">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xls,.xlsx,.json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <button
            className="btn-primary"
            onClick={handleImportClick}
            disabled={uploading}
          >
            {uploading ? 'Importing…' : '⬆ Import Data'}
          </button>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}
      {success && (
        <div
          className="alert-success"
          style={{
            background: '#ecfdf5',
            color: '#065f46',
            padding: '10px 14px',
            borderRadius: 6,
            marginBottom: 12,
          }}
        >
          {success}
        </div>
      )}

      {importSummary && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h3 style={{ marginTop: 0 }}>Import Summary</h3>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Inserted: {importSummary.inserted ?? 0}</li>
            <li>Updated: {importSummary.updated ?? 0}</li>
            <li>Skipped: {importSummary.skipped ?? 0}</li>
            {Array.isArray(importSummary.errors) &&
              importSummary.errors.length > 0 && (
                <li>
                  Errors: {importSummary.errors.length}
                  <ul style={{ paddingLeft: 16 }}>
                    {importSummary.errors.slice(0, 10).map((e, i) => (
                      <li key={i}>{typeof e === 'string' ? e : e.message}</li>
                    ))}
                  </ul>
                </li>
              )}
          </ul>
        </div>
      )}

      <div className="card">
        {loading ? (
          <p>Loading…</p>
        ) : items.length === 0 ? (
          <p>
            No dental items yet. Click <strong>Import Data</strong> to upload a
            CSV/Excel/JSON file.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Specification</th>
                <th>Category</th>
                <th>Selling Price</th>
                <th>Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>{it.name || '—'}</td>
                  <td>{it.specifications || it.specification || '—'}</td>
                  <td>{it.category || '—'}</td>
                  <td>
                    {it.selling_price != null
                      ? Number(it.selling_price).toFixed(2)
                      : '—'}
                  </td>
                  <td>{it.stock ?? it.quantity ?? '—'}</td>
                  <td>
                    <button
                      className="btn-danger btn-sm"
                      onClick={() => handleDelete(it.id)}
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
    </div>
  );
}