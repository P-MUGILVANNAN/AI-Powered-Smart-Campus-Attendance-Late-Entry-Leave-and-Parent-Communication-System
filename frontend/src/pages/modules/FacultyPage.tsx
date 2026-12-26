import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { AdminAddUserModal } from '../../components/users/AdminAddUserModal';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

const INITIAL_FACULTY_FORM = {
  employeeId: '',
  fullName: '',
  email: '',
  phone: '',
  departmentId: '',
  designation: 'Assistant Professor',
  isClassAdvisor: false,
  isHod: false,
  employmentStatus: 'active',
};

export function FacultyPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>(INITIAL_FACULTY_FORM);
  const [formError, setFormError] = useState('');

  const [viewFaculty, setViewFaculty] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignType, setAssignType] = useState<'subject' | 'advisor'>('subject');
  const [assignForm, setAssignForm] = useState<Record<string, any>>({});

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['faculty', page, limit, search, deptFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(deptFilter ? { departmentId: deptFilter } : {}),
      });
      return (await api.get(`/faculty?${qs}`)).data;
    },
  });

  const { data: depts } = useQuery({ queryKey: ['depts-dd'], queryFn: async () => (await api.get('/departments?limit=100')).data.data });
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

  const saveFaculty = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/faculty/${editingId}`, payload);
      }
      return api.post('/faculty', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Faculty updated successfully' : 'Faculty member created');
      setModalOpen(false);
      setEditingId(null);
      setForm(INITIAL_FACULTY_FORM);
      setFormError('');
      qc.invalidateQueries({ queryKey: ['faculty'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save faculty';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const resetPassword = useMutation({
    mutationFn: async ({ id, newPassword, confirmPassword }: { id: string; newPassword: string; confirmPassword: string }) =>
      api.patch(`/faculty/${id}/reset-password`, { newPassword, confirmPassword }),
    onSuccess: () => {
      addToast('success', 'Faculty password reset successfully');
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

  const deleteFaculty = useMutation({
    mutationFn: async (id: string) => api.delete(`/faculty/${id}`),
    onSuccess: () => {
      addToast('success', 'Faculty deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['faculty'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Delete failed'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setForm(INITIAL_FACULTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingId(row._id);
    setFormError('');
    setForm({
      ...row,
      departmentId: row.departmentId?._id || row.departmentId || '',
      employmentStatus: row.employmentStatus || 'active',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!String(form.employeeId || '').trim()) {
      setFormError('Employee ID is required.');
      return;
    }
    if (String(form.fullName || '').trim().length < 2) {
      setFormError('Full Name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(String(form.email || '').trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!PHONE_REGEX.test(String(form.phone || '').trim())) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    if (!form.departmentId) {
      setFormError('Please select a department.');
      return;
    }

    saveFaculty.mutate({
      ...form,
      employeeId: String(form.employeeId).trim(),
      fullName: String(form.fullName).trim(),
      email: String(form.email).trim().toLowerCase(),
      phone: String(form.phone).trim(),
      designation: String(form.designation || 'Assistant Professor').trim(),
    });
  };

  const columns: Column<any>[] = [
    { key: 'employeeId', header: 'Employee ID', render: (r) => <span className="font-mono text-xs font-semibold">{r.employeeId}</span> },
    { key: 'fullName', header: 'Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'departmentId', header: 'Department', sortValue: (r) => r.departmentId?.code || '', render: (r) => r.departmentId?.code || '-' },
    { key: 'designation', header: 'Designation' },
    { key: 'subject', header: 'Subject', render: (r) => r.subject || '-' },
    { key: 'email', header: 'Email' },
    { key: 'isClassAdvisor', header: 'Advisor', render: (r) => (r.isClassAdvisor ? <StatusBadge status="ACTIVE" /> : '-') },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewFaculty(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40"
            title="View Details"
            aria-label="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Edit Faculty"
            aria-label="Edit Faculty"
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
            title="Delete Faculty"
            aria-label="Delete Faculty"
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Faculty &amp; HOD Management</h1>
            <p className="text-sm text-[#64748B]">Manage teaching staff, HODs, and class advisor responsibilities.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setAssignType('subject'); setAssignForm({}); setAssignOpen(true); }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              Assign Subject
            </button>
            <button
              type="button"
              onClick={() => { setAssignType('advisor'); setAssignForm({}); setAssignOpen(true); }}
              className="px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:bg-slate-50"
            >
              Assign Class Advisor
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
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
          filters={
            <div className="flex flex-wrap gap-2">
              <select
                value={deptFilter}
                onChange={(e) => { setDeptFilter(e.target.value); setPage(1); }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">All Departments</option>
                {(depts || []).map((d: any) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </div>
          }
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />

        {/* Add / Edit Faculty Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit Faculty Member' : 'Add Faculty Member'}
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
                <label className="block text-xs font-semibold mb-1.5">Employee ID *</label>
                <input required placeholder="e.g. FAC001" value={form.employeeId || ''} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                <input required placeholder="Full Name" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Email *</label>
                <input required type="email" placeholder="faculty@college.edu" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Phone *</label>
                <input required type="tel" placeholder="+91 9876543210" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Department *</label>
                <select required value={form.departmentId || ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className={inputClass}>
                  <option value="">Select Department</option>
                  {(depts || []).map((d: any) => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Designation *</label>
                <input required placeholder="Assistant Professor" value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Subject</label>
                <input placeholder="e.g. Data Structures" value={form.subject || ''} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputClass} />
              </div>
              <div className="flex flex-col justify-center gap-2 pt-4">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={!!form.isClassAdvisor} onChange={(e) => setForm({ ...form, isClassAdvisor: e.target.checked })} />
                  Class Advisor
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input type="checkbox" checked={!!form.isHod} onChange={(e) => setForm({ ...form, isHod: e.target.checked })} />
                  Head of Department (HOD)
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
              <button
                type="button"
                onClick={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveFaculty.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {saveFaculty.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : 'Save Faculty'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Faculty Modal */}
        <Modal open={Boolean(viewFaculty)} onClose={() => setViewFaculty(null)} title="Faculty Details" maxWidth="max-w-lg">
          {viewFaculty && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Employee ID</p><p className="font-mono font-semibold">{viewFaculty.employeeId}</p></div>
                <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-semibold">{viewFaculty.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Department</p><p className="font-medium">{viewFaculty.departmentId?.name || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Designation</p><p className="font-medium">{viewFaculty.designation}</p></div>
                <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{viewFaculty.email}</p></div>
                <div><p className="text-xs text-[#64748B]">Phone</p><p className="font-medium">{viewFaculty.phone || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Roles</p><p className="font-medium">{[viewFaculty.isHod ? 'HOD' : null, viewFaculty.isClassAdvisor ? 'Class Advisor' : null, 'Faculty'].filter(Boolean).join(', ')}</p></div>
                <div><p className="text-xs text-[#64748B]">Subject</p><p className="font-medium">{viewFaculty.subject || '-'}</p></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewFaculty(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        <AdminAddUserModal open={addOpen} onClose={() => setAddOpen(false)} defaultRole="FACULTY" />

        {/* Reset Faculty Password Modal */}
        <Modal
          open={Boolean(resetTarget)}
          onClose={() => { setResetTarget(null); setResetError(''); }}
          title="Reset Faculty Password"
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
              Set a new password for <span className="font-semibold text-[#0F172A]">{resetTarget?.fullName}</span> ({resetTarget?.employeeId}).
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

        {/* Delete Faculty Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Faculty Member"
          message={`Are you sure you want to delete "${deleteTarget?.fullName || ''}" (${deleteTarget?.employeeId || ''})? This will also remove their assignments and user account.`}
          isLoading={deleteFaculty.isPending}
          onConfirm={() => deleteTarget && deleteFaculty.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />

        {/* Subject / Advisor Assignment Modal */}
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
            <select required value={assignForm.facultyId || ''} onChange={(e) => setAssignForm({ ...assignForm, facultyId: e.target.value })} className={inputClass}>
              <option value="">Select Faculty *</option>
              {(data?.data || []).map((f: any) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
            </select>
            <select required value={assignForm.sectionId || ''} onChange={(e) => setAssignForm({ ...assignForm, sectionId: e.target.value })} className={inputClass}>
              <option value="">Select Section *</option>
              {(sections || []).map((s: any) => <option key={s._id} value={s._id}>{s.departmentId?.code} - Sec {s.name}</option>)}
            </select>
            {assignType === 'subject' && (
              <select required value={assignForm.subjectId || ''} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} className={inputClass}>
                <option value="">Select Subject *</option>
                {(subjects || []).map((s: any) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssignOpen(false)} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">Cancel</button>
              <button type="submit" disabled={assignMutation.isPending} className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
                {assignMutation.isPending ? 'Assigning...' : 'Save Assignment'}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
