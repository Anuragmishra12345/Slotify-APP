import axiosClient from './axiosClient';

/**
 * auth-service (Port 8081 via API Gateway 8080)
 * Endpoints: A1 - A6
 */
const authApi = {
  // A1: POST /api/auth/register
  register: (payload) => axiosClient.post('/api/auth/register', payload),

  // A2: POST /api/auth/login
  login: (payload) => axiosClient.post('/api/auth/login', payload),

  // A3: GET /api/auth/me
  getMe: () => axiosClient.get('/api/auth/me'),

  // A4: POST /api/auth/logout
  logout: () => axiosClient.post('/api/auth/logout'),

  // A5: GET /api/users/me
  getProfile: () => axiosClient.get('/api/users/me'),

  // A6: PATCH /api/users/me
  updateProfile: (payload) => axiosClient.patch('/api/users/me', payload),
};

export default authApi;
