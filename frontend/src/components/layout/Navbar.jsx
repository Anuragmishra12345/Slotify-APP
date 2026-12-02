import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const location = useLocation();
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutRef = useRef(false);
  const menuRef = useRef(null);

  useEffect(() => { setMobileOpen(false); }, [location.key]);
  useEffect(() => {
    if (!mobileOpen) return;
    const close = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuRef.current?.focus();
      }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [mobileOpen]);

  const handleLogout = async () => {
    if (logoutRef.current) return;
    logoutRef.current = true;
    setLoggingOut(true);
    try {
      await logout();
      setMobileOpen(false);
      navigate('/login', { replace: true });
    } finally {
      logoutRef.current = false;
      setLoggingOut(false);
    }
  };

  const role = user?.role;
  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark">
            <CalendarCheck size={18} />
          </span>
          <span>Sports Slotify</span>
        </Link>

        <nav className="nav-links" aria-label="Main Navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/venues" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Explore Venues
          </NavLink>

          {isAuthenticated && role === 'CUSTOMER' && (
            <NavLink
              to="/my-bookings"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              My Bookings
            </NavLink>
          )}

          {isAuthenticated && role === 'MANAGER' && (
            <NavLink
              to="/manager/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Manager Portal
            </NavLink>
          )}

          {isAuthenticated && role === 'ADMIN' && (
            <NavLink
              to="/admin/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Admin Console
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Get Started
              </Link>
            </>
          ) : (
            <>
              <Link to="/profile" className="nav-user-pill" title="Account Profile">
                <span className="nav-avatar">{initials}</span>
                <span>{user?.name?.split(' ')[0] || 'Account'}</span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    padding: '1px 6px',
                    borderRadius: 999,
                    background: 'var(--bg-subtle)',
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                  }}
                >
                  {role}
                </span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout} disabled={loggingOut}
                title="Sign out"
              >
                <LogOut size={15} />
                {loggingOut ? 'Signing out...' : 'Logout'}
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          ref={menuRef}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div id="mobile-navigation" className="mobile-navigation"
          style={{
            background: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-color)',
            padding: '14px 20px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <Link to="/" className="nav-link" onClick={() => setMobileOpen(false)}>
            Home
          </Link>
          <Link to="/venues" className="nav-link" onClick={() => setMobileOpen(false)}>
            Explore Venues
          </Link>

          {isAuthenticated && role === 'CUSTOMER' && (
            <Link to="/my-bookings" className="nav-link" onClick={() => setMobileOpen(false)}>
              My Bookings
            </Link>
          )}
          {isAuthenticated && role === 'MANAGER' && (
            <Link to="/manager/dashboard" className="nav-link" onClick={() => setMobileOpen(false)}>
              Manager Portal
            </Link>
          )}
          {isAuthenticated && role === 'ADMIN' && (
            <Link to="/admin/dashboard" className="nav-link" onClick={() => setMobileOpen(false)}>
              Admin Console
            </Link>
          )}

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '6px 0' }} />

          {!isAuthenticated ? (
            <div style={{ display: 'flex', gap: 10 }}>
              <Link
                to="/login"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setMobileOpen(false)}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="btn btn-primary btn-sm"
                style={{ flex: 1 }}
                onClick={() => setMobileOpen(false)}
              >
                Get Started
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Link
                to="/profile"
                className="nav-link"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => setMobileOpen(false)}
              >
                <User size={15} /> {user?.name} ({role})
              </Link>
              <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleLogout} disabled={loggingOut}>
                {loggingOut ? 'Signing out...' : 'Logout'}
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
