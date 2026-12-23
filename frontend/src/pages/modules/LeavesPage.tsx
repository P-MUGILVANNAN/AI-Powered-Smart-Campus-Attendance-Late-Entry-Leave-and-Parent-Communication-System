import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

export function LeavesPage() {
  const user = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);
  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ durationType: 'FULL_DAY' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['leaves', page],
    queryFn: async () => (await api.get(`/leaves?page=${page}&limit=10`)).data,
  });

  const { data: leaveTypes } = useQuery({
    queryKey: ['leave-types'],
    queryFn: async () => (await api.get('/leave-types')).data.data,
  });

  const applyLeave = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/leaves', payload),
    onSuccess: () => {
      addToast('success', 'Leave application submitted');
      setApplyOpen(false);
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Leave application failed'),
  });

  const reviewLeave = useMutation({
    mutationFn: async ({ id, action, remarks }: { id: string; action: string; remarks?: string }) =>
      api.patch(`/leaves/${id}/review`, { action, remarks }),
    onSuccess: () => {
      addToast('success', 'Leave decision recorded');
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Action failed'),
  });

  const parentConfirm = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: string }) =>
      api.patch(`/leaves/${id}/parent-confirm`, { action }),
    onSuccess: () => {
      addToast('success', 'Parent confirmation updated');
      qc.invalidateQueries({ queryKey: ['leaves'] });
    },
  });

  const columns = [
    { key: 'student', header: 'Student', render: (r: any) => r.studentId?.fullName || '-' },
    { key: 'leaveTypeName', header: 'Leave Type' },
    { key: 'dates', header: 'Dates', render: (r: any) => `${new Date(r.fromDate).toLocaleDateString()} - ${new Date(r.toDate).toLocaleDateString()}` },
    { key: 'totalDays', header: 'Days' },
    { key: 'reason', header: 'Reason', render: (r: any) => <span className="line-clamp-1 max-w-xs">{r.reason}</span> },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: any) => (
        <div className="flex items-center gap-1.5">
          {user?.role === 'PARENT' && r.status === 'PENDING_PARENT' && (
            <button
              onClick={() => parentConfirm.mutate({ id: r._id, action: 'CONFIRM' })}
              className="px-2 py-1 rounded bg-[#2563EB] text-white text-xs"
            >
              Confirm
            </button>
          )}
          {['CLASS_ADVISOR', 'HOD', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role || '') &&
            ['PENDING_ADVISOR', 'PENDING_HOD'].includes(r.status) && (
              <>
                <button
                  onClick={() => reviewLeave.mutate({ id: r._id, action: 'APPROVED' })}
                  className="p-1.5 rounded bg-emerald-50 text-[#16A34A] hover:bg-emerald-100"
                  title="Approve"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const reason = window.prompt('Enter rejection reason:');
                    if (reason) reviewLeave.mutate({ id: r._id, action: 'REJECTED', remarks: reason });
                  }}
                  className="p-1.5 rounded bg-red-50 text-[#DC2626] hover:bg-red-100"
                  title="Reject"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Leave Management</h1>
            <p className="text-sm text-[#64748B]">Apply for leave, track multi-stage approvals, and review requests.</p>
          </div>
          {user?.role === 'STUDENT' && (
            <button
              onClick={() => setApplyOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Apply for Leave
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

        <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title="Apply for Leave">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyLeave.mutate(form);
            }}
            className="space-y-3"
          >
            <select required value={form.leaveTypeId || ''} onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Leave Type *</option>
              {(leaveTypes || []).map((t: any) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1">From Date *</label>
                <input type="date" required value={form.fromDate || ''} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
              </div>
              <div>
                <label className="block text-xs mb-1">To Date *</label>
                <input type="date" required value={form.toDate || ''} onChange={(e) => setForm({ ...form, toDate: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
              </div>
            </div>
            <textarea required rows={3} placeholder="Reason *" value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <button type="submit" disabled={applyLeave.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {applyLeave.isPending ? 'Submitting...' : 'Submit Leave Application'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
