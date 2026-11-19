import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/constants';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div />
      <div className="navbar-user">
        <div className="user-badge">
          <span>{user?.name}</span>
          <span className={`role-chip role-${user?.role}`}>{ROLE_LABELS[user?.role]}</span>
        </div>
        <button className="btn-secondary btn-sm" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}