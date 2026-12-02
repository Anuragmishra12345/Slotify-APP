import axiosClient from './axiosClient';

/**
 * venue-service (Port 8082 via API Gateway 8080)
 * Endpoints: V1 - V12 (Admin venue endpoints V13 - V16 are in adminApi.js)
 */
const venueApi = {
  // V1: GET /api/sports
  getSports: () => axiosClient.get('/api/sports'),

  // V2: GET /api/venues?city=&sportId=&search=
  getPublicVenues: (params = {}) => {
    const cleanParams = {};
    if (params.city) cleanParams.city = params.city;
    if (params.sportId) cleanParams.sportId = params.sportId;
    if (params.search) cleanParams.search = params.search;
    return axiosClient.get('/api/venues', { params: cleanParams });
  },

  // V3: GET /api/venues/{venueId}
  getPublicVenueById: (venueId) => axiosClient.get(`/api/venues/${venueId}`),

  // V4: GET /api/venues/{venueId}/resources
  getPublicVenueResources: (venueId) =>
    axiosClient.get(`/api/venues/${venueId}/resources`),

  // V5: POST /api/manager/venues
  createManagerVenue: (payload) => axiosClient.post('/api/manager/venues', payload),

  // V6: GET /api/manager/venues
  getManagerVenues: () => axiosClient.get('/api/manager/venues'),

  // V7: PUT /api/manager/venues/{venueId}
  updateManagerVenue: (venueId, payload) =>
    axiosClient.put(`/api/manager/venues/${venueId}`, payload),

  // V8: PUT /api/manager/venues/{venueId}/operating-hours
  updateOperatingHours: (venueId, hoursList) =>
    axiosClient.put(`/api/manager/venues/${venueId}/operating-hours`, hoursList),

  // V9: GET /api/manager/venues/{venueId}/resources
  getManagerVenueResources: (venueId) =>
    axiosClient.get(`/api/manager/venues/${venueId}/resources`),

  // V10: POST /api/manager/venues/{venueId}/resources
  createResource: (venueId, payload) =>
    axiosClient.post(`/api/manager/venues/${venueId}/resources`, payload),

  // V11: PUT /api/manager/resources/{resourceId}
  updateResource: (resourceId, payload) =>
    axiosClient.put(`/api/manager/resources/${resourceId}`, payload),

  // V12: PATCH /api/manager/resources/{resourceId}/toggle-active
  toggleResourceActive: (resourceId) =>
    axiosClient.patch(`/api/manager/resources/${resourceId}/toggle-active`),
};

export default venueApi;
