import { Link } from 'react-router-dom';
import { Clock, MapPin, ArrowRight, ImageOff } from 'lucide-react';
import StatusBadge from './StatusBadge';

export default function VenueCard({ venue }) {
  const sports = venue?.sports || [];
  const startingPrice = venue?.startingPrice ?? venue?.minPrice;

  return (
    <article className="card venue-card">
      <div className="venue-card-img-wrap">
        {venue?.imageUrl ? (
          <img src={venue.imageUrl} alt={venue.name} className="venue-card-img" />
        ) : (
          <div className="venue-card-img-placeholder">
            <ImageOff size={24} />
            <span>Sports Arena</span>
          </div>
        )}
        {venue?.status && (
          <div style={{ position: 'absolute', top: 10, right: 10 }}>
            <StatusBadge status={venue.status} />
          </div>
        )}
      </div>

      <div className="venue-card-body">
        <h3 style={{ fontSize: '1.08rem', marginBottom: 6 }}>{venue.name}</h3>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: 'var(--text-secondary)',
            fontSize: '0.85rem',
            marginBottom: 10,
          }}
        >
          <MapPin size={14} style={{ flexShrink: 0, color: 'var(--brand-primary)' }} />
          <span>
            {[venue.address, venue.city].filter(Boolean).join(', ') || 'Location available on details'}
          </span>
        </div>

        {sports.length > 0 && (
          <div className="chip-row" style={{ marginBottom: 12 }}>
            {sports.slice(0, 3).map((sport) => (
              <span
                key={sport.id || sport.name}
                className="badge badge-neutral"
                style={{ fontWeight: 500 }}
              >
                {sport.name || sport}
              </span>
            ))}
            {sports.length > 3 && (
              <span className="badge badge-neutral">+{sports.length - 3}</span>
            )}
          </div>
        )}

        {(venue.openingTime || venue.closingTime) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: '0.82rem',
              color: 'var(--text-muted)',
              marginTop: 'auto',
            }}
          >
            <Clock size={14} />
            <span>
              {venue.openingTime?.slice(0, 5) || '06:00'} – {venue.closingTime?.slice(0, 5) || '22:00'}
            </span>
          </div>
        )}
      </div>

      <div className="venue-card-footer">
        <div>
          {startingPrice !== undefined && startingPrice !== null ? (
            <>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>
                Starting from
              </span>
              <strong style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>
                ₹{startingPrice}
                <span style={{ fontWeight: 400, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  /hr
                </span>
              </strong>
            </>
          ) : (
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              View court pricing
            </span>
          )}
        </div>

        <Link to={`/venues/${venue.id}`} className="btn btn-primary btn-sm">
          View Slots <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}
