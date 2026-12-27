import axios from 'axios';

const rawApiBaseUrl = import.meta.env.VITE_API_URL || '/api';
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
// In production (Vercel + any custom domain mapped to Vercel), always route API requests
// through the same-origin /api proxy rewrite so CORS preflights never occur.
export const API_BASE_URL = isLocalHost ? rawApiBaseUrl : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor - attach scoped auth token (Admin vs Student isolated)
api.interceptors.request.use(
  (config) => {
    const path = window.location.pathname;
    const url: string = config.url || '';
    const isAdminRequest = path.startsWith('/admin') || url.startsWith('/admin');
    let token = isAdminRequest
      ? localStorage.getItem('admin_token')
      : localStorage.getItem('student_token');

    // Allow Admin classroom preview when no student session is active
    if (!token && path.startsWith('/classroom')) {
      token = localStorage.getItem('admin_token');
    }

    // Legacy fallback if user hasn't re-logged-in since scoped keys were added
    if (!token) {
      const legacyToken = localStorage.getItem('token');
      const legacyUserRaw = localStorage.getItem('user');
      if (legacyToken && legacyUserRaw) {
        try {
          const legacyUser = JSON.parse(legacyUserRaw);
          if ((isAdminRequest && legacyUser?.role === 'ADMIN') || (!isAdminRequest && legacyUser?.role === 'STUDENT')) {
            token = legacyToken;
          }
        } catch {}
      }
    }

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle auth errors cleanly per portal scope
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      const url: string = error.config?.url || '';
      const isAuthEndpoint = url.includes('/auth/');
      const isIntegrationEndpoint = url.includes('/integrations/');

      // Do not wipe session for integration 401s or login/register attempts
      if (!isAuthEndpoint && !isIntegrationEndpoint) {
        if (path.startsWith('/admin') || url.startsWith('/admin')) {
          localStorage.removeItem('admin_token');
          localStorage.removeItem('admin_user');
          if (path !== '/admin/login') {
            window.location.href = '/admin/login';
          }
        } else {
          localStorage.removeItem('student_token');
          localStorage.removeItem('student_user');
          if (path.startsWith('/student') || path.startsWith('/classroom')) {
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
