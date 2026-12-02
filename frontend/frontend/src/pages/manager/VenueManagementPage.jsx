import { useCallback, useEffect, useState } from 'react';
import { Building2, Edit3, Plus, Save, X } from 'lucide-react';
import venueApi from '../../api/venueApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import DashboardLayout from '../../components/layout/DashboardLayout';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

const INITIAL_FORM = {
  name: '',
  description: '',
  address: '',
  city: '',
  mapUrl: '',
  imageUrl: '',
  rules: '',
  openingTime: '06:00',
  closingTime: '22:00',
  sportIds: [],
};

export default function VenueManagementPage() {
  const [venues, setVenues] = useState([]);
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingVenueId, setEditingVenueId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    setError('');
    Promise.all([venueApi.getSports(), venueApi.getManagerVenues()])
      .then(([sportsRes, venuesRes]) => {
        setSports(Array.isArray(sportsRes.data) ? sportsRes.data : []);
        setVenues(Array.isArray(venuesRes.data) ? venuesRes.data : []);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, 'Failed to load your venues.'));
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingVenueId(null);
    setForm(INITIAL_FORM);
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const openEditForm = (venue) => {
    setEditingVenueId(venue.id);
    setForm({
      name: venue.name || '',
      description: venue.description || '',
      address: venue.address || '',
      city: venue.city || '',
      mapUrl: venue.mapUrl || '',
      imageUrl: venue.imageUrl || '',
      rules: venue.rules || '',
      openingTime: venue.openingTime?.slice(0, 5) || '06:00',
      closingTime: venue.closingTime?.slice(0, 5) || '22:00',
      sportIds: (venue.sports || []).map((s) => s.id),
    });
    setShowForm(true);
    setError('');
    setSuccess('');
  };

  const toggleSport = (id) => {
    setForm((prev) => {
      const exists = prev.sportIds.includes(id);
      return {
        ...prev,
        sportIds: exists ? prev.sportIds.filter((s) => s !== id) : [...prev.sportIds, id],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim() || !form.address.trim() || !form.city.trim()) {
      setError('Venue name, address, and city are required.');
      return;
    }
    if (form.sportIds.length === 0) {
      setError('Please select at least one sport offered at this venue.');
      return;
    }

    setSubmitting(true);
    const payload = {
      ...form,
      name: form.name.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
    };

    try {
      if (editingVenueId) {
        await venueApi.updateManagerVenue(editingVenueId, payload);
        setSuccess('Venue updated! If it was rejected, its status has reset to PENDING for review.');
      } else {
        await venueApi.createManagerVenue(payload);
        setSuccess('Venue submitted in PENDING status for Admin approval.');
      }
      setShowForm(false);
      setEditingVenueId(null);
      loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to save venue.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="My Venues"
      subtitle="Register new sports facilities or update existing venue submissions"
      actions={
        !showForm && (
          <button type="button" className="btn btn-primary" onClick={openCreateForm}>
            <Plus size={16} /> Register New Venue
          </button>
        )
      }
    >
      <ErrorAlert message={error} onDismiss={() => setError('')} />
      <ErrorAlert message={success} variant="success" onDismiss={() => setSuccess('')} />

      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h2 className="card-title">
              {editingVenueId ? 'Edit Venue Details' : 'Register New Sports Venue'}
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowForm(false)}
            >
              <X size={16} /> Cancel
            </button>
          </div>

          <form onSubmit={handleSubmit} className="card-body">
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Venue Name *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Ace Badminton Arena"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">City *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Pune"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Full Address *</label>
              <input
                type="text"
                className="form-control"
                placeholder="Street, area, landmark"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                className="form-control"
                placeholder="Describe your courts, turf quality, parking, changing rooms..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Image URL</label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://..."
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Google Maps Link</label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://maps.google.com/..."
                  value={form.mapUrl}
                  onChange={(e) => setForm({ ...form, mapUrl: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Default Opening Time *</label>
                <input
                  type="time"
                  className="form-control"
                  value={form.openingTime}
                  onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Default Closing Time *</label>
                <input
                  type="time"
                  className="form-control"
                  value={form.closingTime}
                  onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Sports Offered *</label>
              <div className="chip-row">
                {sports.map((sport) => {
                  const selected = form.sportIds.includes(sport.id);
                  return (
                    <button
                      key={sport.id}
                      type="button"
                      className={`chip ${selected ? 'active' : ''}`}
                      onClick={() => toggleSport(sport.id)}
                    >
                      {sport.icon || '🏅'} {sport.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Venue Rules &amp; Guidelines</label>
              <textarea
                className="form-control"
                placeholder="e.g. Non-marking shoes mandatory on badminton courts."
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Save size={16} />
                {submitting ? 'Saving...' : editingVenueId ? 'Save & Resubmit' : 'Submit Venue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <LoadingSpinner message="Loading your venues..." />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No venues registered"
          description="Create your first sports venue to start adding courts and accepting bookings."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreateForm}>
              Register Venue
            </button>
          }
        />
      ) : (
        <div className="grid grid-2">
          {venues.map((v) => (
            <div key={v.id} className="card card-body">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  marginBottom: 10,
                }}
              >
                <div>
                  <h3 style={{ fontSize: '1.1rem', marginBottom: 4 }}>{v.name}</h3>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    {[v.address, v.city].filter(Boolean).join(', ')}
                  </div>
                </div>
                <StatusBadge status={v.status} />
              </div>

              {v.status === 'REJECTED' && v.rejectionReason && (
                <div className="alert alert-error" style={{ padding: '8px 12px', fontSize: '0.84rem' }}>
                  <strong>Rejection reason:</strong> {v.rejectionReason}
                </div>
              )}

              <div className="chip-row" style={{ marginBottom: 14 }}>
                {(v.sports || []).map((s) => (
                  <span key={s.id || s.name} className="badge badge-neutral">
                    {s.name}
                  </span>
                ))}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Hours: {v.openingTime?.slice(0, 5)} – {v.closingTime?.slice(0, 5)}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditForm(v)}
                >
                  <Edit3 size={14} /> Edit Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
