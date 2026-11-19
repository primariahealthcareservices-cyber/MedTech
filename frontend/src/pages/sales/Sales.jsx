import { useEffect, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import Table from '../../components/common/Table';
import { salesApi } from '../../api';
import { formatCurrency, formatDate, statusBadgeClass } from '../../utils/format';

export default function Sales() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await salesApi.list();
      // ✅ Safely extract array
      if (Array.isArray(res)) setRows(res);
      else if (res && Array.isArray(res.data)) setRows(res.data);
      else if (res && Array.isArray(res.sales)) setRows(res.sales);
      else setRows([]);
    } catch (err) {
      console.error("Failed to load sales", err);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const columns = [
    { key: 'sale_number', label: 'Sale No' },
    { key: 'customer_name', label: 'Customer', render: (r) => r.customer_name || 'Walk-in' },
    { key: 'sale_date', label: 'Date', render: (r) => formatDate(r.sale_date || r.created_at) },
    { key: 'total_amount', label: 'Amount', render: (r) => formatCurrency(r.total_amount || r.total) },
    { key: 'payment_status', label: 'Status', render: (r) => (
      <span className={`badge ${statusBadgeClass(r.payment_status)}`}>
        {r.payment_status || 'Unpaid'}
      </span>
    )},
  ];

  return (
    <>
      <PageHeader title="Sales" />
      <Table columns={columns} rows={rows} loading={loading} emptyText="No sales found" />
    </>
  );
}