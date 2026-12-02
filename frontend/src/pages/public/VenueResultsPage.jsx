import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, MapPin, RotateCcw, Search } from 'lucide-react';
import venueApi from '../../api/venueApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import VenueCard from '../../components/common/VenueCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';

export default function VenueResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [city, setCity] = useState(searchParams.get('city') || '');
  const [sportId, setSportId] = useState(searchParams.get('sportId') || '');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [sortBy, setSortBy] = useState('name');

  const [sports, setSports] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load sports filter options once (V1)
  useEffect(() => {
    venueApi
      .getSports()
      .then((res) => setSports(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, []);

  // Sync URL params -> fetch venues (V2)
  useEffect(() => {
    let active = true;
    const paramCity = searchParams.get('city') || '';
    const paramSportId = searchParams.get('sportId') || '';
    const paramSearch = searchParams.get('search') || '';

    setCity(paramCity);
    setSportId(paramSportId);
    setSearch(paramSearch);
    setLoading(true);
    setError('');

    venueApi
      .getPublicVenues({
        city: paramCity,
        sportId: paramSportId,
        search: paramSearch,
      })
      .then((res) => {
        if (!active) return;
        setVenues(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to fetch venues.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams]);

  const applyFilters = (nextCity, nextSportId, nextSearch) => {
    const next = new URLSearchParams();
    if (nextCity.trim()) next.set('city', nextCity.trim());
    if (nextSportId) next.set('sportId', nextSportId);
    if (nextSearch.trim()) next.set('search', nextSearch.trim());
    setSearchParams(next);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    applyFilters(city, sportId, search);
  };

  const handleClear = () => {
    setCity('');
    setSportId('');
    setSearch('');
    setSearchParams({});
  };

  const sortedVenues = [...venues].sort((a, b) => {
    if (sortBy === 'price_asc') {
      return (a.startingPrice ?? 999999) - (b.startingPrice ?? 999999);
    }
    if (sortBy === 'price_desc') {
      return (b.startingPrice ?? 0) - (a.startingPrice ?? 0);
    }
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Explore Sports Venues</h1>
            <p className="page-subtitle">
              Showing approved facilities open for real-time court &amp; ground bookings
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label htmlFor="sort-select" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Sort by:
            </label>
            <select
              id="sort-select"
              className="form-control"
              style={{ width: 'auto' }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name">Name (A–Z)</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Filter Bar */}
        <form onSubmit={handleSubmit} className="card card-body" style={{ marginBottom: 24 }}>
          <div className="grid grid-4" style={{ alignItems: 'end', gap: 14 }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Search Keyword</label>
              <div className="search-input-wrap">
                <Search size={15} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="Arena name, area..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">City</label>
              <div className="search-input-wrap">
                <MapPin size={15} color="var(--text-muted)" />
                <input
                  type="text"
                  placeholder="e.g. Pune, Bengaluru"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Sport</label>
              <select
                className="form-control"
                value={sportId}
                onChange={(e) => {
                  const val = e.target.value;
                  setSportId(val);
                  applyFilters(city, val, search);
                }}
              >
                <option value="">All Sports</option>
                {sports.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                <Filter size={15} /> Apply
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClear}
                title="Reset filters"
              >
                <RotateCcw size={15} />
              </button>
            </div>
          </div>
        </form>

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {loading ? (
          <LoadingSpinner message="Searching venues..." />
        ) : sortedVenues.length === 0 ? (
          <EmptyState
            title="No matching venues found"
            description="Try clearing your city or sport filter to view all approved venues."
            action={
              <button type="button" className="btn btn-secondary" onClick={handleClear}>
                Reset All Filters
              </button>
            }
          />
        ) : (
          <>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 16 }}>
              Found <strong>{sortedVenues.length}</strong> approved{' '}
              {sortedVenues.length === 1 ? 'venue' : 'venues'}
            </p>
            <div className="grid grid-3">
              {sortedVenues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
