import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Plus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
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
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ registerNumber: '', reason: 'Traffic', remarks: '' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['late-entries', page],
    queryFn: async () => (await api.get(`/late-entries?page=${page}&limit=10`)).data,
  });

  const recordEntry = useMutation({
    mutationFn: async (payload: typeof form) => api.post('/gate-entries', payload),
    onSuccess: (res) => {
      addToast('success', res.data.message);
      setModalOpen(false);
      setForm({ registerNumber: '', reason: 'Traffic', remarks: '' });
      qc.invalidateQueries({ queryKey: ['late-entries'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to record entry'),
  });

  const ackMutation = useMutation({
    mutationFn: async (id: string) => api.patch(`/late-entries/${id}/acknowledge`),
    onSuccess: () => {
      addToast('success', 'Late entry acknowledged');
      qc.invalidateQueries({ queryKey: ['late-entries'] });
    },
  });

  const columns = [
    { key: 'dateString', header: 'Date' },
    { key: 'registerNumber', header: 'Register No', render: (r: any) => <span className="font-mono text-xs">{r.registerNumber}</span> },
    { key: 'student', header: 'Student', render: (r: any) => r.studentId?.fullName || '-' },
    { key: 'lateDurationMinutes', header: 'Delay', render: (r: any) => <span className="font-semibold text-[#DC2626]">{r.lateDurationMinutes} mins</span> },
    { key: 'reason', header: 'Reason' },
    { key: 'escalationLevel', header: 'Escalation', render: (r: any) => <StatusBadge status={r.escalationLevel} /> },
    {
      key: 'ack',
      header: 'Parent Ack',
      render: (r: any) =>
        r.parentAcknowledged ? (
          <StatusBadge status="APPROVED" />
        ) : user?.role === 'PARENT' ? (
          <button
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

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Gate & Late Entry Management</h1>
            <p className="text-sm text-[#64748B]">Track campus arrivals, grace period violations, and parent acknowledgements.</p>
          </div>
          {canRecord && (
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Record Campus Entry
            </button>
          )}
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Student Gate Entry">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              recordEntry.mutate(form);
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Student Register Number *</label>
              <input
                required
                placeholder="e.g. 2026CSE001"
                value={form.registerNumber}
                onChange={(e) => setForm({ ...form, registerNumber: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Late Reason (if applicable)</label>
              <select
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
              />
            </div>
            <button
              type="submit"
              disabled={recordEntry.isPending}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Clock className="w-4 h-4" />
              {recordEntry.isPending ? 'Recording...' : 'Record Entry'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
