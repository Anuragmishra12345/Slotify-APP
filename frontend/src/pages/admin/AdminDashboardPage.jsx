import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarCheck, CheckCircle2, Clock, Users } from 'lucide-react';
import adminApi from '../../api/adminApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

import { formatDateTime } from '../../utils/dateTime';

export default function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [pendingVenues, setPendingVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // B11 & V13
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    Promise.all([adminApi.getDashboard({ signal: controller.signal }), adminApi.getVenues('PENDING', { signal: controller.signal })])
      .then(([dashRes, pendingRes]) => {
        if (!active) return;
        setDashboard(dashRes.data);
        setPendingVenues(Array.isArray(pendingRes.data) ? pendingRes.data : []);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err, 'Failed to load admin dashboard metrics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <DashboardLayout
      title="Admin Dashboard"
      subtitle="Platform-wide metrics across Auth, Venue, and Booking microservices"
      actions={
        <Link to="/admin/venues/review" className="btn btn-primary">
          Review Pending Venues ({pendingVenues.length})
        </Link>
      }
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingSpinner message="Aggregating cross-service metrics..." />
      ) : !dashboard ? (
        <EmptyState title="Dashboard unavailable" description="Refresh the page to retry loading metrics." />
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <div className="stat-card">
              <div>
                <div className="stat-label">Pending Venues</div>
                <div className="stat-value" style={{ color: 'var(--accent-amber)' }}>
                  {dashboard?.pendingVenues ?? pendingVenues.length}
                </div>
              </div>
              <div
                className="stat-icon"
                style={{ background: 'var(--accent-amber-bg)', color: 'var(--accent-amber)' }}
              >
                <Clock size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Approved Venues</div>
                <div className="stat-value">{dashboard?.approvedVenues ?? 0}</div>
              </div>
              <div className="stat-icon">
                <CheckCircle2 size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Registered Users</div>
                <div className="stat-value">{dashboard?.totalUsers ?? 0}</div>
              </div>
              <div className="stat-icon">
                <Users size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Total Bookings</div>
                <div className="stat-value">{dashboard?.totalBookings ?? 0}</div>
              </div>
              <div className="stat-icon">
                <CalendarCheck size={20} />
              </div>
            </div>
          </div>

          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            {/* Top Pending Venues */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Venues Awaiting Approval</h2>
                <Link to="/admin/venues/review" className="btn btn-ghost btn-sm">
                  Review All
                </Link>
              </div>
              <div className="card-body">
                {pendingVenues.length === 0 ? (
                  <EmptyState
                    icon={Building2}
                    title="Queue is clear"
                    description="No pending venue submissions require review right now."
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {pendingVenues.slice(0, 5).map((v) => (
                      <div
                        key={v.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          border: '1px solid var(--border-color)',
                          borderRadius: 'var(--radius-md)',
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700 }}>{v.name}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {v.city} · {v.address}
                          </div>
                        </div>
                        <StatusBadge status={v.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Platform Bookings */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Platform Activity</h2>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Confirmed: {dashboard?.confirmedBookings ?? 0}
                </span>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {!dashboard?.recentBookings || dashboard.recentBookings.length === 0 ? (
                  <div style={{ padding: 20 }}>
                    <EmptyState
                      title="No recent bookings"
                      description="Recent customer reservations across all venues will appear here."
                    />
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Venue / Court</th>
                          <th>Start</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dashboard.recentBookings.slice(0, 6).map((b) => (
                          <tr key={b.id || b.bookingId}>
                            <td>
                              <strong>{b.bookingReference || `SLT-${b.id}`}</strong>
                            </td>
                            <td>
                              <div style={{ fontWeight: 600 }}>{b.venueName || 'Venue'}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {b.resourceName}
                              </div>
                            </td>
                            <td>{formatDateTime(b.startAt)}</td>
                            <td>
                              <StatusBadge status={b.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
