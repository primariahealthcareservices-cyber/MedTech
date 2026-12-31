// frontend/src/components/pharmacy/ImportModal.jsx
import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import api from '../../api/axiosClient';

const EXPECTED_HEADERS = [
  'Barcode', 'Base Unit', 'Brand Name', 'Category Id', 'Category Name',
  'Composition', 'Cost Price', 'Default Base Unit', 'Description', 'Dosage Form',
  'Generic Name', 'Gst Rate', 'Hsn Code', 'Id', 'Is Active', 'Is Prescription',
  'Is Simple Unit', 'Low Stock', 'Manufacturer Id', 'Manufacturer Name',
  'Max Level', 'Medicine Type', 'Min Selling Price', 'Mrp', 'Name', 'Pack Type',
  'Rack Location', 'Reorder Level', 'Selling Price', 'Sku', 'Stock',
  'Stock Breakdown', 'Stock Value', 'Strength', 'Strips Per Box', 'Units Per Box',
  'Units Per Strip', 'Wholesale Price',
];

const FIELD_MAP = {
  'Barcode': 'barcode',
  'Base Unit': 'base_unit',
  'Brand Name': 'brand_name',
  'Category Id': 'category_id',
  'Category Name': 'category_name',
  'Composition': 'composition',
  'Cost Price': 'cost_price',
  'Default Base Unit': 'default_base_unit',
  'Description': 'description',
  'Dosage Form': 'dosage_form',
  'Generic Name': 'generic_name',
  'Gst Rate': 'gst_rate',
  'Hsn Code': 'hsn_code',
  'Id': 'external_id',
  'Is Active': 'is_active',
  'Is Prescription': 'is_prescription',
  'Is Simple Unit': 'is_simple_unit',
  'Low Stock': 'low_stock',
  'Manufacturer Id': 'manufacturer_id',
  'Manufacturer Name': 'manufacturer_name',
  'Max Level': 'max_level',
  'Medicine Type': 'medicine_type',
  'Min Selling Price': 'min_selling_price',
  'Mrp': 'mrp',
  'Name': 'name',
  'Pack Type': 'pack_type',
  'Rack Location': 'rack_location',
  'Reorder Level': 'reorder_level',
  'Selling Price': 'selling_price',
  'Sku': 'sku',
  'Stock': 'stock',
  'Stock Breakdown': 'stock_breakdown',
  'Stock Value': 'stock_value',
  'Strength': 'strength',
  'Strips Per Box': 'strips_per_box',
  'Units Per Box': 'units_per_box',
  'Units Per Strip': 'units_per_strip',
  'Wholesale Price': 'wholesale_price',
};

const NUMERIC_FIELDS = new Set([
  'category_id', 'cost_price', 'gst_rate', 'manufacturer_id', 'max_level',
  'min_selling_price', 'mrp', 'reorder_level', 'selling_price', 'stock',
  'stock_value', 'strips_per_box', 'units_per_box', 'units_per_strip',
  'wholesale_price',
]);
const BOOL_FIELDS = new Set([
  'is_active', 'is_prescription', 'is_simple_unit', 'low_stock',
]);

/** Split a single line into cells. Supports tab, or comma (CSV with quotes). */
function splitLine(line) {
  if (line.includes('\t')) return line.split('\t');

  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur); cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function castValue(key, raw) {
  const v = raw === undefined || raw === null ? '' : String(raw).trim();
  if (BOOL_FIELDS.has(key)) {
    if (v === '') return false;
    return /^(true|1|yes|y)$/i.test(v);
  }
  if (NUMERIC_FIELDS.has(key)) {
    if (v === '') return 0;
    const n = Number(v.replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  return v;
}

/** Parse pasted TSV/CSV into rows of objects */
function parseText(text) {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => l.trim() !== '');
  if (lines.length === 0) return { header: [], rows: [] };

  let header = splitLine(lines[0]).map((h) => h.trim());
  const hasHeader = header.some((h) =>
    EXPECTED_HEADERS.some((e) => e.toLowerCase() === h.toLowerCase())
  );
  const dataLines = hasHeader ? lines.slice(1) : lines;
  if (!hasHeader) header = EXPECTED_HEADERS;

  const rows = dataLines.map((line) => {
    const cells = splitLine(line);
    const obj = {};
    header.forEach((h, idx) => {
      const key = FIELD_MAP[h] || h.toLowerCase().replace(/\s+/g, '_');
      obj[key] = castValue(key, cells[idx]);
    });
    return obj;
  });

  return { header, rows: rows.filter((r) => r.name || r.sku) };
}

/** Convert parsed xlsx rows (array of objects) to TSV text for reuse in parseText. */
function xlsxRowsToTsv(rows) {
  if (!rows.length) return '';

  // Use the union of all keys, in a stable order: EXPECTED_HEADERS first,
  // then any extras the spreadsheet happens to have.
  const keys = [
    ...EXPECTED_HEADERS,
    ...Object.keys(rows[0]).filter(
      (k) => !EXPECTED_HEADERS.some((e) => e.toLowerCase() === k.toLowerCase())
    ),
  ];

  const headerLine = keys.join('\t');
  const dataLines = rows.map((r) =>
    keys
      .map((k) => {
        const v = r[k];
        if (v === null || v === undefined) return '';
        // Avoid tabs/newlines inside a cell breaking the TSV
        return String(v).replace(/[\t\r\n]+/g, ' ');
      })
      .join('\t')
  );

  return [headerLine, ...dataLines].join('\n');
}

export default function ImportModal({ onClose, onSuccess }) {
  const [step, setStep] = useState('input');
  const [text, setText] = useState('');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [fileName, setFileName] = useState('');
  const fileRef = useRef(null);

  const sample = useMemo(() => EXPECTED_HEADERS.join('\t'), []);

  const handleParse = () => {
    setError('');
    try {
      const { rows: parsed } = parseText(text);
      if (parsed.length === 0) {
        setError(
          'No valid rows found. Make sure the header row matches the template and there is at least one data row with Name or Sku.'
        );
        return;
      }
      setRows(parsed);
      setStep('preview');
    } catch (e) {
      setError('Could not parse input: ' + e.message);
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setFileName(file.name);

    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
        // ---- Excel path ----
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheetName = wb.SheetNames[0];
        if (!firstSheetName) {
          setError('The workbook has no sheets.');
          return;
        }
        const sheet = wb.Sheets[firstSheetName];
        const jsonRows = XLSX.utils.sheet_to_json(sheet, {
          defval: '',
          raw: false,       // gives formatted strings (dates, numbers) — easier for our parsers
          blankrows: false,
        });
        if (!jsonRows.length) {
          setError('The first sheet appears to be empty.');
          return;
        }
        const tsv = xlsxRowsToTsv(jsonRows);
        setText(tsv);
      } else {
        // ---- CSV / TXT / pasted ----
        const content = await file.text();
        setText(content);
      }
    } catch (err) {
      console.error(err);
      setError('Could not read file: ' + (err?.message || err));
    }
  };

  const handleImport = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/pharmacy/import', { items: rows });
      setResult(res.data);
      setStep('done');
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error(err);
      setError(
        err?.response?.data?.message ||
          err.message ||
          'Import failed. Check the server logs.'
      );
    } finally {
      setBusy(false);
    }
  };

  const previewRows = rows.slice(0, 50);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 1100, width: '95%', maxHeight: '90vh', overflow: 'auto' }}
      >
        <div className="modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Import Pharmacy Data</h2>
          <button type="button" className="btn" onClick={onClose}>✕</button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ margin: '0 0 12px' }}>
            {error}
          </div>
        )}

        {step === 'input' && (
          <div>
            <p>
              Paste rows (tab-separated, like Excel/Sheets), <b>upload an Excel file</b> (
              <code>.xlsx</code> / <code>.xls</code>), or upload a <code>.csv</code> /{' '}
              <code>.txt</code>. The first row must be the header.
            </p>

            <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => setText(sample)}
              >
                Insert header template
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => fileRef.current?.click()}
              >
                📁 Choose Excel / CSV file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv,text/plain"
                onChange={handleFile}
                style={{ display: 'none' }}
              />
              {fileName && (
                <span style={{ alignSelf: 'center', color: '#6b7280', fontSize: 12 }}>
                  Loaded: <b>{fileName}</b>
                </span>
              )}
            </div>

            <textarea
              className="input"
              style={{ width: '100%', minHeight: 220, fontFamily: 'monospace', fontSize: 12 }}
              placeholder="Paste your TSV/CSV data here, or choose an Excel file above…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!text.trim()}
                onClick={handleParse}
              >
                Preview →
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div>
            <p>
              Parsed <b>{rows.length}</b> row(s). Showing first {previewRows.length}.
              {rows.length > previewRows.length && ' (rest will still import)'}
            </p>

            <div style={{ overflow: 'auto', maxHeight: '50vh', border: '1px solid #ddd', borderRadius: 6 }}>
              <table className="table" style={{ fontSize: 12, minWidth: 1400 }}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Name</th>
                    <th>SKU</th>
                    <th>Generic</th>
                    <th>Brand</th>
                    <th>Manufacturer</th>
                    <th>Category</th>
                    <th>Dosage</th>
                    <th>Pack</th>
                    <th>MRP</th>
                    <th>Cost</th>
                    <th>Sell</th>
                    <th>Stock</th>
                    <th>GST</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((r, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{r.name}</td>
                      <td>{r.sku}</td>
                      <td>{r.generic_name}</td>
                      <td>{r.brand_name}</td>
                      <td>{r.manufacturer_name}</td>
                      <td>{r.category_name}</td>
                      <td>{r.dosage_form}</td>
                      <td>{r.pack_type}</td>
                      <td>{r.mrp}</td>
                      <td>{r.cost_price}</td>
                      <td>{r.selling_price}</td>
                      <td>{r.stock}</td>
                      <td>{r.gst_rate}</td>
                      <td>{String(r.is_active)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 12 }}>
              <button type="button" className="btn" onClick={() => setStep('input')}>
                ← Back
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={onClose}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={handleImport}
                >
                  {busy ? 'Importing…' : `Import ${rows.length} row(s)`}
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div>
            <h3>✅ Import complete</h3>
            <pre style={{ background: '#f6f6f6', padding: 12, borderRadius: 6, fontSize: 12 }}>
              {JSON.stringify(result, null, 2)}
            </pre>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}