import axiosClient from './axiosClient';

/**
 * booking-service (Port 8083 via API Gateway 8080)
 * Endpoints: B1 - B10 (B11 admin dashboard is in adminApi.js)
 */
const bookingApi = {

  // B1: GET /api/resources/{resourceId}/availability?date=YYYY-MM-DD
  getResourceAvailability: (resourceId, date, config = {}) =>
    axiosClient.get(`/api/resources/${resourceId}/availability`, {
      ...config,
      params: { date },
    }),

  // B2: POST /api/manager/resources/{resourceId}/blocked-periods
  createBlockedPeriod: (resourceId, payload) =>
    axiosClient.post(
      `/api/manager/resources/${resourceId}/blocked-periods`,
      payload
    ),

  // B3: GET /api/manager/venues/{venueId}/blocked-periods
  getVenueBlockedPeriods: (venueId, config = {}) =>
    axiosClient.get(
      `/api/manager/venues/${venueId}/blocked-periods`,
      config
    ),

  // B4: DELETE /api/manager/blocked-periods/{id}
  deleteBlockedPeriod: (id) =>
    axiosClient.delete(`/api/manager/blocked-periods/${id}`),

  // B5: POST /api/bookings
  createBooking: (payload) =>
    axiosClient.post('/api/bookings', payload),

  // B6: GET /api/bookings/my?filter=ALL|UPCOMING|PAST|CANCELLED
  getMyBookings: (filter = 'ALL', config = {}) =>
    axiosClient.get('/api/bookings/my', {
      ...config,
      params: { filter },
    }),

  // B7: GET /api/bookings/{bookingId}
  getBookingById: (bookingId, config = {}) =>
    axiosClient.get(`/api/bookings/${bookingId}`, config),

  // B8: PATCH /api/bookings/{bookingId}/cancel
  cancelBooking: (bookingId) =>
    axiosClient.patch(`/api/bookings/${bookingId}/cancel`),

  // B9: GET /api/manager/bookings?venueId=&status=&date=
  getManagerBookings: (params = {}, config = {}) => {
    const cleanParams = {};

    if (params.venueId) cleanParams.venueId = params.venueId;
    if (params.status) cleanParams.status = params.status;
    if (params.date) cleanParams.date = params.date;

    return axiosClient.get('/api/manager/bookings', {
      ...config,
      params: cleanParams,
    });
  },

  // B10: PATCH /api/manager/bookings/{bookingId}/status
  updateManagerBookingStatus: (bookingId, status) =>
    axiosClient.patch(
      `/api/manager/bookings/${bookingId}/status`,
      { status }
    ),
};

export default bookingApi;