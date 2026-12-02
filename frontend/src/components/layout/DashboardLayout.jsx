import { NavLink } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  Layers,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const MANAGER_LINKS = [
  { to: '/manager/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/manager/venues', label: 'My Venues', icon: Building2 },
  { to: '/manager/resources', label: 'Courts & Resources', icon: Layers },
  { to: '/manager/schedule', label: 'Hours & Blocks', icon: CalendarClock },
  { to: '/manager/bookings', label: 'Venue Bookings', icon: ClipboardList },
];

const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
  { to: '/admin/venues/review', label: 'Venue Approvals', icon: ClipboardCheck },
  { to: '/admin/overview', label: 'Venues & Users', icon: Users },
];

export default function DashboardLayout({ title, subtitle, actions, children }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const links = isAdmin ? ADMIN_LINKS : MANAGER_LINKS;

  return (
    <div className="dashboard-shell">
      <nav className="dashboard-sidebar" aria-label="Portal Navigation">
        <div className="sidebar-section-label">
          {isAdmin ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={13} /> Platform Admin
            </span>
          ) : (
            'Venue Manager'
          )}
        </div>

        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <main className="dashboard-main">
        {(title || subtitle || actions) && (
          <div className="page-header">
            <div>
              {title && <h1 className="page-title">{title}</h1>}
              {subtitle && <p className="page-subtitle">{subtitle}</p>}
            </div>
            {actions && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{actions}</div>}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
