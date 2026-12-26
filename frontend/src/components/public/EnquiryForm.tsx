import { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { api } from '../../services/api';
import { useToastStore } from '../ui/Toast';

interface EnquiryFormValues {
  name: string;
  email: string;
  phone: string;
  institutionName: string;
  subject: string;
  message: string;
}

type FieldErrors = Partial<Record<keyof EnquiryFormValues, string>>;

const INITIAL_VALUES: EnquiryFormValues = {
  name: '',
  email: '',
  phone: '',
  institutionName: '',
  subject: '',
  message: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function validateEnquiry(values: EnquiryFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const subject = values.subject.trim();
  const message = values.message.trim();

  if (name.length < 2) {
    errors.name = 'Please enter your full name (at least 2 characters).';
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (phone && !PHONE_REGEX.test(phone)) {
    errors.phone = 'Please enter a valid phone number.';
  }
  if (subject.length < 3) {
    errors.subject = 'Please enter a subject (at least 3 characters).';
  }
  if (message.length < 10) {
    errors.message = 'Please enter a message of at least 10 characters.';
  }

  return errors;
}

function extractApiError(err: unknown): string {
  const axiosErr = err as {
    response?: { data?: { message?: string; errors?: Array<{ message?: string }> } };
    message?: string;
    code?: string;
  };

  const serverMsg = axiosErr?.response?.data?.message;
  if (serverMsg) return serverMsg;

  const firstDetail = axiosErr?.response?.data?.errors?.[0]?.message;
  if (firstDetail) return firstDetail;

  if (axiosErr?.code === 'ERR_NETWORK' || axiosErr?.message === 'Network Error') {
    return 'Unable to reach the server. Please verify the backend service is running and try again.';
  }

  return 'Failed to submit enquiry. Please check your details and try again.';
}

export function EnquiryForm({ idPrefix = 'enquiry' }: { idPrefix?: string }) {
  const addToast = useToastStore((s) => s.addToast);
  const [form, setForm] = useState<EnquiryFormValues>(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const handleChange = (field: keyof EnquiryFormValues, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitStatus) {
      setSubmitStatus(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus(null);

    const errors = validateEnquiry(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitStatus({
        type: 'error',
        message: 'Please correct the highlighted fields before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        institutionName: form.institutionName.trim() || undefined,
        subject: form.subject.trim(),
        message: form.message.trim(),
      };
      const res = await api.post('/enquiries', payload);
      const successMsg =
        res.data?.message || 'Thank you for contacting CampusSync AI. We will respond shortly.';
      setSubmitStatus({ type: 'success', message: successMsg });
      addToast('success', successMsg);
      setForm(INITIAL_VALUES);
      setFieldErrors({});
    } catch (err) {
      const errorMsg = extractApiError(err);
      setSubmitStatus({ type: 'error', message: errorMsg });
      addToast('error', errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const inputBase =
    'w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors';

  return (
    <form onSubmit={handleSubmit} noValidate className="card-surface p-6 sm:p-8 space-y-5">
      {submitStatus && (
        <div
          role="alert"
          className={`flex items-start gap-3 p-4 rounded-lg border text-sm ${
            submitStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {submitStatus.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          )}
          <span>{submitStatus.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={`${idPrefix}-name`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Full Name <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id={`${idPrefix}-name`}
            required
            placeholder="Full Name *"
            value={form.name}
            onChange={(e) => handleChange('name', e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            className={`${inputBase} ${
              fieldErrors.name
                ? 'border-red-400 focus:ring-red-500'
                : 'border-[#E2E8F0] focus:ring-[#2563EB]'
            }`}
          />
          {fieldErrors.name && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.name}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-email`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Email Address <span className="text-[#DC2626]">*</span>
          </label>
          <input
            id={`${idPrefix}-email`}
            required
            type="email"
            placeholder="Email Address *"
            value={form.email}
            onChange={(e) => handleChange('email', e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            className={`${inputBase} ${
              fieldErrors.email
                ? 'border-red-400 focus:ring-red-500'
                : 'border-[#E2E8F0] focus:ring-[#2563EB]'
            }`}
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-phone`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Phone Number
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            placeholder="Phone Number (optional)"
            value={form.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            aria-invalid={Boolean(fieldErrors.phone)}
            className={`${inputBase} ${
              fieldErrors.phone
                ? 'border-red-400 focus:ring-red-500'
                : 'border-[#E2E8F0] focus:ring-[#2563EB]'
            }`}
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.phone}</p>}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-institution`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
            Institution / College Name
          </label>
          <input
            id={`${idPrefix}-institution`}
            placeholder="Institution / College Name"
            value={form.institutionName}
            onChange={(e) => handleChange('institutionName', e.target.value)}
            className={`${inputBase} border-[#E2E8F0] focus:ring-[#2563EB]`}
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-subject`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
          Subject <span className="text-[#DC2626]">*</span>
        </label>
        <input
          id={`${idPrefix}-subject`}
          required
          placeholder="Subject *"
          value={form.subject}
          onChange={(e) => handleChange('subject', e.target.value)}
          aria-invalid={Boolean(fieldErrors.subject)}
          className={`${inputBase} ${
            fieldErrors.subject
              ? 'border-red-400 focus:ring-red-500'
              : 'border-[#E2E8F0] focus:ring-[#2563EB]'
          }`}
        />
        {fieldErrors.subject && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.subject}</p>}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-message`} className="block text-xs font-semibold text-[#0F172A] mb-1.5">
          Message <span className="text-[#DC2626]">*</span>
        </label>
        <textarea
          id={`${idPrefix}-message`}
          required
          rows={4}
          placeholder="Your message *"
          value={form.message}
          onChange={(e) => handleChange('message', e.target.value)}
          aria-invalid={Boolean(fieldErrors.message)}
          className={`${inputBase} resize-y ${
            fieldErrors.message
              ? 'border-red-400 focus:ring-red-500'
              : 'border-[#E2E8F0] focus:ring-[#2563EB]'
          }`}
        />
        {fieldErrors.message && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.message}</p>}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Submitting Enquiry...
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            Submit Enquiry
          </>
        )}
      </button>
    </form>
  );
}
