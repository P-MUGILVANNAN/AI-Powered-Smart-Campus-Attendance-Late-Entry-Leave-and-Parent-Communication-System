import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

type TabKey =
  | 'institutions'
  | 'campuses'
  | 'departments'
  | 'programmes'
  | 'academic-years'
  | 'batches'
  | 'semesters'
  | 'sections'
  | 'subjects'
  | 'classrooms'
  | 'periods'
  | 'holidays';

const TABS: { key: TabKey; label: string; singular: string }[] = [
  { key: 'institutions', label: 'Institutions', singular: 'Institution' },
  { key: 'campuses', label: 'Campuses', singular: 'Campus' },
  { key: 'departments', label: 'Departments', singular: 'Department' },
  { key: 'programmes', label: 'Programmes', singular: 'Programme' },
  { key: 'academic-years', label: 'Academic Years', singular: 'Academic Year' },
  { key: 'batches', label: 'Batches', singular: 'Batch' },
  { key: 'semesters', label: 'Semesters', singular: 'Semester' },
  { key: 'sections', label: 'Sections', singular: 'Section' },
  { key: 'subjects', label: 'Subjects', singular: 'Subject' },
  { key: 'classrooms', label: 'Classrooms', singular: 'Classroom' },
  { key: 'periods', label: 'Periods', singular: 'Period' },
  { key: 'holidays', label: 'Holidays', singular: 'Holiday' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

function getInitialFormData(tab: TabKey, defaultInstitutionId: string): Record<string, any> {
  const base: Record<string, any> = {
    institutionId: defaultInstitutionId,
    status: 'active',
  };
  switch (tab) {
    case 'institutions':
      return { country: 'India', status: 'active' };
    case 'campuses':
      return { ...base, isMainCampus: false };
    case 'programmes':
      return { ...base, degreeType: 'UG', durationYears: 4, totalSemesters: 8 };
    case 'academic-years':
      return { ...base, isCurrent: false, status: 'active' };
    case 'batches': {
      const y = new Date().getFullYear();
      return { ...base, startYear: y, endYear: y + 4, status: 'active' };
    }
    case 'semesters':
      return { ...base, number: 1, isCurrent: false, status: 'active' };
    case 'sections':
      return { ...base, capacity: 60 };
    case 'subjects':
      return {
        ...base,
        semesterNumber: 1,
        subjectType: 'THEORY',
        credits: 3,
        weeklyPeriods: 4,
        attendanceRequirement: 75,
      };
    case 'classrooms':
      return { ...base, capacity: 60, roomType: 'LECTURE_HALL' };
    case 'periods':
      return { ...base, periodNumber: 1, startTime: '09:00', endTime: '09:50', isBreak: false };
    case 'holidays':
      return { ...base, holidayType: 'PUBLIC', affectsAttendance: true };
    default:
      return base;
  }
}

function validateTabForm(tab: TabKey, form: Record<string, any>, isSuperAdmin: boolean): Record<string, string> {
  const errs: Record<string, string> = {};

  if (tab !== 'institutions' && isSuperAdmin && !form.institutionId) {
    errs.institutionId = 'Institution is required.';
  }

  if (!String(form.name || '').trim() || String(form.name || '').trim().length < 2) {
    errs.name = 'Name must be at least 2 characters.';
  }

  if (['institutions', 'campuses', 'departments', 'programmes', 'subjects', 'classrooms'].includes(tab)) {
    if (!String(form.code || '').trim() || String(form.code || '').trim().length < 2) {
      errs.code = 'Code is required (at least 2 characters).';
    }
  }

  if (tab === 'institutions') {
    if (!EMAIL_REGEX.test(String(form.email || '').trim())) {
      errs.email = 'Valid email address is required.';
    }
    if (!PHONE_REGEX.test(String(form.phone || '').trim())) {
      errs.phone = 'Valid phone number is required.';
    }
    if (!String(form.address || '').trim()) errs.address = 'Address is required.';
    if (!String(form.city || '').trim()) errs.city = 'City is required.';
    if (!String(form.state || '').trim()) errs.state = 'State is required.';
  }

  if (tab === 'campuses') {
    if (!String(form.address || '').trim()) errs.address = 'Address is required.';
    if (!String(form.city || '').trim()) errs.city = 'City is required.';
    if (form.contactEmail && !EMAIL_REGEX.test(String(form.contactEmail).trim())) {
      errs.contactEmail = 'Valid email address is required.';
    }
  }

  if (['programmes', 'sections', 'subjects'].includes(tab) && !form.departmentId) {
    errs.departmentId = 'Department is required.';
  }

  if (['batches', 'sections', 'subjects'].includes(tab) && !form.programmeId) {
    errs.programmeId = 'Programme is required.';
  }

  if (tab === 'programmes') {
    if (!form.durationYears || Number(form.durationYears) < 1) errs.durationYears = 'Duration must be at least 1 year.';
    if (!form.totalSemesters || Number(form.totalSemesters) < 1) errs.totalSemesters = 'Total semesters is required.';
  }

  if (['academic-years', 'semesters'].includes(tab)) {
    if (!form.startDate) errs.startDate = 'Start date is required.';
    if (!form.endDate) errs.endDate = 'End date is required.';
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      errs.endDate = 'End date must be after start date.';
    }
  }

  if (tab === 'semesters') {
    if (!form.academicYearId) errs.academicYearId = 'Academic Year is required.';
    if (!form.number || Number(form.number) < 1 || Number(form.number) > 12) {
      errs.number = 'Semester number must be between 1 and 12.';
    }
  }

  if (tab === 'batches') {
    if (!form.startYear) errs.startYear = 'Start year is required.';
    if (!form.endYear) errs.endYear = 'End year is required.';
    if (form.startYear && form.endYear && Number(form.endYear) < Number(form.startYear)) {
      errs.endYear = 'End year must be >= start year.';
    }
  }

  if (tab === 'sections' && !form.semesterId) {
    errs.semesterId = 'Semester is required.';
  }

  if (tab === 'subjects') {
    if (!form.semesterNumber || Number(form.semesterNumber) < 1 || Number(form.semesterNumber) > 12) {
      errs.semesterNumber = 'Semester number must be between 1 and 12.';
    }
  }

  if (tab === 'periods') {
    if (!form.periodNumber || Number(form.periodNumber) < 1) errs.periodNumber = 'Period number is required.';
    if (!form.startTime) errs.startTime = 'Start time is required.';
    if (!form.endTime) errs.endTime = 'End time is required.';
  }

  if (tab === 'holidays' && !form.date) {
    errs.date = 'Holiday date is required.';
  }

  return errs;
}

export function AcademicsPage() {
  const currentUser = useAuthStore((s) => s.user);
  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';

  const [activeTab, setActiveTab] = useState<TabKey>('departments');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({ status: 'active' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const [viewRecord, setViewRecord] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['academics', activeTab, page, limit, search, statusFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(search ? { search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      return (await api.get(`/${activeTab}?${qs}`)).data;
    },
  });

  const { data: institutionsRes } = useQuery({
    queryKey: ['institutions-dd'],
    queryFn: async () => (await api.get('/institutions?limit=100')).data.data,
    enabled: isSuperAdmin,
  });
  const { data: campusesRes } = useQuery({
    queryKey: ['campuses-all'],
    queryFn: async () => (await api.get('/campuses?limit=100')).data.data,
  });
  const { data: deptsRes } = useQuery({
    queryKey: ['departments-all'],
    queryFn: async () => (await api.get('/departments?limit=100')).data.data,
  });
  const { data: progsRes } = useQuery({
    queryKey: ['programmes-all'],
    queryFn: async () => (await api.get('/programmes?limit=100')).data.data,
  });
  const { data: yearsRes } = useQuery({
    queryKey: ['years-all'],
    queryFn: async () => (await api.get('/academic-years?limit=100')).data.data,
  });
  const { data: batchesRes } = useQuery({
    queryKey: ['batches-all'],
    queryFn: async () => (await api.get('/batches?limit=100')).data.data,
  });
  const { data: semsRes } = useQuery({
    queryKey: ['semesters-all'],
    queryFn: async () => (await api.get('/semesters?limit=100')).data.data,
  });
  const { data: roomsRes } = useQuery({
    queryKey: ['classrooms-all'],
    queryFn: async () => (await api.get('/classrooms?limit=100')).data.data,
  });
  const { data: staffUsersRes } = useQuery({
    queryKey: ['hod-candidates'],
    queryFn: async () => (await api.get('/users?limit=100')).data.data,
    enabled: activeTab === 'departments',
  });

  const hodCandidates = (staffUsersRes || []).filter((u: any) =>
    ['HOD', 'FACULTY', 'CLASS_ADVISOR', 'COLLEGE_ADMIN'].includes(u.role)
  );

  // Dependent hierarchy filtering inside the form
  const activeInstitutionId = formData.institutionId || currentUser?.institutionId || '';

  const instCampuses = useMemo(
    () =>
      (campusesRes || []).filter(
        (c: any) => !activeInstitutionId || (c.institutionId?._id || c.institutionId) === activeInstitutionId
      ),
    [campusesRes, activeInstitutionId]
  );

  const instDepts = useMemo(
    () =>
      (deptsRes || []).filter(
        (d: any) => !activeInstitutionId || (d.institutionId?._id || d.institutionId) === activeInstitutionId
      ),
    [deptsRes, activeInstitutionId]
  );

  const deptProgrammes = useMemo(
    () =>
      (progsRes || []).filter((p: any) => {
        if (activeInstitutionId && (p.institutionId?._id || p.institutionId) !== activeInstitutionId) return false;
        if (formData.departmentId && (p.departmentId?._id || p.departmentId) !== formData.departmentId) return false;
        return true;
      }),
    [progsRes, activeInstitutionId, formData.departmentId]
  );

  const instYears = useMemo(
    () =>
      (yearsRes || []).filter(
        (y: any) => !activeInstitutionId || (y.institutionId?._id || y.institutionId) === activeInstitutionId
      ),
    [yearsRes, activeInstitutionId]
  );

  const progBatches = useMemo(
    () =>
      (batchesRes || []).filter((b: any) => {
        if (activeInstitutionId && (b.institutionId?._id || b.institutionId) !== activeInstitutionId) return false;
        if (formData.programmeId && (b.programmeId?._id || b.programmeId) !== formData.programmeId) return false;
        return true;
      }),
    [batchesRes, activeInstitutionId, formData.programmeId]
  );

  const instSemesters = useMemo(
    () =>
      (semsRes || []).filter(
        (s: any) => !activeInstitutionId || (s.institutionId?._id || s.institutionId) === activeInstitutionId
      ),
    [semsRes, activeInstitutionId]
  );

  const instClassrooms = useMemo(
    () =>
      (roomsRes || []).filter(
        (r: any) => !activeInstitutionId || (r.institutionId?._id || r.institutionId) === activeInstitutionId
      ),
    [roomsRes, activeInstitutionId]
  );

  const invalidateRelated = () => {
    qc.invalidateQueries({ queryKey: ['academics', activeTab] });
    qc.invalidateQueries({ queryKey: ['institutions-dd'] });
    qc.invalidateQueries({ queryKey: ['campuses-all'] });
    qc.invalidateQueries({ queryKey: ['departments-all'] });
    qc.invalidateQueries({ queryKey: ['programmes-all'] });
    qc.invalidateQueries({ queryKey: ['years-all'] });
    qc.invalidateQueries({ queryKey: ['batches-all'] });
    qc.invalidateQueries({ queryKey: ['semesters-all'] });
    qc.invalidateQueries({ queryKey: ['classrooms-all'] });
    qc.invalidateQueries({ queryKey: ['depts-dd'] });
    qc.invalidateQueries({ queryKey: ['progs-dd'] });
    qc.invalidateQueries({ queryKey: ['years-dd'] });
    qc.invalidateQueries({ queryKey: ['sems-dd'] });
    qc.invalidateQueries({ queryKey: ['secs-dd'] });
    qc.invalidateQueries({ queryKey: ['subs-dd'] });
    qc.invalidateQueries({ queryKey: ['periods-dd'] });
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/${activeTab}/${editingId}`, payload);
      }
      return api.post(`/${activeTab}`, payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Record updated successfully' : 'Record created successfully');
      setModalOpen(false);
      setEditingId(null);
      setFormData({});
      setFieldErrors({});
      setFormError('');
      invalidateRelated();
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Failed to save record';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/${activeTab}/${id}`),
    onSuccess: () => {
      addToast('success', 'Record deleted successfully');
      setDeleteTarget(null);
      invalidateRelated();
    },
    onError: (err: any) => {
      addToast('error', err?.response?.data?.message || 'Delete failed');
    },
  });

  const updateField = (key: string, value: any) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const openAddModal = () => {
    const defaultInst = currentUser?.institutionId || institutionsRes?.[0]?._id || '';
    setEditingId(null);
    setFormError('');
    setFieldErrors({});
    setFormData(getInitialFormData(activeTab, defaultInst));
    setModalOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingId(row._id);
    setFormError('');
    setFieldErrors({});
    setFormData({
      ...row,
      institutionId: row.institutionId?._id || row.institutionId || currentUser?.institutionId || '',
      campusId: row.campusId?._id || row.campusId || '',
      hodUserId: row.hodUserId?._id || row.hodUserId || '',
      departmentId: row.departmentId?._id || row.departmentId || '',
      programmeId: row.programmeId?._id || row.programmeId || '',
      academicYearId: row.academicYearId?._id || row.academicYearId || '',
      batchId: row.batchId?._id || row.batchId || '',
      semesterId: row.semesterId?._id || row.semesterId || '',
      classroomId: row.classroomId?._id || row.classroomId || '',
      startDate: row.startDate ? String(row.startDate).slice(0, 10) : '',
      endDate: row.endDate ? String(row.endDate).slice(0, 10) : '',
      date: row.date ? String(row.date).slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const errs = validateTabForm(activeTab, formData, isSuperAdmin);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setFormError('Please correct the highlighted fields before saving.');
      return;
    }

    const payload: Record<string, any> = {
      ...formData,
      name: String(formData.name || '').trim(),
    };
    if (payload.code) payload.code = String(payload.code).trim().toUpperCase();
    if (payload.email) payload.email = String(payload.email).trim().toLowerCase();

    // Clean empty optional ObjectId references so Mongoose does not attempt CastError on ""
    for (const refKey of ['campusId', 'hodUserId', 'batchId', 'classroomId', 'institutionId']) {
      if (payload[refKey] === '') delete payload[refKey];
    }

    saveMutation.mutate(payload);
  };

  const activeMeta = TABS.find((t) => t.key === activeTab)!;

  const columns: Column<any>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (r) => <span className="font-medium text-[#0F172A] dark:text-white">{r.name}</span>,
    },
    ...(activeTab !== 'academic-years' && activeTab !== 'batches' && activeTab !== 'semesters' && activeTab !== 'holidays'
      ? [
          {
            key: 'code',
            header: activeTab === 'periods' ? 'Period #' : 'Code',
            render: (r: any) => (
              <span className="font-mono text-xs font-semibold">
                {activeTab === 'periods' ? `P${r.periodNumber} (${r.startTime}-${r.endTime})` : r.code || '-'}
              </span>
            ),
          },
        ]
      : []),
    ...(activeTab === 'institutions'
      ? [
          { key: 'city', header: 'City', render: (r: any) => `${r.city || '-'}, ${r.state || '-'}` },
          { key: 'email', header: 'Email' },
        ]
      : []),
    ...(activeTab === 'departments'
      ? [
          {
            key: 'hodUserId',
            header: 'Head of Department',
            sortValue: (r: any) => r.hodUserId?.fullName || '',
            render: (r: any) => r.hodUserId?.fullName || 'Not Assigned',
          },
        ]
      : []),
    ...(activeTab === 'programmes' || activeTab === 'sections' || activeTab === 'subjects'
      ? [
          {
            key: 'departmentId',
            header: 'Department',
            sortValue: (r: any) => r.departmentId?.code || '',
            render: (r: any) => r.departmentId?.code || r.departmentId?.name || '-',
          },
        ]
      : []),
    ...(activeTab === 'batches'
      ? [
          { key: 'programmeId', header: 'Programme', render: (r: any) => r.programmeId?.code || r.programmeId?.name || '-' },
          { key: 'years', header: 'Duration', render: (r: any) => `${r.startYear}–${r.endYear}` },
        ]
      : []),
    ...(activeTab === 'semesters'
      ? [
          { key: 'academicYearId', header: 'Academic Year', render: (r: any) => r.academicYearId?.name || '-' },
          { key: 'number', header: 'Sem #' },
        ]
      : []),
    ...(activeTab === 'holidays'
      ? [
          { key: 'date', header: 'Date', render: (r: any) => new Date(r.date).toLocaleDateString() },
          { key: 'holidayType', header: 'Type', render: (r: any) => <StatusBadge status={r.holidayType} /> },
        ]
      : [{ key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status || 'active'} /> }]),
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewRecord(r)}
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
            title="Edit"
            aria-label="Edit"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 rounded-lg text-[#DC2626] hover:bg-red-50 dark:hover:bg-red-950/40"
            title="Delete"
            aria-label="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  const renderFieldError = (key: string) =>
    fieldErrors[key] ? <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors[key]}</p> : null;

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Academic Setup</h1>
            <p className="text-sm text-[#64748B]">
              Manage institutions, campuses, departments, programmes, semesters, sections, subjects, and holidays.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add {activeMeta.singular}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setPage(1);
                setStatusFilter('');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                activeTab === t.key
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder={`Search ${activeTab.replace(/-/g, ' ')}...`}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          filters={
            activeTab !== 'holidays' ? (
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                {['academic-years', 'semesters'].includes(activeTab) ? (
                  <>
                    <option value="upcoming">Upcoming</option>
                    <option value="completed">Completed</option>
                  </>
                ) : (
                  <option value="inactive">Inactive</option>
                )}
              </select>
            ) : undefined
          }
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />

        {/* Add / Edit Modal */}
        <Modal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingId(null);
            setFormError('');
            setFieldErrors({});
          }}
          title={editingId ? `Edit ${activeMeta.singular}` : `Add ${activeMeta.singular}`}
          maxWidth="max-w-2xl"
        >
          <form onSubmit={handleFormSubmit} noValidate className="space-y-4">
            {formError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Institution Selector for Super Admin on all non-institution tabs */}
              {activeTab !== 'institutions' && isSuperAdmin && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1.5">
                    Institution <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    value={formData.institutionId || ''}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        institutionId: e.target.value,
                        campusId: '',
                        departmentId: '',
                        programmeId: '',
                        academicYearId: '',
                        batchId: '',
                        semesterId: '',
                        classroomId: '',
                      }));
                      setFieldErrors((prev) => ({ ...prev, institutionId: '' }));
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Institution</option>
                    {(institutionsRes || []).map((inst: any) => (
                      <option key={inst._id} value={inst._id}>
                        {inst.name} ({inst.code})
                      </option>
                    ))}
                  </select>
                  {renderFieldError('institutionId')}
                </div>
              )}

              {/* Name (All tabs) */}
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {activeMeta.singular} Name <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  required
                  placeholder={`Enter ${activeMeta.singular.toLowerCase()} name`}
                  value={formData.name || ''}
                  onChange={(e) => updateField('name', e.target.value)}
                  className={inputClass}
                />
                {renderFieldError('name')}
              </div>

              {/* Code */}
              {['institutions', 'campuses', 'departments', 'programmes', 'subjects', 'classrooms'].includes(activeTab) && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    {activeMeta.singular} Code <span className="text-[#DC2626]">*</span>
                  </label>
                  <input
                    required
                    placeholder="e.g. CS01"
                    value={formData.code || ''}
                    onChange={(e) => updateField('code', e.target.value.toUpperCase())}
                    className={`${inputClass} uppercase`}
                  />
                  {renderFieldError('code')}
                </div>
              )}

              {/* INSTITUTIONS FIELDS */}
              {activeTab === 'institutions' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Email <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      type="email"
                      placeholder="admin@institution.edu"
                      value={formData.email || ''}
                      onChange={(e) => updateField('email', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('email')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Phone Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      type="tel"
                      placeholder="+91 9876543210"
                      value={formData.phone || ''}
                      onChange={(e) => updateField('phone', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('phone')}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5">
                      Address <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      placeholder="Street address"
                      value={formData.address || ''}
                      onChange={(e) => updateField('address', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('address')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      City <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      placeholder="City"
                      value={formData.city || ''}
                      onChange={(e) => updateField('city', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('city')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      State <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      placeholder="State"
                      value={formData.state || ''}
                      onChange={(e) => updateField('state', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('state')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Country</label>
                    <input
                      placeholder="India"
                      value={formData.country || ''}
                      onChange={(e) => updateField('country', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Postal Code</label>
                    <input
                      placeholder="e.g. 600001"
                      value={formData.pincode || ''}
                      onChange={(e) => updateField('pincode', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* CAMPUSES FIELDS */}
              {activeTab === 'campuses' && (
                <>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5">
                      Address <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      placeholder="Campus street address"
                      value={formData.address || ''}
                      onChange={(e) => updateField('address', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('address')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      City <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      required
                      placeholder="City"
                      value={formData.city || ''}
                      onChange={(e) => updateField('city', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('city')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Contact Email</label>
                    <input
                      type="email"
                      placeholder="campus@institution.edu"
                      value={formData.contactEmail || ''}
                      onChange={(e) => updateField('contactEmail', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('contactEmail')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Contact Phone</label>
                    <input
                      type="tel"
                      placeholder="+91 9876543210"
                      value={formData.contactPhone || ''}
                      onChange={(e) => updateField('contactPhone', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.isMainCampus)}
                        onChange={(e) => updateField('isMainCampus', e.target.checked)}
                      />
                      Main Campus
                    </label>
                  </div>
                </>
              )}

              {/* DEPARTMENTS FIELDS */}
              {activeTab === 'departments' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Campus (Optional)</label>
                    <select
                      value={formData.campusId || ''}
                      onChange={(e) => updateField('campusId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Campus</option>
                      {instCampuses.map((c: any) => (
                        <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Head of Department</label>
                    <select
                      value={formData.hodUserId || ''}
                      onChange={(e) => updateField('hodUserId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Head of Department</option>
                      {hodCandidates.map((u: any) => (
                        <option key={u._id} value={u._id}>
                          {u.fullName} ({u.role.replace(/_/g, ' ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5">Department Description</label>
                    <textarea
                      rows={3}
                      placeholder="Brief description of the department..."
                      value={formData.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* DEPARTMENT DEPENDENT DROPDOWN */}
              {['programmes', 'sections', 'subjects'].includes(activeTab) && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Department <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={formData.departmentId || ''}
                    onChange={(e) => {
                      setFormData((prev) => ({
                        ...prev,
                        departmentId: e.target.value,
                        programmeId: '',
                        batchId: '',
                      }));
                      setFieldErrors((prev) => ({ ...prev, departmentId: '' }));
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Department</option>
                    {instDepts.map((d: any) => (
                      <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                  {renderFieldError('departmentId')}
                </div>
              )}

              {/* PROGRAMME DEPENDENT DROPDOWN */}
              {['batches', 'sections', 'subjects'].includes(activeTab) && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Programme <span className="text-[#DC2626]">*</span>
                  </label>
                  <select
                    required
                    value={formData.programmeId || ''}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, programmeId: e.target.value, batchId: '' }));
                      setFieldErrors((prev) => ({ ...prev, programmeId: '' }));
                    }}
                    className={inputClass}
                  >
                    <option value="">Select Programme</option>
                    {deptProgrammes.map((p: any) => (
                      <option key={p._id} value={p._id}>{p.name} ({p.code})</option>
                    ))}
                  </select>
                  {renderFieldError('programmeId')}
                </div>
              )}

              {/* PROGRAMMES SPECIFIC */}
              {activeTab === 'programmes' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Degree Type</label>
                    <select
                      value={formData.degreeType || 'UG'}
                      onChange={(e) => updateField('degreeType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="UG">Undergraduate (UG)</option>
                      <option value="PG">Postgraduate (PG)</option>
                      <option value="DIPLOMA">Diploma</option>
                      <option value="PHD">Ph.D.</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Duration (Years) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      required
                      value={formData.durationYears ?? 4}
                      onChange={(e) => updateField('durationYears', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('durationYears')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Total Semesters <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      required
                      value={formData.totalSemesters ?? 8}
                      onChange={(e) => updateField('totalSemesters', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('totalSemesters')}
                  </div>
                </>
              )}

              {/* BATCHES SPECIFIC */}
              {activeTab === 'batches' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Start Year <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.startYear ?? new Date().getFullYear()}
                      onChange={(e) => updateField('startYear', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('startYear')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      End Year <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      value={formData.endYear ?? new Date().getFullYear() + 4}
                      onChange={(e) => updateField('endYear', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('endYear')}
                  </div>
                </>
              )}

              {/* SEMESTERS SPECIFIC */}
              {activeTab === 'semesters' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Academic Year <span className="text-[#DC2626]">*</span>
                    </label>
                    <select
                      required
                      value={formData.academicYearId || ''}
                      onChange={(e) => updateField('academicYearId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Academic Year</option>
                      {instYears.map((y: any) => (
                        <option key={y._id} value={y._id}>{y.name}</option>
                      ))}
                    </select>
                    {renderFieldError('academicYearId')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Semester Number (1–12) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={12}
                      value={formData.number ?? 1}
                      onChange={(e) => updateField('number', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('number')}
                  </div>
                </>
              )}

              {/* START & END DATES */}
              {['academic-years', 'semesters'].includes(activeTab) && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Start Date <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.startDate || ''}
                      onChange={(e) => updateField('startDate', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('startDate')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      End Date <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.endDate || ''}
                      onChange={(e) => updateField('endDate', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('endDate')}
                  </div>
                </>
              )}

              {/* SECTIONS SPECIFIC */}
              {activeTab === 'sections' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Semester <span className="text-[#DC2626]">*</span>
                    </label>
                    <select
                      required
                      value={formData.semesterId || ''}
                      onChange={(e) => updateField('semesterId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Semester</option>
                      {instSemesters.map((s: any) => (
                        <option key={s._id} value={s._id}>{s.name}</option>
                      ))}
                    </select>
                    {renderFieldError('semesterId')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Batch (Optional)</label>
                    <select
                      value={formData.batchId || ''}
                      onChange={(e) => updateField('batchId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Batch</option>
                      {progBatches.map((b: any) => (
                        <option key={b._id} value={b._id}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Classroom (Optional)</label>
                    <select
                      value={formData.classroomId || ''}
                      onChange={(e) => updateField('classroomId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Classroom</option>
                      {instClassrooms.map((c: any) => (
                        <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Capacity</label>
                    <input
                      type="number"
                      min={1}
                      value={formData.capacity ?? 60}
                      onChange={(e) => updateField('capacity', Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* SUBJECTS SPECIFIC */}
              {activeTab === 'subjects' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Semester Number (1–12) <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={12}
                      value={formData.semesterNumber ?? 1}
                      onChange={(e) => updateField('semesterNumber', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('semesterNumber')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Subject Type</label>
                    <select
                      value={formData.subjectType || 'THEORY'}
                      onChange={(e) => updateField('subjectType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="THEORY">Theory</option>
                      <option value="LAB">Lab</option>
                      <option value="ELECTIVE">Elective</option>
                      <option value="PROJECT">Project</option>
                      <option value="SEMINAR">Seminar</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Credits</label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={formData.credits ?? 3}
                      onChange={(e) => updateField('credits', Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Weekly Periods</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={formData.weeklyPeriods ?? 4}
                      onChange={(e) => updateField('weeklyPeriods', Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* CLASSROOMS SPECIFIC */}
              {activeTab === 'classrooms' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Campus (Optional)</label>
                    <select
                      value={formData.campusId || ''}
                      onChange={(e) => updateField('campusId', e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select Campus</option>
                      {instCampuses.map((c: any) => (
                        <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Room Type</label>
                    <select
                      value={formData.roomType || 'LECTURE_HALL'}
                      onChange={(e) => updateField('roomType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="LECTURE_HALL">Lecture Hall</option>
                      <option value="LAB">Laboratory</option>
                      <option value="SEMINAR_HALL">Seminar Hall</option>
                      <option value="AUDITORIUM">Auditorium</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Building</label>
                    <input
                      placeholder="e.g. Block A"
                      value={formData.building || ''}
                      onChange={(e) => updateField('building', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Capacity</label>
                    <input
                      type="number"
                      min={1}
                      value={formData.capacity ?? 60}
                      onChange={(e) => updateField('capacity', Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* PERIODS SPECIFIC */}
              {activeTab === 'periods' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Period Number <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={formData.periodNumber ?? 1}
                      onChange={(e) => updateField('periodNumber', Number(e.target.value))}
                      className={inputClass}
                    />
                    {renderFieldError('periodNumber')}
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.isBreak)}
                        onChange={(e) => updateField('isBreak', e.target.checked)}
                      />
                      Is Break / Lunch Period
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Start Time <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={formData.startTime || '09:00'}
                      onChange={(e) => updateField('startTime', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('startTime')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      End Time <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={formData.endTime || '09:50'}
                      onChange={(e) => updateField('endTime', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('endTime')}
                  </div>
                </>
              )}

              {/* HOLIDAYS SPECIFIC */}
              {activeTab === 'holidays' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">
                      Date <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.date || ''}
                      onChange={(e) => updateField('date', e.target.value)}
                      className={inputClass}
                    />
                    {renderFieldError('date')}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Holiday Type</label>
                    <select
                      value={formData.holidayType || 'PUBLIC'}
                      onChange={(e) => updateField('holidayType', e.target.value)}
                      className={inputClass}
                    >
                      <option value="PUBLIC">Public Holiday</option>
                      <option value="INSTITUTIONAL">Institutional</option>
                      <option value="EXAM_PREP">Exam Preparation</option>
                      <option value="WEEKEND">Weekend</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1.5">Description</label>
                    <input
                      placeholder="Optional holiday description"
                      value={formData.description || ''}
                      onChange={(e) => updateField('description', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              {/* STATUS FIELD (All non-holiday tabs) */}
              {activeTab !== 'holidays' && (
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Status</label>
                  <select
                    value={formData.status || 'active'}
                    onChange={(e) => updateField('status', e.target.value)}
                    className={inputClass}
                  >
                    <option value="active">Active</option>
                    {['academic-years', 'semesters'].includes(activeTab) ? (
                      <>
                        <option value="upcoming">Upcoming</option>
                        <option value="completed">Completed</option>
                      </>
                    ) : activeTab === 'batches' ? (
                      <>
                        <option value="graduated">Graduated</option>
                        <option value="inactive">Inactive</option>
                      </>
                    ) : activeTab === 'classrooms' ? (
                      <>
                        <option value="maintenance">Maintenance</option>
                        <option value="inactive">Inactive</option>
                      </>
                    ) : (
                      <option value="inactive">Inactive</option>
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E8F0] dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingId(null);
                  setFormError('');
                  setFieldErrors({});
                }}
                className="px-4 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-sm font-medium text-[#475569] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {saveMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                Save {activeMeta.singular}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Details Modal */}
        <Modal
          open={Boolean(viewRecord)}
          onClose={() => setViewRecord(null)}
          title={`${activeMeta.singular} Details`}
          maxWidth="max-w-lg"
        >
          {viewRecord && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Name</p><p className="font-semibold">{viewRecord.name}</p></div>
                {viewRecord.code && (
                  <div><p className="text-xs text-[#64748B]">Code</p><p className="font-mono font-semibold">{viewRecord.code}</p></div>
                )}
                {viewRecord.institutionId?.name && (
                  <div><p className="text-xs text-[#64748B]">Institution</p><p className="font-medium">{viewRecord.institutionId.name}</p></div>
                )}
                {viewRecord.email && (
                  <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{viewRecord.email}</p></div>
                )}
                {viewRecord.phone && (
                  <div><p className="text-xs text-[#64748B]">Phone</p><p className="font-medium">{viewRecord.phone}</p></div>
                )}
                {viewRecord.address && (
                  <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Address</p><p className="font-medium">{viewRecord.address}</p></div>
                )}
                {viewRecord.city && (
                  <div><p className="text-xs text-[#64748B]">City / State</p><p className="font-medium">{viewRecord.city}{viewRecord.state ? `, ${viewRecord.state}` : ''}</p></div>
                )}
                {viewRecord.departmentId?.name && (
                  <div><p className="text-xs text-[#64748B]">Department</p><p className="font-medium">{viewRecord.departmentId.name}</p></div>
                )}
                {viewRecord.programmeId?.name && (
                  <div><p className="text-xs text-[#64748B]">Programme</p><p className="font-medium">{viewRecord.programmeId.name}</p></div>
                )}
                {viewRecord.academicYearId?.name && (
                  <div><p className="text-xs text-[#64748B]">Academic Year</p><p className="font-medium">{viewRecord.academicYearId.name}</p></div>
                )}
                {viewRecord.semesterId?.name && (
                  <div><p className="text-xs text-[#64748B]">Semester</p><p className="font-medium">{viewRecord.semesterId.name}</p></div>
                )}
                {viewRecord.hodUserId?.fullName && (
                  <div><p className="text-xs text-[#64748B]">Head of Department</p><p className="font-medium">{viewRecord.hodUserId.fullName}</p></div>
                )}
                {viewRecord.periodNumber !== undefined && (
                  <div><p className="text-xs text-[#64748B]">Timing</p><p className="font-medium">P{viewRecord.periodNumber} ({viewRecord.startTime} - {viewRecord.endTime})</p></div>
                )}
                {viewRecord.date && (
                  <div><p className="text-xs text-[#64748B]">Date</p><p className="font-medium">{new Date(viewRecord.date).toLocaleDateString()}</p></div>
                )}
                <div>
                  <p className="text-xs text-[#64748B]">Status</p>
                  <div className="mt-1"><StatusBadge status={viewRecord.status || viewRecord.holidayType || 'active'} /></div>
                </div>
                {viewRecord.description && (
                  <div className="sm:col-span-2"><p className="text-xs text-[#64748B]">Description</p><p className="mt-1 text-[#475569]">{viewRecord.description}</p></div>
                )}
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewRecord(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title={`Delete ${activeMeta.singular}`}
          message={`Are you sure you want to delete "${deleteTarget?.name || ''}"? This action cannot be undone.`}
          isLoading={deleteMutation.isPending}
          onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
