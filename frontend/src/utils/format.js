export const formatCurrency = (value) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(value) || 0);
};
export const formatDate = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: '2-digit' });
};
export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN');
};
export const statusBadgeClass = (status) => {
  const s = (status || '').toLowerCase();
  if (['paid', 'delivered', 'confirmed', 'active'].includes(s)) return 'badge-success';
  if (['partial', 'processing', 'dispatched', 'pending'].includes(s)) return 'badge-warning';
  if (['cancelled', 'failed', 'inactive'].includes(s)) return 'badge-danger';
  return 'badge-gray';
};