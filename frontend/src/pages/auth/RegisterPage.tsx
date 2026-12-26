import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

const REGISTRATION_ROLES = [
  { value: 'STUDENT', label: 'Student' },
  { value: 'PARENT', label: 'Parent' },
  { value: 'FACULTY', label: 'Faculty' },
  { value: 'CLASS_ADVISOR', label: 'Class Advisor' },
  { value: 'HOD', label: 'Head of Department (HOD)' },
  { value: 'SECURITY', label: 'Campus Security' },
] as const;

type RegistrationRole = (typeof REGISTRATION_ROLES)[number]['value'];

interface RegisterFormValues {
  fullName: string;
  email: string;
  phone: string;
  role: RegistrationRole;
  password: string;
  confirmPassword: string;
}

type FieldErrors = Partial<Record<keyof RegisterFormValues, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function validateRegisterForm(values: RegisterFormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!PHONE_REGEX.test(values.phone.trim())) {
    errors.phone = 'Please enter a valid phone number (7-20 digits).';
  }
  if (!REGISTRATION_ROLES.some((r) => r.value === values.role)) {
    errors.role = 'Please select a valid campus role.';
  }
  if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (!/[A-Z]/.test(values.password) || !/[0-9]/.test(values.password)) {
    errors.password = 'Password must include at least one uppercase letter and one number.';
  }
  if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

function extractApiError(err: unknown): string {
  const axiosErr = err as {
    response?: { data?: { message?: string; errors?: Array<{ message?: string }> } };
    code?: string;
    message?: string;
  };

  const serverMsg = axiosErr?.response?.data?.message;
  if (serverMsg) return serverMsg;

  const firstDetail = axiosErr?.response?.data?.errors?.[0]?.message;
  if (firstDetail) return firstDetail;

  if (axiosErr?.code === 'ERR_NETWORK' || axiosErr?.message === 'Network Error') {
    return 'Unable to reach the server. Please verify the backend service is running.';
  }

  return 'Registration failed. Please check your details and try again.';
}

export function RegisterPage() {
  const navigate = useNavigate();
  const addToast = useToastStore((s) => s.addToast);

  const [form, setForm] = useState<RegisterFormValues>({
    fullName: '',
    email: '',
    phone: '',
    role: 'STUDENT',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');

  const handleChange = <K extends keyof RegisterFormValues>(field: K, value: RegisterFormValues[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');

    const errors = validateRegisterForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setServerError('Please correct the highlighted fields before registering.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/register', {
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        role: form.role,
        password: form.password,
        confirmPassword: form.confirmPassword,
      });

      const successMsg = res.data?.message || 'Registration successful. Please sign in.';
      addToast('success', successMsg);
      navigate('/login', {
        state: {
          registeredEmail: form.email.trim().toLowerCase(),
          registeredMessage: successMsg,
        },
      });
    } catch (err) {
      const msg = extractApiError(err);
      setServerError(msg);
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const inputBase =
    'w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white focus:outline-none focus:ring-2 transition-colors';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-slate-950 p-4 sm:p-6">
      <div className="w-full max-w-7xl mx-auto">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-white border border-transparent hover:border-[#E2E8F0] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center py-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#4F46E5] flex items-center justify-center shadow-sm">
                <Activity className="w-6 h-6 text-white" />
              </div>
              <div className="text-left">
                <p className="font-bold text-lg text-[#0F172A] dark:text-white leading-none">
                  CampusSync AI
                </p>
                <p className="text-xs text-[#64748B] mt-0.5">Smarter Attendance. Connected Campus.</p>
              </div>
            </Link>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
            <h1 className="text-xl font-bold text-[#0F172A] dark:text-white">Create your account</h1>
            <p className="text-xs text-[#64748B] mt-1">
              Register for your institutional CampusSync AI portal.
            </p>

            {serverError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="register-fullname"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-fullname"
                    required
                    value={form.fullName}
                    onChange={(e) => handleChange('fullName', e.target.value)}
                    placeholder="Enter your full name"
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    className={`${inputBase} ${
                      fieldErrors.fullName
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                    }`}
                  />
                </div>
                {fieldErrors.fullName && (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="register-email"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-email"
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    placeholder="user@campussync.example"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`${inputBase} ${
                      fieldErrors.email
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="register-phone"
                    className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                  >
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="register-phone"
                      required
                      type="tel"
                      value={form.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      placeholder="+91 9876543210"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`${inputBase} ${
                        fieldErrors.phone
                          ? 'border-red-400 focus:ring-red-500'
                          : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                      }`}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="register-role"
                    className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                  >
                    Role
                  </label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      id="register-role"
                      value={form.role}
                      onChange={(e) => handleChange('role', e.target.value as RegistrationRole)}
                      aria-invalid={Boolean(fieldErrors.role)}
                      className={`${inputBase} ${
                        fieldErrors.role
                          ? 'border-red-400 focus:ring-red-500'
                          : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                      }`}
                    >
                      {REGISTRATION_ROLES.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {fieldErrors.role && (
                    <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.role}</p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="register-password"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-password"
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    aria-invalid={Boolean(fieldErrors.password)}
                    className={`${inputBase} pr-10 ${
                      fieldErrors.password
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                    }`}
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
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="register-confirm-password"
                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-300 mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="register-confirm-password"
                    required
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={form.confirmPassword}
                    onChange={(e) => handleChange('confirmPassword', e.target.value)}
                    placeholder="Re-enter your password"
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    className={`${inputBase} pr-10 ${
                      fieldErrors.confirmPassword
                        ? 'border-red-400 focus:ring-red-500'
                        : 'border-[#E2E8F0] dark:border-slate-700 focus:ring-[#2563EB]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.confirmPassword}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  'Register'
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-[#64748B]">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
