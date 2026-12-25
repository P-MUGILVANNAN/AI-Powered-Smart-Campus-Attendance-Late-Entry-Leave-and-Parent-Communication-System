import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, Pencil, Plus, Shield, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INITIAL_USER_FORM = {
  fullName: '',
  email: '',
  institutionalId: '',
  phone: '',
  password: '',
  role: 'COLLEGE_ADMIN',
  status: 'active',
};

export function UsersRolesPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'users' | 'security' | 'admins' | 'roles'>('users');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>(INITIAL_USER_FORM);
  const [formError, setFormError] = useState('');

  const [viewUser, setViewUser] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['users', tab, page, limit, search, statusFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(tab === 'security' ? { role: 'SECURITY' } : {}),
        ...(tab === 'admins' ? { role: 'COLLEGE_ADMIN' } : {}),
      });
      return (await api.get(`/users?${qs}`)).data;
    },
    enabled: tab !== 'roles',
  });

  const { data: institutions } = useQuery({
    queryKey: ['institutions-dd'],
    queryFn: async () => (await api.get('/institutions?limit=50')).data.data,
    enabled: currentUser?.role === 'SUPER_ADMIN',
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get('/roles')).data.data,
    enabled: tab === 'roles',
  });

  const saveUser = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/users/${editingId}`, payload);
      }
      return api.post('/users', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'User updated successfully' : 'User account created');
      setModalOpen(false);
      setEditingId(null);
      setForm(INITIAL_USER_FORM);
      setFormError('');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save user';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const deleteUser = useMutation({
    mutationFn: async (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => {
      addToast('success', 'User deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete user'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setForm({
      ...INITIAL_USER_FORM,
      role: tab === 'security' ? 'SECURITY' : 'COLLEGE_ADMIN',
    });
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingId(row._id);
    setFormError('');
    setForm({
      fullName: row.fullName || '',
      email: row.email || '',
      institutionalId: row.institutionalId || '',
      phone: row.phone || '',
      role: row.role || 'COLLEGE_ADMIN',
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
    if (!editingId && String(form.password || '').length < 8) {
      setFormError('Initial Password must be at least 8 characters.');
      return;
    }

    const payload: Record<string, any> = {
      institutionId:
        form.institutionId ||
        currentUser?.institutionId ||
        institutions?.[0]?._id ||
        undefined,
      fullName: String(form.fullName).trim(),
      email: String(form.email).trim().toLowerCase(),
      institutionalId: String(form.institutionalId || '').trim() || undefined,
      phone: String(form.phone || '').trim() || undefined,
      role: form.role,
      status: form.status || 'active',
    };
    if (!editingId) {
      payload.password = form.password;
    }
    saveUser.mutate(payload);
  };

  const userColumns: Column<any>[] = [
    { key: 'fullName', header: 'Full Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'institutionalId', header: 'ID', render: (r) => r.institutionalId || '-' },
    { key: 'role', header: 'Role', render: (r) => <StatusBadge status={r.role} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewUser(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50"
            title="View Details"
            aria-label="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100"
            title="Edit User"
            aria-label="Edit User"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={currentUser?.id === r._id}
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Users, Administrators &amp; Security</h1>
            <p className="text-sm text-[#64748B]">Manage user accounts, administrators, campus security staff, and role permissions.</p>
          </div>
          {tab !== 'roles' && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add {tab === 'security' ? 'Security Staff' : tab === 'admins' ? 'Administrator' : 'User'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: 'users', label: 'All Users' },
            { key: 'admins', label: 'Administrators' },
            { key: 'security', label: 'Security Staff' },
            { key: 'roles', label: 'Roles & Permissions' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTab(t.key as any); setPage(1); }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                tab === t.key
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
              }`}
            >
              {t.label}
            </button>
          ))}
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
            searchPlaceholder="Search by name, email, or ID..."
            onSearchChange={(v) => { setSearch(v); setPage(1); }}
            filters={
              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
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

        {/* Add / Edit User Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit User Account' : 'Create User Account'}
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
                <input required placeholder="Full Name" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email *</label>
                <input required type="email" placeholder="user@college.edu" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Institutional ID</label>
                <input placeholder="Optional ID" value={form.institutionalId || ''} onChange={(e) => setForm({ ...form, institutionalId: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Phone Number</label>
                <input type="tel" placeholder="+91 9876543210" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Role *</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputClass}>
                  {currentUser?.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
                  <option value="COLLEGE_ADMIN">College Admin</option>
                  <option value="HOD">HOD</option>
                  <option value="FACULTY">Faculty</option>
                  <option value="CLASS_ADVISOR">Class Advisor</option>
                  <option value="SECURITY">Security Staff</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Status</label>
                <select value={form.status || 'active'} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              {!editingId && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">Initial Password (min 8 chars) *</label>
                  <input required type="password" placeholder="Enter initial password" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputClass} />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => { setModalOpen(false); setEditingId(null); setFormError(''); }} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]">
                Cancel
              </button>
              <button type="submit" disabled={saveUser.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60">
                {saveUser.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : 'Save User'}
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
                <div><p className="text-xs text-[#64748B]">Institutional ID</p><p className="font-mono font-semibold">{viewUser.institutionalId || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Phone</p><p className="font-medium">{viewUser.phone || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Role</p><div className="mt-1"><StatusBadge status={viewUser.role} /></div></div>
                <div><p className="text-xs text-[#64748B]">Status</p><div className="mt-1"><StatusBadge status={viewUser.status} /></div></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewUser(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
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
