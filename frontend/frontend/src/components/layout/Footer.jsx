import { Link } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-mark" style={{ width: 28, height: 28 }}>
            <CalendarCheck size={15} />
          </span>
          <div>
            <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>
              Sports Slotify
            </strong>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Real-time sports court &amp; ground slot booking
            </div>
          </div>
        </div>

        <div className="footer-links">
          <Link to="/venues">Browse Venues</Link>
          <Link to="/register">List Your Venue</Link>
          <Link to="/login">Sign In</Link>
          <span style={{ color: 'var(--text-muted)' }}>
            © {new Date().getFullYear()} Sports Slotify
          </span>
        </div>
      </div>
    </footer>
  );
}
