import { useCallback, useEffect, useRef, useState } from 'react';
import { Edit3, Layers, Plus, Power, Save, X } from 'lucide-react';
import venueApi from '../../api/venueApi';
import { getApiErrorMessage, isRequestCancelled } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

const RESOURCE_TYPES = ['COURT', 'GROUND', 'LANE', 'TURF', 'TABLE'];

const INITIAL_RESOURCE = {
  sportId: '',
  name: '',
  resourceType: 'COURT',
  capacity: 4,
  hourlyPrice: 500,
  slotDurationMinutes: 60,
};

export default function ResourceManagementPage() {
  const [venues, setVenues] = useState([]);
  const [sports, setSports] = useState([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [resources, setResources] = useState([]);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingResources, setLoadingResources] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingResourceId, setEditingResourceId] = useState(null);
  const [form, setForm] = useState(INITIAL_RESOURCE);
  const [submitting, setSubmitting] = useState(false);
  const [toggling, setToggling] = useState(false);

  // V6 & V1
  useEffect(() => {
    const controller = new AbortController();
    setLoadingInit(true);
    Promise.all([venueApi.getManagerVenues({ signal: controller.signal }), venueApi.getSports({ signal: controller.signal })])
      .then(([venuesRes, sportsRes]) => {
        if (controller.signal.aborted) return;
        const vList = Array.isArray(venuesRes.data) ? venuesRes.data : [];
        const sList = Array.isArray(sportsRes.data) ? sportsRes.data : [];
        setVenues(vList);
        setSports(sList);
        if (vList.length > 0) {
          setSelectedVenueId(String(vList[0].id));
        }
        if (sList.length > 0) {
          setForm((prev) => ({ ...prev, sportId: String(sList[0].id) }));
        }
      })
      .catch((err) => !controller.signal.aborted && !isRequestCancelled(err) && setError(getApiErrorMessage(err, 'Failed to load venues or sports.')))
      .finally(() => { if (!controller.signal.aborted) setLoadingInit(false); });
    return () => controller.abort();
  }, []);

  const listController = useRef(null);
  const mutationLock = useRef(false);
  useEffect(() => () => listController.current?.abort(), []);

  // V9: Fetch resources for selected venue
  const fetchResources = useCallback((venueId) => {
    if (!venueId) return;
    listController.current?.abort();
    const controller = new AbortController();
    listController.current = controller;
    setResources([]);
    setLoadingResources(true);
    setError('');
    venueApi
      .getManagerVenueResources(venueId, { signal: controller.signal })
      .then((res) => !controller.signal.aborted && setResources(Array.isArray(res.data) ? res.data : []))
      .catch((err) => !controller.signal.aborted && !isRequestCancelled(err) && setError(getApiErrorMessage(err, 'Failed to load courts/resources.')))
      .finally(() => { if (!controller.signal.aborted) setLoadingResources(false); });
  }, []);

  useEffect(() => {
    if (selectedVenueId) fetchResources(selectedVenueId);
  }, [selectedVenueId, fetchResources]);

  const openCreateForm = () => {
    setEditingResourceId(null);
    setForm({
      ...INITIAL_RESOURCE,
      sportId: sports[0]?.id ? String(sports[0].id) : '',
    });
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const openEditForm = (res) => {
    setEditingResourceId(res.id);
    setForm({
      sportId: String(res.sportId || sports[0]?.id || ''),
      name: res.name || '',
      resourceType: res.resourceType || 'COURT',
      capacity: res.capacity ?? 4,
      hourlyPrice: res.hourlyPrice ?? 500,
      slotDurationMinutes: res.slotDurationMinutes ?? 60,
    });
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  // V10 & V11
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mutationLock.current || loadingResources || !selectedVenueId) return;
    setError('');
    setSuccess('');

    if (!form.name.trim() || !form.sportId) {
      setError('Resource name and sport are required.');
      return;
    }

    if (!Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 1 ||
        !Number.isFinite(Number(form.hourlyPrice)) || Number(form.hourlyPrice) < 1 ||
        ![30, 60, 90, 120].includes(Number(form.slotDurationMinutes))) {
      setError('Enter valid capacity, hourly price and slot duration.');
      return;
    }
    mutationLock.current = true;
    setSubmitting(true);
    const payload = {
      sportId: Number(form.sportId),
      name: form.name.trim(),
      resourceType: form.resourceType,
      capacity: Number(form.capacity),
      hourlyPrice: Number(form.hourlyPrice),
      slotDurationMinutes: Number(form.slotDurationMinutes),
    };

    try {
      if (editingResourceId) {
        await venueApi.updateResource(editingResourceId, payload);
        setSuccess('Court/resource updated successfully.');
      } else {
        await venueApi.createResource(selectedVenueId, payload);
        setSuccess('New court/resource added successfully.');
      }
      setShowForm(false);
      setEditingResourceId(null);
      fetchResources(selectedVenueId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save resource.'));
    } finally {
      mutationLock.current = false;
      setSubmitting(false);
    }
  };

  // V12: Toggle active
  const handleToggleActive = async (resourceId) => {
    if (mutationLock.current || loadingResources || showForm) return;
    mutationLock.current = true;
    setToggling(true);
    setError('');
    setSuccess('');
    try {
      await venueApi.toggleResourceActive(resourceId);
      setSuccess('Resource availability status updated.');
      fetchResources(selectedVenueId);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to toggle resource status.'));
      fetchResources(selectedVenueId);
    } finally {
      mutationLock.current = false;
      setToggling(false);
    }
  };

  return (
    <DashboardLayout
      title="Courts & Resources"
      subtitle="Add courts, turfs, or lanes, set hourly pricing, and toggle availability"
      actions={
        venues.length > 0 &&
        !showForm && (
          <button type="button" className="btn btn-primary" disabled={loadingResources || submitting || toggling || showForm}
                  onClick={openCreateForm}>
            <Plus size={16} /> Add Court / Resource
          </button>
        )
      }
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      {loadingInit ? (
        <LoadingSpinner message="Loading venues..." />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No venues found"
          description="Register a venue first before adding courts or grounds."
        />
      ) : (
        <>
          <div className="card card-body" style={{ marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              <label htmlFor="res-venue-select" className="form-label" style={{ margin: 0 }}>
                Select Venue:
              </label>
              <select
                id="res-venue-select"
                className="form-control"
                style={{ maxWidth: 340 }}
                disabled={showForm || submitting || toggling}
                value={selectedVenueId}
                onChange={(e) => setSelectedVenueId(e.target.value)}
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showForm && (
            <div className="card" style={{ marginBottom: 24 }}>
              <div className="card-header">
                <h2 className="card-title">
                  {editingResourceId ? 'Edit Court / Resource' : 'Add Court / Resource'}
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={submitting}
                  onClick={() => setShowForm(false)}
                >
                  <X size={16} /> Cancel
                </button>
              </div>
              <form onSubmit={handleSubmit} className="card-body">
                <div className="grid grid-3">
                  <div className="form-group">
                    <label className="form-label">Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Badminton Court 1"
                      disabled={submitting}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Sport *</label>
                    <select
                      className="form-control"
                      disabled={submitting}
                      value={form.sportId}
                      onChange={(e) => setForm({ ...form, sportId: e.target.value })}
                      required
                    >
                      {sports.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Resource Type *</label>
                    <select
                      className="form-control"
                      disabled={submitting}
                      value={form.resourceType}
                      onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
                    >
                      {RESOURCE_TYPES.map((rt) => (
                        <option key={rt} value={rt}>
                          {rt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Capacity (Players) *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      disabled={submitting}
                      value={form.capacity}
                      onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Hourly Price (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control"
                      disabled={submitting}
                      value={form.hourlyPrice}
                      onChange={(e) => setForm({ ...form, hourlyPrice: e.target.value })}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Slot Duration (Minutes) *</label>
                    <select
                      className="form-control"
                      disabled={submitting}
                      value={form.slotDurationMinutes}
                      onChange={(e) => setForm({ ...form, slotDurationMinutes: e.target.value })}
                    >
                      <option value={30}>30 minutes</option>
                      <option value={60}>60 minutes</option>
                      <option value={90}>90 minutes</option>
                      <option value={120}>120 minutes</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={submitting}
                  onClick={() => setShowForm(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    <Save size={16} /> {submitting ? 'Saving...' : 'Save Resource'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {loadingResources ? (
            <LoadingSpinner message="Loading resources..." />
          ) : resources.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No courts or grounds added yet"
              description="Add at least one court, turf, or ground so players can book slots."
              action={
                <button type="button" className="btn btn-primary btn-sm" disabled={loadingResources || submitting || toggling || showForm}
                  onClick={openCreateForm}>
                  Add First Resource
                </button>
              }
            />
          ) : (
            <div className="card">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Type</th>
                      <th>Sport</th>
                      <th>Capacity</th>
                      <th>Price / Hr</th>
                      <th>Slot Duration</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resources.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.name}</strong>
                        </td>
                        <td>{r.resourceType}</td>
                        <td>{r.sportName || '—'}</td>
                        <td>{r.capacity}</td>
                        <td>₹{r.hourlyPrice}</td>
                        <td>{r.slotDurationMinutes} mins</td>
                        <td>
                          <StatusBadge status={r.active ? 'ACTIVE' : 'INACTIVE'} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={showForm || submitting || toggling}
                              onClick={() => openEditForm(r)}
                            >
                              <Edit3 size={14} /> Edit
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${r.active ? 'btn-danger-outline' : 'btn-primary'}`}
                              disabled={showForm || submitting || toggling}
                              onClick={() => handleToggleActive(r.id)}
                            >
                              <Power size={14} /> {r.active ? 'Deactivate' : 'Activate'}
                            </button>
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
      )}
    </DashboardLayout>
  );
}
