import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { AdminAddUserModal } from '../../components/users/AdminAddUserModal';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function SecurityPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState('');

  const [viewTarget, setViewTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['security', page, limit, search],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
      });
      return (await api.get(`/security?${qs}`)).data;
    },
  });

  const updateSecurity = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, string> }) =>
      api.put(`/security/${id}`, payload),
    onSuccess: () => {
      addToast('success', 'Security staff updated successfully');
      setEditTarget(null);
      setEditError('');
      qc.invalidateQueries({ queryKey: ['security'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to update security staff';
      setEditError(msg);
      addToast('error', msg);
    },
  });

  const resetPassword = useMutation({
    mutationFn: async ({ id, newPassword, confirmPassword }: { id: string; newPassword: string; confirmPassword: string }) =>
      api.patch(`/security/${id}/reset-password`, { newPassword, confirmPassword }),
    onSuccess: () => {
      addToast('success', 'Security password reset successfully');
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

  const deleteSecurity = useMutation({
    mutationFn: async (id: string) => api.delete(`/security/${id}`),
    onSuccess: () => {
      addToast('success', 'Security staff deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['security'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete security staff'),
  });

  const openEditModal = (row: any) => {
    setEditTarget(row);
    setEditError('');
    setEditForm({
      fullName: row.fullName || '',
      email: row.email || '',
      mobileNumber: row.mobileNumber || '',
      campus: row.campus || '',
      shift: row.shift || 'Morning',
      assignedLocation: row.assignedLocation || '',
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');

    if (String(editForm.fullName || '').trim().length < 2) {
      setEditError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(String(editForm.email || '').trim())) {
      setEditError('Please enter a valid email address.');
      return;
    }
    if (!PHONE_REGEX.test(String(editForm.mobileNumber || '').trim())) {
      setEditError('Please enter a valid mobile number.');
      return;
    }
    if (!editForm.campus?.trim() || !editForm.shift?.trim() || !editForm.assignedLocation?.trim()) {
      setEditError('Campus, Shift, and Assigned Location are required.');
      return;
    }

    updateSecurity.mutate({
      id: editTarget._id,
      payload: {
        fullName: editForm.fullName.trim(),
        email: editForm.email.trim().toLowerCase(),
        mobileNumber: editForm.mobileNumber.trim(),
        campus: editForm.campus.trim(),
        shift: editForm.shift.trim(),
        assignedLocation: editForm.assignedLocation.trim(),
      },
    });
  };

  const handleResetSubmit = (e: React.FormEvent) => {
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
  };

  const columns: Column<any>[] = [
    { key: 'securityId', header: 'Security ID', render: (r) => <span className="font-mono text-xs font-semibold">{r.securityId}</span> },
    { key: 'fullName', header: 'Full Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'campus', header: 'Campus' },
    { key: 'shift', header: 'Shift' },
    { key: 'assignedLocation', header: 'Assigned Location' },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewTarget(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40"
            title="View Security Details"
            aria-label="View Security Details"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Edit Security"
            aria-label="Edit Security"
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
            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
            title="Reset Password"
            aria-label="Reset Password"
          >
            <KeyRound className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
            title="Delete Security"
            aria-label="Delete Security"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#2563EB]" /> Security Management
            </h1>
            <p className="text-sm text-[#64748B]">
              Manage campus security personnel, gate assignments, shifts, and login credentials.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Security
          </button>
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search by security ID, name, campus, or location..."
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />

        <AdminAddUserModal open={addOpen} onClose={() => setAddOpen(false)} defaultRole="SECURITY" />

        {/* Edit Security Modal */}
        <Modal
          open={Boolean(editTarget)}
          onClose={() => { setEditTarget(null); setEditError(''); }}
          title="Edit Security Staff"
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleEditSubmit} noValidate className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {editError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name *</label>
                <input required value={editForm.fullName || ''} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email *</label>
                <input required type="email" value={editForm.email || ''} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mobile Number *</label>
                <input required value={editForm.mobileNumber || ''} onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Campus *</label>
                <input required value={editForm.campus || ''} onChange={(e) => setEditForm({ ...editForm, campus: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Shift *</label>
                <select value={editForm.shift || 'Morning'} onChange={(e) => setEditForm({ ...editForm, shift: e.target.value })} className={inputClass}>
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                  <option value="Night">Night</option>
                  <option value="Rotational">Rotational</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Assigned Location *</label>
                <input required value={editForm.assignedLocation || ''} onChange={(e) => setEditForm({ ...editForm, assignedLocation: e.target.value })} className={inputClass} />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]">
                Cancel
              </button>
              <button type="submit" disabled={updateSecurity.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60">
                {updateSecurity.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </Modal>

        {/* View Security Modal */}
        <Modal open={Boolean(viewTarget)} onClose={() => setViewTarget(null)} title="Security Staff Details" maxWidth="max-w-lg">
          {viewTarget && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Security ID</p><p className="font-mono font-semibold">{viewTarget.securityId}</p></div>
                <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-semibold">{viewTarget.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{viewTarget.email}</p></div>
                <div><p className="text-xs text-[#64748B]">Mobile Number</p><p className="font-medium">{viewTarget.mobileNumber}</p></div>
                <div><p className="text-xs text-[#64748B]">Campus</p><p className="font-medium">{viewTarget.campus}</p></div>
                <div><p className="text-xs text-[#64748B]">Shift</p><p className="font-medium">{viewTarget.shift}</p></div>
                <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Assigned Location</p><p className="font-medium">{viewTarget.assignedLocation}</p></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewTarget(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Reset Password Modal */}
        <Modal
          open={Boolean(resetTarget)}
          onClose={() => { setResetTarget(null); setResetError(''); }}
          title="Reset Security Password"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
            {resetError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {resetError}
              </div>
            )}
            <p className="text-xs text-[#64748B]">
              Set a new password for <span className="font-semibold text-[#0F172A]">{resetTarget?.fullName}</span> ({resetTarget?.securityId}).
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">New Password (min 8 chars) *</label>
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
              <label className="block text-xs font-semibold mb-1">Confirm New Password *</label>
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

        {/* Delete Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Security Staff"
          message={`Are you sure you want to delete "${deleteTarget?.fullName || ''}" (${deleteTarget?.securityId || ''})? This action cannot be undone.`}
          isLoading={deleteSecurity.isPending}
          onConfirm={() => deleteTarget && deleteSecurity.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
