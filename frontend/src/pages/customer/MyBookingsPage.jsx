import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Eye, Search, XCircle } from 'lucide-react';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmModal from '../../components/common/ConfirmModal';

const TABS = [
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'PAST', label: 'Past' },
  { key: 'CANCELLED', label: 'Cancelled' },
  { key: 'ALL', label: 'All Bookings' },
];

import { formatDateTime, canCustomerCancelBooking, CANCELLATION_CUTOFF_HOURS } from '../../utils/dateTime';

export default function MyBookingsPage() {
  const [activeTab, setActiveTab] = useState('UPCOMING');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Detail modal (B7)
  const [detailBooking, setDetailBooking] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Cancel confirmation modal (B8)
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const listController = useRef(null);
  const detailController = useRef(null);
  const cancelLock = useRef(false);
  const activeTabRef = useRef(activeTab);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(timer); detailController.current?.abort(); listController.current?.abort(); };
  }, []);

  const fetchBookings = useCallback((filter) => {
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setLoading(true);
    setError('');
    bookingApi
      .getMyBookings(filter, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setBookings(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setBookings([]);
        setError(getApiErrorMessage(err, 'Failed to load your bookings.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    activeTabRef.current = activeTab;
    fetchBookings(activeTab);
    return () => listController.current?.abort();
  }, [activeTab, fetchBookings]);

  const handleOpenDetails = async (bookingId) => {
    detailController.current?.abort();
    const controller = new AbortController();
    detailController.current = controller;
    setLoadingDetail(true);
    setError('');
    try {
      const res = await bookingApi.getBookingById(bookingId, { signal: controller.signal });
      if (!controller.signal.aborted) setDetailBooking(res.data);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(getApiErrorMessage(err, 'Unable to fetch booking receipt.'));
    } finally {
      if (!controller.signal.aborted) setLoadingDetail(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelLock.current) return;
    if (!canCustomerCancelBooking(cancelTarget, Date.now())) {
      setCancelTarget(null);
      setError('The cancellation deadline has passed.');
      return;
    }
    cancelLock.current = true;
    setCancelling(true);
    setError('');
    setSuccessMsg('');
    try {
      await bookingApi.cancelBooking(cancelTarget.id || cancelTarget.bookingId);
      setCancelTarget(null);
      setSuccessMsg('Booking cancelled successfully. The slot is now released.');
      fetchBookings(activeTabRef.current);
    } catch (err) {
      setCancelTarget(null);
      setError(getApiErrorMessage(err, 'Unable to cancel booking (may be within 2-hour cutoff).'));
    } finally {
      cancelLock.current = false;
      setCancelling(false);
    }
  };

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <h1 className="page-title">My Bookings</h1>
            <p className="page-subtitle">View receipts, upcoming sessions, and manage cancellations</p>
          </div>
          <Link to="/venues" className="btn btn-primary">
            <Search size={16} /> Book New Slot
          </Link>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError('')} />
        <ErrorAlert message={successMsg} variant="success" onDismiss={() => setSuccessMsg('')} />

        <div className="tabs-bar">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner message="Loading your bookings..." />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title={`No ${activeTab.toLowerCase()} bookings`}
            description="When you reserve a sports court or ground, your booking receipt will appear here."
            action={
              <Link to="/venues" className="btn btn-primary btn-sm">
                Explore Venues
              </Link>
            }
          />
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Venue &amp; Court</th>
                    <th>Start Time</th>
                    <th>End Time</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => {
                    const id = b.id || b.bookingId;
                    const canCancel = canCustomerCancelBooking(b, now);
                    return (
                      <tr key={id}>
                        <td>
                          <strong style={{ color: 'var(--brand-primary)' }}>
                            {b.bookingReference || `SLT-${id}`}
                          </strong>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{b.venueName || 'Sports Venue'}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                            {b.resourceName}
                          </div>
                        </td>
                        <td>{formatDateTime(b.startAt)}</td>
                        <td>{formatDateTime(b.endAt)}</td>
                        <td>
                          <strong>₹{b.amount}</strong>
                        </td>
                        <td>
                          <StatusBadge status={b.status} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenDetails(id)}
                              disabled={loadingDetail}
                            >
                              <Eye size={14} /> Receipt
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                onClick={() => setCancelTarget(b)}
                                disabled={cancelling}
                              >
                                <XCircle size={14} /> Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Receipt Detail Modal */}
        <ConfirmModal
          isOpen={Boolean(detailBooking)}
          title="Booking Receipt"
          confirmLabel="Close"
          cancelLabel="Done"
          onConfirm={() => setDetailBooking(null)}
          onCancel={() => setDetailBooking(null)}
        >
          {detailBooking && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.92rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Reference</span>
                <strong>{detailBooking.bookingReference || `SLT-${detailBooking.id}`}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Status</span>
                <StatusBadge status={detailBooking.status} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Venue</span>
                <strong>{detailBooking.venueName || '—'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Court</span>
                <strong>{detailBooking.resourceName}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Start</span>
                <span>{formatDateTime(detailBooking.startAt)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>End</span>
                <span>{formatDateTime(detailBooking.endAt)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Total Paid / Due</span>
                <strong style={{ color: 'var(--brand-primary)' }}>₹{detailBooking.amount}</strong>
              </div>
            </div>
          )}
        </ConfirmModal>

        {/* Cancel Confirmation Modal */}
        <ConfirmModal
          isOpen={Boolean(cancelTarget)}
          title="Cancel Booking?"
          message={`Are you sure you want to cancel ${cancelTarget?.bookingReference || 'this booking'} for ${cancelTarget?.resourceName || 'this court'}? Cancellations are only permitted at least ${CANCELLATION_CUTOFF_HOURS} hours before start time.`}
          confirmLabel="Yes, Cancel Booking"
          cancelLabel="Keep Booking"
          confirmVariant="danger"
          loading={cancelling}
          onConfirm={handleConfirmCancel}
          onCancel={() => { if (!cancelLock.current) setCancelTarget(null); }}
        />
      </div>
    </section>
  );
}
