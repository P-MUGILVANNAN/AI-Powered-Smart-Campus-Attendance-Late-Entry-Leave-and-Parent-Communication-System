import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link2, Plus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function ParentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ preferredChannel: 'in_app', relationship: 'Father' });
  const [linkForm, setLinkForm] = useState<Record<string, any>>({ relationship: 'Father' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['parents', page, search],
    queryFn: async () => (await api.get(`/parents?page=${page}&limit=10&search=${encodeURIComponent(search)}`)).data,
  });

  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=100')).data.data,
  });

  const createParent = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/parents', payload),
    onSuccess: () => {
      addToast('success', 'Parent account created');
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['parents'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to create parent'),
  });

  const linkStudent = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/parents/link-student', payload),
    onSuccess: () => {
      addToast('success', 'Parent linked to student');
      setLinkOpen(false);
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Linking failed'),
  });

  const columns = [
    { key: 'fullName', header: 'Parent Name', render: (r: any) => <span className="font-medium">{r.fullName}</span> },
    { key: 'email', header: 'Email' },
    { key: 'mobileNumber', header: 'Mobile' },
    { key: 'preferredChannel', header: 'Channel' },
    { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: any) => (
        <button
          onClick={() => {
            setLinkForm({ parentId: r._id, relationship: 'Father' });
            setLinkOpen(true);
          }}
          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded border border-[#E2E8F0] hover:bg-slate-50"
        >
          <Link2 className="w-3.5 h-3.5" /> Link Child
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Parent Management</h1>
            <p className="text-sm text-[#64748B]">Manage parent accounts and link guardians to their children.</p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Add Parent
          </button>
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          onSearchChange={(v) => { setSearch(v); setPage(1); }}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Create Parent Account">
          <form onSubmit={(e) => { e.preventDefault(); createParent.mutate(form); }} className="space-y-3">
            <input required placeholder="Full Name *" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required type="email" placeholder="Email *" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Mobile Number *" value={form.mobileNumber || ''} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <select value={form.studentId || ''} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Link Student (Optional)</option>
              {(students || []).map((s: any) => <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>)}
            </select>
            <button type="submit" disabled={createParent.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {createParent.isPending ? 'Creating...' : 'Create Parent'}
            </button>
          </form>
        </Modal>

        <Modal open={linkOpen} onClose={() => setLinkOpen(false)} title="Link Student to Parent">
          <form onSubmit={(e) => { e.preventDefault(); linkStudent.mutate(linkForm); }} className="space-y-3">
            <select required value={linkForm.studentId || ''} onChange={(e) => setLinkForm({ ...linkForm, studentId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Student *</option>
              {(students || []).map((s: any) => <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>)}
            </select>
            <select value={linkForm.relationship} onChange={(e) => setLinkForm({ ...linkForm, relationship: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
            </select>
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">Link Student</button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
