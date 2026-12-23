import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function ForgotPasswordPage() {
  const addToast = useToastStore((s) => s.addToast);
  const [email, setEmail] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      addToast('success', 'Password reset instructions generated.');
      if (res.data?.data?.resetToken) {
        setDevToken(res.data.data.resetToken);
      }
    } catch {
      addToast('error', 'Failed to request password reset');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md card-surface p-6 sm:p-8 space-y-4">
        <h1 className="text-xl font-bold text-[#0F172A]">Forgot Password</h1>
        <p className="text-xs text-[#64748B]">
          Enter your registered email address to receive a password reset link.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0]"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm"
          >
            {loading ? 'Sending...' : 'Request Reset Link'}
          </button>
        </form>
        {devToken && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs break-all">
            <p className="font-semibold text-[#2563EB]">Development Reset Token:</p>
            <Link to={`/reset-password?token=${devToken}`} className="underline">
              Click here to reset password
            </Link>
          </div>
        )}
        <div className="text-center">
          <Link to="/login" className="text-xs text-[#2563EB] hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const addToast = useToastStore((s) => s.addToast);
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      addToast('success', 'Password reset successfully!');
      setDone(true);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Reset failed';
      addToast('error', msg);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md card-surface p-6 sm:p-8 space-y-4">
        <h1 className="text-xl font-bold text-[#0F172A]">Reset Password</h1>
        {done ? (
          <div className="space-y-4">
            <p className="text-sm text-[#16A34A]">Your password has been updated.</p>
            <Link
              to="/login"
              className="block text-center py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              required
              placeholder="Reset Token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0]"
            />
            <input
              required
              type="password"
              placeholder="New Password (min 8 chars, 1 uppercase, 1 number)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E2E8F0]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm"
            >
              Reset Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
