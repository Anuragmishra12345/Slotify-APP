import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
} from 'lucide-react';
import venueApi from '../../api/venueApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import VenueCard from '../../components/common/VenueCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';

export default function HomePage() {
  const navigate = useNavigate();
  const [sports, setSports] = useState([]);
  const [featuredVenues, setFeaturedVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [city, setCity] = useState('');
  const [sportId, setSportId] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([venueApi.getSports(), venueApi.getPublicVenues()])
      .then(([sportsRes, venuesRes]) => {
        if (!active) return;
        setSports(Array.isArray(sportsRes.data) ? sportsRes.data : []);
        const allVenues = Array.isArray(venuesRes.data) ? venuesRes.data : [];
        setFeaturedVenues(allVenues.slice(0, 6));
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Unable to load sports and venues right now.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city.trim()) params.set('city', city.trim());
    if (sportId) params.set('sportId', sportId);
    if (search.trim()) params.set('search', search.trim());
    navigate(`/venues?${params.toString()}`);
  };

  const handleSportChipClick = (id) => {
    navigate(`/venues?sportId=${id}`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container hero-inner">
          <div>
            <span className="hero-eyebrow">
              <CalendarCheck2 size={14} /> Real-Time Court &amp; Ground Booking
            </span>
            <h1 className="hero-title">
              Find a sports arena, check live slots, and book in seconds.
            </h1>
            <p className="hero-desc">
              Skip the phone calls and guesswork. Discover verified badminton courts, football
              turfs, tennis arenas, and cricket grounds with instant availability.
            </p>

            <form onSubmit={handleSearchSubmit} className="search-bar-card">
              <div className="search-input-wrap">
                <Search size={16} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="Venue name or keyword..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="search-input-wrap">
                <MapPin size={16} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="City (e.g. Pune)"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>

              <div className="search-input-wrap">
                <select
                  value={sportId}
                  onChange={(e) => setSportId(e.target.value)}
                  aria-label="Select sport"
                >
                  <option value="">All Sports</option>
                  {sports.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <button type="submit" className="btn btn-primary">
                Find Slots
              </button>
            </form>
          </div>

          <div className="hero-stats-panel">
            <h3 style={{ fontSize: '1.05rem', marginBottom: 14 }}>
              Why players &amp; venue managers use Slotify
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="stat-icon">
                  <Clock size={18} />
                </div>
                <div>
                  <strong style={{ fontSize: '0.94rem', display: 'block' }}>
                    Live Date-Wise Availability
                  </strong>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Slots are computed dynamically from venue hours, active bookings, and maintenance
                    blocks.
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="stat-icon">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <strong style={{ fontSize: '0.94rem', display: 'block' }}>
                    Zero Double-Booking Conflicts
                  </strong>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Backend pessimistic locking guarantees only one player can confirm a court at a
                    time.
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="stat-icon">
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <strong style={{ fontSize: '0.94rem', display: 'block' }}>
                    Instant Booking Receipt
                  </strong>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Receive a verified booking reference (SLT-XXXXXXXX) and manage cancellations
                    online.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sports Filter Chips */}
      <section className="page-section" style={{ paddingBottom: 16 }}>
        <div className="container">
          <div className="page-header" style={{ marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: '1.35rem', marginBottom: 4 }}>Browse by Sport</h2>
              <p className="page-subtitle">Pick an activity to see approved venues near you</p>
            </div>
            <Link to="/venues" className="btn btn-ghost btn-sm">
              View All Venues <ArrowRight size={15} />
            </Link>
          </div>

          {sports.length > 0 && (
            <div className="chip-row">
              {sports.map((sport) => (
                <button
                  key={sport.id}
                  type="button"
                  className="chip"
                  onClick={() => handleSportChipClick(sport.id)}
                >
                  <span>{sport.icon || '🏅'}</span>
                  <span>{sport.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Featured Approved Venues */}
      <section className="page-section" style={{ paddingTop: 20 }}>
        <div className="container">
          <div className="page-header">
            <div>
              <h2 style={{ fontSize: '1.35rem', marginBottom: 4 }}>Featured Sports Venues</h2>
              <p className="page-subtitle">Admin-verified arenas ready for instant slot booking</p>
            </div>
          </div>

          <ErrorAlert message={error} onDismiss={() => setError('')} />

          {loading ? (
            <LoadingSpinner message="Loading approved venues..." />
          ) : featuredVenues.length === 0 ? (
            <EmptyState
              title="No approved venues available yet"
              description="Once venue managers register facilities and an admin approves them, they will appear here."
              action={
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register a Venue
                </Link>
              }
            />
          ) : (
            <div className="grid grid-3">
              {featuredVenues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
