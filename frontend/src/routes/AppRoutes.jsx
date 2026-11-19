import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import MainLayout from '../components/layout/MainLayout';

import Login from '../pages/auth/Login';
import Dashboard from '../pages/dashboard/Dashboard';
import Products from '../pages/products/Products';
import Inventory from '../pages/inventory/Inventory';
import Manufacturers from '../pages/manufacturers/Manufacturers';
import Distributors from '../pages/distributors/Distributors';
import Customers from '../pages/customers/Customers';
import Purchases from '../pages/purchases/Purchases';
import Sales from '../pages/sales/Sales';
import Invoices from '../pages/invoices/Invoices';
import Ledgers from '../pages/ledgers/Ledgers';
import Reports from '../pages/reports/Reports';
import Users from '../pages/users/Users';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />

          <Route element={<ProtectedRoute allowedRoles={['admin', 'lead']} />}>
            <Route path="/products" element={<Products />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/manufacturers" element={<Manufacturers />} />
            <Route path="/distributors" element={<Distributors />} />
            <Route path="/purchases" element={<Purchases />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin', 'sales']} />}>
            <Route path="/customers" element={<Customers />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/invoices" element={<Invoices />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin', 'lead', 'sales']} />}>
            <Route path="/ledgers" element={<Ledgers />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin', 'lead']} />}>
            <Route path="/reports" element={<Reports />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
            <Route path="/users" element={<Users />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}