import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Shield } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

export function UsersRolesPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<'users' | 'security' | 'roles'>('users');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ role: 'COLLEGE_ADMIN' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['users', tab, page, search],
    queryFn: async () => {
      const roleParam = tab === 'security' ? '&role=SECURITY' : '';
      return (await api.get(`/users?page=${page}&limit=10&search=${encodeURIComponent(search)}${roleParam}`)).data;
    },
    enabled: tab !== 'roles',
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => (await api.get('/roles')).data.data,
    enabled: tab === 'roles',
  });

  const createUser = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/users', payload),
    onSuccess: () => {
      addToast('success', 'User account created');
      setAddOpen(false);
      setForm({ role: 'COLLEGE_ADMIN' });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to create user'),
  });

  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      api.patch(`/users/${id}/status`, { status }),
    onSuccess: () => {
      addToast('success', 'User status updated');
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const userColumns = [
    { key: 'fullName', header: 'Full Name', render: (r: any) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'institutionalId', header: 'ID', render: (r: any) => r.institutionalId || '-' },
    { key: 'role', header: 'Role', render: (r: any) => <StatusBadge status={r.role} /> },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: any) => (
        <button
          onClick={() => toggleStatus.mutate({ id: r._id, status: r.status === 'active' ? 'inactive' : 'active' })}
          className="text-xs px-2.5 py-1 rounded border border-[#E2E8F0] hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {r.status === 'active' ? 'Deactivate' : 'Activate'}
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Users, Security & Roles</h1>
            <p className="text-sm text-[#64748B]">Manage user accounts, campus security staff, and role permissions.</p>
          </div>
          {tab !== 'roles' && (
            <button
              onClick={() => {
                setForm({ role: tab === 'security' ? 'SECURITY' : 'COLLEGE_ADMIN' });
                setAddOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Add {tab === 'security' ? 'Security Staff' : 'User'}
            </button>
          )}
        </div>

        <div className="flex gap-2">
          {[
            { key: 'users', label: 'All Users' },
            { key: 'security', label: 'Security Staff' },
            { key: 'roles', label: 'Roles & Permissions' },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key as any); setPage(1); }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border ${
                tab === t.key ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'roles' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(rolesData || []).map((role: any) => (
              <div key={role._id} className="card-surface p-4 space-y-2">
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
            onSearchChange={(v) => { setSearch(v); setPage(1); }}
            page={usersData?.pagination?.page || 1}
            totalPages={usersData?.pagination?.totalPages || 1}
            total={usersData?.pagination?.total}
            onPageChange={setPage}
          />
        )}

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create User Account">
          <form onSubmit={(e) => { e.preventDefault(); createUser.mutate(form); }} className="space-y-3">
            <input required placeholder="Full Name *" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required type="email" placeholder="Email *" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input placeholder="Institutional ID" value={form.institutionalId || ''} onChange={(e) => setForm({ ...form, institutionalId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required type="password" placeholder="Initial Password (min 8 chars) *" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              {currentUser?.role === 'SUPER_ADMIN' && <option value="SUPER_ADMIN">Super Admin</option>}
              <option value="COLLEGE_ADMIN">College Admin</option>
              <option value="SECURITY">Security Staff</option>
            </select>
            <button type="submit" disabled={createUser.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {createUser.isPending ? 'Creating...' : 'Create User'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
