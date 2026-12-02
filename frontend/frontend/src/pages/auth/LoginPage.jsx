import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { getLandingPathForRole, useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../api/axiosClient';
import ErrorAlert from '../../components/common/ErrorAlert';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const userData = await login({ email: email.trim(), password });
      const redirectFrom = location.state?.from;
      if (redirectFrom?.pathname && userData?.role === 'CUSTOMER') {
        navigate(`${redirectFrom.pathname}${redirectFrom.search || ''}`, { replace: true });
      } else {
        navigate(getLandingPathForRole(userData?.role), { replace: true });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="card-body" style={{ padding: 28 }}>
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontSize: '1.5rem', marginBottom: 6 }}>Welcome back</h1>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              Sign in to book courts, manage venues, or review submissions.
            </p>
          </div>

          <ErrorAlert message={error} onDismiss={() => setError('')} />

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                className="form-control"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                className="form-control"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: 6 }}
              disabled={submitting}
            >
              <LogIn size={17} />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              marginTop: 20,
              marginBottom: 0,
              fontSize: '0.88rem',
              color: 'var(--text-secondary)',
            }}
          >
            New to Sports Slotify?{' '}
            <Link to="/register" style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
