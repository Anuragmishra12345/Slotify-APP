import axiosClient, { UPLOAD_TIMEOUT } from './axiosClient';

/**
 * venue-service (Port 8082 via API Gateway 8080)
 * Endpoints: V1 - V12
 * Admin venue endpoints are in adminApi.js
 */
const venueApi = {

  // V1: GET /api/sports
  getSports: (config = {}) =>
    axiosClient.get('/api/sports', config),

  // V2: GET /api/venues?city=&sportId=&search=
  getPublicVenues: (params = {}, config = {}) => {
    const cleanParams = {};

    if (params.city) cleanParams.city = params.city;
    if (params.sportId) cleanParams.sportId = params.sportId;
    if (params.search) cleanParams.search = params.search;

    return axiosClient.get('/api/venues', {
      ...config,
      params: cleanParams,
    });
  },

  // V3: GET /api/venues/{venueId}
  getPublicVenueById: (venueId, config = {}) =>
    axiosClient.get(`/api/venues/${venueId}`, config),

  // V4: GET /api/venues/{venueId}/resources
  getPublicVenueResources: (venueId, config = {}) =>
    axiosClient.get(
      `/api/venues/${venueId}/resources`,
      config
    ),

  // V5: POST /api/manager/venues
  createManagerVenue: (payload) =>
    axiosClient.post('/api/manager/venues', payload),

  // V6: GET /api/manager/venues
  getManagerVenues: (config = {}) =>
    axiosClient.get('/api/manager/venues', config),

  // V7: PUT /api/manager/venues/{venueId}
  updateManagerVenue: (venueId, payload) =>
    axiosClient.put(
      `/api/manager/venues/${venueId}`,
      payload
    ),

  // V8: PUT /api/manager/venues/{venueId}/operating-hours
  updateOperatingHours: (venueId, hoursList) =>
    axiosClient.put(
      `/api/manager/venues/${venueId}/operating-hours`,
      hoursList
    ),

  // V9: GET /api/manager/venues/{venueId}/resources
  getManagerVenueResources: (venueId, config = {}) =>
    axiosClient.get(
      `/api/manager/venues/${venueId}/resources`,
      config
    ),

  // V10: POST /api/manager/venues/{venueId}/resources
  createResource: (venueId, payload) =>
    axiosClient.post(
      `/api/manager/venues/${venueId}/resources`,
      payload
    ),

  // V11: PUT /api/manager/resources/{resourceId}
  updateResource: (resourceId, payload) =>
    axiosClient.put(
      `/api/manager/resources/${resourceId}`,
      payload
    ),

  // V12: PATCH /api/manager/resources/{resourceId}/toggle-active
  toggleResourceActive: (resourceId) =>
    axiosClient.patch(
      `/api/manager/resources/${resourceId}/toggle-active`
    ),

  // ==========================================
  // PHASE 6: MYSQL VENUE IMAGE MANAGEMENT
  // ==========================================

  // Upload or replace venue image
  uploadVenueImage: (venueId, file, config = {}) => {
    const formData = new FormData();

    formData.append('file', file);

    return axiosClient.post(
      `/api/manager/venues/${venueId}/image`,
      formData,
      {
        timeout: UPLOAD_TIMEOUT,
        ...config,
      }
    );
  },

  // Retrieve public image of an approved venue
  getPublicVenueImage: (venueId, config = {}) =>
    axiosClient.get(
      `/api/venues/${venueId}/image`,
      {
        ...config,
        responseType: 'blob',
      }
    ),

  // Retrieve manager's venue image, including pending venues
  getManagerVenueImage: (venueId, config = {}) =>
    axiosClient.get(
      `/api/manager/venues/${venueId}/image`,
      {
        ...config,
        responseType: 'blob',
      }
    ),

  // Delete uploaded venue image
  deleteVenueImage: (venueId) =>
    axiosClient.delete(
      `/api/manager/venues/${venueId}/image`
    ),
};

export default venueApi;