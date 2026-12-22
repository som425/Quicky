import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/auth.service';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      navigate(`/login?error=${encodeURIComponent(errorParam)}`, { replace: true });
      return;
    }

    const token = searchParams.get('token');
    if (token) {
      authService.setToken(token, 'student');
      authService
        .getMe()
        .then((user) => {
          if (user.role === 'ADMIN') {
            authService.clearScope('student');
            navigate('/login?error=admin_portal_required', { replace: true });
            return;
          }
          login(token, user);
          navigate('/student', { replace: true });
        })
        .catch(() => {
          authService.clearScope('student');
          navigate('/login?error=auth_failed', { replace: true });
        });
    } else {
      navigate('/login?error=no_token', { replace: true });
    }
  }, [searchParams, login, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
        <p className="mt-4 text-gray-600">Completing sign in...</p>
      </div>
    </div>
  );
}
