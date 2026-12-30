import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Activity, AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../components/ui/Toast';
import { getDashboardPathForRole } from '../../types';

const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD || 'Demo@2026!';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin', email: 'superadmin@campussync.example' },
  { label: 'College Admin', email: 'admin@campussync.example' },
  { label: 'HOD', email: 'hod@campussync.example' },
  { label: 'Faculty', email: 'faculty@campussync.example' },
  { label: 'Class Advisor', email: 'advisor@campussync.example' },
  { label: 'Security', email: 'security@campussync.example' },
  { label: 'Student', email: 'student@campussync.example' },
  { label: 'Parent', email: 'parent@campussync.example' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const setAuth = useAuthStore((s) => s.setAuth);
  const addToast = useToastStore((s) => s.addToast);

  const routeState = (location.state as { registeredEmail?: string; registeredMessage?: string } | null) || null;

  const [emailOrId, setEmailOrId] = useState(routeState?.registeredEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedId = emailOrId.trim();
    if (trimmedId.length < 3) {
      setError('Please enter a valid email address or institutional ID.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/login', { emailOrId: trimmedId, password });
      const { user, accessToken, refreshToken } = res.data.data;
      setAuth(user, accessToken, refreshToken);
      addToast('success', `Welcome back, ${user.fullName}`);
      navigate(getDashboardPathForRole(user.role));
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: { data?: { message?: string } };
        code?: string;
        message?: string;
      };
      const msg =
        axiosErr?.response?.data?.message ||
        (axiosErr?.code === 'ERR_NETWORK' || axiosErr?.message === 'Network Error'
          ? 'Unable to reach the server. Please verify the backend service is running.'
          : 'Invalid credentials');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-dvh overflow-hidden flex flex-col bg-[#F8FAFC] dark:bg-slate-950">
      <div className="sticky top-0 z-10 shrink-0 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-3 sm:pt-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto flex items-center justify-center px-4 pb-4">
        <div className="w-full max-w-md space-y-4">
          <div className="text-center">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#4F46E5] flex items-center justify-center shadow-sm">
                <Activity className="w-5 h-5 text-white" />
              </div>
              <div className="text-left">
                <p className="font-bold text-base text-[#0F172A] dark:text-white leading-none">
                  CampusSync AI
                </p>
                <p className="text-[11px] text-[#64748B] mt-0.5">Smarter Attendance. Connected Campus.</p>
              </div>
            </Link>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-sm p-5 sm:p-6">
            <h1 className="text-xl font-bold text-[#0F172A] dark:text-white">Sign in to your account</h1>
            <p className="text-xs text-[#64748B] mt-1">
              Use your institutional email or authorized ID.
            </p>

            {routeState?.registeredMessage && !error && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900"
              >
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" />
                <span>{routeState.registeredMessage}</span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="login-email-or-id"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                >
                  Email or Institutional ID
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email-or-id"
                    required
                    value={emailOrId}
                    onChange={(e) => setEmailOrId(e.target.value)}
                    placeholder="user@campussync.example"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold text-[#0F172A] dark:text-slate-300"
                  >
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-xs text-[#2563EB] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            {import.meta.env.DEV && (
              <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Development Demo Accounts (Click to Autofill)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmailOrId(acc.email);
                        setPassword(DEMO_PASSWORD);
                        setError('');
                      }}
                      className="text-left px-2.5 py-1.5 rounded border border-[#E2E8F0] dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] truncate"
                    >
                      <span className="font-semibold text-[#2563EB]">{acc.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
