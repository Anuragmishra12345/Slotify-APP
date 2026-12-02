import { formatDateTime, parseBookingTime, getManagerBookingActions } from '../../utils/dateTime';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ClipboardList, RotateCcw } from 'lucide-react';
import venueApi from '../../api/venueApi';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage, isRequestCancelled } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';

export default function ManagerBookingsPage() {
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({ venueId: '', status: '', date: '' });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [statusModal, setStatusModal] = useState(null); // { booking, nextStatus }
  const [updating, setUpdating] = useState(false);

  // V6: Load manager venues for dropdown
  useEffect(() => {
    const controller = new AbortController();
    venueApi
      .getManagerVenues({ signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setVenues(Array.isArray(res.data) ? res.data : []); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const listController = useRef(null);
  const mutationLock = useRef(false);
  useEffect(() => () => listController.current?.abort(), []);

  // B9: Load matching bookings
  const fetchBookings = useCallback((activeFilters) => {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setLoading(true);
    setError('');
    bookingApi
      .getManagerBookings(activeFilters, { signal: controller.signal })
      .then((res) => !controller.signal.aborted && setBookings(Array.isArray(res.data) ? res.data : []))
      .catch((err) => !controller.signal.aborted && !isRequestCancelled(err) && setError(getApiErrorMessage(err, 'Failed to load bookings.')))
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  }, []);

  useEffect(() => {
    fetchBookings(filters);
  }, [filters, fetchBookings]);

  // B10: Update booking operational status
  const handleConfirmStatusUpdate = async () => {
    if (!statusModal || mutationLock.current) return;
    const actions = getManagerBookingActions(statusModal.booking, Date.now());
    const allowed = { CANCELLED: actions.canCancel, COMPLETED: actions.canComplete, NO_SHOW: actions.canMarkNoShow };
    if (!allowed[statusModal.nextStatus]) {
      setStatusModal(null);
      setError('This booking action is no longer available.');
      return;
    }
    mutationLock.current = true;
    setUpdating(true);
    setError('');
    setSuccess('');
    const id = statusModal.booking.id || statusModal.booking.bookingId;

    try {
      await bookingApi.updateManagerBookingStatus(id, statusModal.nextStatus);
      setSuccess(`Booking marked as ${statusModal.nextStatus}.`);
      setStatusModal(null);
      fetchBookings(filters);
    } catch (err) {
      setStatusModal(null);
      setError(getApiErrorMessage(err, 'Failed to update booking status.'));
    } finally {
      mutationLock.current = false;
      setUpdating(false);
    }
  };

  return (
    <DashboardLayout
      title="Venue Bookings"
      subtitle="Track customer reservations and update operational outcomes"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      {/* Filters */}
      <div className="card card-body" style={{ marginBottom: 20 }}>
        <div className="grid grid-4" style={{ alignItems: 'end', gap: 14 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Venue</label>
            <select
              className="form-control"
              disabled={updating}
              value={filters.venueId}
              onChange={(e) => setFilters({ ...filters, venueId: e.target.value })}
            >
              <option value="">All My Venues</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Status</label>
            <select
              className="form-control"
              disabled={updating}
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="NO_SHOW">No Show</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Date</label>
            <input
              type="date"
              className="form-control"
              disabled={updating}
              value={filters.date}
              onChange={(e) => setFilters({ ...filters, date: e.target.value })}
            />
          </div>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={updating}
            onClick={() => setFilters({ venueId: '', status: '', date: '' })}
          >
            <RotateCcw size={15} /> Reset Filters
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner message="Loading venue bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No matching bookings"
          description="No reservations match your current filters."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Customer</th>
                  <th>Venue &amp; Court</th>
                  <th>Time Window</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => {
                  const id = b.id || b.bookingId;
                  const startTime = parseBookingTime(b.startAt);
                  const endTime = parseBookingTime(b.endAt);
                  const isConfirmed = b.status === 'CONFIRMED';
                  const validWindow = Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime;
                  const { canCancel, canComplete, canMarkNoShow } = getManagerBookingActions(b, now);
                  return (
                    <tr key={id}>
                      <td>
                        <strong style={{ color: 'var(--brand-primary)' }}>
                          {b.bookingReference || `SLT-${id}`}
                        </strong>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.customerName || 'Player'}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {b.customerEmail || ''}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.venueName || 'Venue'}</div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                          {b.resourceName}
                        </div>
                      </td>
                      <td>
                        <div>{formatDateTime(b.startAt)}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          to {formatDateTime(b.endAt)}
                        </div>
                      </td>
                      <td>
                        <strong>₹{b.amount}</strong>
                      </td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {canCancel || canComplete || canMarkNoShow ? (
                          <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                            {canComplete && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() =>
                                  setStatusModal({ booking: b, nextStatus: 'COMPLETED' })
                                }
                              >
                                Complete
                              </button>
                            )}
                            {canMarkNoShow && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setStatusModal({ booking: b, nextStatus: 'NO_SHOW' })}
                              >
                                No-Show
                              </button>
                            )}
                            {canCancel && (
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                onClick={() =>
                                  setStatusModal({ booking: b, nextStatus: 'CANCELLED' })
                                }
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {isConfirmed && validWindow && now >= startTime && now < endTime
                              ? 'Booking in progress'
                              : 'No actions'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(statusModal)}
        title={`Mark Booking as ${statusModal?.nextStatus}?`}
        message={`Update ${statusModal?.booking?.bookingReference || 'this booking'} for ${statusModal?.booking?.customerName || 'customer'} to ${statusModal?.nextStatus}?`}
        confirmLabel="Confirm Update"
        confirmVariant={statusModal?.nextStatus === 'CANCELLED' ? 'danger' : 'primary'}
        loading={updating}
        onConfirm={handleConfirmStatusUpdate}
        onCancel={() => { if (!mutationLock.current) setStatusModal(null); }}
      />
    </DashboardLayout>
  );
}
