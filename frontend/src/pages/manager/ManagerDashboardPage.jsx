import { formatDateTime, parseBookingTime, getTodayIsoDate } from '../../utils/dateTime';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarCheck, CalendarClock, Layers, Plus } from 'lucide-react';
import venueApi from '../../api/venueApi';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage, isRequestCancelled } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

export default function ManagerDashboardPage() {
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');

    Promise.all([venueApi.getManagerVenues({ signal: controller.signal }), bookingApi.getManagerBookings({}, { signal: controller.signal })])
      .then(([venuesRes, bookingsRes]) => {
        if (!active) return;
        setVenues(Array.isArray(venuesRes.data) ? venuesRes.data : []);
        setBookings(Array.isArray(bookingsRes.data) ? bookingsRes.data : []);
      })
      .catch((err) => {
        if (active && !isRequestCancelled(err)) setError(getApiErrorMessage(err, 'Failed to load manager dashboard.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const todayIso = getTodayIsoDate(now);

  const todaysBookings = bookings.filter(
    (b) => Number.isFinite(parseBookingTime(b.startAt)) && getTodayIsoDate(parseBookingTime(b.startAt)) === todayIso && b.status !== 'CANCELLED'
  );
  const upcomingBookings = bookings.filter(
    (b) => b.status === 'CONFIRMED' && parseBookingTime(b.startAt) > now
  );
  const totalResources = venues.reduce(
    (sum, v) => sum + (v.resourceCount ?? v.resources?.length ?? 0),
    0
  );

  return (
    <DashboardLayout
      title="Manager Dashboard"
      subtitle="Overview of your sports venues, courts, and reservations"
      actions={
        <Link to="/manager/venues" className="btn btn-primary">
          <Plus size={16} /> Register New Venue
        </Link>
      }
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingSpinner message="Loading your venue metrics..." />
      ) : (
        <>
          <div className="grid grid-4" style={{ marginBottom: 24 }}>
            <div className="stat-card">
              <div>
                <div className="stat-label">My Venues</div>
                <div className="stat-value">{venues.length}</div>
              </div>
              <div className="stat-icon">
                <Building2 size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Total Courts / Resources</div>
                <div className="stat-value">{totalResources}</div>
              </div>
              <div className="stat-icon">
                <Layers size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Today&apos;s Bookings</div>
                <div className="stat-value">{todaysBookings.length}</div>
              </div>
              <div className="stat-icon">
                <CalendarClock size={20} />
              </div>
            </div>

            <div className="stat-card">
              <div>
                <div className="stat-label">Upcoming Confirmed</div>
                <div className="stat-value">{upcomingBookings.length}</div>
              </div>
              <div className="stat-icon">
                <CalendarCheck size={20} />
              </div>
            </div>
          </div>

          <div className="grid grid-2" style={{ alignItems: 'start' }}>
            {/* Venues Summary */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Your Venues</h2>
                <Link to="/manager/venues" className="btn btn-ghost btn-sm">
                  Manage
                </Link>
              </div>
              <div className="card-body">
                {venues.length === 0 ? (
                  <EmptyState
                    title="No venues registered yet"
                    description="Register your sports facility to submit it for admin approval."
                    action={
                      <Link to="/manager/venues" className="btn btn-primary btn-sm">
                        Create Venue
                      </Link>
                    }
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {venues.map((v) => (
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
                            {v.city} · {v.openingTime?.slice(0, 5)} – {v.closingTime?.slice(0, 5)}
                          </div>
                        </div>
                        <StatusBadge status={v.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Recent Bookings */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Bookings</h2>
                <Link to="/manager/bookings" className="btn btn-ghost btn-sm">
                  View All
                </Link>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                {bookings.length === 0 ? (
                  <div style={{ padding: 20 }}>
                    <EmptyState
                      title="No bookings yet"
                      description="Once customers book your courts, reservations will appear here."
                    />
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Court</th>
                          <th>Start</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 6).map((b) => (
                          <tr key={b.id || b.bookingId}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{b.customerName || 'Player'}</div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {b.bookingReference}
                              </div>
                            </td>
                            <td>{b.resourceName}</td>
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
