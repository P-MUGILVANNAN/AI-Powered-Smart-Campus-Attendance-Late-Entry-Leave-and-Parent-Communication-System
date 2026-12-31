import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';
import { AdminAddUserModal } from '../../components/users/AdminAddUserModal';

interface StudentFormValues {
  fullName: string;
  registerNumber: string;
  email: string;
  mobileNumber: string;
  departmentId: string;
  programmeId: string;
  academicYearId: string;
  semesterId: string;
  sectionId: string;
  parentName: string;
  parentMobileNumber: string;
  parentEmail: string;
  accountStatus: 'active' | 'inactive' | 'graduated' | 'suspended';
  password: string;
  confirmPassword: string;
}

const INITIAL_STUDENT_FORM: StudentFormValues = {
  fullName: '',
  registerNumber: '',
  email: '',
  mobileNumber: '',
  departmentId: '',
  programmeId: '',
  academicYearId: '',
  semesterId: '',
  sectionId: '',
  parentName: '',
  parentMobileNumber: '',
  parentEmail: '',
  accountStatus: 'active',
  password: '',
  confirmPassword: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function StudentsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const canCreateStudent = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(currentUser?.role || '');
  const canManageStudent = ['SUPER_ADMIN', 'COLLEGE_ADMIN'].includes(currentUser?.role || '');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<StudentFormValues>(INITIAL_STUDENT_FORM);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof StudentFormValues, string>>>({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [viewStudent, setViewStudent] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [resetTarget, setResetTarget] = useState<any | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: '', confirmPassword: '' });
  const [resetError, setResetError] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['students', page, limit, search, deptFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(deptFilter ? { departmentId: deptFilter } : {}),
      });
      return (await api.get(`/students?${qs}`)).data;
    },
  });

  const { data: depts } = useQuery({ queryKey: ['depts-dd'], queryFn: async () => (await api.get('/departments?limit=100')).data.data });
  const { data: progs } = useQuery({ queryKey: ['progs-dd'], queryFn: async () => (await api.get('/programmes?limit=100')).data.data });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=100')).data.data });
  const { data: sems } = useQuery({ queryKey: ['sems-dd'], queryFn: async () => (await api.get('/semesters?limit=100')).data.data });
  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data });

  const saveStudent = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/students/${editingId}`, payload);
      }
      return api.post('/students', payload);
    },
    onSuccess: (_res, variables) => {
      addToast(
        'success',
        editingId
          ? 'Student updated successfully'
          : `Student account created! Login ID: ${variables.registerNumber}`
      );
      setModalOpen(false);
      setEditingId(null);
      setForm(INITIAL_STUDENT_FORM);
      setFieldErrors({});
      setFormError('');
      qc.invalidateQueries({ queryKey: ['students'] });
    },
    onError: (err: any) => {
      const status = err?.response?.status;
      const msg =
        status === 401
          ? 'Your session has expired. Please sign in again.'
          : err?.response?.data?.message || 'Failed to save student';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ id, newPassword }: { id: string; newPassword: string }) =>
      api.patch(`/students/${id}/reset-password`, { newPassword }),
    onSuccess: () => {
      addToast('success', 'Student password reset successfully');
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

  const deleteStudent = useMutation({
    mutationFn: async (id: string) => api.delete(`/students/${id}`),
    onSuccess: () => {
      addToast('success', 'Student deleted successfully');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['students'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete student'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    setFieldErrors({});
    setShowPassword(false);
    setShowConfirmPassword(false);
    setForm({
      ...INITIAL_STUDENT_FORM,
      programmeId: progs?.[0]?._id || '',
      academicYearId: years?.[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (student: any) => {
    setEditingId(student._id);
    setFormError('');
    setFieldErrors({});
    setForm({
      ...INITIAL_STUDENT_FORM,
      fullName: student.fullName || '',
      registerNumber: student.registerNumber || '',
      email: student.email || '',
      mobileNumber: student.mobileNumber || '',
      departmentId: student.departmentId?._id || student.departmentId || '',
      programmeId: student.programmeId?._id || student.programmeId || '',
      academicYearId: student.academicYearId?._id || student.academicYearId || '',
      semesterId: student.semesterId?._id || student.semesterId || '',
      sectionId: student.sectionId?._id || student.sectionId || '',
      parentName: student.parentName || '',
      parentMobileNumber: student.parentMobileNumber || '',
      parentEmail: student.parentEmail || '',
      accountStatus: student.accountStatus || 'active',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const errors: Partial<Record<keyof StudentFormValues, string>> = {};

    if (form.fullName.trim().length < 2) {
      errors.fullName = 'Student Name must be at least 2 characters.';
    }
    if (form.registerNumber.trim().length < 2) {
      errors.registerNumber = 'Register Number is required.';
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = 'Please enter a valid student email address.';
    }
    if (!PHONE_REGEX.test(form.mobileNumber.trim())) {
      errors.mobileNumber = 'Please enter a valid student phone number.';
    }
    if (!form.departmentId) errors.departmentId = 'Department is required.';
    if (!form.academicYearId) errors.academicYearId = 'Academic Year is required.';
    if (!form.semesterId) errors.semesterId = 'Semester is required.';
    if (!form.sectionId) errors.sectionId = 'Section is required.';
    if (form.parentEmail.trim() && !EMAIL_REGEX.test(form.parentEmail.trim())) {
      errors.parentEmail = 'Please enter a valid parent email address.';
    }
    if (form.parentMobileNumber.trim() && !PHONE_REGEX.test(form.parentMobileNumber.trim())) {
      errors.parentMobileNumber = 'Please enter a valid parent phone number.';
    }

    if (!editingId) {
      if (form.password.length < 8) {
        errors.password = 'Password must be at least 8 characters.';
      } else if (!/[A-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
        errors.password = 'Password must contain at least 1 uppercase letter and 1 number.';
      }
      if (form.confirmPassword !== form.password) {
        errors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError('Please correct the highlighted fields before saving.');
      return;
    }

    setFieldErrors({});
    const resolvedProgrammeId = form.programmeId || progs?.[0]?._id;
    const selectedSem = (sems || []).find((s: any) => s._id === form.semesterId);
    const selectedDept = (depts || []).find((d: any) => d._id === form.departmentId);
    const resolvedInstitutionId =
      selectedDept?.institutionId?._id ||
      selectedDept?.institutionId ||
      currentUser?.institutionId ||
      undefined;

    const payload: Record<string, any> = {
      institutionId: resolvedInstitutionId,
      fullName: form.fullName.trim(),
      registerNumber: form.registerNumber.trim().toUpperCase(),
      email: form.email.trim().toLowerCase(),
      mobileNumber: form.mobileNumber.trim(),
      departmentId: form.departmentId,
      programmeId: resolvedProgrammeId,
      academicYearId: form.academicYearId,
      semesterId: form.semesterId,
      currentSemesterNumber: selectedSem?.number || 1,
      sectionId: form.sectionId,
      parentName: form.parentName.trim() || undefined,
      parentMobileNumber: form.parentMobileNumber.trim() || undefined,
      parentEmail: form.parentEmail.trim().toLowerCase() || undefined,
      accountStatus: form.accountStatus,
    };

    if (!editingId) {
      payload.password = form.password;
    }

    saveStudent.mutate(payload);
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    if (resetForm.newPassword.length < 8) {
      setResetError('New password must be at least 8 characters.');
      return;
    }
    if (!/[A-Z]/.test(resetForm.newPassword) || !/[0-9]/.test(resetForm.newPassword)) {
      setResetError('Password must contain at least 1 uppercase letter and 1 number.');
      return;
    }
    if (resetForm.newPassword !== resetForm.confirmPassword) {
      setResetError('Passwords do not match.');
      return;
    }
    if (resetTarget) {
      resetPasswordMutation.mutate({ id: resetTarget._id, newPassword: resetForm.newPassword });
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/students/export', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'students.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      addToast('error', 'Export failed');
    }
  };

  const columns: Column<any>[] = [
    { key: 'registerNumber', header: 'Register No', render: (r) => <span className="font-mono text-xs font-semibold">{r.registerNumber}</span> },
    { key: 'fullName', header: 'Student Name', render: (r) => <span className="font-medium">{r.fullName}</span> },
    { key: 'departmentId', header: 'Department', sortValue: (r) => r.departmentId?.code || '', render: (r) => r.departmentId?.code || '-' },
    { key: 'semesterId', header: 'Semester', sortValue: (r) => r.semesterId?.name || '', render: (r) => r.semesterId?.name || '-' },
    { key: 'sectionId', header: 'Section', sortValue: (r) => r.sectionId?.name || '', render: (r) => r.sectionId?.name || '-' },
    { key: 'email', header: 'Email' },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setViewStudent(r)}
            className="p-1.5 rounded-lg text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            title="View Details"
            aria-label="View Details"
          >
            <Eye className="w-4 h-4" />
          </button>
          {canManageStudent && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(r)}
                className="p-1.5 rounded-lg text-[#475569] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Edit Student"
                aria-label="Edit Student"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(r);
                  setResetForm({ newPassword: '', confirmPassword: '' });
                  setResetError('');
                  setShowResetPassword(false);
                }}
                className="p-1.5 rounded-lg text-[#4F46E5] hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                title="Reset Password"
                aria-label="Reset Password"
              >
                <KeyRound className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(r)}
                className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                title="Delete Student"
                aria-label="Delete Student"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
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
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Students</h1>
            <p className="text-sm text-[#64748B]">Manage student profiles, login credentials, academic enrolments, and parent contacts.</p>
          </div>
          {canCreateStudent && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Student
            </button>
          )}
        </div>

        {isError ? (
          <div role="alert" className="card-surface p-6 border border-red-200 bg-red-50/70 text-sm text-[#DC2626]">
            {(error as any)?.response?.data?.message || 'Unable to load student records.'}
          </div>
        ) : (
        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search by name, register no, or email..."
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          filters={
            <div className="flex flex-wrap gap-2">
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">All Departments</option>
                {(depts || []).map((d: any) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            </div>
          }
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
          onExport={handleExport}
        />
        )}

        {/* Add / Edit Student Modal */}
        <Modal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingId(null);
            setFormError('');
          }}
          title={editingId ? 'Edit Student' : 'Add New Student'}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {formError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-3">
                Student &amp; Academic Details
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Student Name <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    required
                    placeholder="Full Name"
                    value={form.fullName}
                    onChange={(e) => {
                      setForm({ ...form, fullName: e.target.value });
                      if (fieldErrors.fullName) setFieldErrors({ ...fieldErrors, fullName: undefined });
                    }}
                    className={inputClass}
                  />
                  {fieldErrors.fullName && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.fullName}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Register Number (Login ID) <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    required
                    placeholder="e.g. 21CS001"
                    value={form.registerNumber}
                    onChange={(e) => {
                      setForm({ ...form, registerNumber: e.target.value.toUpperCase() });
                      if (fieldErrors.registerNumber) setFieldErrors({ ...fieldErrors, registerNumber: undefined });
                    }}
                    className={`${inputClass} uppercase font-mono`}
                  />
                  {fieldErrors.registerNumber && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.registerNumber}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Email Address <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    required
                    type="email"
                    placeholder="student@college.edu"
                    value={form.email}
                    onChange={(e) => {
                      setForm({ ...form, email: e.target.value });
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: undefined });
                    }}
                    className={inputClass}
                  />
                  {fieldErrors.email && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.email}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Phone Number <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    required
                    type="tel"
                    placeholder="+91 9876543210"
                    value={form.mobileNumber}
                    onChange={(e) => {
                      setForm({ ...form, mobileNumber: e.target.value });
                      if (fieldErrors.mobileNumber) setFieldErrors({ ...fieldErrors, mobileNumber: undefined });
                    }}
                    className={inputClass}
                  />
                  {fieldErrors.mobileNumber && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.mobileNumber}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Department <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={form.departmentId}
                    onChange={(e) => {
                      setForm({ ...form, departmentId: e.target.value });
                      if (fieldErrors.departmentId) setFieldErrors({ ...fieldErrors, departmentId: undefined });
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Department</option>
                    {(depts || []).map((d: any) => (
                      <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                  </select>
                  {fieldErrors.departmentId && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.departmentId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Year <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={form.academicYearId}
                    onChange={(e) => {
                      setForm({ ...form, academicYearId: e.target.value });
                      if (fieldErrors.academicYearId) setFieldErrors({ ...fieldErrors, academicYearId: undefined });
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Academic Year</option>
                    {(years || []).map((y: any) => (
                      <option key={y._id} value={y._id}>{y.name}</option>
                    ))}
                  </select>
                  {fieldErrors.academicYearId && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.academicYearId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Semester <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={form.semesterId}
                    onChange={(e) => {
                      setForm({ ...form, semesterId: e.target.value });
                      if (fieldErrors.semesterId) setFieldErrors({ ...fieldErrors, semesterId: undefined });
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Semester</option>
                    {(sems || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                  {fieldErrors.semesterId && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.semesterId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Section <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={form.sectionId}
                    onChange={(e) => {
                      setForm({ ...form, sectionId: e.target.value });
                      if (fieldErrors.sectionId) setFieldErrors({ ...fieldErrors, sectionId: undefined });
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Section</option>
                    {(sections || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.name}</option>
                    ))}
                  </select>
                  {fieldErrors.sectionId && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.sectionId}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Parent Name</label>
                  <input
                    placeholder="Parent / Guardian Name"
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Parent Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+91 9876543210"
                    value={form.parentMobileNumber}
                    onChange={(e) => setForm({ ...form, parentMobileNumber: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.parentMobileNumber && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.parentMobileNumber}</p>}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Parent Email</label>
                  <input
                    type="email"
                    placeholder="parent@example.com"
                    value={form.parentEmail}
                    onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                    className={inputClass}
                  />
                  {fieldErrors.parentEmail && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.parentEmail}</p>}
                </div>
              </div>
            </div>

            {/* Login Credentials Section (Add Student) */}
            {!editingId && (
              <div className="pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                  Login Credentials
                </h4>
                <p className="text-[11px] text-[#64748B] mb-3">
                  The student can sign in using their Register Number ({form.registerNumber || 'Register No'}) or Email Address.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="student-password" className="block text-xs font-semibold mb-1.5">
                      Password <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-password"
                        required
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Min 8 chars, 1 uppercase, 1 number"
                        value={form.password}
                        onChange={(e) => {
                          setForm({ ...form, password: e.target.value });
                          if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: undefined });
                        }}
                        className={`${inputClass} pl-9 pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((p) => !p)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.password}</p>}
                  </div>

                  <div>
                    <label htmlFor="student-confirm-password" className="block text-xs font-semibold mb-1.5">
                      Confirm Password <span className="text-[#DC2626]">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="student-confirm-password"
                        required
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="Re-enter password"
                        value={form.confirmPassword}
                        onChange={(e) => {
                          setForm({ ...form, confirmPassword: e.target.value });
                          if (fieldErrors.confirmPassword) {
                            setFieldErrors({ ...fieldErrors, confirmPassword: undefined });
                          }
                        }}
                        className={`${inputClass} pl-9 pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((p) => !p)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword && <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.confirmPassword}</p>}
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                  setFormError('');
                }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#475569] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveStudent.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {saveStudent.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : 'Save Student'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Reset Student Password Modal */}
        <Modal
          open={Boolean(resetTarget)}
          onClose={() => {
            setResetTarget(null);
            setResetError('');
          }}
          title="Reset Student Password"
          maxWidth="max-w-md"
        >
          {resetTarget && (
            <form onSubmit={handleResetPasswordSubmit} noValidate className="space-y-4">
              <p className="text-xs text-[#64748B]">
                Set a new login password for <strong>{resetTarget.fullName}</strong> ({resetTarget.registerNumber}).
              </p>

              {resetError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  {resetError}
                </div>
              )}

              <div>
                <label htmlFor="reset-new-password" className="block text-xs font-semibold mb-1.5">
                  New Password <span className="text-[#DC2626]">*</span>
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-new-password"
                    required
                    type={showResetPassword ? 'text' : 'password'}
                    placeholder="Min 8 chars, 1 uppercase, 1 number"
                    value={resetForm.newPassword}
                    onChange={(e) => setResetForm({ ...resetForm, newPassword: e.target.value })}
                    className={`${inputClass} pl-9 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((p) => !p)}
                    aria-label={showResetPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B]"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="reset-confirm-password" className="block text-xs font-semibold mb-1.5">
                  Confirm New Password <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="reset-confirm-password"
                  required
                  type={showResetPassword ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={resetForm.confirmPassword}
                  onChange={(e) => setResetForm({ ...resetForm, confirmPassword: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(null);
                    setResetError('');
                  }}
                  className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {resetPasswordMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  Update Password
                </button>
              </div>
            </form>
          )}
        </Modal>

        {/* View Student Details Modal */}
        <Modal
          open={Boolean(viewStudent)}
          onClose={() => setViewStudent(null)}
          title="Student Details"
          maxWidth="max-w-xl"
        >
          {viewStudent && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#64748B]">Student Name</p>
                  <p className="font-semibold">{viewStudent.fullName}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Register Number (Login ID)</p>
                  <p className="font-mono font-semibold">{viewStudent.registerNumber}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Email</p>
                  <p className="font-medium">{viewStudent.email}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Phone Number</p>
                  <p className="font-medium">{viewStudent.mobileNumber || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Department</p>
                  <p className="font-medium">{viewStudent.departmentId?.name || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Semester &amp; Section</p>
                  <p className="font-medium">
                    {viewStudent.semesterId?.name || '-'} • Sec {viewStudent.sectionId?.name || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Parent Name</p>
                  <p className="font-medium">{viewStudent.parentName || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#64748B]">Parent Contact</p>
                  <p className="font-medium">
                    {viewStudent.parentMobileNumber || '-'}
                    {viewStudent.parentEmail ? ` • ${viewStudent.parentEmail}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
                <Link
                  to={`/students/${viewStudent._id}`}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  Open Full Academic Profile →
                </Link>
                <button
                  type="button"
                  onClick={() => setViewStudent(null)}
                  className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        <AdminAddUserModal open={addOpen} onClose={() => setAddOpen(false)} defaultRole="STUDENT" />

        {/* Delete Student Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Student"
          message={`Are you sure you want to delete student "${deleteTarget?.fullName || ''}" (${deleteTarget?.registerNumber || ''})? This will also remove their enrolment and user account.`}
          isLoading={deleteStudent.isPending}
          onConfirm={() => deleteTarget && deleteStudent.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
