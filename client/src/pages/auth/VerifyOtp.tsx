import { useState, FormEvent } from 'react';
import { useSearchParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { KeyRound, CheckCircle2, ArrowRight } from 'lucide-react';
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

export default function VerifyOtp() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const initialEmail = searchParams.get('email') || '';
  const initialDevOtp = (location.state as { devOtp?: string } | null)?.devOtp || null;

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(initialDevOtp);
  const [isLoading, setIsLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);

    if (otp.trim().length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }

    setIsLoading(true);

    try {
      const data = await authService.verifyOtp(email, otp);
      login(data.token, data.user);
      navigate('/student', { replace: true });
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Verification failed. Invalid or expired OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending) return;
    if (!email) {
      setErrorMsg('Please specify your registered email address.');
      return;
    }
    setErrorMsg(null);
    setResending(true);
    setResendSuccess(false);

    try {
      const res = await authService.sendOtp(email, 'VERIFICATION');
      setDevOtp(res.data?.devOtp || null);
      setResendSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to resend verification code.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo variant="light" size="md" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Email Verification</h1>
          <p className="text-xs text-slate-500">Confirm your email address to unlock all platform courses</p>
        </div>

        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm">Enter 6-Digit Passcode</CardTitle>
            <CardDescription>
              We've dispatched a one-time verification token to your inbox.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            {errorMsg && (
              <ErrorMessage
                message={errorMsg}
                onDismiss={() => setErrorMsg(null)}
              />
            )}

            {resendSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>A new verification code has been dispatched.</span>
              </div>
            )}

            {devOtp && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <span className="font-semibold">Development OTP (SMTP not configured):</span>{' '}
                <span className="font-mono font-bold tracking-wider">{devOtp}</span>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <Input
                label="Registered Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <Input
                label="6-Digit OTP"
                type="text"
                maxLength={6}
                required
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="text-center tracking-widest text-lg font-mono"
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isLoading}
                className="w-full"
              >
                <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                Verify Email & Proceed
              </Button>
            </form>

            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={resending}
                onClick={handleResend}
                className="text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Didn\'t receive code? Resend OTP'}
              </button>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Need to change account?{' '}
          <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
            Return to Sign In <ArrowRight className="inline w-3 h-3" />
          </Link>
        </p>
      </div>
    </div>
  );
}
