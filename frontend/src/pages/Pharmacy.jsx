// frontend/src/pages/Pharmacy.jsx
import { useEffect, useState } from 'react';
import api from '../api/axiosClient';
import ImportModal from '../components/pharmacy/ImportModal';

export default function Pharmacy() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [search, setSearch] = useState('');

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await api.get('/pharmacy');
      setItems(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to load pharmacy items', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const filtered = items.filter((it) =>
    !search
      ? true
      : [it.name, it.sku, it.generic_name, it.manufacturer_name, it.brand_name]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="page">
      <div
        className="page-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <h1>💊 Pharmacy</h1>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search by name / SKU / generic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input"
            style={{ minWidth: 260 }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowImport(true)}
          >
            ⬆ Import
          </button>
        </div>
      </div>

      {loading ? (
        <p>Loading…</p>
      ) : filtered.length === 0 ? (
        <p>
          No pharmacy items found. Click <b>Import</b> to add data.
        </p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>SKU</th>
                <th>Generic</th>
                <th>Brand</th>
                <th>Manufacturer</th>
                <th>Category</th>
                <th>Dosage Form</th>
                <th>Pack Type</th>
                <th>MRP</th>
                <th>Cost Price</th>
                <th>Selling Price</th>
                <th>Stock</th>
                <th>Rack</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((it) => (
                <tr key={it.id || it.sku}>
                  <td>{it.name}</td>
                  <td>{it.sku}</td>
                  <td>{it.generic_name}</td>
                  <td>{it.brand_name}</td>
                  <td>{it.manufacturer_name}</td>
                  <td>{it.category_name}</td>
                  <td>{it.dosage_form}</td>
                  <td>{it.pack_type}</td>
                  <td>{it.mrp}</td>
                  <td>{it.cost_price}</td>
                  <td>{it.selling_price}</td>
                  <td>{it.stock}</td>
                  <td>{it.rack_location}</td>
                  <td>{String(it.is_active)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onSuccess={() => {
            setShowImport(false);
            loadItems();
          }}
        />
      )}
    </div>
  );
}