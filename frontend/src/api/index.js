import axiosClient from './axiosClient';

const crud = (base) => ({
  list: (params) => axiosClient.get(base, { params }).then((r) => r.data),
  get: (id) => axiosClient.get(`${base}/${id}`).then((r) => r.data),
  create: (data) => axiosClient.post(base, data).then((r) => r.data),
  update: (id, data) => axiosClient.put(`${base}/${id}`, data).then((r) => r.data),
  remove: (id) => axiosClient.delete(`${base}/${id}`).then((r) => r.data),
});

export const productsApi = crud('/products');
export const manufacturersApi = crud('/manufacturers');
export const distributorsApi = crud('/distributors');
export const customersApi = crud('/customers');
export const purchasesApi = crud('/purchases');
export const salesApi = crud('/sales');
export const invoicesApi = crud('/invoices');
export const usersApi = crud('/users');

export const inventoryApi = {
  movements: (params) => axiosClient.get('/inventory/movements', { params }).then((r) => r.data),
  alerts: () => axiosClient.get('/inventory/alerts').then((r) => r.data),
  adjust: (data) => axiosClient.post('/inventory/adjust', data).then((r) => r.data),
  history: (productId) => axiosClient.get(`/inventory/product/${productId}/history`).then((r) => r.data),
};

export const ledgersApi = {
  list: (type, params) => axiosClient.get(`/ledgers/${type}`, { params }).then((r) => r.data),
  summary: (type) => axiosClient.get(`/ledgers/${type}/summary`).then((r) => r.data),
};

export const reportsApi = {
  sales: (params) => axiosClient.get('/reports/sales', { params }).then((r) => r.data),
  purchases: (params) => axiosClient.get('/reports/purchases', { params }).then((r) => r.data),
  gst: (params) => axiosClient.get('/reports/gst', { params }).then((r) => r.data),
};

export const dashboardApi = {
  admin: () => axiosClient.get('/dashboard/admin').then((r) => r.data),
  lead: () => axiosClient.get('/dashboard/lead').then((r) => r.data),
  sales: () => axiosClient.get('/dashboard/sales').then((r) => r.data),
};

export const updateSaleStatus = (id, status) =>
  axiosClient.put(`/sales/${id}/status`, { status }).then((r) => r.data);

export const createInvoiceFromSale = (data) =>
  axiosClient.post('/invoices/from-sale', data).then((r) => r.data);

export const recordInvoicePayment = (id, data) =>
  axiosClient.post(`/invoices/${id}/payment`, data).then((r) => r.data);

export const downloadInvoicePdf = async (id, invoiceNumber) => {
  const res = await axiosClient.get(`/invoices/${id}/pdf`, { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber || 'invoice'}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

export const exportSalesExcel = async () => {
  const res = await axiosClient.get('/reports/export/sales', { responseType: 'blob' });
  const url = window.URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sales_report.xlsx';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};