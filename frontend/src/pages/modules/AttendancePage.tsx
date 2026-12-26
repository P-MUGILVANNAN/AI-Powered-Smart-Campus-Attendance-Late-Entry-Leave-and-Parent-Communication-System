import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCheck,
  CheckCircle2,
  Eye,
  History,
  Pencil,
  Play,
  Send,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

function getSessionStatusLabel(status: string): string {
  if (status === 'DRAFT') return 'Draft';
  if (status === 'SUBMITTED') return 'Pending HOD Verification';
  if (status === 'CORRECTION_REQUIRED') return 'Correction Required';
  if (status === 'FINALIZED') return 'Approved';
  if (status === 'REJECTED') return 'Rejected';
  return status;
}

function getStatusBadgeClass(status: string): string {
  if (status === 'FINALIZED') return 'bg-emerald-100 text-emerald-800';
  if (status === 'SUBMITTED') return 'bg-amber-100 text-amber-800';
  if (status === 'CORRECTION_REQUIRED') return 'bg-orange-100 text-orange-800';
  if (status === 'REJECTED') return 'bg-rose-100 text-rose-800';
  return 'bg-slate-100 text-slate-700';
}

export function AttendancePage() {
  const user = useAuthStore((s) => s.user);
  const isHod = user?.role === 'HOD';
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'COLLEGE_ADMIN';
  const isReviewer = isHod || isAdmin;
  const isFacultyRole = ['FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const canMark = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const isStudentOrParent = ['STUDENT', 'PARENT'].includes(user?.role || '');

  const [tab, setTab] = useState<'sessions' | 'corrections'>('sessions');
  const [startOpen, setStartOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [reviewSessionId, setReviewSessionId] = useState<string | null>(null);
  const [verifyAction, setVerifyAction] = useState<'REJECTED' | 'CORRECTION_REQUIRED' | null>(null);
  const [verifyReason, setVerifyReason] = useState('');
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [filters, setFilters] = useState<{
    facultyId: string;
    sectionId: string;
    subjectId: string;
    dateString: string;
    status: string;
  }>({
    facultyId: '',
    sectionId: '',
    subjectId: '',
    dateString: '',
    status: '',
  });
  const [form, setForm] = useState<Record<string, any>>({
    method: 'MANUAL',
    periodNumber: 1,
    date: new Date().toISOString().slice(0, 10),
  });

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const sessionQueryString = useMemo(() => {
    const params = new URLSearchParams({ limit: '50' });
    if (filters.facultyId) params.set('facultyId', filters.facultyId);
    if (filters.sectionId) params.set('sectionId', filters.sectionId);
    if (filters.subjectId) params.set('subjectId', filters.subjectId);
    if (filters.dateString) params.set('dateString', filters.dateString);
    if (filters.status) params.set('status', filters.status);
    return params.toString();
  }, [filters]);

  const { data: sessionsRes } = useQuery({
    queryKey: ['attendance-sessions', user?.role, sessionQueryString],
    queryFn: async () => (await api.get(`/attendance/sessions?${sessionQueryString}`)).data.data,
    enabled: canMark,
  });

  const { data: myRecordsRes, isLoading: myRecordsLoading } = useQuery({
    queryKey: ['attendance-my-records', user?.role, selectedChildId],
    queryFn: async () => {
      const qs = selectedChildId ? `?studentId=${selectedChildId}` : '';
      return (await api.get(`/attendance/my-records${qs}`)).data.data;
    },
    enabled: isStudentOrParent,
  });

  const { data: reviewDetails, isLoading: reviewLoading } = useQuery({
    queryKey: ['attendance-session-detail', reviewSessionId],
    queryFn: async () => (await api.get(`/attendance/sessions/${reviewSessionId}`)).data.data,
    enabled: Boolean(reviewSessionId),
  });

  const { data: correctionsRes } = useQuery({
    queryKey: ['attendance-corrections'],
    queryFn: async () => (await api.get('/attendance-corrections?limit=20')).data.data,
    enabled: tab === 'corrections' && canMark,
  });

  const reviewCorrection = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/attendance-corrections/${id}/review`, { action }),
    onSuccess: () => {
      addToast('success', 'Correction reviewed');
      qc.invalidateQueries({ queryKey: ['attendance-corrections'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Review failed'),
  });

  const { data: myAssignments } = useQuery({
    queryKey: ['faculty-my-assignments'],
    queryFn: async () => (await api.get('/faculty/my-assignments')).data.data,
    enabled: isFacultyRole,
  });

  const { data: sections } = useQuery({
    queryKey: ['secs-dd'],
    queryFn: async () => (await api.get('/sections?limit=100')).data.data,
    enabled: canMark,
  });
  const { data: subjects } = useQuery({
    queryKey: ['subs-dd'],
    queryFn: async () => (await api.get('/subjects?limit=100')).data.data,
    enabled: canMark,
  });
  const { data: periods } = useQuery({
    queryKey: ['periods-dd'],
    queryFn: async () => (await api.get('/periods?limit=30')).data.data,
    enabled: canMark,
  });
  const { data: years } = useQuery({
    queryKey: ['years-dd'],
    queryFn: async () => (await api.get('/academic-years?limit=20')).data.data,
    enabled: canMark,
  });
  const { data: facultyList } = useQuery({
    queryKey: ['fac-dd'],
    queryFn: async () => (await api.get('/faculty?limit=100')).data.data,
    enabled: isReviewer,
  });

  const assignedSections =
    isFacultyRole && myAssignments?.subjects?.length
      ? Array.from(
          new Map(
            myAssignments.subjects
              .filter((a: any) => a.sectionId?._id)
              .map((a: any) => [
                a.sectionId._id,
                {
                  _id: a.sectionId._id,
                  name: a.sectionId.name,
                  departmentId: a.departmentId,
                  semesterId: a.semesterId,
                },
              ])
          ).values()
        )
      : sections || [];

  const assignedSubjects =
    isFacultyRole && myAssignments?.subjects?.length
      ? Array.from(
          new Map(
            myAssignments.subjects
              .filter((a: any) => a.subjectId?._id && (!form.sectionId || a.sectionId?._id === form.sectionId))
              .map((a: any) => [a.subjectId._id, a.subjectId])
          ).values()
        )
      : subjects || [];

  const startSession = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/attendance/sessions', payload),
    onSuccess: (res) => {
      const { session, eligibleStudents } = res.data.data;
      setActiveSession(session);
      setStudents(eligibleStudents || []);
      const initial: Record<string, string> = {};
      (eligibleStudents || []).forEach((s: any) => (initial[s._id] = 'PRESENT'));
      setMarks(initial);
      setStartOpen(false);
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
      addToast('success', 'Attendance session started');
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Could not start session'),
  });

  const submitMarks = useMutation({
    mutationFn: async (finalize: boolean) =>
      api.post(`/attendance/sessions/${activeSession._id}/submit`, {
        entries: Object.entries(marks).map(([studentId, status]) => ({ studentId, status })),
        finalize,
      }),
    onSuccess: (_res, finalize) => {
      addToast(
        'success',
        finalize ? 'Attendance approved!' : 'Attendance submitted for HOD verification!'
      );
      setActiveSession(null);
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
      qc.invalidateQueries({ queryKey: ['attendance-monitoring'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Submit failed'),
  });

  const verifySession = useMutation({
    mutationFn: async ({
      sessionId,
      action,
      rejectionReason,
    }: {
      sessionId: string;
      action: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED';
      rejectionReason?: string;
    }) => api.post(`/attendance/sessions/${sessionId}/verify`, { action, rejectionReason }),
    onSuccess: (_res, vars) => {
      const msg =
        vars.action === 'APPROVED'
          ? 'Attendance verified and approved! Visible to students & parents.'
          : vars.action === 'CORRECTION_REQUIRED'
          ? 'Correction request sent to faculty.'
          : 'Attendance rejected and faculty notified.';
      addToast('success', msg);
      setReviewSessionId(null);
      setVerifyAction(null);
      setVerifyReason('');
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
      qc.invalidateQueries({ queryKey: ['attendance-monitoring'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Verification failed'),
  });

  const openSessionForCorrection = async (sessionId: string) => {
    try {
      const { data } = await api.get(`/attendance/sessions/${sessionId}`);
      const detail = data.data;
      setActiveSession(detail.session);
      setStudents(detail.students || []);
      const initial: Record<string, string> = {};
      (detail.students || []).forEach((st: any) => {
        const rec = (detail.records || []).find((r: any) => r.studentId === st._id);
        initial[st._id] = rec?.status || 'PRESENT';
      });
      setMarks(initial);
    } catch (err: any) {
      addToast('error', err?.response?.data?.message || 'Failed to load session for correction');
    }
  };

  const markAllPresent = () => {
    const next: Record<string, string> = {};
    students.forEach((s) => {
      next[s._id] = 'PRESENT';
    });
    setMarks(next);
  };

  if (isStudentOrParent) {
    const summary = myRecordsRes?.summary?.overall || {};
    const subjectBreakdown = myRecordsRes?.summary?.subjectWise || [];
    const records = myRecordsRes?.records || [];
    const children = myRecordsRes?.children || [];

    return (
      <DashboardLayout>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Approved Attendance</h1>
              <p className="text-sm text-[#64748B]">
                View your HOD-verified and approved attendance records.
              </p>
            </div>
            {user?.role === 'PARENT' && children.length > 0 && (
              <select
                value={selectedChildId || myRecordsRes?.student?._id || ''}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {children.map((c: any) => (
                  <option key={c._id} value={c._id}>
                    {c.fullName} ({c.registerNumber})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs text-[#64748B]">Approved Attendance</p>
              <p className="text-2xl font-bold mt-1">
                {summary.percentage !== null && summary.percentage !== undefined ? `${summary.percentage}%` : 'N/A'}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#64748B]">Attended / Conducted</p>
              <p className="text-2xl font-bold mt-1">
                {summary.totalAttended ?? 0} / {summary.totalConducted ?? 0}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs text-[#64748B]">Absences</p>
              <p className="text-2xl font-bold mt-1 text-[#DC2626]">{summary.absentCount ?? 0}</p>
            </div>
          </div>

          {subjectBreakdown.length > 0 && (
            <div className="card-surface p-5">
              <h3 className="text-sm font-semibold mb-3">Subject-Wise Approved Attendance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Attended / Conducted</th>
                      <th className="py-2 pr-3">Percentage</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                    {subjectBreakdown.map((sub: any) => (
                      <tr key={sub.subjectId}>
                        <td className="py-2.5 pr-3 font-medium">
                          {sub.subjectName} <span className="text-xs text-[#64748B]">({sub.subjectCode})</span>
                        </td>
                        <td className="py-2.5 pr-3">
                          {sub.attended} / {sub.conducted}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold">
                          {sub.recovery?.currentPercentage !== null && sub.recovery?.currentPercentage !== undefined
                            ? `${sub.recovery.currentPercentage}%`
                            : 'N/A'}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge
                            status={
                              sub.recovery?.currentPercentage === null || sub.recovery?.currentPercentage === undefined
                                ? 'PENDING'
                                : sub.recovery.currentPercentage >= (sub.requiredPercentage ?? 75)
                                ? 'APPROVED'
                                : 'HIGH'
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="card-surface p-5">
            <h3 className="text-sm font-semibold mb-3">Approved Period-Wise Records</h3>
            {myRecordsLoading ? (
              <p className="text-sm text-[#64748B]">Loading approved attendance...</p>
            ) : user?.role === 'PARENT' && !myRecordsRes?.student ? (
              <p className="text-sm text-[#64748B]">
                No student is linked to your account. Please contact the administrator.
              </p>
            ) : records.length === 0 ? (
              <p className="text-sm text-[#64748B]">No approved attendance records available yet.</p>
            ) : (
              <div className="space-y-2.5">
                {records.map((r: any) => (
                  <div
                    key={r._id}
                    className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {r.subjectId?.name} ({r.subjectId?.code})
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {r.dateString} • Period {r.periodNumber} • Faculty: {r.facultyId?.fullName || '-'} • Verified by: {r.approvedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={r.status} />
                      <StatusBadge status="APPROVED" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Attendance Management</h1>
            <p className="text-sm text-[#64748B]">
              Faculty marks and submits attendance, HOD verifies department submissions, and Admin monitors verification status.
            </p>
          </div>
          {canMark && (
            <button
              onClick={() => setStartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
            >
              <Play className="w-4 h-4" /> Start Attendance Session
            </button>
          )}
        </div>

        {activeSession && (
          <div className="card-surface p-5 space-y-4 border-l-4 border-l-[#2563EB]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">
                  Active Session • Period {activeSession.periodNumber} ({activeSession.method})
                </h2>
                <p className="text-xs text-[#64748B]">
                  Date: {activeSession.dateString} • {students.length} Eligible Students
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                >
                  <CheckCheck className="w-4 h-4" /> Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => submitMarks.mutate(false)}
                  disabled={submitMarks.isPending}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {activeSession.status === 'CORRECTION_REQUIRED' || activeSession.status === 'REJECTED'
                    ? 'Resubmit to HOD'
                    : 'Submit to HOD for Verification'}
                </button>
              </div>
            </div>

            {activeSession.rejectionReason && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  <strong>HOD Feedback:</strong> {activeSession.rejectionReason}
                </span>
              </div>
            )}

            <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800 max-h-96 overflow-y-auto">
              {students.map((s) => (
                <div key={s._id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-mono text-xs text-[#64748B] mr-2">{s.registerNumber}</span>
                    <span className="font-medium">{s.fullName}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {['PRESENT', 'ABSENT', 'LATE', 'ON_DUTY'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setMarks({ ...marks, [s._id]: st })}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border ${
                          marks[s._id] === st
                            ? st === 'PRESENT'
                              ? 'bg-[#16A34A] text-white border-[#16A34A]'
                              : st === 'ABSENT'
                              ? 'bg-[#DC2626] text-white border-[#DC2626]'
                              : 'bg-[#F59E0B] text-white border-[#F59E0B]'
                            : 'border-[#E2E8F0] text-[#64748B]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {canMark && (
          <div className="flex gap-2">
            <button
              onClick={() => setTab('sessions')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
                tab === 'sessions' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              Attendance Sessions
            </button>
            <button
              onClick={() => setTab('corrections')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
                tab === 'corrections' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              Post-Approval Corrections
            </button>
          </div>
        )}

        {tab === 'corrections' ? (
          <div className="card-surface p-5">
            <h3 className="text-sm font-semibold mb-3">Attendance Correction Requests</h3>
            {(correctionsRes || []).length === 0 ? (
              <p className="text-sm text-[#64748B]">No correction requests found.</p>
            ) : (
              <div className="space-y-2.5">
                {correctionsRes.map((c: any) => (
                  <div key={c._id} className="p-3 rounded-lg border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-semibold">
                        {c.studentId?.fullName} ({c.studentId?.registerNumber})
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {c.originalStatus} → {c.requestedStatus} • Reason: {c.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      {c.status === 'PENDING' && isHod && (
                        <>
                          <button
                            onClick={() => reviewCorrection.mutate({ id: c._id, action: 'APPROVED' })}
                            className="px-2.5 py-1 rounded bg-[#16A34A] text-white text-xs"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => reviewCorrection.mutate({ id: c._id, action: 'REJECTED' })}
                            className="px-2.5 py-1 rounded bg-[#DC2626] text-white text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="card-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Attendance Sessions &amp; Verification Status</h3>
              <div className="flex flex-wrap gap-2">
                {isReviewer && (
                  <select
                    aria-label="Filter by Faculty"
                    value={filters.facultyId}
                    onChange={(e) => setFilters({ ...filters, facultyId: e.target.value })}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-900"
                  >
                    <option value="">All Faculty</option>
                    {(facultyList || []).map((f: any) => (
                      <option key={f._id} value={f._id}>
                        {f.fullName}
                      </option>
                    ))}
                  </select>
                )}
                <select
                  aria-label="Filter by Class"
                  value={filters.sectionId}
                  onChange={(e) => setFilters({ ...filters, sectionId: e.target.value })}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-900"
                >
                  <option value="">All Classes</option>
                  {(sections || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.departmentId?.code} Section {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by Subject"
                  value={filters.subjectId}
                  onChange={(e) => setFilters({ ...filters, subjectId: e.target.value })}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-900"
                >
                  <option value="">All Subjects</option>
                  {(subjects || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.name} [{s.code}]
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="Filter by Date"
                  value={filters.dateString}
                  onChange={(e) => setFilters({ ...filters, dateString: e.target.value })}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-900"
                />
                <select
                  aria-label="Filter by Status"
                  value={filters.status}
                  onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-[#E2E8F0] bg-white dark:bg-slate-900"
                >
                  <option value="">All Statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="SUBMITTED">Pending HOD Verification</option>
                  <option value="CORRECTION_REQUIRED">Correction Required</option>
                  <option value="FINALIZED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>

            {(sessionsRes || []).length === 0 ? (
              <p className="text-sm text-[#64748B]">No attendance sessions found yet.</p>
            ) : (
              <div className="space-y-2.5">
                {(sessionsRes || []).map((s: any) => (
                  <div
                    key={s._id}
                    className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {s.subjectId?.name} ({s.subjectId?.code}) • Sec {s.sectionId?.name}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {s.dateString} • Period {s.periodNumber} • Faculty: {s.facultyId?.fullName || '-'} • Present:{' '}
                        {s.presentCount} / Absent: {s.absentCount}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {s.submittedBy?.fullName ? `Submitted by: ${s.submittedBy.fullName}` : ''}
                        {(s.hodId?.fullName || s.finalizedBy?.fullName) &&
                          ` • Verified by: ${s.hodId?.fullName || s.finalizedBy?.fullName}`}
                      </p>
                      {s.rejectionReason && (
                        <p className="text-xs text-[#DC2626] mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> HOD Reason: {s.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(s.status)}`}>
                        {getSessionStatusLabel(s.status)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReviewSessionId(s._id);
                          setVerifyAction(null);
                          setVerifyReason('');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-slate-50"
                      >
                        <Eye className="w-3.5 h-3.5" /> {isHod && s.status === 'SUBMITTED' ? 'Verify' : 'Details'}
                      </button>
                      {(s.status === 'DRAFT' || s.status === 'CORRECTION_REQUIRED' || s.status === 'REJECTED') &&
                        (isFacultyRole || isHod) && (
                          <button
                            type="button"
                            onClick={() => openSessionForCorrection(s._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            {s.status === 'DRAFT' ? 'Continue' : 'Correct & Resubmit'}
                          </button>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* HOD Verification & Session Details Modal */}
        <Modal
          open={Boolean(reviewSessionId)}
          onClose={() => {
            setReviewSessionId(null);
            setVerifyAction(null);
            setVerifyReason('');
          }}
          title={
            isHod && reviewDetails?.session?.status === 'SUBMITTED'
              ? 'Verify Submitted Attendance (HOD)'
              : 'Attendance Session Details & History'
          }
          maxWidth="max-w-2xl"
        >
          {reviewLoading ? (
            <p className="text-sm text-[#64748B]">Loading session details...</p>
          ) : reviewDetails ? (
            <div className="space-y-4">
              <div className="text-xs text-[#64748B] space-y-1">
                <p>
                  <span className="font-semibold text-[#0F172A]">Subject:</span> {reviewDetails.session?.subjectId?.name} (
                  {reviewDetails.session?.subjectId?.code}) • Sec {reviewDetails.session?.sectionId?.name}
                </p>
                <p>
                  <span className="font-semibold text-[#0F172A]">Date &amp; Period:</span>{' '}
                  {reviewDetails.session?.dateString} • Period {reviewDetails.session?.periodNumber}
                </p>
                <p>
                  <span className="font-semibold text-[#0F172A]">Submitted By:</span>{' '}
                  {reviewDetails.session?.submittedBy?.fullName || reviewDetails.session?.facultyId?.fullName}
                </p>
                {reviewDetails.session?.rejectionReason && (
                  <p className="text-[#DC2626]">
                    <span className="font-semibold">HOD Reason:</span> {reviewDetails.session.rejectionReason}
                  </p>
                )}
              </div>

              <div className="divide-y divide-[#E2E8F0] max-h-60 overflow-y-auto border border-[#E2E8F0] rounded-lg px-3">
                {(reviewDetails.records || []).map((rec: any) => {
                  const stu = (reviewDetails.students || []).find((st: any) => st._id === rec.studentId);
                  return (
                    <div key={rec._id} className="py-2 flex items-center justify-between text-sm">
                      <span>
                        <span className="font-mono text-xs text-[#64748B] mr-2">{stu?.registerNumber || ''}</span>
                        {stu?.fullName || rec.studentId}
                      </span>
                      <StatusBadge status={rec.status} />
                    </div>
                  );
                })}
              </div>

              {(reviewDetails.session?.verificationHistory || []).length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1">
                    <History className="w-3.5 h-3.5" /> Verification &amp; Audit History
                  </p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {reviewDetails.session.verificationHistory.map((h: any, idx: number) => (
                      <div key={idx} className="text-xs text-[#64748B] flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded">
                        <span>
                          <strong>{h.action}</strong> by {h.actorName || h.role}
                          {h.remarks ? ` — ${h.remarks}` : ''}
                        </span>
                        <span className="shrink-0">{new Date(h.timestamp).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {verifyAction && (
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 space-y-2">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    {verifyAction === 'REJECTED' ? 'Rejection Reason *' : 'Required Corrections *'}
                  </label>
                  <textarea
                    rows={2}
                    value={verifyReason}
                    onChange={(e) => setVerifyReason(e.target.value)}
                    placeholder="Enter reason or correction instructions for the faculty..."
                    className="w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyAction(null);
                        setVerifyReason('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-medium bg-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!verifyReason.trim() || verifySession.isPending}
                      onClick={() =>
                        reviewSessionId &&
                        verifySession.mutate({
                          sessionId: reviewSessionId,
                          action: verifyAction,
                          rejectionReason: verifyReason.trim(),
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Submit Decision
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setReviewSessionId(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
                >
                  Close
                </button>
                {isHod && reviewDetails.session?.status === 'SUBMITTED' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyAction('CORRECTION_REQUIRED');
                        setVerifyReason('');
                      }}
                      className="px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold"
                    >
                      Request Correction
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyAction('REJECTED');
                        setVerifyReason('');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                    <button
                      type="button"
                      disabled={verifySession.isPending}
                      onClick={() =>
                        reviewSessionId &&
                        verifySession.mutate({ sessionId: reviewSessionId, action: 'APPROVED' })
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {verifySession.isPending ? 'Approving...' : 'Approve Attendance'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </Modal>

        <Modal open={startOpen} onClose={() => setStartOpen(false)} title="Start Attendance Session">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sec =
                (assignedSections || []).find((s: any) => s._id === form.sectionId) ||
                (sections || []).find((s: any) => s._id === form.sectionId);
              startSession.mutate({
                ...form,
                institutionId: sec?.institutionId?._id || sec?.institutionId || user?.institutionId || undefined,
                departmentId: sec?.departmentId?._id || sec?.departmentId,
                semesterId: sec?.semesterId?._id || sec?.semesterId,
                academicYearId: years?.[0]?._id,
              });
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-semibold mb-1">Section *</label>
              <select
                required
                value={form.sectionId || ''}
                onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              >
                <option value="">Select Section *</option>
                {(assignedSections || []).map((s: any, idx: number) => (
                  <option key={s._id || idx} value={s._id}>
                    {s.departmentId?.code} - Sec {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subject *</label>
              <select
                required
                value={form.subjectId || ''}
                onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              >
                <option value="">Select Subject *</option>
                {(assignedSubjects || []).map((s: any, idx: number) => (
                  <option key={s._id || idx} value={s._id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
            {isReviewer && (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Faculty (Optional — auto-resolved if assigned)
                </label>
                <select
                  value={form.facultyId || ''}
                  onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                >
                  <option value="">Auto-resolve assigned faculty</option>
                  {(facultyList || []).map((f: any) => (
                    <option key={f._id} value={f._id}>
                      {f.fullName} ({f.employeeId})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="grid grid-cols-3 gap-3">
              <input
                type="date"
                required
                value={form.date || ''}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              />
              {(periods || []).filter((p: any) => !p.isBreak).length > 0 ? (
                <select
                  value={form.periodNumber}
                  onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })}
                  className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                >
                  {(periods || [])
                    .filter((p: any) => !p.isBreak)
                    .map((p: any) => (
                      <option key={p._id} value={p.periodNumber}>
                        {p.name} ({p.startTime})
                      </option>
                    ))}
                </select>
              ) : (
                <input
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={form.periodNumber}
                  onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })}
                  className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  placeholder="Period #"
                />
              )}
              <select
                value={form.method}
                onChange={(e) => setForm({ ...form, method: e.target.value })}
                className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              >
                <option value="MANUAL">Manual</option>
                <option value="STUDENT_ID">Student ID</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={startSession.isPending}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm"
            >
              {startSession.isPending ? 'Starting...' : 'Start Session'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
