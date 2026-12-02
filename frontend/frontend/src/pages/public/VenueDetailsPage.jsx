import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  ExternalLink,
  ImageOff,
  MapPin,
  ShieldAlert,
  Users,
} from 'lucide-react';
import venueApi from '../../api/venueApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';
import StatusBadge from '../../components/common/StatusBadge';

const DAY_ORDER = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export default function VenueDetailsPage() {
  const { venueId } = useParams();
  const [venue, setVenue] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      venueApi.getPublicVenueById(venueId),
      venueApi.getPublicVenueResources(venueId),
    ])
      .then(([venueRes, resList]) => {
        if (!active) return;
        setVenue(venueRes.data);
        setResources(Array.isArray(resList.data) ? resList.data : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Venue not found or not currently approved.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [venueId]);

  if (loading) {
    return <LoadingSpinner fullScreen message="Loading venue details..." />;
  }

  if (error || !venue) {
    return (
      <section className="page-section">
        <div className="container">
          <ErrorAlert message={error || 'Venue not found.'} />
          <Link to="/venues" className="btn btn-secondary">
            <ArrowLeft size={16} /> Back to Venues
          </Link>
        </div>
      </section>
    );
  }

  const operatingHours = [...(venue.operatingHours || [])].sort(
    (a, b) => DAY_ORDER.indexOf(a.dayOfWeek) - DAY_ORDER.indexOf(b.dayOfWeek)
  );

  return (
    <section className="page-section">
      <div className="container">
        <div style={{ marginBottom: 18 }}>
          <Link to="/venues" className="btn btn-ghost btn-sm">
            <ArrowLeft size={15} /> Back to Explore Venues
          </Link>
        </div>

        {/* Venue Header Card */}
        <div className="card" style={{ overflow: 'hidden', marginBottom: 24 }}>
          <div className="grid grid-2" style={{ gap: 0 }}>
            <div style={{ minHeight: 260, background: 'var(--bg-subtle)' }}>
              {venue.imageUrl ? (
                <img
                  src={venue.imageUrl}
                  alt={venue.name}
                  style={{ width: '100%', height: '100%', maxHeight: 340, objectFit: 'cover' }}
                />
              ) : (
                <div className="venue-card-img-placeholder" style={{ minHeight: 280 }}>
                  <ImageOff size={32} />
                  <span>No venue photo uploaded</span>
                </div>
              )}
            </div>

            <div className="card-body" style={{ padding: 28, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <StatusBadge status={venue.status || 'APPROVED'} />
                {venue.sports?.map((s) => (
                  <span key={s.id || s.name} className="badge badge-neutral">
                    {s.name}
                  </span>
                ))}
              </div>

              <h1 style={{ fontSize: '1.85rem', marginBottom: 10 }}>{venue.name}</h1>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  color: 'var(--text-secondary)',
                  marginBottom: 14,
                }}
              >
                <MapPin size={17} style={{ color: 'var(--brand-primary)', marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div>{[venue.address, venue.city].filter(Boolean).join(', ')}</div>
                  {venue.mapUrl && (
                    <a
                      href={venue.mapUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.84rem',
                        color: 'var(--brand-primary)',
                        fontWeight: 600,
                        marginTop: 4,
                      }}
                    >
                      Open in Maps <ExternalLink size={13} />
                    </a>
                  )}
                </div>
              </div>

              {venue.description && (
                <p style={{ fontSize: '0.94rem', marginBottom: 16 }}>{venue.description}</p>
              )}

              <div style={{ marginTop: 'auto', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                {resources.length > 0 && (
                  <Link
                    to={`/venues/${venue.id}/availability?resourceId=${resources[0].id}`}
                    className="btn btn-primary btn-lg"
                  >
                    <Calendar size={17} /> Check Live Slots
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-3" style={{ alignItems: 'start' }}>
          {/* Courts & Grounds */}
          <div style={{ gridColumn: 'span 2' }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Available Courts &amp; Grounds ({resources.length})</h2>
              </div>
              <div className="card-body">
                {resources.length === 0 ? (
                  <EmptyState
                    title="No active courts available"
                    description="The venue manager hasn't activated any courts or grounds yet."
                  />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {resources.map((res) => (
                      <div
                        key={res.id}
                        style={{
                          border: '1px solid var(--border-color)',
                          borderRadius: 'var(--radius-md)',
                          padding: 16,
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 14,
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                            <strong style={{ fontSize: '1.02rem' }}>{res.name}</strong>
                            <span className="badge badge-neutral">{res.resourceType}</span>
                            {res.sportName && (
                              <span className="badge badge-info">{res.sportName}</span>
                            )}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 14,
                              fontSize: '0.84rem',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Users size={14} /> Capacity: {res.capacity} players
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={14} /> {res.slotDurationMinutes} min / slot
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                          <div style={{ textAlign: 'right' }}>
                            <strong style={{ fontSize: '1.08rem' }}>₹{res.hourlyPrice}</strong>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>/hr</span>
                          </div>
                          <Link
                            to={`/venues/${venue.id}/availability?resourceId=${res.id}`}
                            className="btn btn-primary btn-sm"
                          >
                            Check Slots
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Weekly Hours & Rules */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Operating Hours</h2>
              </div>
              <div className="card-body">
                {operatingHours.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {operatingHours.map((oh) => (
                      <div
                        key={oh.dayOfWeek}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.88rem',
                          paddingBottom: 6,
                          borderBottom: '1px solid var(--bg-subtle)',
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>
                          {oh.dayOfWeek.charAt(0) + oh.dayOfWeek.slice(1).toLowerCase()}
                        </span>
                        <span style={{ color: oh.closed ? 'var(--danger)' : 'var(--text-secondary)' }}>
                          {oh.closed
                            ? 'Closed'
                            : `${oh.openTime?.slice(0, 5)} – ${oh.closeTime?.slice(0, 5)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>
                    Daily: {venue.openingTime?.slice(0, 5) || '06:00'} –{' '}
                    {venue.closingTime?.slice(0, 5) || '22:00'}
                  </p>
                )}
              </div>
            </div>

            {venue.rules && (
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldAlert size={17} color="var(--brand-primary)" /> Venue Rules
                  </h2>
                </div>
                <div className="card-body">
                  <p style={{ margin: 0, fontSize: '0.9rem', whiteSpace: 'pre-line' }}>
                    {venue.rules}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
