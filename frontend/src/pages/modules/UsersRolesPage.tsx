import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, Shield, Trash2 } from 'lucide-react';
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

export function UsersRolesPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [addOpen, setAddOpen] = useState(false);

  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [editError, setEditError] = useState('');

  const [viewUser, setViewUser] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['users', page, limit, search, roleFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      return (await api.get(`/users?${qs}`)).data;
    },
    enabled: tab === 'users',
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get('/roles')).data.data,
    enabled: tab === 'roles',
  });

  const updateUser = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.put(`/users/${id}`, payload),
    onSuccess: () => {
      addToast('success', 'User updated successfully');
      setEditTarget(null);
      setEditError('');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to update user';
      setEditError(msg);
      addToast('error', msg);
    },
  });

  const resetPassword = useMutation({
    mutationFn: async ({
      id,
      newPassword,
      confirmPassword,
    }: {
      id: string;
      newPassword: string;
      confirmPassword: string;
    }) => api.patch(`/users/${id}/reset-password`, { newPassword, confirmPassword }),
    onSuccess: () => {
      addToast('success', 'Password reset successfully');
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

  const deleteUser = useMutation({
    mutationFn: async (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      addToast('success', 'User deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['students'] });
      qc.invalidateQueries({ queryKey: ['faculty'] });
      qc.invalidateQueries({ queryKey: ['security'] });
      qc.invalidateQueries({ queryKey: ['parents'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete user'),
  });

  const openEditModal = (row: any) => {
    setEditTarget(row);
    setEditError('');
    setEditForm({
      fullName: row.fullName || '',
      email: row.email || '',
      institutionalId: row.institutionalId || '',
      phone: row.phone || '',
      role: row.role || 'STUDENT',
    });
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');

    if (String(editForm.fullName || '').trim().length < 2) {
      setEditError('Full Name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(String(editForm.email || '').trim())) {
      setEditError('Please enter a valid email address.');
      return;
    }

    updateUser.mutate({
      id: editTarget._id,
      payload: {
        fullName: String(editForm.fullName).trim(),
        email: String(editForm.email).trim().toLowerCase(),
        institutionalId: String(editForm.institutionalId || '').trim() || undefined,
        phone: String(editForm.phone || '').trim() || undefined,
        role: editForm.role,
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

  const userColumns: Column<any>[] = [
    { key: 'fullName', header: 'Full Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'institutionalId', header: 'Login ID', render: (r) => <span className="font-mono text-xs">{r.institutionalId || '-'}</span> },
    { key: 'phone', header: 'Mobile', render: (r) => r.phone || '-' },
    { key: 'role', header: 'Role', render: (r) => <StatusBadge status={r.role} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewUser(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40"
            title="View User"
            aria-label="View User"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Edit User"
            aria-label="Edit User"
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
            disabled={currentUser?.id === r._id}
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Delete User"
            aria-label="Delete User"
          >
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">User Management</h1>
            <p className="text-sm text-[#64748B]">
              Create, view, edit, and manage user accounts across all campus roles.
            </p>
          </div>
          {tab === 'users' && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add User
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => { setTab('users'); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'users'
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
            }`}
          >
            All Users
          </button>
          <button
            type="button"
            onClick={() => { setTab('roles'); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'roles'
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
            }`}
          >
            Roles &amp; Permissions
          </button>
        </div>

        {tab === 'roles' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(rolesData || []).map((role: any) => (
              <div key={role._id} className="card-surface p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#2563EB]" /> {role.displayName}
                  </h3>
                  <StatusBadge status={role.name} />
                </div>
                <p className="text-xs text-[#64748B]">{role.description}</p>
              </div>
            ))}
          </div>
        ) : (
          <DataTable
            data={usersData?.data || []}
            columns={userColumns}
            isLoading={usersLoading}
            searchPlaceholder="Search by name, email, or login ID..."
            onSearchChange={(v) => { setSearch(v); setPage(1); }}
            filters={
              <select
                aria-label="Filter by Role"
                value={roleFilter}
                onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">All Roles</option>
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
                <option value="CLASS_ADVISOR">Class Advisor</option>
                <option value="HOD">HOD</option>
                <option value="SECURITY">Security</option>
                <option value="PARENT">Parent</option>
                <option value="COLLEGE_ADMIN">Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            }
            page={usersData?.pagination?.page || 1}
            totalPages={usersData?.pagination?.totalPages || 1}
            total={usersData?.pagination?.total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        )}

        <AdminAddUserModal open={addOpen} onClose={() => setAddOpen(false)} />

        {/* Edit User Modal */}
        <Modal
          open={Boolean(editTarget)}
          onClose={() => { setEditTarget(null); setEditError(''); }}
          title="Edit User Account"
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleEditSubmit} noValidate className="space-y-4">
            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {editError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                <input
                  required
                  placeholder="Full Name"
                  value={editForm.fullName || ''}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email *</label>
                <input
                  required
                  type="email"
                  placeholder="user@college.edu"
                  value={editForm.email || ''}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Login ID</label>
                <input
                  placeholder="Login ID"
                  value={editForm.institutionalId || ''}
                  onChange={(e) => setEditForm({ ...editForm, institutionalId: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Mobile Number</label>
                <input
                  type="tel"
                  placeholder="+91 9876543210"
                  value={editForm.phone || ''}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">Role *</label>
                <select
                  value={editForm.role || 'STUDENT'}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className={inputClass}
                >
                  {currentUser?.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
                  {currentUser?.role === 'SUPER_ADMIN' && <option value="COLLEGE_ADMIN">Admin</option>}
                  <option value="HOD">HOD</option>
                  <option value="FACULTY">Faculty</option>
                  <option value="CLASS_ADVISOR">Class Advisor</option>
                  <option value="SECURITY">Security</option>
                  <option value="STUDENT">Student</option>
                  <option value="PARENT">Parent</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => { setEditTarget(null); setEditError(''); }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateUser.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
              >
                {updateUser.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Save Changes
              </button>
            </div>
          </form>
        </Modal>

        {/* View User Modal */}
        <Modal open={Boolean(viewUser)} onClose={() => setViewUser(null)} title="User Account Details" maxWidth="max-w-lg">
          {viewUser && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-semibold">{viewUser.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{viewUser.email}</p></div>
                <div><p className="text-xs text-[#64748B]">Login ID</p><p className="font-mono font-semibold">{viewUser.institutionalId || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Mobile Number</p><p className="font-medium">{viewUser.phone || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Role</p><div className="mt-1"><StatusBadge status={viewUser.role} /></div></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewUser(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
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
          title="Reset User Password"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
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
                  aria-label={showResetPassword ? 'Hide password' : 'Show password'}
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
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetPassword.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {resetPassword.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Reset Password
              </button>
            </div>
          </form>
        </Modal>

        {/* Delete User Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete User Account"
          message={`Are you sure you want to delete user "${deleteTarget?.fullName || ''}" (${deleteTarget?.email || ''})? This action cannot be undone.`}
          isLoading={deleteUser.isPending}
          onConfirm={() => deleteTarget && deleteUser.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
