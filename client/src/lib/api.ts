import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';

const rawApiBaseUrl = import.meta.env.VITE_API_URL || '/api';
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
// In production (Vercel + any custom domain mapped to Vercel), always route API requests
// through the same-origin /api proxy rewrite so CORS preflights never occur.
export const API_BASE_URL = isLocalHost ? rawApiBaseUrl : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 35000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Client-side GET cache + in-flight request deduplication (isolated per auth scope & token)
const responseCache = new Map<string, { response: AxiosResponse; expiresAt: number }>();
const inFlightGets = new Map<string, Promise<AxiosResponse>>();

function getAuthTokenForRequest(url: string): { isAdmin: boolean; token: string | null } {
  const path = typeof window !== 'undefined' ? window.location.pathname : '';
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
        if (
          (isAdminRequest && legacyUser?.role === 'ADMIN') ||
          (!isAdminRequest && legacyUser?.role === 'STUDENT')
        ) {
          token = legacyToken;
        }
      } catch {}
    }
  }

  return { isAdmin: isAdminRequest, token };
}

function buildCacheKey(url: string, config?: AxiosRequestConfig): string {
  const { isAdmin, token } = getAuthTokenForRequest(url);
  const tokenTag = token ? token.slice(-12) : 'anon';
  const params = config?.params ? JSON.stringify(config.params) : '';
  return `${isAdmin ? 'A' : 'S'}:${tokenTag}:${url}:${params}`;
}

export function invalidateApiCache(urlPrefix?: string) {
  if (!urlPrefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.includes(`:${urlPrefix}`)) {
      responseCache.delete(key);
    }
  }
}

export async function cachedGet<T = any>(
  url: string,
  config?: AxiosRequestConfig,
  ttlMs = 30_000
): Promise<AxiosResponse<T>> {
  const key = buildCacheKey(url, config);
  const hit = responseCache.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.response;
  }

  const pending = inFlightGets.get(key);
  if (pending) {
    return pending;
  }

  const reqPromise = api
    .get<T>(url, config)
    .then((res) => {
      responseCache.set(key, { response: res, expiresAt: Date.now() + ttlMs });
      return res;
    })
    .finally(() => {
      inFlightGets.delete(key);
    });

  inFlightGets.set(key, reqPromise);
  return reqPromise;
}

// Request interceptor - attach scoped auth token (Admin vs Student isolated)
api.interceptors.request.use(
  (config) => {
    const url: string = config.url || '';
    const { token } = getAuthTokenForRequest(url);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - clear read cache on mutations & handle 401 cleanly per scope
api.interceptors.response.use(
  (response) => {
    const method = (response.config.method || 'get').toLowerCase();
    if (method !== 'get' && method !== 'head' && method !== 'options') {
      invalidateApiCache();
    }
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      const url: string = error.config?.url || '';
      const isAuthEndpoint = url.includes('/auth/');
      const isIntegrationEndpoint = url.includes('/integrations/');

      // Do not wipe session for integration 401s or login/register attempts
      if (!isAuthEndpoint && !isIntegrationEndpoint) {
        invalidateApiCache();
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
