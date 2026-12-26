import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const DAY_LABELS: Record<string, string> = {
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
  FRI: 'Friday',
  SAT: 'Saturday',
};
const SEMESTER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

function formatApprovalLabel(status?: string): string {
  switch (status) {
    case 'DRAFT':
      return 'Draft';
    case 'PENDING_APPROVAL':
      return 'Pending Approval';
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    case 'CORRECTION_REQUIRED':
      return 'Correction Required';
    default:
      return 'Approved';
  }
}

export function TimetablePage() {
  const user = useAuthStore((s) => s.user);
  const isClassAdvisor = user?.role === 'CLASS_ADVISOR';
  const isReviewer = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '');
  const canEdit = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'].includes(user?.role || '');

  const [tab, setTab] = useState<'grid' | 'approvals'>('grid');
  const [yearFilter, setYearFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semesterNumberFilter, setSemesterNumberFilter] = useState('');
  const [sectionId, setSectionId] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>({ dayOfWeek: 'MON', startTime: '09:00', endTime: '09:50' });
  const [formError, setFormError] = useState('');

  const [viewSlot, setViewSlot] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const [reviewGroup, setReviewGroup] = useState<any | null>(null);
  const [reviewAction, setReviewAction] = useState<'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED'>('APPROVED');
  const [reviewReason, setReviewReason] = useState('');
  const [historyGroup, setHistoryGroup] = useState<any | null>(null);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: myAssignments } = useQuery({
    queryKey: ['faculty-my-assignments'],
    queryFn: async () => (await api.get('/faculty/my-assignments')).data.data,
    enabled: isClassAdvisor,
  });

  const { data: departments } = useQuery({ queryKey: ['depts-dd'], queryFn: async () => (await api.get('/departments?limit=100')).data.data });
  const { data: semesters } = useQuery({ queryKey: ['sems-dd'], queryFn: async () => (await api.get('/semesters?limit=100')).data.data });
  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data });
  const { data: subjects } = useQuery({ queryKey: ['subs-dd'], queryFn: async () => (await api.get('/subjects?limit=100')).data.data });
  const { data: facultyList } = useQuery({ queryKey: ['fac-dd'], queryFn: async () => (await api.get('/faculty?limit=100')).data.data, enabled: canEdit });
  const { data: periods } = useQuery({ queryKey: ['periods-dd'], queryFn: async () => (await api.get('/periods?limit=50')).data.data });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=20')).data.data });
  const { data: classrooms } = useQuery({ queryKey: ['rooms-dd'], queryFn: async () => (await api.get('/classrooms?limit=100')).data.data, enabled: canEdit });

  const advisorSectionIds = useMemo(() => {
    if (!isClassAdvisor || !myAssignments?.advisorClasses) return null;
    return new Set(myAssignments.advisorClasses.map((a: any) => a.sectionId?._id || a.sectionId));
  }, [isClassAdvisor, myAssignments]);

  const sortedSemesters = useMemo(() => {
    return [...(semesters || [])].sort((a: any, b: any) => (a.number || 0) - (b.number || 0));
  }, [semesters]);

  const matchingSemesterIds = useMemo(() => {
    if (!semesterNumberFilter) return null;
    return new Set(
      (semesters || [])
        .filter((sem: any) => String(sem.number) === semesterNumberFilter)
        .map((sem: any) => sem._id)
    );
  }, [semesters, semesterNumberFilter]);

  const filteredSections = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const s of sections || []) {
      if (advisorSectionIds && !advisorSectionIds.has(s._id)) continue;
      const sDeptId = s.departmentId?._id || s.departmentId || '';
      if (deptFilter && sDeptId !== deptFilter) continue;
      if (semesterNumberFilter && s.semesterId?.number && String(s.semesterId.number) !== semesterNumberFilter) {
        const hasExact = (sections || []).some(
          (other: any) =>
            (other.departmentId?._id || other.departmentId || '') === sDeptId &&
            String(other.semesterId?.number || '') === semesterNumberFilter
        );
        if (hasExact) continue;
      }
      const key = `${sDeptId}::${String(s.name).trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(s);
      }
    }
    return list;
  }, [sections, advisorSectionIds, deptFilter, semesterNumberFilter]);

  const modalSections = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const s of sections || []) {
      if (advisorSectionIds && !advisorSectionIds.has(s._id)) continue;
      const sDeptId = s.departmentId?._id || s.departmentId || '';
      const key = `${sDeptId}::${String(s.name).trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(s);
      }
    }
    return list;
  }, [sections, advisorSectionIds]);

  const { data: entries, isLoading } = useQuery({
    queryKey: ['timetable', yearFilter, deptFilter, sectionId],
    queryFn: async () => {
      const qs = new URLSearchParams({
        ...(yearFilter ? { academicYearId: yearFilter } : {}),
        ...(deptFilter ? { departmentId: deptFilter } : {}),
        ...(sectionId ? { sectionId } : {}),
      });
      return (await api.get(`/timetables?${qs}`)).data.data;
    },
  });

  const { data: approvalsData, isLoading: approvalsLoading } = useQuery({
    queryKey: ['timetable-approvals', user?.role],
    queryFn: async () => (await api.get('/timetables/approvals')).data.data,
    enabled: isReviewer || isClassAdvisor,
  });

  const visibleEntries = useMemo(() => {
    return (entries || []).filter((e: any) => {
      if (yearFilter && (e.academicYearId?._id || e.academicYearId) !== yearFilter) return false;
      if (matchingSemesterIds && !matchingSemesterIds.has(e.semesterId?._id || e.semesterId)) return false;
      return true;
    });
  }, [entries, yearFilter, matchingSemesterIds]);

  const periodNumbers = useMemo(() => {
    const nums = new Set<number>();
    (periods || []).filter((p: any) => !p.isBreak).forEach((p: any) => nums.add(p.periodNumber));
    visibleEntries.forEach((e: any) => nums.add(e.periodNumber));
    const arr = Array.from(nums).sort((a, b) => a - b);
    return arr.length > 0 ? arr : [1, 2, 3, 4, 5, 6];
  }, [periods, visibleEntries]);

  const saveEntry = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/timetables/${editingId}`, payload);
      }
      return api.post('/timetables', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Timetable slot updated' : isClassAdvisor ? 'Saved as draft' : 'Timetable slot added');
      setModalOpen(false);
      setEditingId(null);
      setForm({ dayOfWeek: 'MON', startTime: '09:00', endTime: '09:50' });
      setFormError('');
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-approvals'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Schedule conflict detected';
      setFormError(msg);
      addToast('error', msg);
    },
  });

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => api.delete(`/timetables/${id}`),
    onSuccess: () => {
      addToast('success', 'Slot removed');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-approvals'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete slot'),
  });

  const submitForApproval = useMutation({
    mutationFn: async (payload: { academicYearId?: string; semesterId: string; sectionId: string; departmentId?: string }) =>
      api.post('/timetables/submit', payload),
    onSuccess: () => {
      addToast('success', 'Timetable submitted to HOD for approval');
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-approvals'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to submit timetable'),
  });

  const reviewMutation = useMutation({
    mutationFn: async (payload: { semesterId: string; sectionId: string; action: string; rejectionReason?: string }) =>
      api.patch('/timetables/review', payload),
    onSuccess: (_res, vars) => {
      addToast('success', `Timetable ${formatApprovalLabel(vars.action).toLowerCase()}`);
      setReviewGroup(null);
      setReviewReason('');
      qc.invalidateQueries({ queryKey: ['timetable'] });
      qc.invalidateQueries({ queryKey: ['timetable-approvals'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Review failed'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    const matchedSem = semesterNumberFilter
      ? sortedSemesters.find((s: any) => String(s.number) === semesterNumberFilter)
      : sortedSemesters[0];
    const defaultPeriod = (periods || []).find((p: any) => !p.isBreak);
    const defaultDeptId = isClassAdvisor
      ? myAssignments?.faculty?.departmentId?._id || myAssignments?.faculty?.departmentId || deptFilter || ''
      : deptFilter || '';
    const defaultSecId = sectionId || (isClassAdvisor ? modalSections[0]?._id || '' : '');

    setForm({
      dayOfWeek: 'MON',
      academicYearId: yearFilter || years?.[0]?._id || '',
      departmentId: defaultDeptId,
      semesterId: matchedSem?._id || '',
      semesterNumber: semesterNumberFilter || String(matchedSem?.number || 1),
      sectionId: defaultSecId,
      periodId: '',
      startTime: defaultPeriod?.startTime || '09:00',
      endTime: defaultPeriod?.endTime || '09:50',
    });
    setModalOpen(true);
  };

  const openEditModal = (slot: any) => {
    setEditingId(slot._id);
    setFormError('');
    setForm({
      dayOfWeek: slot.dayOfWeek,
      departmentId: slot.departmentId?._id || slot.departmentId || '',
      academicYearId: slot.academicYearId?._id || slot.academicYearId || years?.[0]?._id || '',
      semesterId: slot.semesterId?._id || slot.semesterId || '',
      semesterNumber: String(slot.semesterId?.number || 1),
      sectionId: slot.sectionId?._id || slot.sectionId || '',
      periodId: slot.periodId?._id || slot.periodId || '',
      startTime: slot.startTime || '09:00',
      endTime: slot.endTime || '09:50',
      subjectId: slot.subjectId?._id || slot.subjectId || '',
      facultyId: slot.facultyId?._id || slot.facultyId || '',
      classroomId: slot.classroomId?._id || slot.classroomId || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const sec = (sections || []).find((s: any) => s._id === form.sectionId);
    const resolvedDeptId = form.departmentId || sec?.departmentId?._id || sec?.departmentId;
    const resolvedSemId = form.semesterId || sec?.semesterId?._id || sec?.semesterId;
    const resolvedYearId = form.academicYearId || years?.[0]?._id;
    const resolvedInstitutionId =
      sec?.institutionId?._id || sec?.institutionId || user?.institutionId || undefined;

    if (!form.sectionId || !form.periodId || !form.subjectId || !form.facultyId) {
      setFormError('Section, Period, Subject, and Faculty are required.');
      return;
    }
    if ((!resolvedSemId && !form.semesterNumber) || !resolvedDeptId || !resolvedYearId) {
      setFormError('Academic Year, Department, and Semester are required.');
      return;
    }
    if (form.startTime && form.endTime && form.startTime >= form.endTime) {
      setFormError('Start time must be earlier than end time.');
      return;
    }

    saveEntry.mutate({
      ...form,
      institutionId: resolvedInstitutionId,
      departmentId: resolvedDeptId,
      semesterId: resolvedSemId || undefined,
      semesterNumber: form.semesterNumber ? Number(form.semesterNumber) : undefined,
      academicYearId: resolvedYearId,
      classroomId: form.classroomId || undefined,
    });
  };

  const formatSectionLabel = (s: any) => {
    const deptCode = s.departmentId?.code;
    return deptCode ? `${deptCode} - Section ${s.name}` : `Section ${s.name}`;
  };

  const selectedModalSection = (sections || []).find((s: any) => s._id === form.sectionId);
  const selectedModalDeptId =
    form.departmentId ||
    selectedModalSection?.departmentId?._id ||
    selectedModalSection?.departmentId ||
    '';

  const modalSubjects = useMemo(() => {
    if (!selectedModalDeptId) return subjects || [];
    const deptSubs = (subjects || []).filter(
      (sub: any) => (sub.departmentId?._id || sub.departmentId) === selectedModalDeptId
    );
    return deptSubs.length > 0 ? deptSubs : subjects || [];
  }, [subjects, selectedModalDeptId]);

  const modalFaculty = useMemo(() => {
    if (!selectedModalDeptId) return facultyList || [];
    const deptFac = (facultyList || []).filter(
      (f: any) => (f.departmentId?._id || f.departmentId) === selectedModalDeptId
    );
    return deptFac.length > 0 ? deptFac : facultyList || [];
  }, [facultyList, selectedModalDeptId]);

  const submittableGroups = useMemo(() => {
    return (approvalsData || []).filter((g: any) =>
      g.slots?.some((s: any) => ['DRAFT', 'REJECTED', 'CORRECTION_REQUIRED'].includes(s.approvalStatus))
    );
  }, [approvalsData]);

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Weekly Timetable</h1>
            <p className="text-sm text-[#64748B]">
              Conflict-free class, faculty, and classroom scheduling with HOD verification &amp; approval.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> {isClassAdvisor ? 'Create Timetable' : 'Add Slot'}
            </button>
          )}
        </div>

        {(isReviewer || isClassAdvisor) && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('grid')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                tab === 'grid'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
              }`}
            >
              Weekly Timetable Grid
            </button>
            <button
              type="button"
              onClick={() => setTab('approvals')}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                tab === 'approvals'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
              }`}
            >
              {isReviewer ? 'Timetable Approvals' : 'My Submissions & Status'}
            </button>
          </div>
        )}

        {/* Class Adviser Draft / Rejection Submission Banner */}
        {isClassAdvisor && submittableGroups.length > 0 && (
          <div className="card-surface p-4 border-l-4 border-l-[#2563EB] space-y-2.5">
            {submittableGroups.map((g: any) => (
              <div key={g.key} className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-white">
                    {g.departmentId?.code} • {g.semesterId?.name} • Section {g.sectionId?.name} ({g.slots.length} slots)
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Status: <span className="font-semibold">{formatApprovalLabel(g.approvalStatus)}</span>
                    {g.rejectionReason ? ` — Reason: ${g.rejectionReason}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submitForApproval.isPending}
                  onClick={() =>
                    submitForApproval.mutate({
                      academicYearId: g.academicYearId?._id,
                      semesterId: g.semesterId?._id,
                      sectionId: g.sectionId?._id,
                      departmentId: g.departmentId?._id,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" /> Submit to HOD for Approval
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'approvals' ? (
          <div className="space-y-4">
            {approvalsLoading ? (
              <div className="card-surface p-8 text-center text-sm text-[#64748B]">Loading timetable submissions...</div>
            ) : (approvalsData || []).length === 0 ? (
              <div className="card-surface p-8 text-center text-sm text-[#64748B]">No timetable submissions found.</div>
            ) : (
              (approvalsData || []).map((g: any) => (
                <div key={g.key} className="card-surface p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] dark:border-slate-800 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                        {g.departmentId?.name} ({g.departmentId?.code}) • {g.semesterId?.name} • Section {g.sectionId?.name}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Academic Year: {g.academicYearId?.name || '-'} • Slots: {g.slots.length}
                        {g.classAdvisor?.fullName ? ` • Adviser: ${g.classAdvisor.fullName}` : ''}
                        {g.hod?.fullName ? ` • Reviewed by: ${g.hod.fullName}` : ''}
                      </p>
                      {g.rejectionReason && (
                        <p className="text-xs text-[#DC2626] mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Reason: {g.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={formatApprovalLabel(g.approvalStatus)} />
                      <button
                        type="button"
                        onClick={() => setHistoryGroup(g)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold hover:bg-slate-50"
                      >
                        <History className="w-3.5 h-3.5" /> History
                      </button>
                      {isReviewer && g.approvalStatus === 'PENDING_APPROVAL' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              reviewMutation.mutate({
                                semesterId: g.semesterId?._id,
                                sectionId: g.sectionId?._id,
                                action: 'APPROVED',
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewGroup(g);
                              setReviewAction('CORRECTION_REQUIRED');
                              setReviewReason('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-semibold"
                          >
                            <Clock className="w-3.5 h-3.5" /> Request Correction
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewGroup(g);
                              setReviewAction('REJECTED');
                              setReviewReason('');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                          <th className="py-1.5 pr-3">Day</th>
                          <th className="py-1.5 pr-3">Period</th>
                          <th className="py-1.5 pr-3">Time</th>
                          <th className="py-1.5 pr-3">Subject</th>
                          <th className="py-1.5 pr-3">Faculty</th>
                          <th className="py-1.5">Classroom</th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.slots.map((s: any) => (
                          <tr key={s._id} className="border-b border-[#E2E8F0]/60">
                            <td className="py-1.5 pr-3 font-semibold">{DAY_LABELS[s.dayOfWeek] || s.dayOfWeek}</td>
                            <td className="py-1.5 pr-3">Period {s.periodNumber}</td>
                            <td className="py-1.5 pr-3">{s.startTime} - {s.endTime}</td>
                            <td className="py-1.5 pr-3 font-medium">{s.subjectId?.name} ({s.subjectId?.code})</td>
                            <td className="py-1.5 pr-3">{s.facultyId?.fullName}</td>
                            <td className="py-1.5">{s.classroomId?.name || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            {/* Four Filter Controls: Academic Year, Department, Semester, Section */}
            <div className="card-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <select
                aria-label="Academic Year Filter"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className={inputClass}
              >
                <option value="">All Academic Years</option>
                {(years || []).map((y: any) => (
                  <option key={y._id} value={y._id}>{y.name}</option>
                ))}
              </select>

              <select
                aria-label="Department Filter"
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setSectionId('');
                }}
                disabled={isClassAdvisor}
                className={inputClass}
              >
                <option value="">All Departments</option>
                {(departments || []).map((d: any) => (
                  <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                ))}
              </select>

              <select
                aria-label="Semester Filter"
                value={semesterNumberFilter}
                onChange={(e) => {
                  setSemesterNumberFilter(e.target.value);
                  setSectionId('');
                }}
                className={inputClass}
              >
                <option value="">All Semesters (1–8)</option>
                {SEMESTER_NUMBERS.map((num) => (
                  <option key={num} value={String(num)}>Semester {num}</option>
                ))}
              </select>

              <select
                aria-label="Section Filter"
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className={inputClass}
              >
                <option value="">All / My Sections</option>
                {filteredSections.map((s: any) => (
                  <option key={s._id} value={s._id}>
                    {formatSectionLabel(s)}
                  </option>
                ))}
              </select>
            </div>

            {/* Professional Weekly Timetable Matrix (Period x Monday-Saturday) */}
            {isLoading ? (
              <div className="card-surface p-8 text-center text-sm text-[#64748B]">Loading timetable...</div>
            ) : (
              <div className="card-surface overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[920px]">
                  <thead>
                    <tr className="bg-[#0F172A] text-white text-xs">
                      <th className="py-3 px-3 font-semibold w-24">Period</th>
                      {DAYS.map((day) => (
                        <th key={day} className="py-3 px-3 font-semibold">{DAY_LABELS[day]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800 text-xs">
                    {periodNumbers.map((pNum) => (
                      <tr key={pNum} className="align-top">
                        <td className="py-3 px-3 font-bold text-[#2563EB] bg-[#F8FAFC] dark:bg-slate-900/60">
                          Period {pNum}
                        </td>
                        {DAYS.map((day) => {
                          const cellSlots = visibleEntries.filter(
                            (e: any) => e.dayOfWeek === day && e.periodNumber === pNum
                          );
                          return (
                            <td key={day} className="p-2 border-l border-[#E2E8F0] dark:border-slate-800 min-w-[140px]">
                              {cellSlots.length === 0 ? (
                                <span className="text-[11px] text-[#94A3B8]">—</span>
                              ) : (
                                <div className="space-y-1.5">
                                  {cellSlots.map((slot: any) => (
                                    <div
                                      key={slot._id}
                                      className="p-2 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/70 border border-[#E2E8F0] dark:border-slate-700 space-y-1"
                                    >
                                      <div className="flex items-start justify-between gap-1">
                                        <p className="font-semibold text-[#0F172A] dark:text-white leading-tight">
                                          {slot.subjectId?.name}
                                        </p>
                                        <div className="flex items-center gap-0.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => setViewSlot(slot)}
                                            className="p-0.5 rounded text-[#2563EB] hover:bg-blue-50"
                                            title="View Slot"
                                            aria-label="View Slot"
                                          >
                                            <Eye className="w-3 h-3" />
                                          </button>
                                          {canEdit && (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => openEditModal(slot)}
                                                className="p-0.5 rounded text-[#475569] hover:bg-slate-200"
                                                title="Edit Slot"
                                                aria-label="Edit Slot"
                                              >
                                                <Pencil className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => setDeleteTarget(slot)}
                                                className="p-0.5 rounded text-[#DC2626] hover:bg-red-50"
                                                title="Delete Slot"
                                                aria-label="Delete Slot"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                      <p className="text-[11px] text-[#64748B]">{slot.facultyId?.fullName}</p>
                                      <p className="text-[10px] text-[#4F46E5] font-medium">
                                        {slot.startTime} - {slot.endTime} • Sec {slot.sectionId?.name}
                                      </p>
                                      {slot.classroomId?.name && (
                                        <p className="text-[10px] text-[#475569] inline-flex items-center gap-0.5">
                                          <MapPin className="w-2.5 h-2.5 text-[#2563EB]" />
                                          {slot.classroomId.name}
                                        </p>
                                      )}
                                      {slot.approvalStatus && slot.approvalStatus !== 'APPROVED' && (
                                        <div>
                                          <StatusBadge status={formatApprovalLabel(slot.approvalStatus)} />
                                        </div>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* Add / Edit Timetable Slot Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit Timetable Slot' : isClassAdvisor ? 'Create Timetable Slot (Draft)' : 'Add Timetable Slot'}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Academic Year *</label>
                <select
                  required
                  value={form.academicYearId || ''}
                  onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Academic Year</option>
                  {(years || []).map((y: any) => <option key={y._id} value={y._id}>{y.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Semester (1–8) *</label>
                <select
                  required
                  value={sortedSemesters.length > 0 ? form.semesterId || '' : form.semesterNumber || ''}
                  onChange={(e) => {
                    if (sortedSemesters.length > 0) {
                      const chosen = sortedSemesters.find((s: any) => s._id === e.target.value);
                      setForm({
                        ...form,
                        semesterId: e.target.value,
                        semesterNumber: chosen ? String(chosen.number) : '',
                      });
                    } else {
                      setForm({ ...form, semesterId: '', semesterNumber: e.target.value });
                    }
                  }}
                  className={inputClass}
                >
                  <option value="">Select Semester</option>
                  {sortedSemesters.length > 0
                    ? sortedSemesters.map((sem: any) => (
                        <option key={sem._id} value={sem._id}>
                          {sem.name || `Semester ${sem.number}`}
                        </option>
                      ))
                    : SEMESTER_NUMBERS.map((num) => (
                        <option key={num} value={String(num)}>
                          Semester {num}
                        </option>
                      ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Section *</label>
                <select
                  required
                  value={form.sectionId || ''}
                  onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Section</option>
                  {modalSections.map((s: any) => (
                    <option key={s._id} value={s._id}>
                      {formatSectionLabel(s)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Day of Week *</label>
                <select
                  required
                  value={form.dayOfWeek}
                  onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}
                  className={inputClass}
                >
                  {DAYS.map((d) => <option key={d} value={d}>{DAY_LABELS[d]}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Period *</label>
                <select
                  required
                  value={form.periodId || ''}
                  onChange={(e) => {
                    const p = (periods || []).find((pr: any) => pr._id === e.target.value);
                    setForm({
                      ...form,
                      periodId: e.target.value,
                      ...(p ? { startTime: p.startTime, endTime: p.endTime } : {}),
                    });
                  }}
                  className={inputClass}
                >
                  <option value="">Select Period</option>
                  {(periods || []).filter((p: any) => !p.isBreak).map((p: any) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.startTime} - {p.endTime})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">Start Time *</label>
                  <input
                    type="time"
                    required
                    value={form.startTime || ''}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">End Time *</label>
                  <input
                    type="time"
                    required
                    value={form.endTime || ''}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Subject *</label>
                <select
                  required
                  value={form.subjectId || ''}
                  onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Subject</option>
                  {modalSubjects.map((s: any) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Faculty *</label>
                <select
                  required
                  value={form.facultyId || ''}
                  onChange={(e) => setForm({ ...form, facultyId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Faculty</option>
                  {modalFaculty.map((f: any) => (
                    <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Classroom (Optional)</label>
                <select
                  value={form.classroomId || ''}
                  onChange={(e) => setForm({ ...form, classroomId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">No Classroom Assigned</option>
                  {(classrooms || []).map((c: any) => (
                    <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E2E8F0]">
              <button type="button" onClick={() => { setModalOpen(false); setEditingId(null); setFormError(''); }} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">
                Cancel
              </button>
              <button type="submit" disabled={saveEntry.isPending} className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm disabled:opacity-60">
                {saveEntry.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? 'Save Changes' : isClassAdvisor ? 'Save as Draft' : 'Save Slot'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Reject / Request Correction Modal */}
        <Modal
          open={Boolean(reviewGroup)}
          onClose={() => { setReviewGroup(null); setReviewReason(''); }}
          title={reviewAction === 'REJECTED' ? 'Reject Timetable' : 'Request Timetable Corrections'}
          maxWidth="max-w-md"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reviewReason.trim()) {
                addToast('error', 'Please enter a reason');
                return;
              }
              reviewMutation.mutate({
                semesterId: reviewGroup.semesterId?._id,
                sectionId: reviewGroup.sectionId?._id,
                action: reviewAction,
                rejectionReason: reviewReason.trim(),
              });
            }}
            className="space-y-4"
          >
            <p className="text-xs text-[#64748B]">
              Provide feedback for {reviewGroup?.departmentId?.code} • {reviewGroup?.semesterId?.name} • Section {reviewGroup?.sectionId?.name}:
            </p>
            <textarea
              required
              rows={3}
              value={reviewReason}
              onChange={(e) => setReviewReason(e.target.value)}
              placeholder="Enter rejection reason or required corrections..."
              className={inputClass}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewGroup(null)} className="px-4 py-2 rounded-lg border border-[#E2E8F0] text-sm">Cancel</button>
              <button type="submit" disabled={reviewMutation.isPending} className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-sm font-semibold">
                {reviewMutation.isPending ? 'Submitting...' : 'Confirm'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Approval History Modal */}
        <Modal open={Boolean(historyGroup)} onClose={() => setHistoryGroup(null)} title="Timetable Approval History" maxWidth="max-w-lg">
          {historyGroup && (
            <div className="space-y-3 text-xs">
              {(historyGroup.approvalHistory || []).length === 0 ? (
                <p className="text-[#64748B]">No approval history recorded yet.</p>
              ) : (
                historyGroup.approvalHistory.map((h: any, i: number) => (
                  <div key={i} className="p-3 rounded-lg border border-[#E2E8F0] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#0F172A]">{h.action}</span>
                      <span className="text-[#64748B]">{new Date(h.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-[#64748B]">By: {h.actorName || 'User'} ({h.role || '-'})</p>
                    {h.remarks && <p className="text-[#334155]">{h.remarks}</p>}
                  </div>
                ))
              )}
              <div className="flex justify-end pt-2">
                <button type="button" onClick={() => setHistoryGroup(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold">
                  Close
                </button>
              </div>
            </div>
          )}
        </Modal>

        {/* View Slot Details Modal */}
        <Modal open={Boolean(viewSlot)} onClose={() => setViewSlot(null)} title="Timetable Slot Details" maxWidth="max-w-md">
          {viewSlot && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-[#64748B]">Day</p><p className="font-semibold">{DAY_LABELS[viewSlot.dayOfWeek] || viewSlot.dayOfWeek}</p></div>
                <div><p className="text-xs text-[#64748B]">Period</p><p className="font-semibold">Period {viewSlot.periodNumber} ({viewSlot.startTime} - {viewSlot.endTime})</p></div>
                <div><p className="text-xs text-[#64748B]">Subject</p><p className="font-semibold">{viewSlot.subjectId?.name} ({viewSlot.subjectId?.code})</p></div>
                <div><p className="text-xs text-[#64748B]">Faculty</p><p className="font-medium">{viewSlot.facultyId?.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Semester</p><p className="font-medium">Semester {viewSlot.semesterId?.number ?? '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Section</p><p className="font-medium">{viewSlot.departmentId?.code} • Section {viewSlot.sectionId?.name}</p></div>
                <div><p className="text-xs text-[#64748B]">Classroom</p><p className="font-medium">{viewSlot.classroomId?.name || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Status</p><div className="mt-0.5"><StatusBadge status={formatApprovalLabel(viewSlot.approvalStatus)} /></div></div>
              </div>
              <div className="flex justify-end pt-3 border-t border-[#E2E8F0]">
                <button type="button" onClick={() => setViewSlot(null)} className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-semibold">Close</button>
              </div>
            </div>
          )}
        </Modal>

        {/* Delete Confirmation */}
        <ConfirmDialog
          open={Boolean(deleteTarget)}
          title="Delete Timetable Slot"
          message={`Are you sure you want to remove ${deleteTarget?.subjectId?.name || 'this class'} on ${deleteTarget?.dayOfWeek || ''} Period ${deleteTarget?.periodNumber || ''}?`}
          isLoading={deleteEntry.isPending}
          onConfirm={() => deleteTarget && deleteEntry.mutate(deleteTarget._id)}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </DashboardLayout>
  );
}
