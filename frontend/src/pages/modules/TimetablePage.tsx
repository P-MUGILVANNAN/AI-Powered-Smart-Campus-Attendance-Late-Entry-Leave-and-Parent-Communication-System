import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Modal } from '../../components/ui/Modal';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';
import { useAuthStore } from '../../store/authStore';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function TimetablePage() {
  const user = useAuthStore((s) => s.user);
  const canEdit = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '');
  const [sectionId, setSectionId] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<Record<string, any>>({ dayOfWeek: 'MON' });
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: sections } = useQuery({ queryKey: ['secs-dd'], queryFn: async () => (await api.get('/sections?limit=100')).data.data });
  const { data: subjects } = useQuery({ queryKey: ['subs-dd'], queryFn: async () => (await api.get('/subjects?limit=100')).data.data });
  const { data: facultyList } = useQuery({ queryKey: ['fac-dd'], queryFn: async () => (await api.get('/faculty?limit=100')).data.data, enabled: canEdit });
  const { data: periods } = useQuery({ queryKey: ['periods-dd'], queryFn: async () => (await api.get('/periods?limit=50')).data.data });
  const { data: years } = useQuery({ queryKey: ['years-dd'], queryFn: async () => (await api.get('/academic-years?limit=20')).data.data });

  const { data: entries, isLoading } = useQuery({
    queryKey: ['timetable', sectionId],
    queryFn: async () => {
      const qs = sectionId ? `?sectionId=${sectionId}` : '';
      return (await api.get(`/timetables${qs}`)).data.data;
    },
  });

  const createEntry = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/timetables', payload),
    onSuccess: () => {
      addToast('success', 'Timetable slot added');
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['timetable'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Schedule conflict detected'),
  });

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => api.delete(`/timetables/${id}`),
    onSuccess: () => {
      addToast('success', 'Slot removed');
      qc.invalidateQueries({ queryKey: ['timetable'] });
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Weekly Timetable</h1>
            <p className="text-sm text-[#64748B]">Conflict-free class, faculty, and classroom scheduling.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">All / My Timetable</option>
              {(sections || []).map((s: any) => (
                <option key={s._id} value={s._id}>
                  {s.departmentId?.code} - Sem {s.semesterId?.number} - Sec {s.name}
                </option>
              ))}
            </select>
            {canEdit && (
              <button
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Slot
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="card-surface p-8 text-center text-sm text-[#64748B]">Loading timetable...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAYS.map((day) => {
              const daySlots = (entries || []).filter((e: any) => e.dayOfWeek === day);
              return (
                <div key={day} className="card-surface p-4 space-y-3">
                  <h3 className="font-bold text-sm text-[#2563EB] border-b border-[#E2E8F0] pb-2">{day}</h3>
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-[#64748B]">No classes scheduled.</p>
                  ) : (
                    daySlots.map((slot: any) => (
                      <div key={slot._id} className="p-3 rounded-lg bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#4F46E5]">
                            Period {slot.periodNumber} ({slot.startTime} - {slot.endTime})
                          </p>
                          <p className="text-sm font-semibold mt-0.5">{slot.subjectId?.name} ({slot.subjectId?.code})</p>
                          <p className="text-xs text-[#64748B]">
                            {slot.facultyId?.fullName} • Sec {slot.sectionId?.name}
                          </p>
                        </div>
                        {canEdit && (
                          <button onClick={() => deleteEntry.mutate(slot._id)} className="text-[#DC2626] p-1">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Timetable Slot">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const sec = (sections || []).find((s: any) => s._id === form.sectionId);
              createEntry.mutate({
                ...form,
                departmentId: sec?.departmentId?._id || sec?.departmentId,
                semesterId: sec?.semesterId?._id || sec?.semesterId,
                academicYearId: years?.[0]?._id,
              });
            }}
            className="space-y-3"
          >
            <select required value={form.sectionId || ''} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Section *</option>
              {(sections || []).map((s: any) => (
                <option key={s._id} value={s._id}>{s.departmentId?.code} - Sec {s.name}</option>
              ))}
            </select>
            <select required value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select required value={form.periodId || ''} onChange={(e) => setForm({ ...form, periodId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Period *</option>
              {(periods || []).filter((p: any) => !p.isBreak).map((p: any) => (
                <option key={p._id} value={p._id}>{p.name} ({p.startTime} - {p.endTime})</option>
              ))}
            </select>
            <select required value={form.subjectId || ''} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Subject *</option>
              {(subjects || []).map((s: any) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
            </select>
            <select required value={form.facultyId || ''} onChange={(e) => setForm({ ...form, facultyId: e.target.value })} className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Select Faculty *</option>
              {(facultyList || []).map((f: any) => <option key={f._id} value={f._id}>{f.fullName} ({f.employeeId})</option>)}
            </select>
            <button type="submit" disabled={createEntry.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
              {createEntry.isPending ? 'Saving...' : 'Create Slot'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
