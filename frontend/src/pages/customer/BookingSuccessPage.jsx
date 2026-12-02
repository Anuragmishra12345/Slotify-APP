import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CalendarCheck2, CheckCircle2, ListChecks, Search } from 'lucide-react';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import StatusBadge from '../../components/common/StatusBadge';

import { formatDateTime } from '../../utils/dateTime';

export default function BookingSuccessPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const [booking, setBooking] = useState(location.state?.booking || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // B7: Fetch confirmed booking details so page refreshes work cleanly
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setBooking(prev => String(prev?.id || prev?.bookingId) === String(bookingId) ? prev : null);
    bookingApi
      .getBookingById(bookingId, { signal: controller.signal })
      .then((res) => {
        if (active) setBooking(res.data);
      })
      .catch((err) => {
        if (active) {
          setError(getApiErrorMessage(err, 'Unable to load booking receipt.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [bookingId]);

  if (loading && !booking) {
    return <LoadingSpinner fullScreen message="Loading booking receipt..." />;
  }

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: 640 }}>
        <ErrorAlert message={error} />

        {!loading && !booking && <Link to="/my-bookings" className="btn btn-secondary">View My Bookings</Link>}
        {booking && String(booking.id || booking.bookingId) === String(bookingId) && (
          <div className="card">
            <div
              className="card-body"
              style={{ padding: 32, textAlign: 'center', borderBottom: '1px solid var(--border-color)' }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: 'var(--success-bg)',
                  color: 'var(--success)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 14,
                }}
              >
                <CheckCircle2 size={30} />
              </div>
              <h1 style={{ fontSize: '1.65rem', marginBottom: 6 }}>{booking.status === 'CONFIRMED' ? 'Booking Confirmed!' : 'Booking Receipt'}</h1>
              <p style={{ margin: '0 0 14px', fontSize: '0.94rem' }}>
                {booking.status === 'CONFIRMED' ? 'Your slot is reserved. Show your booking reference at the venue desk.' : 'View your booking details and current status below.'}
              </p>

              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 18px',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--brand-tint)',
                  border: '1px solid var(--brand-border)',
                  color: 'var(--brand-primary)',
                  fontWeight: 800,
                  fontSize: '1.05rem',
                  letterSpacing: '0.03em',
                }}
              >
                <CalendarCheck2 size={18} />
                {booking.bookingReference || `SLT-${booking.id || booking.bookingId}`}
              </div>
            </div>

            <div className="card-body" style={{ padding: 28 }}>
              <div className="grid grid-2" style={{ gap: 16 }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Status</div>
                  <div style={{ marginTop: 4 }}>
                    <StatusBadge status={booking.status} />
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Amount</div>
                  <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--brand-primary)' }}>
                    ₹{booking.amount}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Venue</div>
                  <div style={{ fontWeight: 600 }}>{booking.venueName || 'Sports Arena'}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Court / Resource
                  </div>
                  <div style={{ fontWeight: 600 }}>{booking.resourceName}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Starts</div>
                  <div style={{ fontWeight: 600 }}>{formatDateTime(booking.startAt)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Ends</div>
                  <div style={{ fontWeight: 600 }}>{formatDateTime(booking.endAt)}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
                <Link to="/my-bookings" className="btn btn-primary" style={{ flex: 1 }}>
                  <ListChecks size={16} /> View My Bookings
                </Link>
                <Link to="/venues" className="btn btn-secondary" style={{ flex: 1 }}>
                  <Search size={16} /> Book Another Slot
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
