// frontend/src/components/layout/Sidebar.jsx
import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ADMIN_LEAD = ['admin', 'lead'];

const LINKS = [
  { to: '/dashboard', icon: '📊', label: 'Dashboard' },

  // 🔽 Collapsible group
  {
    key: 'products-group',
    icon: '📦',
    label: 'Products',
    roles: ADMIN_LEAD,
    children: [
      { to: '/products', icon: '💊', label: 'Medtech', roles: ADMIN_LEAD },
      { to: '/pharmacy', icon: '🧪', label: 'Pharmacy', roles: ADMIN_LEAD },
      { to: '/dental', icon: '🦷', label: 'Dental', roles: ADMIN_LEAD },
    ],
  },

  { to: '/inventory', icon: '🏥', label: 'Inventory', roles: ADMIN_LEAD },
  { to: '/manufacturers', icon: '🏭', label: 'Manufacturers', roles: ADMIN_LEAD },
  { to: '/distributors', icon: '🚚', label: 'Distributors', roles: ADMIN_LEAD },
  { to: '/customers', icon: '👥', label: 'Customers', roles: ['admin', 'sales'] },

  { to: '/quotations', icon: '📝', label: 'Quotations', roles: ['lead', 'sales'] },
  { to: '/invoice', icon: '🧾', label: 'Invoice', roles: ['lead', 'sales'] },
  { to: '/sales/requirements', icon: '📋', label: 'Requirement Details', roles: ['lead', 'sales'] },

  { to: '/ledger', icon: '📒', label: 'Ledgers', roles: ADMIN_LEAD },
  { to: '/users', icon: '🔐', label: 'Users', roles: ['admin'] },
];

// helper: does the current user see this link?
const canSee = (link, role) => !link.roles || link.roles.includes(role);

// helper: only the children the user is allowed to see
const visibleChildren = (group, role) =>
  (group.children || []).filter((c) => canSee(c, role));

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role;

  // ⚠️ ADMIN mode: show ONLY the Products group (Medtech, Pharmacy, Dental).
  // Everything else in the sidebar is hidden for admin.
  // For lead / sales, fall back to the normal role-based filter below.
  const ADMIN_VISIBLE_KEYS = new Set(['products-group']);

  const visible = LINKS.filter((l) => {
    if (role === 'admin') {
      // admin: only the products group, and only if it has children
      if (l.key !== 'products-group' && l.to !== undefined) return false;
      if (l.children) return visibleChildren(l, role).length > 0;
      return false;
    }
    // non-admin: normal role filter
    if (!canSee(l, role)) return false;
    if (l.children) return visibleChildren(l, role).length > 0;
    return true;
  });

  const linkClass = ({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`;

  // Which groups should be open by default?
  const initialOpen = {};
  visible.forEach((l) => {
    if (l.children) {
      initialOpen[l.key] = visibleChildren(l, role).some((c) =>
        location.pathname.startsWith(c.to)
      );
    }
  });
  const [openGroups, setOpenGroups] = useState(initialOpen);

  // Keep in sync if the user navigates via browser back/forward
  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      visible.forEach((l) => {
        if (l.children) {
          const isChildActive = visibleChildren(l, role).some((c) =>
            location.pathname.startsWith(c.to)
          );
          if (isChildActive) next[l.key] = true;
        }
      });
      return next;
    });
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleGroup = (key) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <img src="/primaria%20(1).png" alt="Primaria Health Care" />
      </div>

      <nav className="sidebar-nav">
        {visible.map((l) => {
          // ---------- Collapsible group ----------
          if (l.children) {
            const kids = visibleChildren(l, role);
            const isOpen = !!openGroups[l.key];
            const isChildActive = kids.some((c) =>
              location.pathname.startsWith(c.to)
            );

            return (
              <div key={l.key} className="sidebar-group">
                <button
                  type="button"
                  className={`sidebar-link sidebar-group-toggle${isChildActive ? ' active' : ''}`}
                  onClick={() => toggleGroup(l.key)}
                  aria-expanded={isOpen}
                >
                  <span>{l.icon}</span>
                  <span style={{ flex: 1, textAlign: 'left' }}>{l.label}</span>
                  <span
                    className={`sidebar-caret${isOpen ? ' open' : ''}`}
                    aria-hidden="true"
                  >
                    ▾
                  </span>
                </button>

                {isOpen && (
                  <div className="sidebar-submenu">
                    {kids.map((c) => (
                      <NavLink
                        key={c.to}
                        to={c.to}
                        className={({ isActive }) =>
                          `sidebar-link sidebar-sublink${isActive ? ' active' : ''}`
                        }
                      >
                        <span>{c.icon}</span>
                        <span>{c.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          // ---------- Plain link ----------
          return (
            <NavLink key={l.to} to={l.to} className={linkClass}>
              <span>{l.icon}</span>
              <span>{l.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button type="button" className="sidebar-logout" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </aside>
  );
}