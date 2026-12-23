import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function FacultyPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignType, setAssignType] = useState<'subject' | 'advisor'>('subject');
  const [form, setForm] = useState<Record<string, any>>({ designation: 'Assistant Professor' });
  const [assignForm, setAssignForm] = useState<Record<string, any>>({});
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['faculty', page, search],
    queryFn: async () => (await api.get(`/faculty?page=${page}&limit=10&search=${encodeURIComponent(search)}`)).data,
  });

  const { data: depts } = useQuery({
    queryKey: ['depts-dd'],
    queryFn: async () => (await api.get('/departments?limit=100')).data.data,
  });
  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data });
  const { data: subjects } = useQuery({ queryKey: ['subs-dd'], queryFn: async () => (await api.get('/subjects?limit=100')).data.data });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=20')).data.data });

  const assignMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) =>
      api.post(assignType === 'subject' ? '/faculty/assign-subject' : '/faculty/assign-advisor', payload),
    onSuccess: () => {
      addToast('success', assignType === 'subject' ? 'Subject assigned' : 'Class advisor assigned');
      setAssignOpen(false);
      qc.invalidateQueries({ queryKey: ['faculty'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Assignment failed'),
  });

  const createFaculty = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/faculty', payload),
    onSuccess: () => {
      addToast('success', 'Faculty member created');
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['faculty'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to create faculty'),
  });

  const columns = [
    { key: 'employeeId', header: 'Employee ID', render: (r: any) => <span className="font-mono text-xs font-semibold">{r.employeeId}</span> },
    { key: 'fullName', header: 'Name', render: (r: any) => <span className="font-medium">{r.fullName}</span> },
    { key: 'departmentId', header: 'Department', render: (r: any) => r.departmentId?.code || '-' },
    { key: 'designation', header: 'Designation' },
    { key: 'email', header: 'Email' },
    { key: 'isClassAdvisor', header: 'Advisor', render: (r: any) => (r.isClassAdvisor ? <StatusBadge status="ACTIVE" /> : '-') },
    { key: 'employmentStatus', header: 'Status', render: (r: any) => <StatusBadge status={r.employmentStatus} /> },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Faculty Management</h1>
            <p className="text-sm text-[#64748B]">Manage teaching staff, HODs, and class advisor responsibilities.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => { setAssignType('subject'); setAssignForm({}); setAssignOpen(true); }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
            >
              Assign Subject
            </button>
            <button
              onClick={() => { setAssignType('advisor'); setAssignForm({}); setAssignOpen(true); }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold"
            >
              Assign Class Advisor
            </button>
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add Faculty
            </button>
          </div>
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search faculty by name, ID, or email..."
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Faculty Member">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createFaculty.mutate(form);
            }}
            className="space-y-3"
          >
            <input required placeholder="Employee ID *" value={form.employeeId || ''} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Full Name *" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required type="email" placeholder="Email *" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Phone *" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <select required value={form.departmentId || ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Department *</option>
              {(depts || []).map((d: any) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
            <input required placeholder="Designation *" value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={!!form.isClassAdvisor} onChange={(e) => setForm({ ...form, isClassAdvisor: e.target.checked })} />
              Assign as Class Advisor
            </label>
            <button type="submit" disabled={createFaculty.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {createFaculty.isPending ? 'Saving...' : 'Create Faculty'}
            </button>
          </form>
        </Modal>
        <Modal open={assignOpen} onClose={() => setAssignOpen(false)} title={assignType === 'subject' ? 'Assign Subject to Faculty' : 'Assign Class Advisor'}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sec = (sections || []).find((s: any) => s._id === assignForm.sectionId);
              assignMutation.mutate({
                ...assignForm,
                departmentId: sec?.departmentId?._id || sec?.departmentId,
                semesterId: sec?.semesterId?._id || sec?.semesterId,
                academicYearId: years?.[0]?._id,
              });
            }}
            className="space-y-3"
          >
            <select required value={assignForm.facultyId || ''} onChange={(e) => setAssignForm({ ...assignForm, facultyId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Faculty *</option>
              {(data?.data || []).map((f: any) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
            </select>
            <select required value={assignForm.sectionId || ''} onChange={(e) => setAssignForm({ ...assignForm, sectionId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Section *</option>
              {(sections || []).map((s: any) => <option key={s._id} value={s._id}>{s.departmentId?.code} - Sec {s.name}</option>)}
            </select>
            {assignType === 'subject' && (
              <select required value={assignForm.subjectId || ''} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
                <option value="">Select Subject *</option>
                {(subjects || []).map((s: any) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            )}
            <button type="submit" disabled={assignMutation.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {assignMutation.isPending ? 'Assigning...' : 'Save Assignment'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
