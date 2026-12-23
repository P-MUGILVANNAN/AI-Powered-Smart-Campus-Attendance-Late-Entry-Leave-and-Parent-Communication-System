import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

type TabKey = 'institutions' | 'campuses' | 'departments' | 'programmes' | 'academic-years' | 'batches' | 'semesters' | 'sections' | 'subjects' | 'classrooms' | 'periods' | 'holidays';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'institutions', label: 'Institutions' },
  { key: 'campuses', label: 'Campuses' },
  { key: 'departments', label: 'Departments' },
  { key: 'programmes', label: 'Programmes' },
  { key: 'academic-years', label: 'Academic Years' },
  { key: 'batches', label: 'Batches' },
  { key: 'semesters', label: 'Semesters' },
  { key: 'sections', label: 'Sections' },
  { key: 'subjects', label: 'Subjects' },
  { key: 'classrooms', label: 'Classrooms' },
  { key: 'periods', label: 'Periods' },
  { key: 'holidays', label: 'Holidays' },
];

export function AcademicsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('departments');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['academics', activeTab, page, search],
    queryFn: async () => {
      const res = await api.get(`/${activeTab}?page=${page}&limit=10&search=${encodeURIComponent(search)}`);
      return res.data;
    },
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

  const { data: semsRes } = useQuery({
    queryKey: ['semesters-all'],
    queryFn: async () => (await api.get('/semesters?limit=100')).data.data,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post(`/${activeTab}`, payload),
    onSuccess: () => {
      addToast('success', 'Record created successfully');
      setModalOpen(false);
      setFormData({});
      qc.invalidateQueries({ queryKey: ['academics', activeTab] });
    },
    onError: (err: any) => {
      addToast('error', err?.response?.data?.message || 'Failed to create record');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/${activeTab}/${id}`),
    onSuccess: () => {
      addToast('success', 'Record deleted');
      qc.invalidateQueries({ queryKey: ['academics', activeTab] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Delete failed'),
  });

  const columns = [
    { key: 'name', header: 'Name', render: (r: any) => <span className="font-medium">{r.name}</span> },
    ...(activeTab !== 'academic-years' && activeTab !== 'semesters' && activeTab !== 'holidays'
      ? [{ key: 'code', header: 'Code' }]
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
      render: (r: any) => (
        <button
          onClick={() => deleteMutation.mutate(r._id)}
          className="p-1.5 rounded text-[#DC2626] hover:bg-red-50"
          title="Delete"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Academic Setup</h1>
            <p className="text-sm text-[#64748B]">Manage departments, programmes, semesters, sections, subjects, and holidays.</p>
          </div>
          <button
            onClick={() => {
              setFormData({});
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add {activeTab.replace(/-/g, ' ')}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => {
                setActiveTab(t.key);
                setPage(1);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                activeTab === t.key
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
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
          onSearchChange={setSearch}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          onPageChange={setPage}
        />

        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={`Add ${activeTab.replace(/-/g, ' ')}`}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(formData);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium mb-1">Name *</label>
              <input
                required
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            {['institutions', 'campuses', 'departments', 'programmes', 'subjects', 'classrooms'].includes(activeTab) && (
              <div>
                <label className="block text-xs font-medium mb-1">Code *</label>
                <input
                  required
                  value={formData.code || ''}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            )}

            {activeTab === 'periods' && (
              <div className="grid grid-cols-3 gap-2">
                <input type="number" required placeholder="Period #" value={formData.periodNumber || 1} onChange={(e) => setFormData({ ...formData, periodNumber: Number(e.target.value) })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
                <input type="time" required value={formData.startTime || '09:00'} onChange={(e) => setFormData({ ...formData, startTime: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
                <input type="time" required value={formData.endTime || '09:50'} onChange={(e) => setFormData({ ...formData, endTime: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
              </div>
            )}

            {['programmes', 'sections', 'subjects'].includes(activeTab) && (
              <div>
                <label className="block text-xs font-medium mb-1">Department *</label>
                <select
                  required
                  value={formData.departmentId || ''}
                  onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Select department</option>
                  {(deptsRes || []).map((d: any) => (
                    <option key={d._id} value={d._id}>{d.name}</option>
                  ))}
                </select>
              </div>
            )}

            {['sections', 'subjects'].includes(activeTab) && (
              <div>
                <label className="block text-xs font-medium mb-1">Programme *</label>
                <select
                  required
                  value={formData.programmeId || ''}
                  onChange={(e) => setFormData({ ...formData, programmeId: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Select programme</option>
                  {(progsRes || []).map((p: any) => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}

            {activeTab === 'programmes' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Duration (Years)</label>
                  <input
                    type="number"
                    required
                    value={formData.durationYears || 4}
                    onChange={(e) => setFormData({ ...formData, durationYears: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Total Semesters</label>
                  <input
                    type="number"
                    required
                    value={formData.totalSemesters || 8}
                    onChange={(e) => setFormData({ ...formData, totalSemesters: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                </div>
              </div>
            )}

            {activeTab === 'semesters' && (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Academic Year *</label>
                  <select
                    required
                    value={formData.academicYearId || ''}
                    onChange={(e) => setFormData({ ...formData, academicYearId: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  >
                    <option value="">Select year</option>
                    {(yearsRes || []).map((y: any) => (
                      <option key={y._id} value={y._id}>{y.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Semester Number *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={12}
                    value={formData.number || 1}
                    onChange={(e) => setFormData({ ...formData, number: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                </div>
              </>
            )}

            {['academic-years', 'semesters'].includes(activeTab) && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.startDate || ''}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.endDate || ''}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                  />
                </div>
              </div>
            )}

            {activeTab === 'sections' && (
              <div>
                <label className="block text-xs font-medium mb-1">Semester *</label>
                <select
                  required
                  value={formData.semesterId || ''}
                  onChange={(e) => setFormData({ ...formData, semesterId: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                >
                  <option value="">Select semester</option>
                  {(semsRes || []).map((s: any) => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            {activeTab === 'subjects' && (
              <div>
                <label className="block text-xs font-medium mb-1">Semester Number *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={12}
                  value={formData.semesterNumber || 1}
                  onChange={(e) => setFormData({ ...formData, semesterNumber: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                />
              </div>
            )}

            {activeTab === 'holidays' && (
              <div>
                <label className="block text-xs font-medium mb-1">Date *</label>
                <input
                  type="date"
                  required
                  value={formData.date || ''}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm"
            >
              {createMutation.isPending ? 'Saving...' : 'Save Record'}
            </button>
          </form>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
