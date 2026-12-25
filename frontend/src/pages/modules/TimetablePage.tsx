import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Loader2, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const SEMESTER_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function TimetablePage() {
  const user = useAuthStore((s) => s.user);
  const canEdit = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '');

  const [yearFilter, setYearFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [semesterNumberFilter, setSemesterNumberFilter] = useState('');
  const [sectionId, setSectionId] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, any>>({ dayOfWeek: 'MON' });
  const [formError, setFormError] = useState('');

  const [viewSlot, setViewSlot] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: departments } = useQuery({ queryKey: ['depts-dd'], queryFn: async () => (await api.get('/departments?limit=100')).data.data });
  const { data: semesters } = useQuery({ queryKey: ['sems-dd'], queryFn: async () => (await api.get('/semesters?limit=100')).data.data });
  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data });
  const { data: subjects } = useQuery({ queryKey: ['subs-dd'], queryFn: async () => (await api.get('/subjects?limit=100')).data.data });
  const { data: facultyList } = useQuery({ queryKey: ['fac-dd'], queryFn: async () => (await api.get('/faculty?limit=100')).data.data, enabled: canEdit });
  const { data: periods } = useQuery({ queryKey: ['periods-dd'], queryFn: async () => (await api.get('/periods?limit=50')).data.data });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=20')).data.data });
  const { data: classrooms } = useQuery({ queryKey: ['rooms-dd'], queryFn: async () => (await api.get('/classrooms?limit=100')).data.data, enabled: canEdit });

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

  // Deduplicated sections without semester text in the label
  const filteredSections = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const s of sections || []) {
      const sDeptId = s.departmentId?._id || s.departmentId || '';
      if (deptFilter && sDeptId !== deptFilter) continue;
      if (semesterNumberFilter && s.semesterId?.number && String(s.semesterId.number) !== semesterNumberFilter) {
        // Keep section if no sections exist for that specific semester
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
  }, [sections, deptFilter, semesterNumberFilter]);

  // Deduplicated sections for Add/Edit modal dropdown
  const modalSections = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const s of sections || []) {
      const sDeptId = s.departmentId?._id || s.departmentId || '';
      const key = `${sDeptId}::${String(s.name).trim().toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(s);
      }
    }
    return list;
  }, [sections]);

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

  const visibleEntries = useMemo(() => {
    return (entries || []).filter((e: any) => {
      if (yearFilter && (e.academicYearId?._id || e.academicYearId) !== yearFilter) return false;
      if (matchingSemesterIds && !matchingSemesterIds.has(e.semesterId?._id || e.semesterId)) return false;
      return true;
    });
  }, [entries, yearFilter, matchingSemesterIds]);

  const saveEntry = useMutation({
    mutationFn: async (payload: Record<string, any>) => {
      if (editingId) {
        return api.put(`/timetables/${editingId}`, payload);
      }
      return api.post('/timetables', payload);
    },
    onSuccess: () => {
      addToast('success', editingId ? 'Timetable slot updated' : 'Timetable slot added');
      setModalOpen(false);
      setEditingId(null);
      setForm({ dayOfWeek: 'MON' });
      setFormError('');
      qc.invalidateQueries({ queryKey: ['timetable'] });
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
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to delete slot'),
  });

  const openAddModal = () => {
    setEditingId(null);
    setFormError('');
    const matchedSem = semesterNumberFilter
      ? sortedSemesters.find((s: any) => String(s.number) === semesterNumberFilter)
      : sortedSemesters[0];
    setForm({
      dayOfWeek: 'MON',
      academicYearId: yearFilter || years?.[0]?._id || '',
      departmentId: deptFilter || '',
      semesterId: matchedSem?._id || '',
      semesterNumber: semesterNumberFilter || String(matchedSem?.number || 1),
      sectionId: sectionId || '',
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

  const inputClass =
    'w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]';

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Weekly Timetable</h1>
            <p className="text-sm text-[#64748B]">
              Conflict-free class, faculty, and classroom scheduling across Semesters 1–8.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Slot
            </button>
          )}
        </div>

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

        {/* Monday–Saturday Grid (No nested scrollbars) */}
        {isLoading ? (
          <div className="card-surface p-8 text-center text-sm text-[#64748B]">Loading timetable...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {DAYS.map((day) => {
              const daySlots = visibleEntries.filter((e: any) => e.dayOfWeek === day);
              return (
                <div key={day} className="card-surface p-4 flex flex-col h-full">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-slate-800 pb-2.5 mb-3">
                    <h3 className="font-bold text-sm text-[#2563EB]">{day}</h3>
                    <span className="text-[11px] font-medium text-[#64748B]">
                      {daySlots.length} {daySlots.length === 1 ? 'class' : 'classes'}
                    </span>
                  </div>

                  <div className="space-y-2.5 flex-1">
                    {daySlots.length === 0 ? (
                      <p className="text-xs text-[#64748B] py-4 text-center">No classes scheduled.</p>
                    ) : (
                      daySlots.map((slot: any) => (
                        <div
                          key={slot._id}
                          className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-semibold text-[#4F46E5]">
                              Period {slot.periodNumber} ({slot.startTime} - {slot.endTime})
                            </p>
                            <p className="text-sm font-semibold text-[#0F172A] dark:text-white leading-snug">
                              {slot.subjectId?.name}{' '}
                              {slot.subjectId?.code ? (
                                <span className="text-xs font-mono text-[#64748B]">
                                  ({slot.subjectId.code})
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-[#64748B] leading-snug">
                              {slot.facultyId?.fullName} • {slot.departmentId?.code} • Sem{' '}
                              {slot.semesterId?.number ?? '-'} • Sec {slot.sectionId?.name}
                            </p>
                            {slot.classroomId?.name && (
                              <p className="text-[11px] text-[#475569] inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#2563EB]" />
                                {slot.classroomId.name}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setViewSlot(slot)}
                              className="p-1 rounded text-[#2563EB] hover:bg-blue-50"
                              title="View Slot"
                              aria-label="View Slot"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(slot)}
                                  className="p-1 rounded text-[#475569] hover:bg-slate-200/70"
                                  title="Edit Slot"
                                  aria-label="Edit Slot"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(slot)}
                                  className="p-1 rounded text-[#DC2626] hover:bg-red-50"
                                  title="Delete Slot"
                                  aria-label="Delete Slot"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add / Edit Timetable Slot Modal */}
        <Modal
          open={modalOpen}
          onClose={() => { setModalOpen(false); setEditingId(null); setFormError(''); }}
          title={editingId ? 'Edit Timetable Slot' : 'Add Timetable Slot'}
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
                  {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Period *</label>
                <select
                  required
                  value={form.periodId || ''}
                  onChange={(e) => setForm({ ...form, periodId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Select Period</option>
                  {(periods || []).filter((p: any) => !p.isBreak).map((p: any) => (
                    <option key={p._id} value={p._id}>{p.name} ({p.startTime} - {p.endTime})</option>
                  ))}
                </select>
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

              <div>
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
                {editingId ? 'Save Changes' : 'Save Slot'}
              </button>
            </div>
          </form>
        </Modal>

        {/* View Slot Details Modal */}
        <Modal open={Boolean(viewSlot)} onClose={() => setViewSlot(null)} title="Timetable Slot Details" maxWidth="max-w-md">
          {viewSlot && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-xs text-[#64748B]">Day</p><p className="font-semibold">{viewSlot.dayOfWeek}</p></div>
                <div><p className="text-xs text-[#64748B]">Period</p><p className="font-semibold">Period {viewSlot.periodNumber} ({viewSlot.startTime} - {viewSlot.endTime})</p></div>
                <div><p className="text-xs text-[#64748B]">Subject</p><p className="font-semibold">{viewSlot.subjectId?.name} ({viewSlot.subjectId?.code})</p></div>
                <div><p className="text-xs text-[#64748B]">Faculty</p><p className="font-medium">{viewSlot.facultyId?.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Semester</p><p className="font-medium">Semester {viewSlot.semesterId?.number ?? '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Section</p><p className="font-medium">{viewSlot.departmentId?.code} • Section {viewSlot.sectionId?.name}</p></div>
                <div className="col-span-2"><p className="text-xs text-[#64748B]">Classroom</p><p className="font-medium">{viewSlot.classroomId?.name || '-'}</p></div>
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
