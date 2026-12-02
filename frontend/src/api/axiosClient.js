import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'slotify_token';
export const USER_STORAGE_KEY = 'slotify_user';

// Exported for image URL resolution and shared API configuration
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
).replace(/\/+$/, '');

// Centralized timeout configuration
export const DEFAULT_TIMEOUT = 15000;
export const UPLOAD_TIMEOUT = 60000;

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
  timeout: DEFAULT_TIMEOUT,
});

// Request interceptor: attach JWT Bearer token if available
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    // Remember which session initiated this request
    config._sessionToken = token;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Multipart support for MySQL image uploads
    if (
      typeof FormData !== 'undefined' &&
      config.data instanceof FormData
    ) {
      // Let the browser generate the multipart boundary
      config.headers.delete('Content-Type');
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: handle errors globally
axiosClient.interceptors.response.use(
  (response) => response,

  async (error) => {
    // Ignore intentionally cancelled requests
    if (isRequestCancelled(error)) {
      return Promise.reject(error);
    }

    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';

    // Do not clear sessions on login/register failures
    const isAuthAttempt =
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register');

    // Decode JSON error responses from binary image requests
    const responseData = error?.response?.data;

    if (
      typeof Blob !== 'undefined' &&
      responseData instanceof Blob
    ) {
      try {
        const contentType =
          responseData.type ||
          error.response.headers?.['content-type'] ||
          '';

        if (contentType.includes('json')) {
          const responseText = await responseData.text();

          error.response.data = JSON.parse(responseText);
        } else if (contentType.startsWith('text/plain')) {
          error.response.data = await responseData.text();
        }
      } catch {
        // Preserve the original error if decoding fails
      }
    }

    // Prevent an old request from clearing a newer session
    const currentToken =
      localStorage.getItem(TOKEN_STORAGE_KEY);

    const requestToken =
      error?.config?._sessionToken;

    const belongsToCurrentSession =
      Boolean(currentToken) &&
      currentToken === requestToken;

    if (
      status === 401 &&
      !isAuthAttempt &&
      belongsToCurrentSession
    ) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);

      window.dispatchEvent(
        new CustomEvent('slotify:unauthorized')
      );
    }

    return Promise.reject(error);
  }
);

/**
 * Check whether a request was intentionally cancelled.
 */
export function isRequestCancelled(error) {
  return (
    axios.isCancel(error) ||
    error?.code === 'ERR_CANCELED'
  );
}

/**
 * Check whether a request exceeded its timeout.
 */
export function isRequestTimeout(error) {
  return (
    error?.code === 'ECONNABORTED' ||
    error?.code === 'ETIMEDOUT'
  );
}

/**
 * Helper to extract a clean, user-friendly error message
 * from Spring Boot responses.
 */
export function getApiErrorMessage(
  error,
  fallback = 'Something went wrong. Please try again.'
) {
  if (!error) return fallback;

  // Cancelled requests should not display error alerts
  if (isRequestCancelled(error)) {
    return '';
  }

  // Request timeout
  if (isRequestTimeout(error)) {
    return (
      'The request timed out. Please check whether the ' +
      'operation succeeded before trying again.'
    );
  }

  // Network or server connection failure
  if (error.code === 'ERR_NETWORK') {
    return (
      'Unable to connect to the server. ' +
      'Please check your connection and try again.'
    );
  }

  const data = error?.response?.data;
  const status = error?.response?.status;

  // Plain text response
  if (
    typeof data === 'string' &&
    data.trim() &&
    !data.trim().startsWith('<')
  ) {
    return data;
  }

  // Spring Boot field validation errors
  if (
    data?.errors &&
    typeof data.errors === 'object'
  ) {
    const firstKey = Object.keys(data.errors)[0];

    if (firstKey) {
      const firstError = data.errors[firstKey];

      if (typeof firstError === 'string') {
        return `${firstKey}: ${firstError}`;
      }

      if (firstError?.defaultMessage) {
        return firstError.defaultMessage;
      }
    }
  }

  // Existing custom API error response
  if (
    typeof data?.message === 'string' &&
    data.message.trim()
  ) {
    return data.message;
  }

  // Spring ProblemDetail response
  if (
    typeof data?.detail === 'string' &&
    data.detail.trim()
  ) {
    return data.detail;
  }

  // HTTP status-specific messages
  switch (status) {
    case 400:
      return 'Invalid request. Please check the entered details.';

    case 401:
      return 'Authentication failed. Please verify your credentials or sign in again.';

    case 403:
      return 'You do not have permission to perform this action.';

    case 404:
      return 'The requested resource could not be found.';

    case 409:
      return 'The request conflicts with existing data. Please refresh and try again.';

    case 413:
      return 'The uploaded file is too large. Maximum image size is 5 MB.';

    case 415:
      return 'The uploaded file format is not supported.';

    case 429:
      return 'Too many requests. Please wait before trying again.';

    case 500:
      return 'An internal server error occurred. Please try again later.';

    case 502:
    case 503:
    case 504:
      return 'The service is temporarily unavailable. Please try again later.';

    default:
      break;
  }

  // Existing error response fallback
  if (
    typeof data?.error === 'string' &&
    data.error.trim()
  ) {
    return data.error;
  }

  if (error?.message) {
    return error.message;
  }

  return fallback;
}

export default axiosClient;