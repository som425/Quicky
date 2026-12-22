import api from '../lib/api';

export interface User {
  id: string;
  email: string;
  name: string | null;
  phone?: string | null;
  college?: string | null;
  branch?: string | null;
  academicYear?: string | null;
  avatar?: string | null;
  role: 'STUDENT' | 'ADMIN';
  isVerified: boolean;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  phone?: string;
  college?: string;
  branch?: string;
  academicYear?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
  requiresVerification?: boolean;
}

export interface RegisterResponse {
  user: User;
  requiresVerification: boolean;
  devOtp?: string;
}

export interface SendOtpResponse {
  message: string;
  data?: {
    devOtp?: string;
  } | null;
}

export type AuthScope = 'admin' | 'student';

const STORAGE_KEYS: Record<AuthScope, { token: string; user: string }> = {
  admin: { token: 'admin_token', user: 'admin_user' },
  student: { token: 'student_token', user: 'student_user' },
};

export function getAuthScope(pathname = window.location.pathname): AuthScope {
  return pathname.startsWith('/admin') ? 'admin' : 'student';
}

export const authService = {
  async register(data: RegisterData): Promise<RegisterResponse> {
    const response = await api.post('/auth/register', data);
    return response.data.data;
  },

  async login(data: LoginData): Promise<AuthResponse> {
    const response = await api.post('/auth/login', data);
    return response.data.data;
  },

  async adminLogin(data: LoginData): Promise<AuthResponse> {
    const response = await api.post('/auth/admin-login', data);
    return response.data.data;
  },

  async sendOtp(email: string, type: 'VERIFICATION' | 'PASSWORD_RESET' = 'VERIFICATION'): Promise<SendOtpResponse> {
    const response = await api.post('/auth/send-otp', { email, type });
    return response.data;
  },

  async verifyOtp(email: string, otp: string): Promise<AuthResponse> {
    const response = await api.post('/auth/verify-otp', { email, otp });
    return response.data.data;
  },

  async resetPassword(email: string, otp: string, newPassword: string): Promise<{ message: string }> {
    const response = await api.post('/auth/reset-password', { email, otp, newPassword });
    return response.data;
  },

  async getMe(): Promise<User> {
    const response = await api.get('/auth/me');
    return response.data.data;
  },

  getGoogleLoginUrl(): string {
    const baseUrl = import.meta.env.VITE_API_URL || '/api';
    return `${baseUrl}/auth/google`;
  },

  clearScope(scope: AuthScope) {
    localStorage.removeItem(STORAGE_KEYS[scope].token);
    localStorage.removeItem(STORAGE_KEYS[scope].user);
    // Clean up legacy shared keys if they match this scope or are stale
    const legacyUserRaw = localStorage.getItem('user');
    if (legacyUserRaw) {
      try {
        const legacyUser = JSON.parse(legacyUserRaw);
        const legacyScope: AuthScope = legacyUser?.role === 'ADMIN' ? 'admin' : 'student';
        if (legacyScope === scope) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
        }
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  },

  logout(scope?: AuthScope) {
    const targetScope = scope || getAuthScope();
    api.post('/auth/logout').catch(() => {});
    this.clearScope(targetScope);
    window.location.href = targetScope === 'admin' ? '/admin/login' : '/login';
  },

  getToken(scope?: AuthScope): string | null {
    const targetScope = scope || getAuthScope();
    const scoped = localStorage.getItem(STORAGE_KEYS[targetScope].token);
    if (scoped) return scoped;

    // Fallback for classroom preview by Admin when not logged in as Student
    if (targetScope === 'student' && window.location.pathname.startsWith('/classroom')) {
      const adminTok = localStorage.getItem(STORAGE_KEYS.admin.token);
      if (adminTok) return adminTok;
    }

    // One-time seamless migration from legacy shared keys if role matches scope
    const legacyToken = localStorage.getItem('token');
    const legacyUserRaw = localStorage.getItem('user');
    if (legacyToken && legacyUserRaw) {
      try {
        const legacyUser = JSON.parse(legacyUserRaw);
        const legacyScope: AuthScope = legacyUser?.role === 'ADMIN' ? 'admin' : 'student';
        if (legacyScope === targetScope) {
          localStorage.setItem(STORAGE_KEYS[targetScope].token, legacyToken);
          localStorage.setItem(STORAGE_KEYS[targetScope].user, legacyUserRaw);
          return legacyToken;
        }
      } catch {
        return null;
      }
    }
    return null;
  },

  setToken(token: string, scope?: AuthScope) {
    const targetScope = scope || getAuthScope();
    localStorage.setItem(STORAGE_KEYS[targetScope].token, token);
  },

  getUser(scope?: AuthScope): User | null {
    const targetScope = scope || getAuthScope();
    let raw = localStorage.getItem(STORAGE_KEYS[targetScope].user);

    if (!raw && targetScope === 'student' && window.location.pathname.startsWith('/classroom')) {
      raw = localStorage.getItem(STORAGE_KEYS.admin.user);
    }

    if (!raw) {
      const legacyUserRaw = localStorage.getItem('user');
      if (legacyUserRaw) {
        try {
          const legacyUser = JSON.parse(legacyUserRaw);
          const legacyScope: AuthScope = legacyUser?.role === 'ADMIN' ? 'admin' : 'student';
          if (legacyScope === targetScope) {
            raw = legacyUserRaw;
          }
        } catch {
          return null;
        }
      }
    }

    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  setUser(user: User, scope?: AuthScope) {
    const targetScope = scope || (user.role === 'ADMIN' ? 'admin' : 'student');
    localStorage.setItem(STORAGE_KEYS[targetScope].user, JSON.stringify(user));
  },

  isAuthenticated(scope?: AuthScope): boolean {
    return !!this.getToken(scope);
  },
};
