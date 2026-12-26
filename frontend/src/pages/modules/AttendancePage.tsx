import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Play, QrCode, RefreshCw } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

export function AttendancePage() {
  const user = useAuthStore((s) => s.user);
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'COLLEGE_ADMIN';
  const canMark = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR'].includes(user?.role || '');
  const [tab, setTab] = useState<'sessions' | 'corrections'>('sessions');
  const [startOpen, setStartOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [qrInfo, setQrInfo] = useState<any>(null);
  const [form, setForm] = useState<Record<string, any>>({ method: 'MANUAL', periodNumber: 1 });

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: sessionsRes } = useQuery({
    queryKey: ['attendance-sessions'],
    queryFn: async () => (await api.get('/attendance/sessions?limit=20')).data.data,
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

  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data, enabled: canMark });
  const { data: subjects } = useQuery({ queryKey: ['subs-dd'], queryFn: async () => (await api.get('/subjects?limit=100')).data.data, enabled: canMark });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=20')).data.data, enabled: canMark });
  const { data: facultyList } = useQuery({ queryKey: ['fac-dd'], queryFn: async () => (await api.get('/faculty?limit=100')).data.data, enabled: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '') });

  const startSession = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/attendance/sessions', payload),
    onSuccess: (res) => {
      const { session, eligibleStudents, qrData } = res.data.data;
      setActiveSession(session);
      setStudents(eligibleStudents || []);
      const initial: Record<string, string> = {};
      (eligibleStudents || []).forEach((s: any) => (initial[s._id] = 'PRESENT'));
      setMarks(initial);
      setQrInfo(qrData);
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
      addToast('success', finalize ? 'Attendance finalized!' : 'Draft saved!');
      setActiveSession(null);
      setQrInfo(null);
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Submit failed'),
  });

  const rotateQr = async () => {
    if (!activeSession) return;
    try {
      const res = await api.post(`/qr-attendance/rotate/${activeSession._id}`);
      setQrInfo(res.data.data);
      addToast('info', 'QR code rotated');
    } catch {
      addToast('error', 'Failed to rotate QR');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Attendance Management</h1>
            <p className="text-sm text-[#64748B]">Start manual or dynamic QR attendance sessions and review submissions.</p>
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
                <button
                  onClick={() => submitMarks.mutate(false)}
                  className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
                >
                  Save Draft
                </button>
                <button
                  onClick={() => submitMarks.mutate(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Finalize Attendance
                </button>
              </div>
            </div>

            {qrInfo && !isAdmin && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 flex flex-wrap items-center gap-6">
                <img src={qrInfo.qrDataUrl} alt="Attendance QR" className="w-40 h-40 rounded-lg border bg-white p-2" />
                <div className="space-y-2">
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-[#2563EB]" /> Dynamic QR Token Active
                  </p>
                  <p className="text-xs text-[#64748B]">Expires at: {new Date(qrInfo.expiresAt).toLocaleTimeString()}</p>
                  <button
                    onClick={rotateQr}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4F46E5] text-white text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Rotate QR Now
                  </button>
                </div>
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
                      {c.status === 'PENDING' && ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '') && (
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
          <div className="space-y-2.5">
            {(sessionsRes || []).map((s: any) => (
              <div key={s._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <p className="font-semibold">
                    {s.subjectId?.name} ({s.subjectId?.code}) • Sec {s.sectionId?.name}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {s.dateString} • Period {s.periodNumber} • Method: {s.method} • Present: {s.presentCount} / Absent: {s.absentCount}
                  </p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </div>
        )}

        <Modal open={startOpen} onClose={() => setStartOpen(false)} title="Start Attendance Session">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sec = (sections || []).find((s: any) => s._id === form.sectionId);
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
                {(sections || []).map((s: any) => <option key={s._id} value={s._id}>{s.departmentId?.code} - Sec {s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subject *</label>
              <select required value={form.subjectId || ''} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="">Select Subject *</option>
                {(subjects || []).map((s: any) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            {['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '') && (
              <div>
                <label className="block text-xs font-semibold mb-1">Faculty (Optional — auto-resolved if assigned)</label>
                <select value={form.facultyId || ''} onChange={(e) => setForm({ ...form, facultyId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                  <option value="">Auto-resolve assigned faculty</option>
                  {(facultyList || []).map((f: any) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
                </select>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <input type="number" min={1} max={10} required value={form.periodNumber} onChange={(e) => setForm({ ...form, periodNumber: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" placeholder="Period #" />
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="MANUAL">Manual</option>
                {!isAdmin && <option value="QR">Dynamic QR</option>}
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
