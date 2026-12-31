// frontend/src/routes/ProtectedRoute.jsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Log instead of silently redirecting to /dashboard.
    // This makes any future role/path mismatch obvious in the console.
    console.warn(
      `[ProtectedRoute] role="${user.role}" denied on "${window.location.pathname}"`,
      { allowedRoles }
    );
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
}