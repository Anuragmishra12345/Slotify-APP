import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle2, Clock } from 'lucide-react';
import venueApi from '../../api/venueApi';
import bookingApi from '../../api/bookingApi';
import { getApiErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorAlert from '../../components/common/ErrorAlert';
import EmptyState from '../../components/common/EmptyState';

import { getTodayIsoDate, parseBookingTime } from '../../utils/dateTime';

export default function SlotSelectionPage() {
  const { venueId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [venue, setVenue] = useState(null);
  const [resources, setResources] = useState([]);
  const [selectedResourceId, setSelectedResourceId] = useState(
    searchParams.get('resourceId') || ''
  );
  const [selectedDate, setSelectedDate] = useState(
    searchParams.get('date') || getTodayIsoDate()
  );

  const [availability, setAvailability] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [error, setError] = useState('');

  const [now, setNow] = useState(Date.now);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const slotIsOpen = (slot, time = now) => Boolean(slot?.available && parseBookingTime(slot.startAt) > time && parseBookingTime(slot.endAt) > parseBookingTime(slot.startAt));

  // Load venue & active resources (V3 & V4)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoadingInit(true);
    setVenue(null);
    setResources([]);
    setAvailability(null);
    setSelectedSlot(null);
    setError('');

    Promise.all([
      venueApi.getPublicVenueById(venueId, { signal: controller.signal }),
      venueApi.getPublicVenueResources(venueId, { signal: controller.signal }),
    ])
      .then(([venueRes, resList]) => {
        if (!active) return;
        setVenue(venueRes.data);
        const list = Array.isArray(resList.data) ? resList.data : [];
        setResources(list);

        if (list.length > 0) {
          const requestedId = searchParams.get('resourceId');
          const match = list.find((r) => String(r.id) === String(requestedId));
          setSelectedResourceId(String(match ? match.id : list[0].id));
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load venue resources.'));
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [venueId]);

  // Load slot availability whenever resourceId or date changes (B1)
  useEffect(() => {
    setAvailability(null);
    setSelectedSlot(null);
    if (loadingInit || !venue || String(venue.id) !== String(venueId) || !resources.some(r => String(r.id) === selectedResourceId) || !selectedDate || selectedDate < getTodayIsoDate()) {
      setLoadingSlots(false);
      return;
    }
    let active = true;
    const controller = new AbortController();
    setLoadingSlots(true);
    setSelectedSlot(null);
    setError('');

    bookingApi
      .getResourceAvailability(selectedResourceId, selectedDate, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setAvailability(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setAvailability(null);
        setError(getApiErrorMessage(err, 'Unable to fetch slots for this date.'));
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedResourceId, selectedDate, loadingInit, resources, venue, venueId, refresh]);

  const selectedResource = resources.find((r) => String(r.id) === String(selectedResourceId));

  const handleResourceChange = (id) => {
    setAvailability(null);
    setSelectedSlot(null);
    setSelectedResourceId(String(id));
    setSearchParams({ resourceId: String(id), date: selectedDate });
  };

  const handleDateChange = (nextDate) => {
    setAvailability(null);
    setSelectedSlot(null);
    setSelectedDate(nextDate);
    setSearchParams({ resourceId: String(selectedResourceId), date: nextDate });
  };

  const handleProceed = () => {
    if (loadingSlots || !selectedResource || !venue || !slotIsOpen(selectedSlot, Date.now())) {
      setError('Select a valid future slot. Refresh availability if needed.');
      return;
    }

    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: {
            pathname: `/venues/${venueId}/availability`,
            search: `?resourceId=${selectedResourceId}&date=${selectedDate}`,
          },
        },
      });
      return;
    }

    if (user?.role !== 'CUSTOMER') {
      setError('Only Customer accounts can book slots. Please sign in with a Customer account.');
      return;
    }

    navigate('/bookings/review', {
      state: {
        venue,
        resource: selectedResource,
        slot: selectedSlot,
        date: selectedDate,
      },
    });
  };

  if (loadingInit) {
    return <LoadingSpinner fullScreen message="Loading court availability..." />;
  }

  const slots = availability?.slots || [];

  return (
    <section className="page-section">
      <div className="container">
        <div style={{ marginBottom: 16 }}>
          <Link to={`/venues/${venueId}`} className="btn btn-ghost btn-sm">
            <ArrowLeft size={15} /> Back to {venue?.name || 'Venue'}
          </Link>
        </div>

        <div className="page-header">
          <div>
            <h1 className="page-title">Select a Time Slot</h1>
            <p className="page-subtitle">
              {venue?.name} · {[venue?.address, venue?.city].filter(Boolean).join(', ')}
            </p>
          </div>
        </div>

        <ErrorAlert message={error} onDismiss={() => setError('')} />

        {resources.length === 0 ? (
          <EmptyState
            title="No bookable courts found"
            description="This venue currently has no active courts or grounds."
          />
        ) : (
          <div className="grid grid-3" style={{ alignItems: 'start' }}>
            {/* Left 2 Columns: Court selector + Date picker + Slot grid */}
            <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: 20 }}>
              {/* Step 1: Court Tabs & Date Picker */}
              <div className="card card-body">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 16,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <span className="form-label" style={{ marginBottom: 8 }}>
                      1. Choose Court / Ground
                    </span>
                    <div className="chip-row">
                      {resources.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          className={`chip ${String(r.id) === String(selectedResourceId) ? 'active' : ''}`}
                          onClick={() => handleResourceChange(r.id)}
                        >
                          {r.name} · ₹{r.hourlyPrice}/hr
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="slot-date" className="form-label">
                      2. Select Date
                    </label>
                    <div className="search-input-wrap">
                      <Calendar size={16} color="var(--brand-primary)" />
                      <input
                        id="slot-date"
                        type="date"
                        min={getTodayIsoDate()}
                        value={selectedDate}
                        onChange={(e) => handleDateChange(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Legend */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 16,
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)',
                    paddingTop: 12,
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <span>● Click an available slot to select</span>
                  <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>
                    ■ Selected
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>□ Booked / Maintenance / Past</span>
                </div>
              </div>

              {/* Step 2: Slot Grid */}
              <div className="card">
                <div className="card-header">
                  <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Clock size={17} color="var(--brand-primary)" />
                    Available Slots for {selectedDate}
                  </h2>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={loadingSlots} onClick={() => { setAvailability(null); setSelectedSlot(null); setRefresh(v => v + 1); }}>Refresh Slots</button>
                  {availability && (
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      {slots.filter((s) => slotIsOpen(s)).length} of {slots.length} open
                    </span>
                  )}
                </div>

                <div className="card-body">
                  {loadingSlots ? (
                    <LoadingSpinner message="Checking real-time availability..." />
                  ) : slots.length === 0 ? (
                    <EmptyState
                      title="No slots available for this date"
                      description="The venue may be closed on this day or all hours have passed. Try another date."
                    />
                  ) : (
                    <div className="slot-grid">
                      {slots.map((slot) => {
                        const isSelected = selectedSlot?.startAt === slot.startAt;
                        return (
                          <button
                            key={slot.startAt || `${slot.start}-${slot.end}`}
                            type="button"
                            disabled={!slotIsOpen(slot)}
                            className={`slot-tile ${isSelected ? 'selected' : ''}`}
                            onClick={() => setSelectedSlot(slot)}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                marginBottom: 4,
                              }}
                            >
                              <strong style={{ fontSize: '0.94rem' }}>
                                {slot.start} – {slot.end}
                              </strong>
                              {isSelected && (
                                <CheckCircle2 size={15} color="var(--brand-primary)" />
                              )}
                            </div>

                            {slotIsOpen(slot) ? (
                              <div style={{ fontSize: '0.84rem', color: 'var(--brand-primary)', fontWeight: 600 }}>
                                ₹{slot.price} · Available
                              </div>
                            ) : (
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {slot.unavailableReason || 'Unavailable / Past'}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Selection Summary */}
            <div className="card" style={{ position: 'sticky', top: 84 }}>
              <div className="card-header">
                <h2 className="card-title">Booking Summary</h2>
              </div>
              <div className="card-body">
                {!selectedSlot ? (
                  <p style={{ fontSize: '0.9rem', margin: 0 }}>
                    Select an available time slot on the left to review and confirm your booking.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Venue</span>
                      <div style={{ fontWeight: 600 }}>{venue?.name}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Court / Resource
                      </span>
                      <div style={{ fontWeight: 600 }}>{selectedResource?.name}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Date</span>
                      <div style={{ fontWeight: 600 }}>{selectedDate}</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Time Window
                      </span>
                      <div style={{ fontWeight: 600 }}>
                        {selectedSlot.start} – {selectedSlot.end}
                      </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)' }} />

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
                        Total Amount
                      </span>
                      <strong style={{ fontSize: '1.25rem', color: 'var(--brand-primary)' }}>
                        ₹{selectedSlot.price}
                      </strong>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      style={{ width: '100%', marginTop: 6 }}
                      onClick={handleProceed}
                      disabled={loadingSlots || !slotIsOpen(selectedSlot)}
                    >
                      {isAuthenticated ? 'Continue to Review' : 'Sign In to Book'}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
