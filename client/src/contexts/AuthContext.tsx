import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { authService, getAuthScope, AuthScope, User } from '../services/auth.service';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const inFlightMeByScope: Partial<Record<AuthScope, Promise<User>>> = {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const scope = getAuthScope(location.pathname);

  const initialUser = authService.getUser(scope);
  const initialToken = authService.getToken(scope);
  const [user, setUser] = useState<User | null>(initialUser);
  // If we already have a cached user + token for this scope, render immediately and refresh in background
  const [loading, setLoading] = useState(Boolean(initialToken && !initialUser));

  useEffect(() => {
    let active = true;
    const token = authService.getToken(scope);
    const cachedUser = authService.getUser(scope);

    setUser(cachedUser);

    if (token) {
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
          setUser(userData);
        })
        .catch((err) => {
          if (!active) return;
          // Only clear session on explicit 401 Unauthorized; preserve session on transient network/server errors
          if (err?.response?.status === 401) {
            authService.clearScope(scope);
            setUser(null);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [scope]);

  // Keep current portal state synced across tabs without cross-contaminating Admin vs Student
  useEffect(() => {
    const handleStorage = () => {
      setUser(authService.getUser(scope));
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [scope]);

  const login = (token: string, userData: User) => {
    const userScope: AuthScope = userData.role === 'ADMIN' ? 'admin' : 'student';
    delete inFlightMeByScope[userScope];
    authService.setToken(token, userScope);
    authService.setUser(userData, userScope);
    if (userScope === scope) {
      setUser(userData);
    }
  };

  const logout = () => {
    delete inFlightMeByScope[scope];
    authService.logout(scope);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, logout, isAuthenticated: !!user }}
    >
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
