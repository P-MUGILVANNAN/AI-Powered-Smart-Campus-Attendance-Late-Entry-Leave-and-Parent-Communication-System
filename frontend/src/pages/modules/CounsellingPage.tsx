import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function CounsellingPage() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ concernCategory: 'ATTENDANCE_SHORTAGE' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['counselling', page],
    queryFn: async () => (await api.get(`/counselling?page=${page}&limit=10`)).data,
  });

  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=100')).data.data,
  });

  const createRec = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/counselling', payload),
    onSuccess: () => {
      addToast('success', 'Counselling record created');
      setOpen(false);
      qc.invalidateQueries({ queryKey: ['counselling'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to save'),
  });

  const columns = [
    { key: 'student', header: 'Student', render: (r: any) => r.studentId?.fullName || '-' },
    { key: 'concernCategory', header: 'Concern', render: (r: any) => r.concernCategory.replace(/_/g, ' ') },
    { key: 'actionPlan', header: 'Action Plan', render: (r: any) => <span className="line-clamp-1 max-w-xs">{r.actionPlan}</span> },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Student Counselling & Follow-up</h1>
            <p className="text-sm text-[#64748B]">Confidential advisor notes, action plans, and HOD escalations.</p>
          </div>
          <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold">
            <Plus className="w-4 h-4" /> New Counselling Record
          </button>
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

        <Modal open={open} onClose={() => setOpen(false)} title="Create Counselling Record">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const stu = (students || []).find((s: any) => s._id === form.studentId);
              createRec.mutate({ ...form, departmentId: stu?.departmentId?._id || stu?.departmentId });
            }}
            className="space-y-3"
          >
            <select required value={form.studentId || ''} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Student *</option>
              {(students || []).map((s: any) => <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>)}
            </select>
            <select value={form.concernCategory} onChange={(e) => setForm({ ...form, concernCategory: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="ATTENDANCE_SHORTAGE">Attendance Shortage</option>
              <option value="REPEATED_LATE_ENTRY">Repeated Late Entry</option>
              <option value="CONSECUTIVE_ABSENCE">Consecutive Absence</option>
              <option value="ACADEMIC_PERFORMANCE">Academic Performance</option>
              <option value="PERSONAL_SUPPORT">Personal Support</option>
            </select>
            <textarea required rows={2} placeholder="Discussion Summary *" value={form.discussionSummary || ''} onChange={(e) => setForm({ ...form, discussionSummary: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <textarea required rows={2} placeholder="Action Plan *" value={form.actionPlan || ''} onChange={(e) => setForm({ ...form, actionPlan: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">Save Record</button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
