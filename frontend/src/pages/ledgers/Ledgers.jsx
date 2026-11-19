import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import { ledgersApi } from '../../api';
import { formatCurrency, formatDate } from '../../utils/format';

const TYPES = [
  { value: 'customer', label: 'Customer' },
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'distributor', label: 'Distributor' },
  { value: 'cash', label: 'Cash' },
  { value: 'bank', label: 'Bank' },
];

// ✅ Helper to safely extract arrays
const extractArray = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
};

export default function Ledgers() {
  const [type, setType] = useState('customer');
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [r, s] = await Promise.all([
        ledgersApi.list(type).catch(() => []),
        ['customer', 'manufacturer', 'distributor'].includes(type) 
          ? ledgersApi.summary(type).catch(() => []) 
          : Promise.resolve([]),
      ]);
      
      // ✅ Safely set arrays
      setRows(extractArray(r));
      setSummary(extractArray(s));
    } catch (err) {
      console.error("Failed to load ledgers:", err);
      setError("Failed to load ledger data. Please try again later.");
      setRows([]);
      setSummary([]);
    } finally { 
      setLoading(false); 
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [type]);

  const columns = [
    { key: 'entry_date', label: 'Date', render: (r) => formatDate(r.entry_date) },
    { key: 'description', label: 'Description' },
    { key: 'debit', label: 'Debit', render: (r) => formatCurrency(r.debit) },
    { key: 'credit', label: 'Credit', render: (r) => formatCurrency(r.credit) },
    { key: 'balance', label: 'Balance', render: (r) => formatCurrency(r.balance) },
  ];

  return (
    <>
      <PageHeader
        title="Ledgers"
        actions={
          <select value={type} onChange={(e) => setType(e.target.value)} style={{ width: 200 }}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label} Ledger</option>)}
          </select>
        }
      />

      {error && <div className="login-error mb-16">{error}</div>}

      {summary.length > 0 && (
        <div className="card mb-16">
          <h3 style={{ marginBottom: 12 }}>Balances</h3>
          <table>
            <thead><tr><th>Party</th><th className="text-right">Outstanding</th></tr></thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s.party_id}>
                  <td>{s.party_name}</td>
                  <td className="text-right">{formatCurrency(s.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 style={{ marginBottom: 12 }}>Transactions</h3>
      <Table columns={columns} rows={rows} loading={loading} emptyText="No ledger entries" />
    </>
  );
}