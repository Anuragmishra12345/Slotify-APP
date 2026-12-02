import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Search, ShieldOff } from 'lucide-react';
import adminApi from '../../api/adminApi';
import { getApiErrorMessage, isRequestCancelled } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';
import VenueImage from '../../components/common/VenueImage';
import ConfirmModal from '../../components/common/ConfirmModal';

export default function AdminOverviewPage() {
  const [activeTab, setActiveTab] = useState('VENUES'); // VENUES | USERS

  // Venues state
  const [venueStatusFilter, setVenueStatusFilter] = useState('');
  const [venues, setVenues] = useState([]);
  const [loadingVenues, setLoadingVenues] = useState(true);

  // Users state
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Suspend modal
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);
  const requestRef = useRef(null);

  // V13: Load all venues
  const fetchVenues = useCallback((status) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingVenues(true);
    setError('');
    return adminApi
      .getVenues(status, { signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setVenues(Array.isArray(res.data) ? res.data : []); })
      .catch((err) => { if (!controller.signal.aborted && !isRequestCancelled(err)) setError(getApiErrorMessage(err, 'Failed to load venues.')); })
      .finally(() => { if (!controller.signal.aborted) setLoadingVenues(false); });
  }, []);

  // A7: Load users
  const fetchUsers = useCallback((search, role) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingUsers(true);
    setError('');
    return adminApi
      .getUsers({ search, role }, { signal: controller.signal })
      .then((res) => { if (!controller.signal.aborted) setUsers(Array.isArray(res.data) ? res.data : []); })
      .catch((err) => { if (!controller.signal.aborted && !isRequestCancelled(err)) setError(getApiErrorMessage(err, 'Failed to load user directory.')); })
      .finally(() => { if (!controller.signal.aborted) setLoadingUsers(false); });
  }, []);

  useEffect(() => {
    if (activeTab === 'VENUES') {
      fetchVenues(venueStatusFilter);
    } else {
      fetchUsers(userSearch, userRoleFilter);
    }
    return () => requestRef.current?.abort();
  }, [activeTab, venueStatusFilter, userRoleFilter, fetchVenues, fetchUsers]);

  // V14: Approve / Reactivate venue
  const handleApproveVenue = async (venue) => {
    setError('');
    setSuccess('');
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    try {
      await adminApi.approveVenue(venue.id);
      setSuccess(`"${venue.name}" is now APPROVED.`);
      await fetchVenues(venueStatusFilter);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to approve venue.'));
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  // V16: Suspend venue
  const handleSuspendConfirm = async () => {
    if (!suspendTarget) return;
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    setError('');
    setSuccess('');
    try {
      await adminApi.suspendVenue(suspendTarget.id, suspendReason.trim());
      setSuccess(`"${suspendTarget.name}" has been suspended.`);
      setSuspendTarget(null);
      setSuspendReason('');
      await fetchVenues(venueStatusFilter);
    } catch (err) {
      setSuspendTarget(null);
      setError(getApiErrorMessage(err, 'Failed to suspend venue.'));
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  };

  const handleUserSearchSubmit = (e) => {
    e.preventDefault();
    fetchUsers(userSearch, userRoleFilter);
  };

  return (
    <DashboardLayout
      title="Venues & Users Directory"
      subtitle="Moderate all platform venues and inspect registered accounts"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'VENUES' ? 'active' : ''}`}
          disabled={processing}
          onClick={() => setActiveTab('VENUES')}
        >
          All Venues
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'USERS' ? 'active' : ''}`}
          disabled={processing}
          onClick={() => setActiveTab('USERS')}
        >
          All Users
        </button>
      </div>

      {activeTab === 'VENUES' ? (
        <>
          <div className="card card-body" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span className="form-label" style={{ margin: 0 }}>
                Filter by Status:
              </span>
              {['', 'PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((st) => (
                <button
                  key={st || 'ALL'}
                  type="button"
                  className={`chip ${venueStatusFilter === st ? 'active' : ''}`}
                  disabled={processing}
                  onClick={() => setVenueStatusFilter(st)}
                >
                  {st || 'All Venues'}
                </button>
              ))}
            </div>
          </div>

          {loadingVenues ? (
            <LoadingSpinner message="Loading venues..." />
          ) : venues.length === 0 ? (
            <EmptyState title="No venues found" description="Try selecting a different status filter." />
          ) : (
            <div className="card">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Venue</th>
                      <th>City</th>
                      <th>Hours</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Moderation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {venues.map((v) => (
                      <tr key={v.id}>
                        <td>
                          <VenueImage venueId={v.id} imageUrl={v.imageUrl} access="admin" alt={v.name} style={{ width: 100, height: 64, marginBottom: 6, overflow: 'hidden' }} />
                          <strong>{v.name}</strong>
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {v.address}
                          </div>
                        </td>
                        <td>{v.city}</td>
                        <td>
                          {v.openingTime?.slice(0, 5)} – {v.closingTime?.slice(0, 5)}
                        </td>
                        <td>
                          <StatusBadge status={v.status} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 8 }}>
                            {v.status !== 'APPROVED' && (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={processing}
                                onClick={() => handleApproveVenue(v)}
                              >
                                <Check size={14} /> Approve
                              </button>
                            )}
                            {v.status !== 'SUSPENDED' && (
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                disabled={processing}
                                onClick={() => {
                                  setSuspendTarget(v);
                                  setSuspendReason('');
                                }}
                              >
                                <ShieldOff size={14} /> Suspend
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <form onSubmit={handleUserSearchSubmit} className="card card-body" style={{ marginBottom: 20 }}>
            <div className="grid grid-3" style={{ alignItems: 'end', gap: 14 }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Search Name or Email</label>
                <div className="search-input-wrap">
                  <Search size={15} color="var(--text-muted)" />
                  <input
                    type="text"
                    placeholder="Search user..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Role</label>
                <select
                  className="form-control"
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                >
                  <option value="">All Roles</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>

              <button type="submit" className="btn btn-primary">
                <Search size={15} /> Search Users
              </button>
            </div>
          </form>

          {loadingUsers ? (
            <LoadingSpinner message="Loading user directory..." />
          ) : users.length === 0 ? (
            <EmptyState title="No users found" description="No accounts match your search criteria." />
          ) : (
            <div className="card">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Role</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>#{u.id}</td>
                        <td>
                          <strong>{u.name}</strong>
                        </td>
                        <td>{u.email}</td>
                        <td>{u.phone || '—'}</td>
                        <td>
                          <span className="badge badge-info">{u.role}</span>
                        </td>
                        <td>
                          <StatusBadge status={u.active === false ? 'INACTIVE' : 'ACTIVE'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        isOpen={Boolean(suspendTarget)}
        title={`Suspend "${suspendTarget?.name}"?`}
        message="Suspended venues are immediately hidden from public search."
        confirmLabel="Suspend Venue"
        confirmVariant="danger"
        loading={processing}
        onConfirm={handleSuspendConfirm}
        onCancel={() => { if (!processingRef.current) setSuspendTarget(null); }}
      >
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="suspend-reason" className="form-label">
            Reason (optional)
          </label>
          <input
            id="suspend-reason"
            type="text"
            className="form-control"
            placeholder="e.g. Temporary maintenance or policy violation"
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
          />
        </div>
      </ConfirmModal>
    </DashboardLayout>
  );
}
