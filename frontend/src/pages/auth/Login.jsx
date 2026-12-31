import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/axiosClient';
// import './Login.css';

const LOGO = '/primaria (1).png'; // file in frontend/public

function Logo({ className }) {
  const [missing, setMissing] = useState(false);

  // Show the name as text if the image can't be loaded
  if (missing) {
    return (
      <div className={`${className} ml-text-logo`}>
        Med<span>Tech</span>
      </div>
    );
  }

  return (
    <img src={LOGO} alt="MedTech" className={className} onError={() => setMissing(true)} />
  );
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowSplash(false), 2800);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  if (showSplash) {
    return (
      <div className="ml-splash">
        <Logo className="ml-splash-logo" />
      </div>
    );
  }

  return (
    <div className="ml-page">
      <div className="ml-card">
        <div className="ml-header">
          <Logo className="ml-logo" />
          <h1>MedTech Portal</h1>
          <p>Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="ml-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="ml-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <p className="ml-error" role="alert">{error}</p>}

          <button type="submit" className="ml-button" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}