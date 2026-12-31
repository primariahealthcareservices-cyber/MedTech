export const ROLES = {
  ADMIN: 'admin',
  LEAD: 'lead',
  SALES: 'sales',
};

export const ROLE_LABELS = {
  admin: 'Admin',
  lead: 'Lead',
  sales: 'Sales',
};

export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: '📊', roles: ['admin', 'lead', 'sales'] },
  { path: '/products', label: 'Products', icon: '📦', roles: ['admin', 'lead'] },
  { path: '/inventory', label: 'Inventory', icon: '🏥', roles: ['admin', 'lead'] },
  { path: '/manufacturers', label: 'Manufacturers', icon: '🏭', roles: ['admin', 'lead'] },
  { path: '/distributors', label: 'Distributors', icon: '🚚', roles: ['admin', 'lead'] },
  { path: '/customers', label: 'Customers', icon: '👥', roles: ['admin', 'sales'] },
  { path: '/purchases', label: 'Purchases', icon: '🛒', roles: ['admin', 'lead'] },
  { path: '/sales', label: 'Sales', icon: '💼', roles: ['admin', 'sales'] },
  { path: '/invoices', label: 'Invoices', icon: '🧾', roles: ['admin', 'sales'] },
  { path: '/ledgers', label: 'Ledgers', icon: '📒', roles: ['admin', 'lead', 'sales'] },
  { path: '/reports', label: 'Reports', icon: '📈', roles: ['admin', 'lead'] },
  { path: '/users', label: 'Users', icon: '🔐', roles: ['admin'] },
  {
    path: '/sales/requirements',
    label: 'Requirement Details',
    icon: '📋',
    roles: ['admin', 'sales'], // ✅ REMOVED 'lead' from here
  },
];

export const SALE_STATUSES = ['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled'];
export const PAYMENT_STATUSES = ['pending', 'partial', 'paid'];
export const PAYMENT_MODES = ['cash', 'bank', 'upi', 'card'];