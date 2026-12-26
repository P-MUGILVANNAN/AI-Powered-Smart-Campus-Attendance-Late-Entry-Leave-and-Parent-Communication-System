import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  Building2,
  CalendarCheck,
  Clock,
  FileText,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

type SettingCategory =
  | 'general'
  | 'attendance'
  | 'late_entry'
  | 'leave'
  | 'notification'
  | 'ai'
  | 'security';

const CATEGORIES: { key: SettingCategory; label: string; icon: typeof Building2; description: string }[] = [
  { key: 'general', label: 'General', icon: Building2, description: 'Institution identity, academic calendar, timezone, and date formatting.' },
  { key: 'attendance', label: 'Attendance', icon: CalendarCheck, description: 'Minimum attendance threshold, marking windows, and approval rules.' },
  { key: 'late_entry', label: 'Late Entry', icon: Clock, description: 'Reporting time, grace period, and monthly late-entry thresholds.' },
  { key: 'leave', label: 'Leave', icon: FileText, description: 'Maximum leave duration, approval workflow, and document rules.' },
  { key: 'notification', label: 'Notification', icon: Bell, description: 'Automated alerts for attendance, late arrivals, leaves, and parents.' },
  { key: 'ai', label: 'AI Settings', icon: Sparkles, description: 'Attendance risk threshold, prediction engine, and recommendation toggles.' },
  { key: 'security', label: 'Security', icon: Shield, description: 'Session timeout, password policy, role permissions, and login lockouts.' },
];

const DEFAULT_VALUES: Record<SettingCategory, Record<string, any>> = {
  general: {
    institutionName: 'CampusSync University',
    institutionLogo: '',
    academicYear: '2025-2026',
    timezone: 'Asia/Kolkata',
    dateTimeFormat: 'DD/MM/YYYY hh:mm A',
  },
  attendance: {
    minimumAttendancePercentage: 75,
    attendanceMarkingDeadlineMinutes: 15,
    allowFacultyDraftSave: true,
    requireAdminApproval: true,
    preventDuplicateAttendance: true,
    lateCountsAsPresent: true,
  },
  late_entry: {
    collegeReportingTime: '09:00',
    gracePeriodMinutes: 10,
    lateEntryThresholdMonthly: 3,
    requireApprovalForLateEntry: false,
    advisorReviewThresholdMonthly: 5,
  },
  leave: {
    maxLeaveDurationDays: 30,
    requireParentConfirmation: true,
    hodEscalationDaysThreshold: 2,
    requireSupportingDocument: true,
    requireDocumentForMedicalDays: 2,
  },
  notification: {
    attendanceAlerts: true,
    lateEntryAlerts: true,
    leaveNotifications: true,
    parentNotifications: true,
  },
  ai: {
    attendanceRiskThreshold: 75,
    enablePredictions: true,
    minimumPeriodsForPrediction: 5,
    enableRecommendations: true,
  },
  security: {
    sessionTimeoutMinutes: 15,
    minPasswordLength: 8,
    requireUppercaseAndNumber: true,
    enforceRoleBasedPermissions: true,
    maxFailedLoginAttempts: 5,
    lockoutDurationMinutes: 15,
  },
};

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl border border-[#E2E8F0] dark:border-slate-800 bg-[#F8FAFC]/60 dark:bg-slate-800/40">
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-[#0F172A] dark:text-white cursor-pointer">
          {label}
        </label>
        <p className="text-xs text-[#64748B] mt-0.5">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={Boolean(checked)}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          checked ? 'bg-[#2563EB]' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsPage() {
  const [category, setCategory] = useState<SettingCategory>('general');
  const [form, setForm] = useState<Record<string, any>>(DEFAULT_VALUES.general);
  const [formError, setFormError] = useState('');
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['settings', category],
    queryFn: async () => {
      const res = await api.get(`/settings?category=${category}`);
      return res.data.data?.[0]?.settings || DEFAULT_VALUES[category];
    },
  });

  const { data: academicYears } = useQuery({
    queryKey: ['years-dd'],
    queryFn: async () => (await api.get('/academic-years?limit=50')).data.data,
    enabled: category === 'general',
  });

  useEffect(() => {
    setFormError('');
    setForm({ ...DEFAULT_VALUES[category], ...(data || {}) });
  }, [category, data]);

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) =>
      api.put('/settings', { category, settings: payload }),
    onSuccess: (res) => {
      const saved = res.data?.data?.settings || form;
      setForm({ ...DEFAULT_VALUES[category], ...saved });
      addToast('success', 'Settings saved successfully');
      qc.invalidateQueries({ queryKey: ['settings', category] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save settings';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => api.post('/settings/reset', { category }),
    onSuccess: (res) => {
      const defaults = res.data?.data?.settings || DEFAULT_VALUES[category];
      setForm({ ...defaults });
      setFormError('');
      addToast('success', 'Settings reset to defaults');
      qc.invalidateQueries({ queryKey: ['settings', category] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to reset settings';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (category === 'general' && !String(form.institutionName || '').trim()) {
      setFormError('Institution name is required.');
      return;
    }
    if (category === 'attendance') {
      const minPct = Number(form.minimumAttendancePercentage);
      if (Number.isNaN(minPct) || minPct < 0 || minPct > 100) {
        setFormError('Minimum attendance percentage must be between 0 and 100.');
        return;
      }
    }
    if (category === 'security') {
      const minLen = Number(form.minPasswordLength);
      if (Number.isNaN(minLen) || minLen < 6 || minLen > 32) {
        setFormError('Minimum password length must be between 6 and 32 characters.');
        return;
      }
    }

    saveMutation.mutate(form);
  };

  const activeCategoryMeta = CATEGORIES.find((c) => c.key === category)!;
  const inputClass =
    'w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">System Settings</h1>
          <p className="text-sm text-[#64748B]">
            Configure institution policies, attendance thresholds, notifications, AI parameters, and security rules.
          </p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.key}
                type="button"
                onClick={() => setCategory(c.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                  category === c.key
                    ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {c.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                {activeCategoryMeta.label} Settings
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">{activeCategoryMeta.description}</p>
            </div>
            <span className="text-[11px] text-[#64748B] bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
              Secrets are never exposed in API responses
            </span>
          </div>

          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center gap-2 text-xs text-[#DC2626]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {isError ? (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between text-xs text-[#DC2626]">
              <span>Failed to load settings.</span>
              <button type="button" onClick={() => refetch()} className="underline font-semibold">Retry</button>
            </div>
          ) : isLoading ? (
            <div className="h-40 animate-pulse bg-slate-100 dark:bg-slate-800 rounded-xl" />
          ) : (
            <>
              {category === 'general' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="set-inst-name" className="block text-xs font-semibold mb-1.5">Institution Name *</label>
                    <input
                      id="set-inst-name"
                      required
                      value={form.institutionName || ''}
                      onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="set-inst-logo" className="block text-xs font-semibold mb-1.5">Institution Logo URL</label>
                    <input
                      id="set-inst-logo"
                      placeholder="https://example.edu/logo.png"
                      value={form.institutionLogo || ''}
                      onChange={(e) => setForm({ ...form, institutionLogo: e.target.value })}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="set-acad-year" className="block text-xs font-semibold mb-1.5">Academic Year</label>
                    <select
                      id="set-acad-year"
                      value={form.academicYear || '2025-2026'}
                      onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                      className={inputClass}
                    >
                      {(academicYears || []).map((y: any) => (
                        <option key={y._id} value={y.name}>{y.name}</option>
                      ))}
                      {!(academicYears || []).some((y: any) => y.name === (form.academicYear || '2025-2026')) && (
                        <option value={form.academicYear || '2025-2026'}>{form.academicYear || '2025-2026'}</option>
                      )}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="set-timezone" className="block text-xs font-semibold mb-1.5">Time Zone</label>
                    <select
                      id="set-timezone"
                      value={form.timezone || 'Asia/Kolkata'}
                      onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                      className={inputClass}
                    >
                      <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
                      <option value="UTC">UTC (Coordinated Universal Time)</option>
                      <option value="America/New_York">America/New_York (EST/EDT)</option>
                      <option value="Europe/London">Europe/London (GMT/BST)</option>
                      <option value="Asia/Dubai">Asia/Dubai (GST, UTC+04:00)</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label htmlFor="set-dt-format" className="block text-xs font-semibold mb-1.5">Date &amp; Time Format</label>
                    <select
                      id="set-dt-format"
                      value={form.dateTimeFormat || 'DD/MM/YYYY hh:mm A'}
                      onChange={(e) => setForm({ ...form, dateTimeFormat: e.target.value })}
                      className={inputClass}
                    >
                      <option value="DD/MM/YYYY hh:mm A">DD/MM/YYYY hh:mm A (26/12/2026 04:30 PM)</option>
                      <option value="MM/DD/YYYY hh:mm A">MM/DD/YYYY hh:mm A (12/26/2026 04:30 PM)</option>
                      <option value="YYYY-MM-DD HH:mm">YYYY-MM-DD HH:mm (2026-12-26 16:30)</option>
                    </select>
                  </div>
                </div>
              )}

              {category === 'attendance' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="set-min-att" className="block text-xs font-semibold mb-1.5">Minimum Attendance Percentage (%)</label>
                      <input
                        id="set-min-att"
                        type="number"
                        min={0}
                        max={100}
                        value={form.minimumAttendancePercentage ?? 75}
                        onChange={(e) => setForm({ ...form, minimumAttendancePercentage: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-att-deadline" className="block text-xs font-semibold mb-1.5">Attendance Marking Deadline (Minutes)</label>
                      <input
                        id="set-att-deadline"
                        type="number"
                        min={1}
                        max={240}
                        value={form.attendanceMarkingDeadlineMinutes ?? 15}
                        onChange={(e) => setForm({ ...form, attendanceMarkingDeadlineMinutes: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <ToggleRow
                      id="tog-fac-draft"
                      label="Faculty Marking Permissions"
                      description="Allow assigned faculty to start sessions and submit attendance marks."
                      checked={Boolean(form.allowFacultyDraftSave)}
                      onChange={(v) => setForm({ ...form, allowFacultyDraftSave: v })}
                    />
                    <ToggleRow
                      id="tog-admin-approve"
                      label="Require Admin Approval"
                      description="Submitted attendance remains Pending until reviewed and approved by Admin or HOD."
                      checked={Boolean(form.requireAdminApproval)}
                      onChange={(v) => setForm({ ...form, requireAdminApproval: v })}
                    />
                    <ToggleRow
                      id="tog-prevent-dup"
                      label="Prevent Duplicate Attendance"
                      description="Block multiple attendance sessions for the same class, subject, date, and period."
                      checked={Boolean(form.preventDuplicateAttendance)}
                      onChange={(v) => setForm({ ...form, preventDuplicateAttendance: v })}
                    />
                    <ToggleRow
                      id="tog-late-present"
                      label="Count Late Arrivals as Present"
                      description="Include approved late entries when calculating student attendance percentage."
                      checked={Boolean(form.lateCountsAsPresent)}
                      onChange={(v) => setForm({ ...form, lateCountsAsPresent: v })}
                    />
                  </div>
                </div>
              )}

              {category === 'late_entry' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="set-report-time" className="block text-xs font-semibold mb-1.5">College Reporting Time</label>
                      <input
                        id="set-report-time"
                        type="time"
                        value={form.collegeReportingTime || '09:00'}
                        onChange={(e) => setForm({ ...form, collegeReportingTime: e.target.value })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-grace-period" className="block text-xs font-semibold mb-1.5">Grace Period (Minutes)</label>
                      <input
                        id="set-grace-period"
                        type="number"
                        min={0}
                        max={60}
                        value={form.gracePeriodMinutes ?? 10}
                        onChange={(e) => setForm({ ...form, gracePeriodMinutes: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-late-thresh" className="block text-xs font-semibold mb-1.5">Monthly Warning Threshold</label>
                      <input
                        id="set-late-thresh"
                        type="number"
                        min={1}
                        max={30}
                        value={form.lateEntryThresholdMonthly ?? 3}
                        onChange={(e) => setForm({ ...form, lateEntryThresholdMonthly: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-adv-thresh" className="block text-xs font-semibold mb-1.5">Advisor Review Threshold (Monthly)</label>
                      <input
                        id="set-adv-thresh"
                        type="number"
                        min={1}
                        max={30}
                        value={form.advisorReviewThresholdMonthly ?? 5}
                        onChange={(e) => setForm({ ...form, advisorReviewThresholdMonthly: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <ToggleRow
                    id="tog-late-approve"
                    label="Require Approval for Late Entry"
                    description="Require advisor or admin acknowledgement for recorded late entries."
                    checked={Boolean(form.requireApprovalForLateEntry)}
                    onChange={(v) => setForm({ ...form, requireApprovalForLateEntry: v })}
                  />
                </div>
              )}

              {category === 'leave' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="set-max-leave" className="block text-xs font-semibold mb-1.5">Max Leave Duration (Days)</label>
                      <input
                        id="set-max-leave"
                        type="number"
                        min={1}
                        max={180}
                        value={form.maxLeaveDurationDays ?? 30}
                        onChange={(e) => setForm({ ...form, maxLeaveDurationDays: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-hod-esc" className="block text-xs font-semibold mb-1.5">HOD Escalation Threshold (Days)</label>
                      <input
                        id="set-hod-esc"
                        type="number"
                        min={1}
                        max={30}
                        value={form.hodEscalationDaysThreshold ?? 2}
                        onChange={(e) => setForm({ ...form, hodEscalationDaysThreshold: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-doc-days" className="block text-xs font-semibold mb-1.5">Medical Doc Required After (Days)</label>
                      <input
                        id="set-doc-days"
                        type="number"
                        min={1}
                        max={30}
                        value={form.requireDocumentForMedicalDays ?? 2}
                        onChange={(e) => setForm({ ...form, requireDocumentForMedicalDays: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <ToggleRow
                      id="tog-leave-parent"
                      label="Require Parent Confirmation"
                      description="Require linked parent confirmation before advisor/HOD leave approval."
                      checked={Boolean(form.requireParentConfirmation)}
                      onChange={(v) => setForm({ ...form, requireParentConfirmation: v })}
                    />
                    <ToggleRow
                      id="tog-leave-doc"
                      label="Supporting Document Requirement"
                      description="Require supporting medical or event documents for extended leave requests."
                      checked={Boolean(form.requireSupportingDocument)}
                      onChange={(v) => setForm({ ...form, requireSupportingDocument: v })}
                    />
                  </div>
                </div>
              )}

              {category === 'notification' && (
                <div className="space-y-2.5">
                  <ToggleRow
                    id="tog-notif-att"
                    label="Attendance Alerts"
                    description="Send alerts when attendance falls below threshold or absences are finalized."
                    checked={Boolean(form.attendanceAlerts)}
                    onChange={(v) => setForm({ ...form, attendanceAlerts: v })}
                  />
                  <ToggleRow
                    id="tog-notif-late"
                    label="Late Entry Alerts"
                    description="Notify advisors and parents when a student arrives late at the campus gate."
                    checked={Boolean(form.lateEntryAlerts)}
                    onChange={(v) => setForm({ ...form, lateEntryAlerts: v })}
                  />
                  <ToggleRow
                    id="tog-notif-leave"
                    label="Leave Notifications"
                    description="Notify applicants and reviewers on leave submission and status updates."
                    checked={Boolean(form.leaveNotifications)}
                    onChange={(v) => setForm({ ...form, leaveNotifications: v })}
                  />
                  <ToggleRow
                    id="tog-notif-parent"
                    label="Parent Notifications"
                    description="Deliver real-time portal alerts to linked parents."
                    checked={Boolean(form.parentNotifications)}
                    onChange={(v) => setForm({ ...form, parentNotifications: v })}
                  />
                </div>
              )}

              {category === 'ai' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="set-ai-risk" className="block text-xs font-semibold mb-1.5">Attendance Risk Threshold (%)</label>
                      <input
                        id="set-ai-risk"
                        type="number"
                        min={50}
                        max={95}
                        value={form.attendanceRiskThreshold ?? 75}
                        onChange={(e) => setForm({ ...form, attendanceRiskThreshold: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-ai-min-periods" className="block text-xs font-semibold mb-1.5">Minimum Periods for Prediction</label>
                      <input
                        id="set-ai-min-periods"
                        type="number"
                        min={1}
                        max={50}
                        value={form.minimumPeriodsForPrediction ?? 5}
                        onChange={(e) => setForm({ ...form, minimumPeriodsForPrediction: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <ToggleRow
                      id="tog-ai-pred"
                      label="Enable ML Predictions"
                      description="Use the Python Scikit-learn service to forecast shortage risk and semester attendance."
                      checked={Boolean(form.enablePredictions)}
                      onChange={(v) => setForm({ ...form, enablePredictions: v })}
                    />
                    <ToggleRow
                      id="tog-ai-rec"
                      label="Enable AI Recommendations"
                      description="Generate actionable attendance recovery recommendations for students and advisors."
                      checked={Boolean(form.enableRecommendations)}
                      onChange={(v) => setForm({ ...form, enableRecommendations: v })}
                    />
                  </div>
                </div>
              )}

              {category === 'security' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="set-sess-timeout" className="block text-xs font-semibold mb-1.5">Session Timeout (Minutes)</label>
                      <input
                        id="set-sess-timeout"
                        type="number"
                        min={5}
                        max={240}
                        value={form.sessionTimeoutMinutes ?? 15}
                        onChange={(e) => setForm({ ...form, sessionTimeoutMinutes: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-min-pwd" className="block text-xs font-semibold mb-1.5">Minimum Password Length</label>
                      <input
                        id="set-min-pwd"
                        type="number"
                        min={6}
                        max={32}
                        value={form.minPasswordLength ?? 8}
                        onChange={(e) => setForm({ ...form, minPasswordLength: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-max-login" className="block text-xs font-semibold mb-1.5">Max Failed Login Attempts</label>
                      <input
                        id="set-max-login"
                        type="number"
                        min={3}
                        max={20}
                        value={form.maxFailedLoginAttempts ?? 5}
                        onChange={(e) => setForm({ ...form, maxFailedLoginAttempts: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="set-lockout" className="block text-xs font-semibold mb-1.5">Account Lockout Duration (Minutes)</label>
                      <input
                        id="set-lockout"
                        type="number"
                        min={1}
                        max={120}
                        value={form.lockoutDurationMinutes ?? 15}
                        onChange={(e) => setForm({ ...form, lockoutDurationMinutes: Number(e.target.value) })}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <ToggleRow
                      id="tog-pwd-complex"
                      label="Require Uppercase Letter & Number in Passwords"
                      description="Enforce strong password complexity when creating or resetting passwords."
                      checked={Boolean(form.requireUppercaseAndNumber)}
                      onChange={(v) => setForm({ ...form, requireUppercaseAndNumber: v })}
                    />
                    <ToggleRow
                      id="tog-rbac"
                      label="Enforce Role-Based Permissions"
                      description="Strictly isolate API routes and dashboards by user role."
                      checked={Boolean(form.enforceRoleBasedPermissions)}
                      onChange={(v) => setForm({ ...form, enforceRoleBasedPermissions: v })}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                <button
                  type="button"
                  disabled={resetMutation.isPending}
                  onClick={() => resetMutation.mutate()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-sm font-semibold text-[#475569] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60"
                >
                  {resetMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
                  Reset to Default
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
                >
                  {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saveMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </DashboardLayout>
  );
}
