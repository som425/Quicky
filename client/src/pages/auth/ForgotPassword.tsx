import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Mail, ArrowRight, CheckCircle2 } from 'lucide-react';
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

export default function ForgotPassword() {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 1: Request reset OTP
  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const res = await authService.sendOtp(email, 'PASSWORD_RESET');
      setDevOtp(res.data?.devOtp || null);
      setStep('reset');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispatch reset code.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Reset password with OTP
  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg(null);

    if (otp.trim().length !== 6) {
      setErrorMsg('Please enter the 6-digit reset code.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsLoading(true);

    try {
      await authService.resetPassword(email, otp, newPassword);
      setIsSuccess(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Password reset failed. Invalid or expired code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-12rem)] flex items-center justify-center py-8 px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo variant="light" size="md" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reset Password</h1>
          <p className="text-xs text-slate-500">Regain access to your Quicky student account</p>
        </div>

        <Card className="shadow-sm border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-sm">
              {isSuccess
                ? 'Password Updated'
                : step === 'request'
                ? 'Request Password Reset'
                : 'Enter Reset Code & New Password'}
            </CardTitle>
            <CardDescription>
              {isSuccess
                ? 'Your credentials have been securely refreshed'
                : step === 'request'
                ? 'Enter your registered email to receive an authorization OTP'
                : `Enter the 6-digit code dispatched to ${email}`}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6 space-y-4">
            {errorMsg && (
              <ErrorMessage
                message={errorMsg}
                onDismiss={() => setErrorMsg(null)}
              />
            )}

            {devOtp && step === 'reset' && !isSuccess && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                <span className="font-semibold">Development Reset OTP (SMTP not configured):</span>{' '}
                <span className="font-mono font-bold tracking-wider">{devOtp}</span>
              </div>
            )}

            {isSuccess ? (
              <div className="py-6 text-center space-y-4">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Password Reset Successful</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  You can now sign in using your updated password.
                </p>
                <Link to="/login" className="block w-full">
                  <Button variant="primary" size="md" className="w-full">
                    Return to Sign In <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </div>
            ) : step === 'request' ? (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <Input
                  label="Registered Email Address"
                  type="email"
                  required
                  placeholder="student@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  isLoading={isLoading}
                  className="w-full"
                >
                  <Mail className="w-3.5 h-3.5 mr-1.5" />
                  Send Reset Code
                </Button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <Input
                  label="6-Digit Reset Code"
                  type="text"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="text-center tracking-widest text-lg font-mono"
                />

                <Input
                  label="New Password"
                  type="password"
                  required
                  placeholder="Min. 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />

                <Input
                  label="Confirm New Password"
                  type="password"
                  required
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={() => setStep('request')}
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
                    <Lock className="w-3.5 h-3.5 mr-1.5" />
                    Reset Password
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Remember your password?{' '}
          <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
            Sign In <ArrowRight className="inline w-3 h-3" />
          </Link>
        </p>
      </div>
    </div>
  );
}
