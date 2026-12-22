import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LoadingSpinner } from '../components/ui';

interface ProtectedRouteProps {
  allowedRoles?: ('STUDENT' | 'ADMIN')[];
}

export const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <LoadingSpinner size="lg" label="Validating session..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const isAdminTarget = allowedRoles?.length === 1 && allowedRoles[0] === 'ADMIN';
    const loginPath = isAdminTarget ? '/admin/login' : '/login';
    return <Navigate to={`${loginPath}?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // If student attempts to access admin route, redirect to student portal
    if (user.role === 'STUDENT') {
      return <Navigate to="/student" replace />;
    }
    // If admin attempts to access student route, allow or redirect
    return <Navigate to="/admin" replace />;
  }

  return <Outlet />;
};
