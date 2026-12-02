import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, CheckCircle, Clock, Info, MapPin } from 'lucide-react';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';

export default function BookingReviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state || {};
  const { venue, resource, slot, date } = state;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!venue || !resource || !slot) {
    return (
      <section className="page-section">
        <div className="container" style={{ maxWidth: 640 }}>
          <EmptyState
            title="No slot selected for review"
            description="Please choose a venue, court, and available time slot first."
            action={
              <Link to="/venues" className="btn btn-primary">
                Browse Venues
              </Link>
            }
          />
        </div>
      </section>
    );
  }

  const handleConfirmBooking = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        resourceId: resource.id,
        startAt: slot.startAt,
        endAt: slot.endAt,
      };
      const res = await bookingApi.createBooking(payload);
      const created = res.data;
      const bookingId = created.id || created.bookingId;
      navigate(`/bookings/success/${bookingId}`, {
        replace: true,
        state: { booking: created },
      });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        setError(
          getApiErrorMessage(
            err,
            'This slot was just booked by someone else. Please go back and pick another time.'
          )
        );
      } else {
        setError(getApiErrorMessage(err, 'Could not complete booking. Please try again.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-section">
      <div className="container" style={{ maxWidth: 720 }}>
        <div style={{ marginBottom: 16 }}>
          <Link
            to={`/venues/${venue.id}/availability?resourceId=${resource.id}&date=${date || ''}`}
            className="btn btn-ghost btn-sm"
          >
            <ArrowLeft size={15} /> Change Time Slot
          </Link>
        </div>

        <div className="page-header">
          <div>
            <h1 className="page-title">Review &amp; Confirm Booking</h1>
            <p className="page-subtitle">
              Double-check your court, date, and time window before confirming
            </p>
          </div>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{venue.name}</h2>
            <span className="badge badge-info">{resource.sportName || resource.resourceType}</span>
          </div>

          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--text-secondary)' }}>
              <MapPin size={16} color="var(--brand-primary)" />
              <span>{[venue.address, venue.city].filter(Boolean).join(', ')}</span>
            </div>

            <div
              className="grid grid-3"
              style={{
                background: 'var(--bg-subtle)',
                padding: 16,
                borderRadius: 'var(--radius-md)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Court / Ground</div>
                <div style={{ fontWeight: 700 }}>{resource.name}</div>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Date</div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} /> {date || slot.startAt?.slice(0, 10)}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Time Window</div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Clock size={14} /> {slot.start} – {slot.end}
                </div>
              </div>
            </div>

            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              <Info size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: '0.86rem' }}>
                <strong>Cancellation Policy:</strong> Confirmed bookings can be cancelled up to{' '}
                <strong>2 hours</strong> before the start time. Final price is verified by the
                server upon confirmation.
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Estimated Total
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--brand-primary)' }}>
                  ₹{slot.price}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleConfirmBooking}
                disabled={submitting}
              >
                <CheckCircle size={17} />
                {submitting ? 'Confirming Slot...' : 'Confirm Booking'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
