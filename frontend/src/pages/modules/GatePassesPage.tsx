import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Plus, QrCode, ShieldCheck, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

export function GatePassesPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'passes' | 'early_exits'>('passes');
  const [page, setPage] = useState(1);
  const [reqOpen, setReqOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [passCodeInput, setPassCodeInput] = useState('');
  const [form, setForm] = useState({ requestedExitTime: '14:00', expectedReturnTime: '16:30', reason: '' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['gate-passes', page],
    queryFn: async () => (await api.get(`/gate-passes?page=${page}&limit=10`)).data,
    enabled: tab === 'passes',
  });

  const { data: earlyExitsData, isLoading: earlyLoading } = useQuery({
    queryKey: ['early-exits', page],
    queryFn: async () => (await api.get(`/early-exits?page=${page}&limit=10`)).data,
    enabled: tab === 'early_exits',
  });

  const recordReturn = useMutation({
    mutationFn: async (id: string) => api.post(`/gate-passes/${id}/return`),
    onSuccess: () => {
      addToast('success', 'Student return recorded and pass closed');
      qc.invalidateQueries({ queryKey: ['gate-passes'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Return failed'),
  });

  const requestPass = useMutation({
    mutationFn: async (payload: typeof form) => api.post('/gate-passes', payload),
    onSuccess: () => {
      addToast('success', 'Gate pass requested');
      setReqOpen(false);
      qc.invalidateQueries({ queryKey: ['gate-passes'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Request failed'),
  });

  const approvePass = useMutation({
    mutationFn: async (id: string) => api.patch(`/gate-passes/${id}/review`, { action: 'APPROVED' }),
    onSuccess: () => {
      addToast('success', 'Gate pass approved');
      qc.invalidateQueries({ queryKey: ['gate-passes'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Approval failed'),
  });

  const rejectPass = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/gate-passes/${id}/review`, { action: 'REJECTED', rejectionReason: reason }),
    onSuccess: () => {
      addToast('success', 'Gate pass rejected');
      setRejectTarget(null);
      setRejectionReason('');
      qc.invalidateQueries({ queryKey: ['gate-passes'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Rejection failed'),
  });

  const verifyPass = useMutation({
    mutationFn: async (passCode: string) => api.post('/gate-passes/verify', { passCode }),
    onSuccess: () => {
      addToast('success', 'Gate pass verified & early exit recorded');
      setVerifyOpen(false);
      setPassCodeInput('');
      qc.invalidateQueries({ queryKey: ['gate-passes'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Verification failed'),
  });

  const columns = [
    { key: 'passCode', header: 'Pass Code', render: (r: any) => <span className="font-mono text-xs font-semibold">{r.passCode}</span> },
    { key: 'student', header: 'Student', render: (r: any) => r.studentId?.fullName || '-' },
    { key: 'dateString', header: 'Date' },
    { key: 'requestedExitTime', header: 'Exit Time' },
    {
      key: 'reason',
      header: 'Reason',
      render: (r: any) => (
        <div>
          <p>{r.reason || '-'}</p>
          {r.status === 'REJECTED' && r.rejectionReason && (
            <p className="text-[11px] text-[#DC2626] mt-0.5">Rejected: {r.rejectionReason}</p>
          )}
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: any) => (
        <div className="flex items-center gap-1.5">
          {['CLASS_ADVISOR', 'HOD', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role || '') &&
            r.status === 'PENDING_ADVISOR' && (
              <>
                <button
                  onClick={() => approvePass.mutate(r._id)}
                  disabled={approvePass.isPending}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-medium disabled:opacity-60"
                >
                  <Check className="w-3 h-3" /> Approve
                </button>
                <button
                  onClick={() => {
                    setRejectTarget(r);
                    setRejectionReason('');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#DC2626] hover:bg-red-700 text-white text-xs font-medium"
                >
                  <X className="w-3 h-3" /> Reject
                </button>
              </>
            )}
          {['SECURITY', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role || '') &&
            r.status === 'USED' && (
              <button
                onClick={() => recordReturn.mutate(r._id)}
                className="px-2.5 py-1 rounded bg-[#2563EB] text-white text-xs"
              >
                Record Return
              </button>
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Early Exit & Gate Passes</h1>
            <p className="text-sm text-[#64748B]">Digital one-time exit passes with security verification.</p>
          </div>
          <div className="flex gap-2">
            {user?.role === 'STUDENT' && (
              <button onClick={() => setReqOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">
                <Plus className="w-4 h-4" /> Request Gate Pass
              </button>
            )}
            {['SECURITY', 'COLLEGE_ADMIN', 'SUPER_ADMIN'].includes(user?.role || '') && (
              <button onClick={() => setVerifyOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#16A34A] text-white text-sm font-semibold">
                <QrCode className="w-4 h-4" /> Verify Gate Pass
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <button onClick={() => { setTab('passes'); setPage(1); }} className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'passes' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            Digital Gate Passes
          </button>
          <button onClick={() => { setTab('early_exits'); setPage(1); }} className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'early_exits' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}>
            Early Exits Log
          </button>
        </div>

        {tab === 'passes' ? (
          <DataTable
            data={data?.data || []}
            columns={columns}
            isLoading={isLoading}
            page={data?.pagination?.page || 1}
            totalPages={data?.pagination?.totalPages || 1}
            total={data?.pagination?.total}
            onPageChange={setPage}
          />
        ) : (
          <DataTable
            data={earlyExitsData?.data || []}
            columns={[
              { key: 'dateString', header: 'Date' },
              { key: 'student', header: 'Student', render: (r: any) => r.studentId?.fullName || '-' },
              { key: 'exitTime', header: 'Exit Time', render: (r: any) => new Date(r.exitTime).toLocaleTimeString() },
              { key: 'returnTime', header: 'Return Time', render: (r: any) => (r.returnTime ? new Date(r.returnTime).toLocaleTimeString() : 'Not returned') },
              { key: 'reason', header: 'Reason' },
            ]}
            isLoading={earlyLoading}
            page={earlyExitsData?.pagination?.page || 1}
            totalPages={earlyExitsData?.pagination?.totalPages || 1}
            total={earlyExitsData?.pagination?.total}
            onPageChange={setPage}
          />
        )}

        <Modal open={reqOpen} onClose={() => setReqOpen(false)} title="Request Early Exit Gate Pass">
          <form onSubmit={(e) => { e.preventDefault(); requestPass.mutate(form); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs mb-1">Requested Exit Time</label>
                <input type="time" required value={form.requestedExitTime} onChange={(e) => setForm({ ...form, requestedExitTime: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
              </div>
              <div>
                <label className="block text-xs mb-1">Expected Return</label>
                <input type="time" value={form.expectedReturnTime} onChange={(e) => setForm({ ...form, expectedReturnTime: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
              </div>
            </div>
            <textarea required rows={3} placeholder="Reason *" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">Submit Request</button>
          </form>
        </Modal>

        <Modal open={verifyOpen} onClose={() => setVerifyOpen(false)} title="Verify Digital Gate Pass">
          <form onSubmit={(e) => { e.preventDefault(); verifyPass.mutate(passCodeInput); }} className="space-y-3">
            <input required placeholder="Enter Pass Code (e.g. GP-123456-AB12)" value={passCodeInput} onChange={(e) => setPassCodeInput(e.target.value)} className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F0]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#16A34A] text-white font-semibold text-sm flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Validate & Record Exit
            </button>
          </form>
        </Modal>

        <Modal
          open={Boolean(rejectTarget)}
          onClose={() => {
            setRejectTarget(null);
            setRejectionReason('');
          }}
          title="Reject Gate Pass"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rejectTarget) return;
              rejectPass.mutate({ id: rejectTarget._id, reason: rejectionReason.trim() });
            }}
            className="space-y-3"
          >
            <p className="text-xs text-[#64748B]">
              Rejecting gate pass{' '}
              <span className="font-mono font-semibold text-[#0F172A] dark:text-white">
                {rejectTarget?.passCode}
              </span>{' '}
              for {rejectTarget?.studentId?.fullName || 'student'}.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Rejection Reason *</label>
              <textarea
                required
                rows={3}
                placeholder="Enter reason for rejecting this gate pass..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionReason('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!rejectionReason.trim() || rejectPass.isPending}
                className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {rejectPass.isPending ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
