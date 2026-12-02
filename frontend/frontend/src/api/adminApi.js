import axiosClient from './axiosClient';

/**
 * Admin endpoints across auth-service, venue-service & booking-service
 * Endpoints: A7, V13 - V16, B11
 */
const adminApi = {
  // A7: GET /api/admin/users?search=&role=
  getUsers: (params = {}) => {
    const cleanParams = {};
    if (params.search) cleanParams.search = params.search;
    if (params.role) cleanParams.role = params.role;
    return axiosClient.get('/api/admin/users', { params: cleanParams });
  },

  // V13: GET /api/admin/venues?status=PENDING|APPROVED|REJECTED|SUSPENDED
  getVenues: (status = '') => {
    const params = status ? { status } : {};
    return axiosClient.get('/api/admin/venues', { params });
  },

  // V14: PATCH /api/admin/venues/{venueId}/approve
  approveVenue: (venueId) =>
    axiosClient.patch(`/api/admin/venues/${venueId}/approve`),

  // V15: PATCH /api/admin/venues/{venueId}/reject
  rejectVenue: (venueId, reason) =>
    axiosClient.patch(`/api/admin/venues/${venueId}/reject`, { reason }),

  // V16: PATCH /api/admin/venues/{venueId}/suspend
  suspendVenue: (venueId, reason = '') =>
    axiosClient.patch(`/api/admin/venues/${venueId}/suspend`, reason ? { reason } : {}),

  // B11: GET /api/admin/dashboard
  getDashboard: () => axiosClient.get('/api/admin/dashboard'),
};

export default adminApi;
