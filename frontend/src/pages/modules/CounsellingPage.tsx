import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const INITIAL_FORM = {
  studentId: '',
  concernCategory: 'ATTENDANCE_SHORTAGE',
  discussionSummary: '',
  actionPlan: '',
  followUpDate: '',
  parentCommunicationNotes: '',
  status: 'OPEN',
};

export function CounsellingPage() {
  const user = useAuthStore((s) => s.user);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>(INITIAL_FORM);
  const [formError, setFormError] = useState('');

  const [viewRecord, setViewRecord] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['counselling', page, statusFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '10',
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      return (await api.get(`/counselling?${qs}`)).data;
    },
  });

  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=200')).data.data,
  });

  const saveRecord = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/counselling/${editingId}`, payload);
      }
      return api.post('/counselling', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Counselling record updated' : 'Counselling record created');
      setModalOpen(false);
      setEditingId(null);
      setForm(INITIAL_FORM);
      setFormError('');
      qc.invalidateQueries({ queryKey: ['counselling'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save counselling record';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const deleteRecord = useMutation({
    mutationFn: async (id: string) => api.delete(`/counselling/${id}`),
    onSuccess: () => {
      addToast('success', 'Counselling record deleted');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['counselling'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete record'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingId(row._id);
    setFormError('');
    setForm({
      studentId: row.studentId?._id || row.studentId || '',
      concernCategory: row.concernCategory || 'ATTENDANCE_SHORTAGE',
      discussionSummary: row.discussionSummary || '',
      actionPlan: row.actionPlan || '',
      followUpDate: row.followUpDate ? String(row.followUpDate).slice(0, 10) : '',
      parentCommunicationNotes: row.parentCommunicationNotes || '',
      status: row.status || 'OPEN',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!editingId && !form.studentId) {
      setFormError('Please select a student.');
      return;
    }
    if (!String(form.discussionSummary || '').trim()) {
      setFormError('Discussion Summary is required.');
      return;
    }
    if (!String(form.actionPlan || '').trim()) {
      setFormError('Action Plan is required.');
      return;
    }

    const stu = (students || []).find((s: any) => s._id === form.studentId);
    saveRecord.mutate({
      ...form,
      institutionId: stu?.institutionId?._id || stu?.institutionId || user?.institutionId || undefined,
      departmentId: stu?.departmentId?._id || stu?.departmentId || undefined,
      discussionSummary: String(form.discussionSummary).trim(),
      actionPlan: String(form.actionPlan).trim(),
      followUpDate: form.followUpDate || undefined,
    });
  };

  const rows = (data?.data || []).filter((r: any) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.studentId?.fullName?.toLowerCase().includes(q) ||
      r.studentId?.registerNumber?.toLowerCase().includes(q) ||
      r.concernCategory?.toLowerCase().includes(q)
    );
  });

  const columns: Column<any>[] = [
    { key: 'student', header: 'Student', sortValue: (r) => r.studentId?.fullName || '', render: (r) => `${r.studentId?.fullName || '-'} (${r.studentId?.registerNumber || '-'})` },
    { key: 'concernCategory', header: 'Concern', render: (r) => r.concernCategory.replace(/_/g, ' ') },
    { key: 'actionPlan', header: 'Action Plan', render: (r) => <span className="line-clamp-1 max-w-xs">{r.actionPlan}</span> },
    { key: 'advisor', header: 'Advisor', render: (r) => r.advisorUserId?.fullName || '-' },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setViewRecord(r)} className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50" title="View Details" aria-label="View Details">
            <Eye className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => openEditModal(r)} className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100" title="Edit Record" aria-label="Edit Record">
            <Pencil className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setDeleteTarget(r)} className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50" title="Delete Record" aria-label="Delete Record">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const inputClass =
    'w-full px-3 py-2.5 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Student Counselling &amp; Follow-up</h1>
            <p className="text-sm text-[#64748B]">Confidential advisor notes, action plans, and HOD escalations.</p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> New Counselling Record
          </button>
        </div>

        <DataTable
          data={rows}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search by student name or concern..."
          onSearchChange={setSearch}
          filters={
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="FOLLOW_UP_SCHEDULED">Follow-up Scheduled</option>
              <option value="RESOLVED">Resolved</option>
              <option value="ESCALATED">Escalated</option>
            </select>
          }
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        {/* Add / Edit Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit Counselling Record' : 'Create Counselling Record'}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {!editingId && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Student *</label>
                  <select required value={form.studentId || ''} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className={inputClass}>
                    <option value="">Select Student *</option>
                    {(students || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">Counselling Type *</label>
                <select value={form.concernCategory} onChange={(e) => setForm({ ...form, concernCategory: e.target.value })} className={inputClass}>
                  <option value="ATTENDANCE_SHORTAGE">Attendance Shortage</option>
                  <option value="REPEATED_LATE_ENTRY">Repeated Late Entry</option>
                  <option value="CONSECUTIVE_ABSENCE">Consecutive Absence</option>
                  <option value="ACADEMIC_PERFORMANCE">Academic Performance</option>
                  <option value="PERSONAL_SUPPORT">Personal Support</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Follow-up Date</label>
                <input type="date" value={form.followUpDate || ''} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} className={inputClass} />
              </div>

              {editingId && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Status</label>
                  <select value={form.status || 'OPEN'} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="FOLLOW_UP_SCHEDULED">Follow-up Scheduled</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="ESCALATED">Escalated</option>
                  </select>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">Discussion Summary *</label>
                <textarea required rows={3} placeholder="Key discussion points..." value={form.discussionSummary || ''} onChange={(e) => setForm({ ...form, discussionSummary: e.target.value })} className={inputClass} />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">Action Plan *</label>
                <textarea required rows={2} placeholder="Recommended steps and commitments..." value={form.actionPlan || ''} onChange={(e) => setForm({ ...form, actionPlan: e.target.value })} className={inputClass} />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">Parent Communication Notes</label>
                <input placeholder="Optional notes on parent outreach" value={form.parentCommunicationNotes || ''} onChange={(e) => setForm({ ...form, parentCommunicationNotes: e.target.value })} className={inputClass} />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => { setModalOpen(false); setEditingId(null); setFormError(''); }} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">
                Cancel
              </button>
              <button type="submit" disabled={saveRecord.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60">
                {saveRecord.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : 'Save Record'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Details Modal */}
        <Modal open={Boolean(viewRecord)} onClose={() => setViewRecord(null)} title="Counselling Record Details" maxWidth="max-w-lg">
          {viewRecord && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Student</p><p className="font-semibold">{viewRecord.studentId?.fullName} ({viewRecord.studentId?.registerNumber})</p></div>
                <div><p className="text-xs text-[#64748B]">Concern</p><p className="font-medium">{viewRecord.concernCategory?.replace(/_/g, ' ')}</p></div>
                <div><p className="text-xs text-[#64748B]">Advisor</p><p className="font-medium">{viewRecord.advisorUserId?.fullName || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Status</p><div className="mt-1"><StatusBadge status={viewRecord.status} /></div></div>
                <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Discussion Summary</p><p className="mt-1 text-[#475569]">{viewRecord.discussionSummary}</p></div>
                <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Action Plan</p><p className="mt-1 text-[#475569]">{viewRecord.actionPlan}</p></div>
                {viewRecord.parentCommunicationNotes && (
                  <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Parent Notes</p><p className="mt-1 text-[#475569]">{viewRecord.parentCommunicationNotes}</p></div>
                )}
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewRecord(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">Close</button>
              </div>
            </div>
          )}
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Counselling Record"
          message={`Are you sure you want to delete this confidential counselling record for "${deleteTarget?.studentId?.fullName || ''}"?`}
          isLoading={deleteRecord.isPending}
          onConfirm={() => deleteTarget && deleteRecord.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
