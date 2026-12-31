// frontend/src/pages/dashboard/Dashboard.jsx
import { useEffect, useState } from 'react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '../../utils/format'; // Assuming you have this helper
import { Link } from 'react-router-dom';
export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axiosClient.get('/dashboard/admin');
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) setError('Could not load dashboard data.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <div className="page"><p>Loading…</p></div>;
  if (error) return <div className="page"><div className="alert-error">{error}</div></div>;

  const {
    invoices = { total_count: 0, total_amount: 0, today_count: 0, today_amount: 0, recent: [] },
    quotations = { total_count: 0, total_amount: 0, today_count: 0, today_amount: 0, recent: [] },
  } = data || {};

  return (
    <div className="page">
      <div className="page-header">
        <h1>Welcome, {user?.name || 'User'}</h1>
      </div>

      {/* ================= STATS GRID ================= */}
      <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {/* Invoice Stats */}
        <div className="stat-card">
          <div className="stat-label">Total Invoices Generated</div>
          <div className="stat-value">{invoices.total_count}</div>
          <div className="stat-subtext" style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            {formatCurrency(invoices.total_amount)} total value
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Invoices Today</div>
          <div className="stat-value">{invoices.today_count}</div>
          <div className="stat-subtext" style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            {formatCurrency(invoices.today_amount)} today
          </div>
        </div>

        {/* Quotation Stats */}
        <div className="stat-card">
          <div className="stat-label">Total Quotations</div>
          <div className="stat-value">{quotations.total_count}</div>
          <div className="stat-subtext" style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            {formatCurrency(quotations.total_amount)} total value
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Quotations Today</div>
          <div className="stat-value">{quotations.today_count}</div>
          <div className="stat-subtext" style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            {formatCurrency(quotations.today_amount)} today
          </div>
        </div>
      </div>

      {/* ================= RECENT INVOICES ================= */}
      <div className="card mb-16">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Recent Invoices</h3>
<Link to="/invoice" style={{ fontSize: 14, color: '#2563eb', textDecoration: 'none' }}>View All →</Link>   </div>
        {invoices.recent.length === 0 ? (
          <p className="empty">No invoices yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Customer</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoices.recent.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.invoice_number}</td>
                  <td>{inv.customer_name}</td>
                  <td>{inv.date}</td>
                  <td style={{ textAlign: 'right', fontWeight: 500 }}>
                    {formatCurrency(inv.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ================= RECENT QUOTATIONS ================= */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Recent Quotations</h3>
<Link to="/quotations?tab=saved" style={{ fontSize: 14, color: '#2563eb', textDecoration: 'none' }}>View All →</Link>        </div>
        {quotations.recent.length === 0 ? (
          <p className="empty">No quotations yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Quotation #</th>
                <th>Customer</th>
                <th>Date</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {quotations.recent.map((quote) => (
                <tr key={quote.id}>
                  <td>{quote.quotation_number}</td>
                  <td>{quote.customer_name}</td>
                  <td>{quote.date}</td>
                  <td style={{ textAlign: 'right', fontWeight: 500 }}>
                    {formatCurrency(quote.amount)}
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