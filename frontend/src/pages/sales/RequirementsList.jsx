import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import { requirementsApi } from '../../api';
import { formatDate, statusBadgeClass } from '../../utils/format';

const priorityBadge = (p) => {
  const map = {
    low: 'badge-muted',
    medium: 'badge-info',
    high: 'badge-warning',
    urgent: 'badge-danger',
  };
  return map[p] || 'badge-muted';
};

export default function RequirementsList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const data = await requirementsApi.list();   // already unwrapped by crud()
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load requirements', err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this requirement?')) return;
    try {
      await requirementsApi.remove(id);
      load();
    } catch (err) {
      console.error('Delete failed', err);
      alert('Failed to delete requirement');
    }
  };

  const columns = [
    { key: 'requirement_number', label: 'Req No' },
    { key: 'customer_name', label: 'Customer', render: (r) => r.customer_name || '—' },
    {
      key: 'requirement_date',
      label: 'Date',
      render: (r) => formatDate(r.requirement_date || r.created_at),
    },
    {
      key: 'items',
      label: 'Items',
      render: (r) => (Array.isArray(r.items) ? r.items.length : 0),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (r) => (
        <span className={`badge ${priorityBadge(r.priority)}`}>
          {r.priority || '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className={`badge ${statusBadgeClass(r.status)}`}>
          {r.status || 'open'}
        </span>
      ),
    },
    {
      key: 'expected_delivery_date',
      label: 'Expected Delivery',
      render: (r) =>
        r.expected_delivery_date ? formatDate(r.expected_delivery_date) : '—',
    },
    {
      key: 'actions',
      label: '',
      render: (r) => (
        <div className="table-actions">
          <Link to={`/sales/requirements/${r.id}/edit`} className="btn-link">
            Edit
          </Link>
          <button
            className="btn-link btn-link-danger"
            onClick={() => handleDelete(r.id)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Requirement Details" />
      <div style={{ marginBottom: '1rem' }}>
        <button
          className="btn-primary"
          onClick={() => navigate('/sales/requirements/new')}
        >
          + New Requirement
        </button>
      </div>
      <Table
        columns={columns}
        rows={rows}
        loading={loading}
        emptyText="No requirements found"
      />
    </>
  );
}