import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { api } from '../../services/api';
import { useToastStore } from '../ui/Toast';
import { useAuthStore } from '../../store/authStore';

export type AdminCreatableRole =
  | 'STUDENT'
  | 'FACULTY'
  | 'SECURITY'
  | 'PARENT'
  | 'COLLEGE_ADMIN'
  | 'SUPER_ADMIN';

interface AdminAddUserModalProps {
  open: boolean;
  onClose: () => void;
  defaultRole?: AdminCreatableRole;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  role: 'STUDENT' as AdminCreatableRole,
  loginId: '',
  password: '',
  confirmPassword: '',
  // Student
  registerNumber: '',
  departmentId: '',
  programmeId: '',
  academicYearId: '',
  batchId: '',
  semesterId: '',
  sectionId: '',
  // Faculty
  employeeId: '',
  designation: 'Assistant Professor',
  subject: '',
  // Security
  securityId: '',
  campus: '',
  shift: 'Morning',
  assignedLocation: '',
  // Parent
  parentName: '',
  relationship: 'Father',
  studentId: '',
  parentMobileNumber: '',
};

export function AdminAddUserModal({ open, onClose, defaultRole = 'STUDENT' }: AdminAddUserModalProps) {
  const currentUser = useAuthStore((s) => s.user);
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const isHod = currentUser?.role === 'HOD';
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const [form, setForm] = useState({ ...INITIAL_FORM, role: defaultRole });
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ ...INITIAL_FORM, role: defaultRole });
      setFormError('');
      setShowPassword(false);
      setShowConfirmPassword(false);
    }
  }, [open, defaultRole]);

  const { data: depts } = useQuery({
    queryKey: ['depts-dd'],
    queryFn: async () => (await api.get('/departments?limit=100')).data.data,
    enabled: open,
  });
  const { data: progs } = useQuery({
    queryKey: ['progs-dd'],
    queryFn: async () => (await api.get('/programmes?limit=100')).data.data,
    enabled: open && form.role === 'STUDENT',
  });
  const { data: years } = useQuery({
    queryKey: ['years-dd'],
    queryFn: async () => (await api.get('/academic-years?limit=100')).data.data,
    enabled: open && form.role === 'STUDENT',
  });
  const { data: batches } = useQuery({
    queryKey: ['batches-dd'],
    queryFn: async () => (await api.get('/batches?limit=100')).data.data,
    enabled: open && form.role === 'STUDENT',
  });
  const { data: sems } = useQuery({
    queryKey: ['sems-dd'],
    queryFn: async () => (await api.get('/semesters?limit=100')).data.data,
    enabled: open && form.role === 'STUDENT',
  });
  const { data: sections } = useQuery({
    queryKey: ['secs-dd'],
    queryFn: async () => (await api.get('/sections?limit=100')).data.data,
    enabled: open && form.role === 'STUDENT',
  });
  const { data: subjects } = useQuery({
    queryKey: ['subs-dd'],
    queryFn: async () => (await api.get('/subjects?limit=100')).data.data,
    enabled: open && form.role === 'FACULTY',
  });
  const { data: campuses } = useQuery({
    queryKey: ['campuses-dd'],
    queryFn: async () => (await api.get('/campuses?limit=50')).data.data,
    enabled: open && form.role === 'SECURITY',
  });
  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=200')).data.data,
    enabled: open && form.role === 'PARENT',
  });

  const createUser = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => api.post('/users', payload),
    onSuccess: (_res, variables) => {
      addToast('success', `User account created for ${variables.fullName} (${variables.role})`);
      qc.invalidateQueries({ queryKey: ['users'] });
      qc.invalidateQueries({ queryKey: ['students'] });
      qc.invalidateQueries({ queryKey: ['faculty'] });
      qc.invalidateQueries({ queryKey: ['security'] });
      qc.invalidateQueries({ queryKey: ['parents'] });
      onClose();
    },
    onError: (err: unknown) => {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      const msg = axiosErr?.response?.data?.message || 'Failed to create user account';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const effectiveName = (form.role === 'PARENT' ? form.parentName || form.fullName : form.fullName).trim();
    const effectivePhone = (form.role === 'PARENT' ? form.parentMobileNumber || form.phone : form.phone).trim();

    if (effectiveName.length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (!PHONE_REGEX.test(effectivePhone)) {
      setFormError('Please enter a valid mobile number.');
      return;
    }
    if (!form.loginId.trim()) {
      setFormError('Login ID is required.');
      return;
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setFormError('Password and Confirm Password do not match.');
      return;
    }

    if (form.role === 'STUDENT') {
      if (!form.registerNumber.trim()) {
        setFormError('Register number is required for students.');
        return;
      }
      if (!form.departmentId || !form.programmeId || !form.academicYearId || !form.semesterId || !form.sectionId) {
        setFormError('Department, Programme, Academic Year, Semester, and Section are required for students.');
        return;
      }
    } else if (form.role === 'FACULTY') {
      if (!form.employeeId.trim() || !form.departmentId || !form.designation.trim()) {
        setFormError('Employee ID, Department, and Designation are required for faculty.');
        return;
      }
    } else if (form.role === 'SECURITY') {
      if (!form.securityId.trim() || !form.campus.trim() || !form.shift.trim() || !form.assignedLocation.trim()) {
        setFormError('Security ID, Campus, Shift, and Assigned Location are required for security personnel.');
        return;
      }
    } else if (form.role === 'PARENT') {
      if (!form.studentId) {
        setFormError('Linked student is required for parent accounts.');
        return;
      }
    }

    createUser.mutate({
      fullName: effectiveName,
      email: form.email.trim().toLowerCase(),
      phone: effectivePhone,
      mobileNumber: effectivePhone,
      role: form.role,
      loginId: form.loginId.trim(),
      institutionalId: form.loginId.trim(),
      password: form.password,
      confirmPassword: form.confirmPassword,
      ...(form.role === 'STUDENT'
        ? {
            registerNumber: form.registerNumber.trim(),
            departmentId: form.departmentId,
            programmeId: form.programmeId,
            academicYearId: form.academicYearId,
            batchId: form.batchId || undefined,
            semesterId: form.semesterId,
            sectionId: form.sectionId,
          }
        : {}),
      ...(form.role === 'FACULTY'
        ? {
            employeeId: form.employeeId.trim(),
            departmentId: form.departmentId,
            designation: form.designation.trim(),
            subject: form.subject.trim() || undefined,
          }
        : {}),
      ...(form.role === 'SECURITY'
        ? {
            securityId: form.securityId.trim(),
            campus: form.campus.trim(),
            shift: form.shift.trim(),
            assignedLocation: form.assignedLocation.trim(),
          }
        : {}),
      ...(form.role === 'PARENT'
        ? {
            parentName: effectiveName,
            relationship: form.relationship,
            studentId: form.studentId,
            parentMobileNumber: effectivePhone,
          }
        : {}),
    });
  };

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <Modal open={open} onClose={onClose} title="Add New User" maxWidth="max-w-2xl">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
            {formError}
          </div>
        )}

        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">Common Account Details</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="add-user-role" className="block text-xs font-semibold mb-1">Role *</label>
              <select
                id="add-user-role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as AdminCreatableRole })}
                className={inputClass}
              >
                <option value="STUDENT">Student</option>
                {!isHod && <option value="FACULTY">Faculty</option>}
                {!isHod && <option value="SECURITY">Security</option>}
                <option value="PARENT">Parent</option>
                {isSuperAdmin && <option value="COLLEGE_ADMIN">Admin</option>}
                {isSuperAdmin && <option value="SUPER_ADMIN">Super Admin</option>}
              </select>
            </div>

            <div>
              <label htmlFor="add-user-login-id" className="block text-xs font-semibold mb-1">Login ID *</label>
              <input
                id="add-user-login-id"
                required
                placeholder="e.g. 21CS001 or FAC001"
                value={form.loginId}
                onChange={(e) => setForm({ ...form, loginId: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="add-user-fullname" className="block text-xs font-semibold mb-1">Full Name *</label>
              <input
                id="add-user-fullname"
                required
                placeholder="Enter full name"
                value={form.fullName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    fullName: e.target.value,
                    ...(form.role === 'PARENT' ? { parentName: e.target.value } : {}),
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="add-user-email" className="block text-xs font-semibold mb-1">Email Address *</label>
              <input
                id="add-user-email"
                required
                type="email"
                placeholder="user@campussync.example"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="add-user-phone" className="block text-xs font-semibold mb-1">Mobile Number *</label>
              <input
                id="add-user-phone"
                required
                type="tel"
                placeholder="+91 9876543210"
                value={form.phone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    phone: e.target.value,
                    ...(form.role === 'PARENT' ? { parentMobileNumber: e.target.value } : {}),
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="hidden sm:block" />

            <div>
              <label htmlFor="add-user-password" className="block text-xs font-semibold mb-1">Password (min 8 chars) *</label>
              <div className="relative">
                <input
                  id="add-user-password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Set password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="add-user-confirm-password" className="block text-xs font-semibold mb-1">Confirm Password *</label>
              <div className="relative">
                <input
                  id="add-user-confirm-password"
                  required
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A]"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Role-Specific Fields */}
        {form.role === 'STUDENT' && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2">Student Profile Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="stu-regno" className="block text-xs font-semibold mb-1">Register Number *</label>
                <input
                  id="stu-regno"
                  required
                  placeholder="e.g. 21CS001"
                  value={form.registerNumber}
                  onChange={(e) => setForm({ ...form, registerNumber: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="stu-dept" className="block text-xs font-semibold mb-1">Department *</label>
                <select
                  id="stu-dept"
                  required
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Department</option>
                  {(depts || []).map((d: any) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-prog" className="block text-xs font-semibold mb-1">Programme *</label>
                <select
                  id="stu-prog"
                  required
                  value={form.programmeId}
                  onChange={(e) => setForm({ ...form, programmeId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Programme</option>
                  {(progs || []).map((p: any) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-year" className="block text-xs font-semibold mb-1">Academic Year *</label>
                <select
                  id="stu-year"
                  required
                  value={form.academicYearId}
                  onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Academic Year</option>
                  {(years || []).map((y: any) => (
                    <option key={y._id} value={y._id}>{y.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-batch" className="block text-xs font-semibold mb-1">Batch</label>
                <select
                  id="stu-batch"
                  value={form.batchId}
                  onChange={(e) => setForm({ ...form, batchId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Batch (optional)</option>
                  {(batches || []).map((b: any) => (
                    <option key={b._id} value={b._id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-sem" className="block text-xs font-semibold mb-1">Semester *</label>
                <select
                  id="stu-sem"
                  required
                  value={form.semesterId}
                  onChange={(e) => setForm({ ...form, semesterId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Semester</option>
                  {(sems || []).map((s: any) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="stu-sec" className="block text-xs font-semibold mb-1">Section *</label>
                <select
                  id="stu-sec"
                  required
                  value={form.sectionId}
                  onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Section</option>
                  {(sections || []).map((s: any) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {form.role === 'FACULTY' && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2">Faculty Profile Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="fac-empid" className="block text-xs font-semibold mb-1">Employee ID *</label>
                <input
                  id="fac-empid"
                  required
                  placeholder="e.g. FAC001"
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="fac-dept" className="block text-xs font-semibold mb-1">Department *</label>
                <select
                  id="fac-dept"
                  required
                  value={form.departmentId}
                  onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Department</option>
                  {(depts || []).map((d: any) => (
                    <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fac-desig" className="block text-xs font-semibold mb-1">Designation *</label>
                <input
                  id="fac-desig"
                  required
                  placeholder="e.g. Assistant Professor"
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="fac-subject" className="block text-xs font-semibold mb-1">Subject</label>
                <input
                  id="fac-subject"
                  list="faculty-subjects-list"
                  placeholder="e.g. Data Structures"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className={inputClass}
                />
                <datalist id="faculty-subjects-list">
                  {(subjects || []).map((sub: any) => (
                    <option key={sub._id} value={`${sub.name} (${sub.code})`} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>
        )}

        {form.role === 'SECURITY' && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2">Security Profile Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sec-id" className="block text-xs font-semibold mb-1">Security ID *</label>
                <input
                  id="sec-id"
                  required
                  placeholder="e.g. SEC001"
                  value={form.securityId}
                  onChange={(e) => setForm({ ...form, securityId: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sec-campus" className="block text-xs font-semibold mb-1">Campus *</label>
                <input
                  id="sec-campus"
                  required
                  list="security-campuses-list"
                  placeholder="e.g. Main Campus"
                  value={form.campus}
                  onChange={(e) => setForm({ ...form, campus: e.target.value })}
                  className={inputClass}
                />
                <datalist id="security-campuses-list">
                  {(campuses || []).map((c: any) => (
                    <option key={c._id} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="sec-shift" className="block text-xs font-semibold mb-1">Shift *</label>
                <select
                  id="sec-shift"
                  required
                  value={form.shift}
                  onChange={(e) => setForm({ ...form, shift: e.target.value })}
                  className={inputClass}
                >
                  <option value="Morning">Morning (06:00 - 14:00)</option>
                  <option value="Afternoon">Afternoon (14:00 - 22:00)</option>
                  <option value="Night">Night (22:00 - 06:00)</option>
                  <option value="Rotational">Rotational</option>
                </select>
              </div>
              <div>
                <label htmlFor="sec-location" className="block text-xs font-semibold mb-1">Assigned Location *</label>
                <input
                  id="sec-location"
                  required
                  placeholder="e.g. Main Gate"
                  value={form.assignedLocation}
                  onChange={(e) => setForm({ ...form, assignedLocation: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        )}

        {form.role === 'PARENT' && (
          <div className="pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-2">Parent Profile Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="par-name" className="block text-xs font-semibold mb-1">Parent Name *</label>
                <input
                  id="par-name"
                  required
                  placeholder="Parent full name"
                  value={form.parentName}
                  onChange={(e) => setForm({ ...form, parentName: e.target.value, fullName: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="par-rel" className="block text-xs font-semibold mb-1">Relationship *</label>
                <select
                  id="par-rel"
                  required
                  value={form.relationship}
                  onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                  className={inputClass}
                >
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="par-student" className="block text-xs font-semibold mb-1">Linked Student *</label>
                <select
                  id="par-student"
                  required
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Student</option>
                  {(students || []).map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {s.fullName} ({s.registerNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="par-mobile" className="block text-xs font-semibold mb-1">Parent Mobile Number *</label>
                <input
                  id="par-mobile"
                  required
                  type="tel"
                  placeholder="+91 9876543210"
                  value={form.parentMobileNumber}
                  onChange={(e) => setForm({ ...form, parentMobileNumber: e.target.value, phone: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm font-medium text-[#475569]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createUser.isPending}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60"
          >
            {createUser.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Create User
          </button>
        </div>
      </form>
    </Modal>
  );
}
