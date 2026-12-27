import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/auth.service';
import { Button } from '../components/ui';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const handledRef = useRef(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);

  const finalizeSignIn = useCallback(
    async (token: string) => {
      setStatusError(null);
      authService.setToken(token, 'student');

      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 15000)
        );
        const user = await Promise.race([authService.getMe(), timeoutPromise]);

        if (user.role === 'ADMIN') {
          authService.clearScope('student');
          navigate('/login?error=admin_portal_required', { replace: true });
          return;
        }

        login(token, user);
        navigate('/student', { replace: true });
      } catch (err: any) {
        if (err?.response?.status === 401) {
          authService.clearScope('student');
          navigate('/login?error=auth_failed', { replace: true });
          return;
        }
        setStatusError(
          err?.message === 'timeout'
            ? 'Sign-in verification took longer than expected. Please tap Retry or sign in again.'
            : 'Unable to complete sign-in right now. Please tap Retry or return to the login page.'
        );
      }
    },
    [login, navigate]
  );

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const errorParam = searchParams.get('error');
    if (errorParam) {
      navigate(`/login?error=${encodeURIComponent(errorParam)}`, { replace: true });
      return;
    }

    const token = searchParams.get('token');
    if (!token) {
      const existingToken = authService.getToken('student');
      const existingUser = authService.getUser('student');
      if (existingToken && existingUser && existingUser.role === 'STUDENT') {
        navigate('/student', { replace: true });
      } else {
        navigate('/login?error=no_token', { replace: true });
      }
      return;
    }

    // Clear token from URL immediately so page refreshes never loop or leave JWT in browser history
    window.history.replaceState({}, document.title, '/auth/callback');
    setPendingToken(token);
    finalizeSignIn(token);
  }, [searchParams, navigate, finalizeSignIn]);

  if (statusError) {
    return (
      <div className="glass-scope app-background min-h-screen flex items-center justify-center px-4">
        <div className="glass-card max-w-sm w-full p-6 text-center space-y-4">
          <h2 className="text-base font-bold text-[var(--glass-text-primary)]">
            Sign-In Delayed
          </h2>
          <p className="text-xs text-[var(--glass-text-secondary)] leading-relaxed">
            {statusError}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {pendingToken && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => finalizeSignIn(pendingToken)}
              >
                Retry
              </Button>
            )}
            <Link to="/login">
              <Button variant="outline" size="sm">
                Back to Sign In
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-scope app-background min-h-screen flex items-center justify-center">
      <div className="glass-card px-8 py-6 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-[#2563EB]/25 border-t-[#3B82F6] mx-auto"></div>
        <p className="mt-4 text-sm text-[var(--glass-text-secondary)]">Completing sign in...</p>
      </div>
    </div>
  );
}
