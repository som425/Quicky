import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { authService, getAuthScope, AuthScope, User } from '../services/auth.service';
import { invalidateApiCache } from '../lib/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const inFlightMeByScope: Partial<Record<AuthScope, Promise<User>>> = {};
const verifiedTokenAtByScope: Partial<Record<AuthScope, { token: string; at: number }>> = {};
const VERIFY_TTL_MS = 120_000;

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const scope = getAuthScope(location.pathname);

  const initialUser = authService.getUser(scope);
  const initialToken = authService.getToken(scope);
  const [user, setUser] = useState<User | null>(initialUser);
  // Render immediately if cached user exists; never block the whole app unnecessarily
  const [loading, setLoading] = useState(Boolean(initialToken && !initialUser));

  useEffect(() => {
    let active = true;

    // AuthCallback handles its own token validation & navigation cleanly once
    if (location.pathname === '/auth/callback') {
      setLoading(false);
      return;
    }

    const token = authService.getToken(scope);
    const cachedUser = authService.getUser(scope);
    setUser(cachedUser);

    if (!token) {
      setLoading(false);
      return;
    }

    const lastVerified = verifiedTokenAtByScope[scope];
    if (
      cachedUser &&
      lastVerified &&
      lastVerified.token === token &&
      Date.now() - lastVerified.at < VERIFY_TTL_MS
    ) {
      setLoading(false);
      return;
    }

    if (!cachedUser) {
      setLoading(true);
    }

    if (!inFlightMeByScope[scope]) {
      inFlightMeByScope[scope] = authService.getMe().finally(() => {
        delete inFlightMeByScope[scope];
      });
    }

    inFlightMeByScope[scope]!
      .then((userData) => {
        if (!active) return;
        const userScope: AuthScope = userData.role === 'ADMIN' ? 'admin' : 'student';
        authService.setUser(userData, userScope);
        verifiedTokenAtByScope[userScope] = { token, at: Date.now() };
        setUser(userData);
      })
      .catch((err) => {
        if (!active) return;
        // Only clear session on explicit 401 Unauthorized; preserve session on transient errors
        if (err?.response?.status === 401) {
          delete verifiedTokenAtByScope[scope];
          authService.clearScope(scope);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [scope, location.pathname]);

  // Keep current portal state synced across tabs without cross-contaminating Admin vs Student
  useEffect(() => {
    const handleStorage = () => {
      setUser(authService.getUser(scope));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [scope]);

  const login = useCallback(
    (token: string, userData: User) => {
      const userScope: AuthScope = userData.role === 'ADMIN' ? 'admin' : 'student';
      delete inFlightMeByScope[userScope];
      invalidateApiCache();
      authService.setToken(token, userScope);
      authService.setUser(userData, userScope);
      verifiedTokenAtByScope[userScope] = { token, at: Date.now() };
      if (userScope === scope) {
        setUser(userData);
      }
      setLoading(false);
    },
    [scope]
  );

  const logout = useCallback(() => {
    delete inFlightMeByScope[scope];
    delete verifiedTokenAtByScope[scope];
    invalidateApiCache();
    authService.logout(scope);
    setUser(null);
  }, [scope]);

  const contextValue = useMemo(
    () => ({ user, loading, login, logout, isAuthenticated: !!user }),
    [user, loading, login, logout]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
