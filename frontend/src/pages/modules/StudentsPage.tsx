import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, Plus, QrCode, Upload } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function StudentsPage() {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [qrModal, setQrModal] = useState<{ name: string; qrDataUrl: string; qrIdToken: string } | null>(null);
  const [form, setForm] = useState<Record<string, any>>({ transportType: 'DAY_SCHOLAR', currentSemesterNumber: 1 });

  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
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

  const createStudent = useMutation({
    mutationFn: async (payload: Record<string, any>) => api.post('/students', payload),
    onSuccess: () => {
      addToast('success', 'Student created successfully');
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ['students'] });
    },
    onError: (err: any) => addToast('error', err?.response?.data?.message || 'Failed to create student'),
  });

  const openQr = async (student: any) => {
    try {
      const res = await api.get(`/students/${student._id}/qr-id`);
      setQrModal({
        name: student.fullName,
        qrDataUrl: res.data.data.qrDataUrl,
        qrIdToken: res.data.data.qrIdToken,
      });
    } catch {
      addToast('error', 'Could not generate QR ID');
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

  const columns = [
    { key: 'registerNumber', header: 'Register No', render: (r: any) => <span className="font-mono text-xs font-semibold">{r.registerNumber}</span> },
    { key: 'fullName', header: 'Student Name', render: (r: any) => <span className="font-medium">{r.fullName}</span> },
    { key: 'departmentId', header: 'Department', render: (r: any) => r.departmentId?.code || '-' },
    { key: 'sectionId', header: 'Section', render: (r: any) => r.sectionId?.name || '-' },
    { key: 'email', header: 'Email' },
    { key: 'accountStatus', header: 'Status', render: (r: any) => <StatusBadge status={r.accountStatus} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r: any) => (
        <div className="flex items-center gap-2">
          <Link to={`/students/${r._id}`} className="p-1.5 rounded text-[#2563EB] hover:bg-blue-50" title="View Details">
            <Eye className="w-4 h-4" />
          </Link>
          <button onClick={() => openQr(r)} className="p-1.5 rounded text-[#4F46E5] hover:bg-indigo-50" title="Student QR ID">
            <QrCode className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Students</h1>
            <p className="text-sm text-[#64748B]">Manage student profiles, enrolments, QR IDs, and academic records.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="w-full sm:w-auto max-w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="">All Departments</option>
              {(depts || []).map((d: any) => (
                <option key={d._id} value={d._id}>{d.name}</option>
              ))}
            </select>
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700"
            >
              <Plus className="w-4 h-4" /> Add Student
            </button>
          </div>
        </div>

        <DataTable
          data={data?.data || []}
          columns={columns}
          isLoading={isLoading}
          searchPlaceholder="Search by name, register no, or email..."
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          page={data?.pagination?.page || 1}
          totalPages={data?.pagination?.totalPages || 1}
          total={data?.pagination?.total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={setLimit}
          onExport={handleExport}
        />

        <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add New Student" maxWidth="max-w-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createStudent.mutate(form);
            }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <input required placeholder="Student ID Code *" value={form.studentIdCode || ''} onChange={(e) => setForm({ ...form, studentIdCode: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Register Number *" value={form.registerNumber || ''} onChange={(e) => setForm({ ...form, registerNumber: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Roll Number *" value={form.rollNumber || ''} onChange={(e) => setForm({ ...form, rollNumber: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Admission Number *" value={form.admissionNumber || ''} onChange={(e) => setForm({ ...form, admissionNumber: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Full Name *" value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required type="email" placeholder="Email *" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <input required placeholder="Mobile Number *" value={form.mobileNumber || ''} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]" />
            <select required value={form.departmentId || ''} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Department *</option>
              {(depts || []).map((d: any) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
            <select required value={form.programmeId || ''} onChange={(e) => setForm({ ...form, programmeId: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Programme *</option>
              {(progs || []).map((p: any) => <option key={p._id} value={p._id}>{p.name}</option>)}
            </select>
            <select required value={form.academicYearId || ''} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Academic Year *</option>
              {(years || []).map((y: any) => <option key={y._id} value={y._id}>{y.name}</option>)}
            </select>
            <select required value={form.semesterId || ''} onChange={(e) => setForm({ ...form, semesterId: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Semester *</option>
              {(sems || []).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <select required value={form.sectionId || ''} onChange={(e) => setForm({ ...form, sectionId: e.target.value })} className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0]">
              <option value="">Section *</option>
              {(sections || []).map((s: any) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <div className="sm:col-span-2">
              <button type="submit" disabled={createStudent.isPending} className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm">
                {createStudent.isPending ? 'Creating...' : 'Create Student'}
              </button>
            </div>
          </form>
        </Modal>

        <Modal open={!!qrModal} onClose={() => setQrModal(null)} title="Student Digital ID QR">
          {qrModal && (
            <div className="text-center space-y-3">
              <p className="font-semibold text-sm">{qrModal.name}</p>
              <img src={qrModal.qrDataUrl} alt="Student QR" className="mx-auto w-48 h-48 border rounded-lg p-2" />
              <p className="text-xs font-mono text-[#64748B]">{qrModal.qrIdToken}</p>
            </div>
          )}
        </Modal>
      </div>
    </DashboardLayout>
  );
}
