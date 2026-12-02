import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ClipboardCheck, MapPin, X } from 'lucide-react';
import adminApi from '../../api/adminApi';
import { getApiErrorMessage, isRequestCancelled } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import VenueImage from '../../components/common/VenueImage';
import ConfirmModal from '../../components/common/ConfirmModal';

export default function AdminVenueReviewPage() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const requestRef = useRef(null);

  // V13: Load all pending venue submissions
  const loadPending = useCallback(() => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setError('');
    return adminApi
      .getVenues('PENDING', { signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setVenues(Array.isArray(res.data) ? res.data : []); })
      .catch((err) => { if (!controller.signal.aborted && !isRequestCancelled(err)) setError(getApiErrorMessage(err, 'Failed to load pending venues.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  }, []);

  useEffect(() => {
    loadPending();
    return () => requestRef.current?.abort();
  }, [loadPending]);

  // V14: Approve venue
  const handleApprove = async (venue) => {
    setError('');
    setSuccess('');
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    try {
      await adminApi.approveVenue(venue.id);
      setSuccess(`"${venue.name}" has been approved and is now live for customers.`);
      await loadPending();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to approve venue.'));
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  // V15: Reject venue with reason
  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setError('Please provide a rejection reason so the manager can fix and resubmit.');
      return;
    }

    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    setError('');
    setSuccess('');
    try {
      await adminApi.rejectVenue(rejectTarget.id, rejectReason.trim());
      setSuccess(`"${rejectTarget.name}" has been rejected.`);
      setRejectTarget(null);
      setRejectReason('');
      await loadPending();
    } catch (err) {
      setRejectTarget(null);
      setError(getApiErrorMessage(err, 'Failed to reject venue.'));
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  return (
    <DashboardLayout
      title="Venue Approvals"
      subtitle="Review submitted sports venues before they appear in public search"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      {loading ? (
        <LoadingSpinner message="Loading pending venue submissions..." />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No pending venues to review"
          description="All submitted venues have been moderated."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {venues.map((v) => (
            <div key={v.id} className="card card-body">
              <VenueImage venueId={v.id} imageUrl={v.imageUrl} access="admin" alt={v.name} style={{ height: 200, marginBottom: 16, overflow: 'hidden' }} />
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 16,
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <h3 style={{ fontSize: '1.15rem', margin: 0 }}>{v.name}</h3>
                    <StatusBadge status={v.status} />
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: '0.88rem',
                      color: 'var(--text-secondary)',
                      marginBottom: 8,
                    }}
                  >
                    <MapPin size={15} color="var(--brand-primary)" />
                    <span>{[v.address, v.city].filter(Boolean).join(', ')}</span>
                  </div>

                  {v.description && (
                    <p style={{ fontSize: '0.9rem', marginBottom: 10 }}>{v.description}</p>
                  )}

                  <div className="chip-row" style={{ marginBottom: 8 }}>
                    {(v.sports || []).map((s) => (
                      <span key={s.id || s.name} className="badge badge-neutral">
                        {s.name}
                      </span>
                    ))}
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Hours: {v.openingTime?.slice(0, 5)} – {v.closingTime?.slice(0, 5)}
                    {v.managerName ? ` · Submitted by ${v.managerName}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={processing}
                    onClick={() => handleApprove(v)}
                  >
                    <Check size={16} /> Approve
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-outline"
                    disabled={processing}
                    onClick={() => {
                      setRejectTarget(v);
                      setRejectReason('');
                    }}
                  >
                    <X size={16} /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(rejectTarget)}
        title={`Reject "${rejectTarget?.name}"`}
        message="Provide clear feedback so the venue manager knows what to update before resubmitting."
        confirmLabel="Reject Venue"
        confirmVariant="danger"
        loading={processing}
        onConfirm={handleRejectConfirm}
        onCancel={() => { if (!processingRef.current) setRejectTarget(null); }}
      >
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="reject-reason" className="form-label">
            Rejection Reason *
          </label>
          <textarea
            id="reject-reason"
            className="form-control"
            placeholder="e.g. Please provide a valid street address and venue rules."
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            disabled={processing}
            required
          />
        </div>
      </ConfirmModal>
    </DashboardLayout>
  );
}
