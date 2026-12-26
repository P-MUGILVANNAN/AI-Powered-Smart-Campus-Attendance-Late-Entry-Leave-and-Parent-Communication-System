import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Eye, Play, Send } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

function getSessionStatusLabel(status: string): string {
  if (status === 'SUBMITTED') return 'Pending Approval';
  if (status === 'FINALIZED') return 'Approved';
  return status;
}

export function AttendancePage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'COLLEGE_ADMIN';
  const isReviewer = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '');
  const isFacultyRole = ['FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const canMark = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const isStudentOrParent = ['STUDENT', 'PARENT'].includes(user?.role || '');

  const [tab, setTab] = useState<'sessions' | 'corrections'>('sessions');
  const [startOpen, setStartOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [reviewSessionId, setReviewSessionId] = useState<string | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [form, setForm] = useState<Record<string, any>>({
    method: 'MANUAL',
    periodNumber: 1,
    date: new Date().toISOString().slice(0, 10),
  });

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: sessionsRes } = useQuery({
    queryKey: ['attendance-sessions', user?.role],
    queryFn: async () => (await api.get('/attendance/sessions?limit=30')).data.data,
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

  const assignedSections = isFacultyRole && myAssignments?.subjects?.length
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

  const assignedSubjects = isFacultyRole && myAssignments?.subjects?.length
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
        finalize ? 'Attendance approved and finalized!' : 'Attendance submitted for Admin approval!'
      );
      setActiveSession(null);
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Submit failed'),
  });

  const approveSession = useMutation({
    mutationFn: async (sessionId: string) => api.post(`/attendance/sessions/${sessionId}/finalize`),
    onSuccess: () => {
      addToast('success', 'Attendance approved and published to students and parents');
      setReviewSessionId(null);
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Approval failed'),
  });

  if (isStudentOrParent) {
    const summary = myRecordsRes?.summary?.overall || {};
    const records = myRecordsRes?.records || [];
    const children = myRecordsRes?.children || [];

    return (
      <DashboardLayout>
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Approved Attendance</h1>
              <p className="text-sm text-[#64748B]">
                View your verified and admin-approved attendance records.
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
                        {r.dateString} • Period {r.periodNumber} • Faculty: {r.facultyId?.fullName || '-'} • Approved by: {r.approvedBy}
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
            <p className="text-sm text-[#64748B]">Start manual attendance sessions, submit marks, and approve submissions.</p>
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
                <h2 className="text-base font-bold">Active Session • Period {activeSession.periodNumber} ({activeSession.method})</h2>
                <p className="text-xs text-[#64748B]">Date: {activeSession.dateString} • {students.length} Eligible Students</p>
              </div>
              <div className="flex gap-2">
                {isReviewer ? (
                  <>
                    <button
                      onClick={() => submitMarks.mutate(false)}
                      className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
                    >
                      Save as Pending
                    </button>
                    <button
                      onClick={() => submitMarks.mutate(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve &amp; Finalize
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => submitMarks.mutate(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    <Send className="w-4 h-4" /> Submit Attendance for Approval
                  </button>
                )}
              </div>
            </div>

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
            <button onClick={() => setTab('sessions')} className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'sessions' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
              Attendance Sessions
            </button>
            <button onClick={() => setTab('corrections')} className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'corrections' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
              Attendance Corrections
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
                      <p className="font-semibold">{c.studentId?.fullName} ({c.studentId?.registerNumber})</p>
                      <p className="text-xs text-[#64748B]">
                        {c.originalStatus} → {c.requestedStatus} • Reason: {c.reason}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.status} />
                      {c.status === 'PENDING' && isReviewer && (
                        <>
                          <button onClick={() => reviewCorrection.mutate({ id: c._id, action: 'APPROVED' })} className="px-2.5 py-1 rounded bg-[#16A34A] text-white text-xs">Approve</button>
                          <button onClick={() => reviewCorrection.mutate({ id: c._id, action: 'REJECTED' })} className="px-2.5 py-1 rounded bg-[#DC2626] text-white text-xs">Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="card-surface p-5">
            <h3 className="text-sm font-semibold mb-3">Recent Attendance Sessions</h3>
            {(sessionsRes || []).length === 0 ? (
              <p className="text-sm text-[#64748B]">No attendance sessions found yet.</p>
            ) : (
              <div className="space-y-2.5">
                {(sessionsRes || []).map((s: any) => (
                  <div key={s._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-semibold">
                        {s.subjectId?.name} ({s.subjectId?.code}) • Sec {s.sectionId?.name}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {s.dateString} • Period {s.periodNumber} • Faculty: {s.facultyId?.fullName || '-'} • Present: {s.presentCount} / Absent: {s.absentCount}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {s.submittedBy?.fullName ? `Submitted by: ${s.submittedBy.fullName}` : ''}
                        {s.finalizedBy?.fullName ? ` • Approved by: ${s.finalizedBy.fullName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          s.status === 'FINALIZED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'SUBMITTED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {getSessionStatusLabel(s.status)}
                      </span>
                      {isReviewer && s.status === 'SUBMITTED' && (
                        <button
                          type="button"
                          onClick={() => setReviewSessionId(s._id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <Eye className="w-3.5 h-3.5" /> Review &amp; Approve
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Review & Approve Submitted Attendance Modal */}
        <Modal
          open={Boolean(reviewSessionId)}
          onClose={() => setReviewSessionId(null)}
          title="Review & Approve Attendance"
          maxWidth="max-w-xl"
        >
          {reviewLoading ? (
            <p className="text-sm text-[#64748B]">Loading session details...</p>
          ) : reviewDetails ? (
            <div className="space-y-4">
              <div className="text-xs text-[#64748B] space-y-1">
                <p>
                  <span className="font-semibold text-[#0F172A]">Subject:</span> {reviewDetails.session?.subjectId?.name} ({reviewDetails.session?.subjectId?.code}) • Sec {reviewDetails.session?.sectionId?.name}
                </p>
                <p>
                  <span className="font-semibold text-[#0F172A]">Date &amp; Period:</span> {reviewDetails.session?.dateString} • Period {reviewDetails.session?.periodNumber}
                </p>
                <p>
                  <span className="font-semibold text-[#0F172A]">Submitted By:</span> {reviewDetails.session?.submittedBy?.fullName || reviewDetails.session?.facultyId?.fullName}
                </p>
              </div>
              <div className="divide-y divide-[#E2E8F0] max-h-64 overflow-y-auto">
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
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setReviewSessionId(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={approveSession.isPending}
                  onClick={() => reviewSessionId && approveSession.mutate(reviewSessionId)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {approveSession.isPending ? 'Approving...' : 'Approve Attendance'}
                </button>
              </div>
            </div>
          ) : null}
        </Modal>

        <Modal open={startOpen} onClose={() => setStartOpen(false)} title="Start Attendance Session">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sec = (assignedSections || []).find((s: any) => s._id === form.sectionId) ||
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
              <select required value={form.sectionId || ''} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="">Select Section *</option>
                {(assignedSections || []).map((s: any, idx: number) => <option key={s._id || idx} value={s._id}>{s.departmentId?.code} - Sec {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subject *</label>
              <select required value={form.subjectId || ''} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="">Select Subject *</option>
                {(assignedSubjects || []).map((s: any, idx: number) => <option key={s._id || idx} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            {isReviewer && (
              <div>
                <label className="block text-xs font-semibold mb-1">Faculty (Optional — auto-resolved if assigned)</label>
                <select value={form.facultyId || ''} onChange={(e) => setForm({ ...form, facultyId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                  <option value="">Auto-resolve assigned faculty</option>
                  {(facultyList || []).map((f: any) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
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
              <input type="number" min={1} max={10} required value={form.periodNumber} onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" placeholder="Period #" />
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="MANUAL">Manual</option>
                <option value="STUDENT_ID">Student ID</option>
              </select>
            </div>
            <button type="submit" disabled={startSession.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {startSession.isPending ? 'Starting...' : 'Start Session'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
