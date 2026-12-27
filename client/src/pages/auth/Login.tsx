import { useState, useEffect, FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, KeyRound, ArrowRight, ShieldCheck, ArrowLeft } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  ErrorMessage,
  BrandLogo,
} from '../../components/ui';
import { authService } from '../../services/auth.service';
import { useAuth } from '../../contexts/AuthContext';

export default function Login({ isAdminPortal = false }: { isAdminPortal?: boolean }) {
  const [searchParams] = useSearchParams();
  const defaultRedirect = isAdminPortal ? '/admin' : '/student';
  const redirect = searchParams.get('redirect') || defaultRedirect;
  const initialMode = !isAdminPortal && searchParams.get('mode') === 'otp' ? 'otp' : 'password';

  const [mode, setMode] = useState<'password' | 'otp'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [unverifiedState, setUnverifiedState] = useState<{ email: string; devOtp?: string } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { login, user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Display OAuth callback / redirect errors cleanly
  useEffect(() => {
    const oauthError = searchParams.get('error');
    if (!oauthError || isAdminPortal) return;
    const errorMap: Record<string, string> = {
      google_cancelled: 'Google sign-in was cancelled. You can try again or sign in with email.',
      google_not_configured: 'Google OAuth is not configured on the server.',
      admin_portal_required: 'Administrator accounts must sign in through the Admin Portal.',
      google_auth_failed: 'Google authentication failed. Please try again.',
      auth_failed: 'Unable to complete Google sign-in. Please try again.',
      no_token: 'Authentication token was not received from Google. Please try again.',
    };
    setErrorMsg(errorMap[oauthError] || 'Authentication failed. Please try again.');
  }, [searchParams, isAdminPortal]);

  // If already logged in, redirect to the matching dashboard
  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (isAdminPortal && user.role === 'ADMIN') {
      navigate(redirect.startsWith('/admin') ? redirect : '/admin', { replace: true });
    } else if (!isAdminPortal && user.role === 'STUDENT') {
      navigate(redirect.startsWith('/admin') ? '/student' : redirect, { replace: true });
    }
  }, [isAdminPortal, isAuthenticated, user, navigate, redirect]);

  // Password submission
  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);
    setUnverifiedState(null);
    setIsLoading(true);

    try {
      const data = isAdminPortal
        ? await authService.adminLogin({ email, password })
        : await authService.login({ email, password });

      login(data.token, data.user);
      const target =
        data.user.role === 'ADMIN'
          ? redirect.startsWith('/admin')
            ? redirect
            : '/admin'
          : redirect;
      navigate(target, { replace: true });
    } catch (err: any) {
      const resData = err.response?.data;
      if (!isAdminPortal && err.response?.status === 403 && resData?.data?.requiresVerification) {
        setUnverifiedState({
          email: resData.data.email || email,
          devOtp: resData.data.devOtp,
        });
      }
      const status = err.response?.status;
      const serverMessage =
        typeof resData?.message === 'string' && resData.message.trim()
          ? resData.message
          : null;
      const fallbackMessage =
        err.code === 'ECONNABORTED'
          ? 'The authentication server took too long to respond (it may be waking up). Please click Sign In again.'
          : !err.response
            ? `Unable to reach the authentication server (${err.message || 'network/CORS error'}). Please wait a moment and try again.`
            : status && status >= 500
              ? 'The authentication server encountered an error. Please try again in a moment.'
              : isAdminPortal
                ? 'Invalid administrator email or password.'
                : 'Invalid email or password.';
      setErrorMsg(serverMessage || fallbackMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Request OTP
  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const res = await authService.sendOtp(email, 'VERIFICATION');
      setDevOtp(res.data?.devOtp || null);
      setOtpSent(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispatch verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP submission
  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const data = await authService.verifyOtp(email, otpCode);
      login(data.token, data.user);
      navigate(data.user.role === 'ADMIN' ? '/admin' : redirect, { replace: true });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = authService.getGoogleLoginUrl();
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            {isAdminPortal ? (
              <div className="inline-flex items-center gap-2">
                <BrandLogo variant="light" size="md" />
                <ShieldCheck className="w-5 h-5 text-blue-600" />
              </div>
            ) : (
              <BrandLogo variant="light" size="md" />
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isAdminPortal ? 'Administrator Sign In' : 'Sign in to Quicky'}
          </h1>
          <p className="text-xs text-slate-500">
            {isAdminPortal
              ? 'Restricted access for Quicky platform administrators'
              : 'Access your student portal, courses, and live classrooms'}
          </p>
        </div>

        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100 flex flex-col items-start gap-1">
            <div className="flex w-full items-center justify-between">
              <CardTitle className="text-sm">
                {isAdminPortal ? 'Staff Console Authentication' : 'Account Authentication'}
              </CardTitle>
              {!isAdminPortal && (
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => { setMode('password'); setErrorMsg(null); }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      mode === 'password' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Password
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMode('otp'); setErrorMsg(null); }}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                      mode === 'otp' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Email OTP
                  </button>
                </div>
              )}
            </div>
            <CardDescription>
              {isAdminPortal
                ? 'Enter your administrator email and password to open the Admin Dashboard'
                : mode === 'password'
                ? 'Sign in using your email and password'
                : 'Sign in with an instant 6-digit one-time passcode'}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            {errorMsg && (
              <div className="space-y-2">
                <ErrorMessage
                  message={errorMsg}
                  onDismiss={() => setErrorMsg(null)}
                />
                {!isAdminPortal && searchParams.get('error') === 'admin_portal_required' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => navigate('/admin/login')}
                  >
                    Go to Admin Login Portal →
                  </Button>
                )}
                {unverifiedState && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() =>
                      navigate('/verify-otp?email=' + encodeURIComponent(unverifiedState.email), {
                        state: unverifiedState.devOtp ? { devOtp: unverifiedState.devOtp } : undefined,
                      })
                    }
                  >
                    Verify Email with OTP Now <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                )}
              </div>
            )}

            {devOtp && otpSent && mode === 'otp' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <span className="font-semibold">Development OTP (SMTP not configured):</span>{' '}
                <span className="font-mono font-bold tracking-wider">{devOtp}</span>
              </div>
            )}

            {!isAdminPortal && (
              <>
                {/* Google OAuth Option */}
                <Button
                  variant="outline"
                  size="md"
                  onClick={handleGoogleLogin}
                  className="w-full flex items-center justify-center gap-2 border-slate-300 hover:bg-slate-50 text-slate-700"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </Button>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-200"></div>
                  <span className="flex-shrink mx-3 text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Or continue with email
                  </span>
                  <div className="flex-grow border-t border-slate-200"></div>
                </div>
              </>
            )}

            {/* Password Login Form */}
            {mode === 'password' ? (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <Input
                  label="Email Address"
                  type="email"
                  required
                  placeholder="student@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
                      Password
                    </label>
                    <Link
                      to="/forgot-password"
                      className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <Input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isLoading}
                  className="w-full"
                >
                  <Lock className="w-3.5 h-3.5 mr-1.5" />
                  Sign In
                </Button>
              </form>
            ) : (
              /* OTP Login Form */
              <div className="space-y-4">
                {!otpSent ? (
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <Input
                      label="Email Address"
                      type="email"
                      required
                      placeholder="student@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      helperText="We'll dispatch a 6-digit passcode to verify your account"
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={isLoading}
                      className="w-full"
                    >
                      <Mail className="w-3.5 h-3.5 mr-1.5" />
                      Send One-Time Passcode
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
                      Passcode dispatched to <strong>{email}</strong>
                    </div>

                    <Input
                      label="6-Digit Verification Code"
                      type="text"
                      maxLength={6}
                      required
                      placeholder="e.g. 123456"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      className="text-center tracking-widest text-lg font-mono"
                    />

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        onClick={() => { setOtpSent(false); setOtpCode(''); }}
                        className="w-1/3"
                      >
                        Back
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isLoading}
                        className="w-2/3"
                      >
                        <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                        Verify & Login
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Footer Links */}
        {isAdminPortal ? (
          <p className="text-center text-xs text-slate-500">
            <Link to="/login" className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900">
              <ArrowLeft className="w-3 h-3" /> Back to Student Sign In
            </Link>
          </p>
        ) : (
          <>
            <p className="text-center text-xs text-slate-500">
              Don&apos;t have a student account yet?{' '}
              <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
                Create an Account <ArrowRight className="inline w-3 h-3" />
              </Link>
            </p>

            <div className="p-3 bg-slate-100/70 border border-slate-200 rounded-lg text-[11px] text-slate-600 text-center flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>Staff Administrator?</span>
              <Link to="/admin/login" className="font-semibold text-blue-600 hover:text-blue-700">
                Sign in via Admin Portal <ArrowRight className="inline w-3 h-3" />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
