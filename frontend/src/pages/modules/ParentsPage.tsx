import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Link2, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';
import { AdminAddUserModal } from '../../components/users/AdminAddUserModal';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

const INITIAL_PARENT_FORM = {
  fullName: '',
  email: '',
  mobileNumber: '',
  preferredChannel: 'in_app',
  occupation: '',
  status: 'active',
  studentId: '',
  relationship: 'Father',
};

export function ParentsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const canCreateParent = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(currentUser?.role || '');
  const canManageParent = ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(currentUser?.role || '');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>(INITIAL_PARENT_FORM);
  const [formError, setFormError] = useState('');

  const [viewParent, setViewParent] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkForm, setLinkForm] = useState<Record<string, any>>({ relationship: 'Father' });

  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['parents', page, limit, search],
    queryFn: async () => (await api.get(`/parents?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`)).data,
  });

  const { data: institutions } = useQuery({
    queryKey: ['institutions-dd'],
    queryFn: async () => (await api.get('/institutions?limit=50')).data.data,
    enabled: currentUser?.role === 'SUPER_ADMIN',
  });

  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=100')).data.data,
  });

  const saveParent = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/parents/${editingId}`, payload);
      }
      return api.post('/parents', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Parent updated successfully' : 'Parent account created');
      setModalOpen(false);
      setEditingId(null);
      setForm(INITIAL_PARENT_FORM);
      setFormError('');
      qc.invalidateQueries({ queryKey: ['parents'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save parent';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const resetPassword = useMutation({
    mutationFn: async ({ id, newPassword, confirmPassword }: { id: string; newPassword: string; confirmPassword: string }) =>
      api.patch(`/parents/${id}/reset-password`, { newPassword, confirmPassword }),
    onSuccess: () => {
      addToast('success', 'Parent password reset successfully');
      setResetTarget(null);
      setResetForm({ newPassword: '', confirmPassword: '' });
      setResetError('');
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to reset password';
      setResetError(msg);
      addToast('error', msg);
    },
  });

  const deleteParent = useMutation({
    mutationFn: async (id: string) => api.delete(`/parents/${id}`),
    onSuccess: () => {
      addToast('success', 'Parent deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['parents'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Delete failed'),
  });

  const linkStudent = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/parents/link-student', payload),
    onSuccess: () => {
      addToast('success', 'Parent linked to student');
      setLinkOpen(false);
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Linking failed'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setForm(INITIAL_PARENT_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingId(row._id);
    setFormError('');
    setForm({
      fullName: row.fullName || '',
      email: row.email || '',
      mobileNumber: row.mobileNumber || '',
      preferredChannel: row.preferredChannel || 'in_app',
      occupation: row.occupation || '',
      status: row.status || 'active',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (String(form.fullName || '').trim().length < 2) {
      setFormError('Full Name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(String(form.email || '').trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!PHONE_REGEX.test(String(form.mobileNumber || '').trim())) {
      setFormError('Please enter a valid mobile number.');
      return;
    }

    const selectedStudent = (students || []).find((s: any) => s._id === form.studentId);
    saveParent.mutate({
      ...form,
      institutionId:
        selectedStudent?.institutionId?._id ||
        selectedStudent?.institutionId ||
        currentUser?.institutionId ||
        institutions?.[0]?._id ||
        undefined,
      fullName: String(form.fullName).trim(),
      email: String(form.email).trim().toLowerCase(),
      mobileNumber: String(form.mobileNumber).trim(),
    });
  };

  const columns: Column<any>[] = [
    { key: 'fullName', header: 'Parent Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'mobileNumber', header: 'Mobile' },
    { key: 'preferredChannel', header: 'Channel' },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewParent(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50"
            title="View Details"
            aria-label="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canManageParent && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(r)}
                className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100"
                title="Edit Parent"
                aria-label="Edit Parent"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(r);
                  setResetForm({ newPassword: '', confirmPassword: '' });
                  setResetError('');
                }}
                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50"
                title="Reset Password"
                aria-label="Reset Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(r)}
                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50"
                title="Delete Parent"
                aria-label="Delete Parent"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          {canCreateParent && (
            <button
              type="button"
              onClick={() => {
                setLinkForm({ parentId: r._id, relationship: 'Father' });
                setLinkOpen(true);
              }}
              className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-[#E2E8F0] hover:bg-slate-50 ml-1"
              title="Link Child"
            >
              <Link2 className="w-3.5 h-3.5" /> Link
            </button>
          )}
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Parent Management</h1>
            <p className="text-sm text-[#64748B]">Manage parent accounts and link guardians to their children.</p>
          </div>
          {canCreateParent && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Parent
            </button>
          )}
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search parents by name, email, or mobile..."
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />

        {/* Add / Edit Parent Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit Parent Account' : 'Create Parent Account'}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                <input required placeholder="Parent Full Name" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email *</label>
                <input required type="email" placeholder="parent@example.com" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Mobile Number *</label>
                <input required type="tel" placeholder="+91 9876543210" value={form.mobileNumber || ''} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Preferred Channel</label>
                <select value={form.preferredChannel || 'in_app'} onChange={(e) => setForm({ ...form, preferredChannel: e.target.value })} className={inputClass}>
                  <option value="in_app">In-App</option>
                  <option value="email">Email</option>
                  <option value="both">Both</option>
                </select>
              </div>
              {!editingId && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Link Student (Optional)</label>
                  <select value={form.studentId || ''} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className={inputClass}>
                    <option value="">Select Student (Optional)</option>
                    {(students || []).map((s: any) => <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => { setModalOpen(false); setEditingId(null); setFormError(''); }} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]">
                Cancel
              </button>
              <button type="submit" disabled={saveParent.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60">
                {saveParent.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : 'Create Parent'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Parent Modal */}
        <Modal open={Boolean(viewParent)} onClose={() => setViewParent(null)} title="Parent Details" maxWidth="max-w-lg">
          {viewParent && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-semibold">{viewParent.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{viewParent.email}</p></div>
                <div><p className="text-xs text-[#64748B]">Mobile Number</p><p className="font-medium">{viewParent.mobileNumber}</p></div>
                <div><p className="text-xs text-[#64748B]">Preferred Channel</p><p className="font-medium">{viewParent.preferredChannel || 'in_app'}</p></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewParent(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        <AdminAddUserModal open={addOpen} onClose={() => setAddOpen(false)} defaultRole="PARENT" />

        {/* Reset Parent Password Modal */}
        <Modal
          open={Boolean(resetTarget)}
          onClose={() => { setResetTarget(null); setResetError(''); }}
          title="Reset Parent Password"
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setResetError('');
              if (resetForm.newPassword.length < 8) {
                setResetError('Password must be at least 8 characters.');
                return;
              }
              if (resetForm.newPassword !== resetForm.confirmPassword) {
                setResetError('Passwords do not match.');
                return;
              }
              resetPassword.mutate({
                id: resetTarget._id,
                newPassword: resetForm.newPassword,
                confirmPassword: resetForm.confirmPassword,
              });
            }}
            noValidate
            className="space-y-4"
          >
            {resetError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {resetError}
              </div>
            )}
            <p className="text-xs text-[#64748B]">
              Set a new password for <span className="font-semibold text-[#0F172A]">{resetTarget?.fullName}</span> ({resetTarget?.email}).
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1.5">New Password (min 8 chars) *</label>
              <div className="relative">
                <input
                  required
                  type={showResetPassword ? 'text' : 'password'}
                  value={resetForm.newPassword}
                  onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                  placeholder="Enter new password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowResetPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                >
                  {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Confirm New Password *</label>
              <input
                required
                type={showResetPassword ? 'text' : 'password'}
                value={resetForm.confirmPassword}
                onChange={(e) => setResetForm({ ...resetForm, confirmPassword: e.target.value })}
                placeholder="Re-enter new password"
                className={inputClass}
              />
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]">
                Cancel
              </button>
              <button type="submit" disabled={resetPassword.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60">
                {resetPassword.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Reset Password
              </button>
            </div>
          </form>
        </Modal>

        {/* Delete Parent Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Parent Account"
          message={`Are you sure you want to delete parent "${deleteTarget?.fullName || ''}"? This will unlink all students and remove their user account.`}
          isLoading={deleteParent.isPending}
          onConfirm={() => deleteTarget && deleteParent.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />

        {/* Link Student Modal */}
        <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Link Student to Parent">
          <form onSubmit={(e) => { e.preventDefault(); linkStudent.mutate(linkForm); }} className="space-y-4">
            <select required value={linkForm.studentId || ''} onChange={(e) => setLinkForm({ ...linkForm, studentId: e.target.value })} className={inputClass}>
              <option value="">Select Student *</option>
              {(students || []).map((s: any) => <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>)}
            </select>
            <select value={linkForm.relationship} onChange={(e) => setLinkForm({ ...linkForm, relationship: e.target.value })} className={inputClass}>
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkOpen(false)} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">Link Student</button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
