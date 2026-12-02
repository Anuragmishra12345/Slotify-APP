import axiosClient from './axiosClient';

/**
 * Admin endpoints across auth-service,
 * venue-service & booking-service
 *
 * Endpoints: A7, V13 - V16, B11
 */
const adminApi = {

  // A7: GET /api/admin/users?search=&role=
  getUsers: (params = {}, config = {}) => {

    const cleanParams = {};

    if (params.search) {
      cleanParams.search = params.search;
    }

    if (params.role) {
      cleanParams.role = params.role;
    }

    return axiosClient.get('/api/admin/users', {
      ...config,
      params: cleanParams,
    });
  },

  // V13: GET /api/admin/venues?status=
  getVenues: (status = '', config = {}) => {

    const params = status ? { status } : {};

    return axiosClient.get('/api/admin/venues', {
      ...config,
      params,
    });
  },

  // V14: Approve venue
  approveVenue: (venueId) =>
    axiosClient.patch(
      `/api/admin/venues/${venueId}/approve`
    ),

  // V15: Reject venue
  rejectVenue: (venueId, reason) =>
    axiosClient.patch(
      `/api/admin/venues/${venueId}/reject`,
      { reason }
    ),

  // V16: Suspend venue
  suspendVenue: (venueId, reason = '') =>
    axiosClient.patch(
      `/api/admin/venues/${venueId}/suspend`,
      reason ? { reason } : {}
    ),

  // B11: GET /api/admin/dashboard
  getDashboard: (config = {}) =>
    axiosClient.get('/api/admin/dashboard', config),

  // ==========================================
  // ADMIN VENUE IMAGE PREVIEW
  // ==========================================

  getAdminVenueImage: (venueId, config = {}) =>
    axiosClient.get(
      `/api/admin/venues/${venueId}/image`,
      {
        ...config,

        headers: {
          ...config.headers,
          Accept: 'image/*, application/json',
        },

        responseType: 'blob',
      }
    ),
};

export default adminApi;