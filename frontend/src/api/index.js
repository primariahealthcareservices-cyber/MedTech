import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001/api',
  headers: { 'Content-Type': 'application/json' },
});
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      localStorage.removeItem('token');
    }
    return Promise.reject(error);
  }
);

// ---------- AUTH ----------
export const authApi = {
  login: (data) => api.post('/auth/login', data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout'),
};

// ---------- USERS ----------
export const usersApi = {
  list: () => api.get('/users').then((r) => r.data),
  get: (id) => api.get(`/users/${id}`).then((r) => r.data),
  create: (data) => api.post('/users', data).then((r) => r.data),
  update: (id, data) => api.put(`/users/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/users/${id}`).then((r) => r.data),
};

// ---------- PRODUCTS ----------
export const productsApi = {
  list: (params) => api.get('/products', { params }).then((r) => r.data),
  get: (id) => api.get(`/products/${id}`).then((r) => r.data),
  create: (data) => api.post('/products', data).then((r) => r.data),
  update: (id, data) => api.put(`/products/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data),
  updateStock: (id, data) =>
    api.patch(`/products/${id}/stock`, data).then((r) => r.data),
};

// ---------- MANUFACTURERS ----------
export const manufacturersApi = {
  list: () => api.get('/manufacturers').then((r) => r.data),
  get: (id) => api.get(`/manufacturers/${id}`).then((r) => r.data),
  create: (data) => api.post('/manufacturers', data).then((r) => r.data),
  update: (id, data) => api.put(`/manufacturers/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/manufacturers/${id}`).then((r) => r.data),
};

// ---------- DISTRIBUTORS ----------
export const distributorsApi = {
  list: () => api.get('/distributors').then((r) => r.data),
  get: (id) => api.get(`/distributors/${id}`).then((r) => r.data),
  create: (data) => api.post('/distributors', data).then((r) => r.data),
  update: (id, data) => api.put(`/distributors/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/distributors/${id}`).then((r) => r.data),
};

// ---------- CUSTOMERS ----------
export const customersApi = {
  list: () => api.get('/customers').then((r) => r.data),
  get: (id) => api.get(`/customers/${id}`).then((r) => r.data),
  create: (data) => api.post('/customers', data).then((r) => r.data),
  update: (id, data) => api.put(`/customers/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/customers/${id}`).then((r) => r.data),
};

// ---------- PURCHASES ----------
export const purchasesApi = {
  list: () => api.get('/purchases').then((r) => r.data),
  get: (id) => api.get(`/purchases/${id}`).then((r) => r.data),
  create: (data) => api.post('/purchases', data).then((r) => r.data),
  update: (id, data) => api.put(`/purchases/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/purchases/${id}`).then((r) => r.data),
};

// ---------- SALES ----------
export const salesApi = {
  list: () => api.get('/sales').then((r) => r.data),
  get: (id) => api.get(`/sales/${id}`).then((r) => r.data),
  create: (data) => api.post('/sales', data).then((r) => r.data),
  update: (id, data) => api.put(`/sales/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/sales/${id}`).then((r) => r.data),
  updateStatus: (id, status) =>
    api.patch(`/sales/${id}/status`, { status }).then((r) => r.data),
};

// ---------- INVOICES ----------
export const invoicesApi = {
  list: () => api.get('/invoices').then((r) => r.data),
  get: (id) => api.get(`/invoices/${id}`).then((r) => r.data),
  create: (data) => api.post('/invoices', data).then((r) => r.data),
  update: (id, data) => api.put(`/invoices/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/invoices/${id}`).then((r) => r.data),

  uploadPdf: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post(`/invoices/${id}/pdf`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  downloadPdf: async (id, fallbackName = 'invoice.pdf') => {
    const response = await api.get(`/invoices/${id}/pdf`, {
      responseType: 'blob',
    });
    let filename = fallbackName;
    const cd = response.headers['content-disposition'];
    if (cd) {
      const match = cd.match(/filename="?(.+?)"?$/);
      if (match && match[1]) filename = match[1];
    }
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  downloadPdfUrl: (id) => {
    const base = api.defaults.baseURL || '';
    return `${base}/invoices/${id}/pdf`;
  },
};

// ---------- PDF HELPERS (named exports for pages) ----------
export const downloadInvoicePdf = (id, fallbackName = 'invoice.pdf') =>
  invoicesApi.downloadPdf(id, fallbackName);

export const downloadInvoicePdfUrl = (id) => invoicesApi.downloadPdfUrl(id);

// ---------- INVENTORY ----------
export const inventoryApi = {
  movements: () => api.get('/inventory/movements').then((r) => r.data),
  alerts: () => api.get('/inventory/alerts').then((r) => r.data),
  adjust: (data) => api.post('/inventory/adjust', data).then((r) => r.data),

  // Extended:
  summary: () => api.get('/inventory/summary').then((r) => r.data),
  searchSuppliers: (q) =>
    api.get('/inventory/search-suppliers', { params: { q } }).then((r) => r.data),
  productsBySupplier: (type, id) =>
    api
      .get('/inventory/products-by-supplier', { params: { type, id } })
      .then((r) => r.data),
};

// ---------- LEDGERS ----------
export const ledgersApi = {
  customerSummary: () =>
    api.get('/ledgers/customer/summary').then((r) => r.data),
  customer: (id) =>
    api
      .get(id ? `/ledgers/customer/${id}` : '/ledgers/customer')
      .then((r) => r.data),
  manufacturerSummary: () =>
    api.get('/ledgers/manufacturer/summary').then((r) => r.data),
  manufacturer: (id) =>
    api.get(`/ledgers/manufacturer/${id}`).then((r) => r.data),
  distributorSummary: () =>
    api.get('/ledgers/distributor/summary').then((r) => r.data),
  distributor: (id) =>
    api.get(`/ledgers/distributor/${id}`).then((r) => r.data),
  cash: () => api.get('/ledgers/cash').then((r) => r.data),
  bank: () => api.get('/ledgers/bank').then((r) => r.data),

  list: (type) => {
    const map = {
      customer: '/ledgers/customer',
      manufacturer: '/ledgers/manufacturer',
      distributor: '/ledgers/distributor',
      cash: '/ledgers/cash',
      bank: '/ledgers/bank',
    };
    return api.get(map[type] || '/ledgers/customer').then((r) => r.data);
  },

  summary: (type) => {
    const map = {
      customer: '/ledgers/customer/summary',
      manufacturer: '/ledgers/manufacturer/summary',
      distributor: '/ledgers/distributor/summary',
    };
    const url = map[type];
    if (!url) return Promise.resolve([]);
    return api.get(url).then((r) => r.data);
  },
};

// ---------- PAYMENTS ----------
export const paymentsApi = {
  list: () => api.get('/payments').then((r) => r.data),
  get: (id) => api.get(`/payments/${id}`).then((r) => r.data),
  create: (data) => api.post('/payments', data).then((r) => r.data),
  remove: (id) => api.delete(`/payments/${id}`).then((r) => r.data),
};

// ---------- REQUIREMENTS ----------
export const requirementsApi = {
  list: () => api.get('/requirements').then((r) => r.data),
  get: (id) => api.get(`/requirements/${id}`).then((r) => r.data),
  create: (data) => api.post('/requirements', data).then((r) => r.data),
  update: (id, data) => api.put(`/requirements/${id}`, data).then((r) => r.data),
  remove: (id) => api.delete(`/requirements/${id}`).then((r) => r.data),
};

// ---------- DASHBOARD ----------
export const dashboardApi = {
  stats: () => api.get('/dashboard/stats').then((r) => r.data),
  summary: () => api.get('/dashboard/summary').then((r) => r.data),
  admin: () => api.get('/dashboard/admin').then((r) => r.data),

  async loadAll() {
    const [sales, invoices, alerts, movements] = await Promise.all([
      salesApi.list().catch(() => []),
      invoicesApi.list().catch(() => []),
      inventoryApi.alerts().catch(() => ({ low_stock: [], out_of_stock: [] })),
      inventoryApi.movements().catch(() => []),
    ]);
    return { sales, invoices, alerts, movements };
  },
};

export default api;