import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Plus, Save, Trash2 } from 'lucide-react';
import venueApi from '../../api/venueApi';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

function buildDefaultHours(existing = []) {
  return DAYS.map((day) => {
    const match = existing.find((h) => h.dayOfWeek === day);
    return {
      dayOfWeek: day,
      openTime: match?.openTime?.slice(0, 5) || '06:00',
      closeTime: match?.closeTime?.slice(0, 5) || '22:00',
      closed: Boolean(match?.closed),
    };
  });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export default function ScheduleManagementPage() {
  const [venues, setVenues] = useState([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [resources, setResources] = useState([]);
  const [hours, setHours] = useState(() => buildDefaultHours());
  const [blockedPeriods, setBlockedPeriods] = useState([]);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingVenueData, setLoadingVenueData] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [creatingBlock, setCreatingBlock] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [blockForm, setBlockForm] = useState({
    resourceId: '',
    startAt: '',
    endAt: '',
    reason: '',
  });

  // V6: Load manager venues
  useEffect(() => {
    setLoadingInit(true);
    venueApi
      .getManagerVenues()
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setVenues(list);
        if (list.length > 0) {
          setSelectedVenueId(String(list[0].id));
        }
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load venues.')))
      .finally(() => setLoadingInit(false));
  }, []);

  // V9 & B3: Load resources, operating hours, and blocked periods for selected venue
  const loadVenueScheduleData = useCallback(
    (venueId, venueObj) => {
      if (!venueId) return;
      setLoadingVenueData(true);
      setError('');

      setHours(buildDefaultHours(venueObj?.operatingHours || []));

      Promise.all([
        venueApi.getManagerVenueResources(venueId),
        bookingApi.getVenueBlockedPeriods(venueId),
      ])
        .then(([resList, blocksRes]) => {
          const rList = Array.isArray(resList.data) ? resList.data : [];
          setResources(rList);
          setBlockedPeriods(Array.isArray(blocksRes.data) ? blocksRes.data : []);
          if (rList.length > 0) {
            setBlockForm((prev) => ({ ...prev, resourceId: String(rList[0].id) }));
          }
        })
        .catch((err) => setError(getApiErrorMessage(err, 'Failed to load schedule data.')))
        .finally(() => setLoadingVenueData(false));
    },
    []
  );

  useEffect(() => {
    if (!selectedVenueId) return;
    const venueObj = venues.find((v) => String(v.id) === String(selectedVenueId));
    loadVenueScheduleData(selectedVenueId, venueObj);
  }, [selectedVenueId, venues, loadVenueScheduleData]);

  const handleHourChange = (dayIndex, field, value) => {
    setHours((prev) =>
      prev.map((item, idx) => (idx === dayIndex ? { ...item, [field]: value } : item))
    );
  };

  // V8: Save 7-day operating hours
  const handleSaveHours = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingHours(true);

    try {
      const res = await venueApi.updateOperatingHours(selectedVenueId, hours);
      setHours(buildDefaultHours(res.data));
      setSuccess('7-day operating schedule saved.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save operating hours.'));
    } finally {
      setSavingHours(false);
    }
  };

  // B2: Create blocked period
  const handleCreateBlock = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!blockForm.resourceId || !blockForm.startAt || !blockForm.endAt || !blockForm.reason.trim()) {
      setError('Please select a court, start/end time, and reason.');
      return;
    }

    setCreatingBlock(true);
    try {
      await bookingApi.createBlockedPeriod(blockForm.resourceId, {
        startAt: blockForm.startAt.length === 16 ? `${blockForm.startAt}:00` : blockForm.startAt,
        endAt: blockForm.endAt.length === 16 ? `${blockForm.endAt}:00` : blockForm.endAt,
        reason: blockForm.reason.trim(),
      });
      setBlockForm((prev) => ({ ...prev, startAt: '', endAt: '', reason: '' }));
      setSuccess('Maintenance block added.');
      const blocksRes = await bookingApi.getVenueBlockedPeriods(selectedVenueId);
      setBlockedPeriods(Array.isArray(blocksRes.data) ? blocksRes.data : []);
    } catch (err) {
      setError(
        getApiErrorMessage(err, 'Could not create block (may overlap an existing CONFIRMED booking).')
      );
    } finally {
      setCreatingBlock(false);
    }
  };

  // B4: Delete blocked period
  const handleDeleteBlock = async (id) => {
    setError('');
    setSuccess('');
    try {
      await bookingApi.deleteBlockedPeriod(id);
      setBlockedPeriods((prev) => prev.filter((b) => b.id !== id));
      setSuccess('Maintenance block removed.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to remove maintenance block.'));
    }
  };

  return (
    <DashboardLayout
      title="Hours & Maintenance Blocks"
      subtitle="Configure 7-day operating hours and block courts for maintenance or private events"
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      {loadingInit ? (
        <LoadingSpinner message="Loading venues..." />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No venues found"
          description="Register a venue first to configure its weekly schedule."
        />
      ) : (
        <>
          <div className="card card-body" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <label htmlFor="sched-venue-select" className="form-label" style={{ margin: 0 }}>
                Select Venue:
              </label>
              <select
                id="sched-venue-select"
                className="form-control"
                style={{ maxWidth: 340 }}
                value={selectedVenueId}
                onChange={(e) => setSelectedVenueId(e.target.value)}
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loadingVenueData ? (
            <LoadingSpinner message="Loading schedule and blocks..." />
          ) : (
            <div className="grid grid-2" style={{ alignItems: 'start' }}>
              {/* 7-Day Operating Hours */}
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title">7-Day Operating Hours</h2>
                </div>
                <form onSubmit={handleSaveHours} className="card-body">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {hours.map((h, idx) => (
                      <div
                        key={h.dayOfWeek}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '110px 1fr 1fr auto',
                          gap: 8,
                          alignItems: 'center',
                          paddingBottom: 8,
                          borderBottom: '1px solid var(--bg-subtle)',
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                          {h.dayOfWeek.slice(0, 3)}
                        </span>
                        <input
                          type="time"
                          className="form-control"
                          disabled={h.closed}
                          value={h.openTime}
                          onChange={(e) => handleHourChange(idx, 'openTime', e.target.value)}
                        />
                        <input
                          type="time"
                          className="form-control"
                          disabled={h.closed}
                          value={h.closeTime}
                          onChange={(e) => handleHourChange(idx, 'closeTime', e.target.value)}
                        />
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={h.closed}
                            onChange={(e) => handleHourChange(idx, 'closed', e.target.checked)}
                          />
                          Closed
                        </label>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
                    <button type="submit" className="btn btn-primary" disabled={savingHours}>
                      <Save size={16} /> {savingHours ? 'Saving...' : 'Save Weekly Hours'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Maintenance / Blocked Periods */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Block Court for Maintenance</h2>
                  </div>
                  <form onSubmit={handleCreateBlock} className="card-body">
                    {resources.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '0.9rem' }}>
                        Add a court/resource to this venue before blocking time windows.
                      </p>
                    ) : (
                      <>
                        <div className="form-group">
                          <label className="form-label">Court / Resource</label>
                          <select
                            className="form-control"
                            value={blockForm.resourceId}
                            onChange={(e) =>
                              setBlockForm({ ...blockForm, resourceId: e.target.value })
                            }
                          >
                            {resources.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-2">
                          <div className="form-group">
                            <label className="form-label">Start Date &amp; Time</label>
                            <input
                              type="datetime-local"
                              className="form-control"
                              value={blockForm.startAt}
                              onChange={(e) =>
                                setBlockForm({ ...blockForm, startAt: e.target.value })
                              }
                              required
                            />
                          </div>
                          <div className="form-group">
                            <label className="form-label">End Date &amp; Time</label>
                            <input
                              type="datetime-local"
                              className="form-control"
                              value={blockForm.endAt}
                              onChange={(e) =>
                                setBlockForm({ ...blockForm, endAt: e.target.value })
                              }
                              required
                            />
                          </div>
                        </div>

                        <div className="form-group">
                          <label className="form-label">Reason</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. Floor resurfacing, private tournament"
                            value={blockForm.reason}
                            onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })}
                            required
                          />
                        </div>

                        <button type="submit" className="btn btn-primary" disabled={creatingBlock}>
                          <Plus size={16} /> {creatingBlock ? 'Blocking...' : 'Add Block'}
                        </button>
                      </>
                    )}
                  </form>
                </div>

                <div className="card">
                  <div className="card-header">
                    <h2 className="card-title">Active Maintenance Blocks ({blockedPeriods.length})</h2>
                  </div>
                  <div className="card-body">
                    {blockedPeriods.length === 0 ? (
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                        No maintenance blocks scheduled for this venue.
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {blockedPeriods.map((bp) => (
                          <div
                            key={bp.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 12,
                              padding: '10px 12px',
                              border: '1px solid var(--border-color)',
                              borderRadius: 'var(--radius-md)',
                            }}
                          >
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {bp.resourceName || `Resource #${bp.resourceId}`}
                              </div>
                              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                                {formatDateTime(bp.startAt)} → {formatDateTime(bp.endAt)}
                              </div>
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                {bp.reason}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => handleDeleteBlock(bp.id)}
                              title="Remove block"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
