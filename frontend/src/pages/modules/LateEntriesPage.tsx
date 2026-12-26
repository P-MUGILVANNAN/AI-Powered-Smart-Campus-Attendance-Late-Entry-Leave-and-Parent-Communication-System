import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Loader2, Plus, UserCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const REASONS = [
  'Transport delay',
  'Traffic',
  'Health issue',
  'Personal reason',
  'Family emergency',
  'College bus delay',
  'Other',
];

export function LateEntriesPage() {
  const user = useAuthStore((s) => s.user);
  const canRecord = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'SECURITY'].includes(user?.role || '');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [form, setForm] = useState({ studentId: '', registerNumber: '', reason: 'Traffic', remarks: '' });
  const [formError, setFormError] = useState('');

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['late-entries', page],
    queryFn: async () => (await api.get(`/late-entries?page=${page}&limit=10`)).data,
  });

  const { data: students } = useQuery({
    queryKey: ['students-gate-dd'],
    queryFn: async () => (await api.get('/students?limit=200')).data.data,
    enabled: canRecord,
  });

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students || [];
    return (students || []).filter(
      (s: any) =>
        s.fullName?.toLowerCase().includes(q) ||
        s.registerNumber?.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const matchedStudent = useMemo(() => {
    if (form.studentId) {
      return (students || []).find((s: any) => s._id === form.studentId) || null;
    }
    const reg = form.registerNumber.trim().toLowerCase();
    if (!reg) return null;
    return (students || []).find((s: any) => s.registerNumber?.toLowerCase() === reg) || null;
  }, [students, form.studentId, form.registerNumber]);

  const recordEntry = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/gate-entries', payload),
    onSuccess: (res) => {
      addToast('success', res.data.message || 'Gate entry recorded');
      setModalOpen(false);
      setForm({ studentId: '', registerNumber: '', reason: 'Traffic', remarks: '' });
      setStudentSearch('');
      setFormError('');
      qc.invalidateQueries({ queryKey: ['late-entries'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to record entry';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const ackMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/late-entries/${id}/acknowledge`),
    onSuccess: () => {
      addToast('success', 'Late entry acknowledged');
      qc.invalidateQueries({ queryKey: ['late-entries'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const trimmedReg = form.registerNumber.trim();
    if (!form.studentId && !trimmedReg) {
      setFormError('Please select a student or enter a register number.');
      return;
    }

    recordEntry.mutate({
      studentId: matchedStudent?._id || form.studentId || undefined,
      registerNumber: (matchedStudent?.registerNumber || trimmedReg).toUpperCase(),
      institutionId:
        matchedStudent?.institutionId?._id ||
        matchedStudent?.institutionId ||
        user?.institutionId ||
        undefined,
      reason: form.reason,
      remarks: form.remarks.trim() || undefined,
    });
  };

  const columns: Column<any>[] = [
    { key: 'dateString', header: 'Date' },
    { key: 'registerNumber', header: 'Register No', render: (r) => <span className="font-mono text-xs font-semibold">{r.registerNumber}</span> },
    { key: 'student', header: 'Student', sortValue: (r) => r.studentId?.fullName || '', render: (r) => r.studentId?.fullName || '-' },
    { key: 'lateDurationMinutes', header: 'Delay', render: (r) => <span className="font-semibold text-[#DC2626]">{r.lateDurationMinutes} mins</span> },
    { key: 'reason', header: 'Reason' },
    { key: 'escalationLevel', header: 'Escalation', render: (r) => <StatusBadge status={r.escalationLevel} /> },
    {
      key: 'ack',
      header: 'Parent Ack',
      render: (r) =>
        r.parentAcknowledged ? (
          <StatusBadge status="APPROVED" />
        ) : user?.role === 'PARENT' ? (
          <button
            type="button"
            onClick={() => ackMutation.mutate(r._id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#2563EB] text-white text-xs"
          >
            <Check className="w-3 h-3" /> Acknowledge
          </button>
        ) : (
          <StatusBadge status="PENDING" />
        ),
    },
  ];

  const rows = useMemo(() => {
    const list = data?.data || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r: any) =>
        r.registerNumber?.toLowerCase().includes(q) ||
        r.studentId?.fullName?.toLowerCase().includes(q)
    );
  }, [data, search]);

  const inputClass =
    'w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Gate &amp; Late Entry Management</h1>
            <p className="text-sm text-[#64748B]">Track campus arrivals, grace period violations, and parent acknowledgements.</p>
          </div>
          {canRecord && (
            <button
              type="button"
              onClick={() => {
                setFormError('');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Record Campus Entry
            </button>
          )}
        </div>

        <DataTable
          data={rows}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search entry history by name or register no..."
          onSearchChange={setSearch}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        <Modal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setFormError('');
          }}
          title="Record Student Gate Entry"
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">Search &amp; Select Student</label>
              <input
                type="text"
                placeholder="Filter students by name or register number..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                className={`${inputClass} mb-2`}
              />
              <select
                value={form.studentId}
                onChange={(e) => {
                  const sid = e.target.value;
                  const stu = (students || []).find((s: any) => s._id === sid);
                  setForm({
                    ...form,
                    studentId: sid,
                    registerNumber: stu ? stu.registerNumber : form.registerNumber,
                  });
                }}
                className={inputClass}
              >
                <option value="">Select student from directory (optional)</option>
                {filteredStudents.map((s: any) => (
                  <option key={s._id} value={s._id}>
                    {s.fullName} ({s.registerNumber}) — {s.departmentId?.code || '-'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Student Register Number <span className="text-[#DC2626]">*</span>
              </label>
              <input
                required
                placeholder="e.g. 2026CSE001"
                value={form.registerNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    studentId: '',
                    registerNumber: e.target.value.toUpperCase(),
                  })
                }
                className={`${inputClass} uppercase font-mono`}
              />
            </div>

            {matchedStudent && (
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#0F172A] flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                <div>
                  <p className="font-semibold">{matchedStudent.fullName}</p>
                  <p className="text-[#475569]">
                    {matchedStudent.registerNumber} • {matchedStudent.departmentId?.name || matchedStudent.departmentId?.code || '-'}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1.5">Late Reason (if applicable)</label>
              <select
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className={inputClass}
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Remarks</label>
              <input
                placeholder="Optional gate remarks"
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className={inputClass}
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setFormError('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recordEntry.isPending}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {recordEntry.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clock className="w-4 h-4" />}
                {recordEntry.isPending ? 'Recording...' : 'Record Entry'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
