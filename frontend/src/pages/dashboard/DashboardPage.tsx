import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToastStore } from '../../components/ui/Toast';
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { KpiCard } from '../../components/ui/KpiCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Link } from 'react-router-dom';

const PIE_COLORS = ['#16A34A', '#F59E0B', '#DC2626', '#991B1B'];

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [nowStr, setNowStr] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const t = setInterval(() => setNowStr(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard', user?.role, selectedChildId],
    queryFn: async () => {
      const qs = selectedChildId ? `?studentId=${selectedChildId}` : '';
      const res = await api.get(`/dashboard${qs}`);
      return res.data.data;
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">
              {user?.role.replace(/_/g, ' ')} Dashboard
            </h1>
            <p className="text-sm text-[#64748B]">
              Welcome back, {user?.fullName}. Here is your live campus overview.
            </p>
          </div>
          {user?.role === 'SECURITY' && (
            <div className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-mono">
              {new Date().toLocaleDateString()} • {nowStr}
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-surface p-5 h-28 animate-pulse bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : isError ? (
          <div role="alert" className="card-surface p-6 border border-red-200 bg-red-50/70 text-sm text-[#DC2626]">
            {(error as any)?.response?.data?.message || 'Unable to load dashboard data.'}
          </div>
        ) : user?.role === 'STUDENT' ? (
          <StudentDashboardView data={data} />
        ) : user?.role === 'PARENT' ? (
          <ParentDashboardView
            data={data}
            selectedChildId={selectedChildId}
            onSelectChild={setSelectedChildId}
          />
        ) : user?.role === 'SECURITY' ? (
          <SecurityDashboardView data={data} />
        ) : user?.role === 'FACULTY' || user?.role === 'CLASS_ADVISOR' ? (
          <FacultyDashboardView data={data} />
        ) : (
          <AdminHodDashboardView data={data} />
        )}
      </div>
    </DashboardLayout>
  );
}

function AdminHodDashboardView({ data }: { data: any }) {
  const user = useAuthStore((s) => s.user);
  const kpis = data?.kpis || {};
  const deptChart = data?.charts?.departmentComparison || [];
  const riskChart = (data?.charts?.riskDistribution || []).map((r: any) => ({
    name: r._id || 'Unknown',
    value: r.count,
  }));

  return (
    <>
      {user?.role === 'HOD' && (
        <>
          <HodAttendanceVerificationCard />
          <HodTimetableApprovalCard />
        </>
      )}
      {(user?.role === 'SUPER_ADMIN' || user?.role === 'COLLEGE_ADMIN') && (
        <AdminAttendanceMonitoringCard />
      )}
      {/* Quick Management Actions */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">Quick Administration</h2>
          <p className="text-xs text-[#64748B]">Jump directly to core campus directories and academic setup.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/academics"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
          >
            <Building2 className="w-3.5 h-3.5" /> Departments &amp; Setup
          </Link>
          <Link
            to="/students"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[#0F172A] dark:text-white text-xs font-semibold transition-colors"
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#2563EB]" /> Students
          </Link>
          <Link
            to="/faculty"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[#0F172A] dark:text-white text-xs font-semibold transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#2563EB]" /> Faculty
          </Link>
          <Link
            to="/users-roles"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[#0F172A] dark:text-white text-xs font-semibold transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" /> Users &amp; Roles
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Students" value={kpis.totalStudents ?? 0} icon={GraduationCap} tone="blue" to="/students" />
        <KpiCard title="Total Faculty" value={kpis.totalFaculty ?? 0} icon={Users} tone="indigo" to="/faculty" />
        <KpiCard
          title="Today's Attendance"
          value={kpis.todayAttendancePercentage !== null && kpis.todayAttendancePercentage !== undefined ? `${kpis.todayAttendancePercentage}%` : 'N/A'}
          subtitle={`${kpis.todayPresent ?? 0} Present • ${kpis.todayAbsent ?? 0} Absent`}
          icon={CalendarCheck}
          tone="green"
          to="/attendance"
        />
        <KpiCard
          title="Pending Leaves"
          value={kpis.pendingLeaves ?? 0}
          subtitle={`${kpis.todayLate ?? 0} Late arrivals today`}
          icon={FileText}
          tone="amber"
          to="/leaves"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard title="Departments" value={kpis.totalDepartments ?? 0} icon={Building2} tone="cyan" to="/academics" />
        <KpiCard title="Registered Parents" value={kpis.totalParents ?? 0} icon={Users} tone="indigo" to="/parents" />
        <KpiCard title="Active Users" value={kpis.activeUsers ?? 0} icon={CheckCircle2} tone="green" to="/users-roles" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-surface p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold mb-4">Department-wise Attendance Comparison (%)</h3>
          <div className="h-72">
            {deptChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                No attendance records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="departmentCode" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="percentage" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold mb-4">AI Student Risk Distribution</h3>
          <div className="h-72">
            {riskChart.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#64748B] text-center">
                No AI risk assessments recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskChart} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                    {riskChart.map((_: unknown, idx: number) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="card-surface p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Recent Campus Announcements</h3>
          <Link to="/communication" className="text-xs text-[#2563EB] hover:underline">
            View all
          </Link>
        </div>
        {(data?.recentAnnouncements || []).length === 0 ? (
          <p className="text-sm text-[#64748B]">No recent announcements.</p>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {data.recentAnnouncements.map((a: any) => (
              <div key={a._id} className="py-3">
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-[#64748B] mt-0.5 line-clamp-2">{a.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function FacultyDashboardView({ data }: { data: any }) {
  const kpis = data?.kpis || {};
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Assigned Subjects" value={kpis.assignedSubjects ?? 0} icon={CalendarCheck} tone="blue" to="/attendance" />
        <KpiCard title="Completed Sessions Today" value={kpis.completedSessionsToday ?? 0} icon={CheckCircle2} tone="green" to="/attendance" />
        <KpiCard title="Pending Sessions Today" value={kpis.pendingSessionsToday ?? 0} icon={Clock} tone="amber" to="/attendance" />
        <KpiCard title="Pending Leave Approvals" value={kpis.pendingLeaveRequests ?? 0} icon={FileText} tone="red" to="/leaves" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold mb-3">Assigned Classes & Subjects</h3>
          <div className="space-y-2.5">
            {(data?.assignments || []).map((a: any) => (
              <div key={a._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{a.subjectId?.name} ({a.subjectId?.code})</p>
                  <p className="text-xs text-[#64748B]">Section {a.sectionId?.name}</p>
                </div>
                <Link to="/attendance" className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium">
                  Take Attendance
                </Link>
              </div>
            ))}
          </div>
        </div>
        <div className="card-surface p-5">
          <h3 className="text-sm font-semibold mb-3">Today's Attendance Sessions</h3>
          {(data?.sessionsToday || []).length === 0 ? (
            <p className="text-sm text-[#64748B]">No sessions started today yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.sessionsToday.map((s: any) => (
                <div key={s._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{s.subjectId?.name} • Period {s.periodNumber}</p>
                    <p className="text-xs text-[#64748B]">Present: {s.presentCount} • Absent: {s.absentCount}</p>
                  </div>
                  <StatusBadge status={s.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function SecurityDashboardView({ data }: { data: any }) {
  const kpis = data?.kpis || {};
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Entries Today" value={kpis.totalEntriesToday ?? 0} icon={Users} tone="blue" to="/late-entries" />
        <KpiCard title="Late Arrivals Today" value={kpis.lateEntriesToday ?? 0} icon={Clock} tone="amber" to="/late-entries" />
        <KpiCard title="Early Exits Today" value={kpis.earlyExitsToday ?? 0} icon={XCircle} tone="red" to="/gate-passes" />
        <KpiCard title="Approved Gate Passes" value={kpis.approvedGatePasses ?? 0} icon={ShieldCheck} tone="green" to="/gate-passes" />
      </div>
      <div className="card-surface p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold">Recent Campus Gate Activity</h3>
          <Link to="/late-entries" className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold">
            Record Gate Entry / Scan
          </Link>
        </div>
        <div className="space-y-2">
          {(data?.recentEntries || []).map((e: any) => (
            <div key={e._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-sm">
              <div>
                <p className="font-semibold">{e.studentId?.fullName} ({e.registerNumber})</p>
                <p className="text-xs text-[#64748B]">
                  {e.entryType} • {new Date(e.timestamp).toLocaleTimeString()}
                </p>
              </div>
              <StatusBadge status={e.isLate ? `LATE (${e.lateMinutes}m)` : 'ON TIME'} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function StudentDashboardView({ data }: { data: any }) {
  const overall = data?.summary?.overall || {};
  const recovery = overall.recovery || {};
  const subjects = data?.summary?.subjectWise || [];

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Overall Attendance"
          value={overall.percentage !== null && overall.percentage !== undefined ? `${overall.percentage}%` : 'N/A'}
          subtitle={`Required: ${overall.requiredPercentage ?? 75}%`}
          icon={CalendarCheck}
          tone={overall.percentage !== null && overall.percentage < 75 ? 'red' : 'green'}
          to="/attendance"
        />
        <KpiCard title="Present Periods" value={overall.presentCount ?? 0} subtitle={`of ${overall.totalConducted ?? 0} conducted`} icon={CheckCircle2} tone="blue" />
        <KpiCard title="Absent Periods" value={overall.absentCount ?? 0} icon={XCircle} tone="red" />
        <KpiCard title="Late Arrivals" value={(data?.lateEntries || []).length} icon={Clock} tone="amber" to="/late-entries" />
      </div>

      {/* Recovery Calculator Card */}
      <div className="card-surface p-5 border-l-4 border-l-[#2563EB]">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold">Attendance Recovery Calculator</h3>
            {overall.totalConducted === 0 ? (
              <p className="text-xs text-[#64748B] mt-1">No finalized periods conducted yet.</p>
            ) : recovery.isBelowTarget ? (
              <p className="text-sm text-[#DC2626] mt-1 font-medium">
                You need to attend the next <strong>{recovery.requiredConsecutivePeriods}</strong> consecutive eligible periods to reach {recovery.targetPercentage}%.
              </p>
            ) : (
              <p className="text-sm text-[#16A34A] mt-1 font-medium">
                You are above {recovery.targetPercentage}%! You can miss up to <strong>{recovery.maxCanMissPeriods}</strong> upcoming periods while staying compliant.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Subject-wise Attendance */}
      <div className="card-surface p-5">
        <h3 className="text-sm font-semibold mb-4">Subject-wise Attendance</h3>
        {subjects.length === 0 ? (
          <p className="text-sm text-[#64748B]">No subject attendance recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((s: any) => (
              <div key={s.subjectId} className="p-4 rounded-xl border border-[#E2E8F0] dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#2563EB]">{s.subjectCode}</span>
                  <span className="text-sm font-bold">
                    {s.recovery.currentPercentage !== null ? `${s.recovery.currentPercentage}%` : 'N/A'}
                  </span>
                </div>
                <p className="text-sm font-medium mt-1 truncate">{s.subjectName}</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Attended {s.attended} / {s.conducted} periods
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

function ParentDashboardView({
  data,
  selectedChildId,
  onSelectChild,
}: {
  data: any;
  selectedChildId: string;
  onSelectChild: (id: string) => void;
}) {
  const children = data?.children || [];
  const childData = data?.selectedChildData;
  const overall = childData?.summary?.overall || {};

  return (
    <>
      {children.length > 0 && (
        <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[#64748B]">Viewing Linked Student</p>
            <p className="text-sm font-semibold">{childData?.child?.fullName}</p>
          </div>
          <select
            value={selectedChildId || childData?.child?._id || ''}
            onChange={(e) => onSelectChild(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {children.map((c: any) => (
              <option key={c.studentId?._id} value={c.studentId?._id}>
                {c.studentId?.fullName} ({c.studentId?.registerNumber})
              </option>
            ))}
          </select>
        </div>
      )}

      {childData ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              title="Current Attendance"
              value={overall.percentage !== null && overall.percentage !== undefined ? `${overall.percentage}%` : 'N/A'}
              icon={CalendarCheck}
              tone={overall.percentage < 75 ? 'red' : 'green'}
              to="/attendance"
            />
            <KpiCard title="Late Arrivals" value={(childData.lateEntries || []).length} icon={Clock} tone="amber" to="/late-entries" />
            <KpiCard title="Leave Applications" value={(childData.leaves || []).length} icon={FileText} tone="blue" to="/leaves" />
            <KpiCard title="Alerts" value={(childData.notifications || []).length} icon={AlertTriangle} tone="indigo" to="/communication" />
          </div>

          <div className="card-surface p-5">
            <h3 className="text-sm font-semibold mb-3">Recent Notifications & Alerts</h3>
            {(childData.notifications || []).length === 0 ? (
              <p className="text-sm text-[#64748B]">No recent alerts for this student.</p>
            ) : (
              <div className="space-y-2.5">
                {childData.notifications.map((n: any) => (
                  <div key={n._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800">
                    <p className="text-sm font-semibold">{n.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="card-surface p-8 text-center text-sm text-[#64748B]">
          No student is linked to your account. Please contact the administrator.
        </div>
      )}
    </>
  );
}

function HodTimetableApprovalCard() {
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [rejectTarget, setRejectTarget] = useState<{
    semesterId: string;
    sectionId: string;
    academicYearId?: string;
    action: 'REJECTED' | 'CORRECTION_REQUIRED';
    label: string;
  } | null>(null);
  const [reason, setReason] = useState('');

  const { data: approvals = [], isLoading } = useQuery({
    queryKey: ['hod-timetable-approvals'],
    queryFn: async () => {
      const { data } = await api.get('/timetables/approvals');
      return data.data || [];
    },
  });

  const reviewMut = useMutation({
    mutationFn: (payload: {
      semesterId: string;
      sectionId: string;
      academicYearId?: string;
      action: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED';
      rejectionReason?: string;
    }) => api.patch('/timetables/review', payload),
    onSuccess: (_res, vars) => {
      const msg =
        vars.action === 'APPROVED'
          ? 'Timetable approved and published'
          : vars.action === 'CORRECTION_REQUIRED'
          ? 'Correction request sent to Class Adviser'
          : 'Timetable rejected';
      addToast('success', msg);
      qc.invalidateQueries({ queryKey: ['hod-timetable-approvals'] });
      setRejectTarget(null);
      setReason('');
    },
    onError: (err: any) => {
      addToast('error', err?.response?.data?.message || 'Failed to review timetable');
    },
  });

  const pendingList = approvals.filter((a: any) => a.approvalStatus === 'PENDING_APPROVAL');
  const displayList = pendingList.length > 0 ? pendingList : approvals.slice(0, 4);

  return (
    <div className="card-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] flex items-center justify-center">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Timetable Approval {pendingList.length > 0 ? `(${pendingList.length} Pending)` : ''}
            </h2>
            <p className="text-xs text-[#64748B]">
              Verify submitted department timetables, approve, reject with reason, or view full weekly grids.
            </p>
          </div>
        </div>
        <Link
          to="/timetable"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
        >
          Open Timetable &amp; History
        </Link>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#64748B]">Loading submitted timetables...</p>
      ) : displayList.length === 0 ? (
        <p className="text-xs text-[#64748B]">No submitted department timetables yet.</p>
      ) : (
        <div className="space-y-2.5">
          {displayList.map((item: any, idx: number) => {
            const semName = item.semesterId?.name || 'Semester';
            const secName = item.sectionId?.name || 'Section';
            const deptName = item.departmentId?.code || item.departmentId?.name || '';
            const advisorName = item.classAdvisorId?.userId?.fullName || 'Class Adviser';
            const semId = item.semesterId?._id || item.semesterId;
            const secId = item.sectionId?._id || item.sectionId;
            const ayId = item.academicYearId?._id || item.academicYearId;

            return (
              <div
                key={`${semId}-${secId}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
                      {deptName ? `${deptName} • ` : ''}
                      {semName} — {secName}
                    </span>
                    <StatusBadge status={item.approvalStatus} />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    Adviser: {advisorName} • {item.slotCount ?? 0} periods • {item.subjectsCount ?? 0} subjects •{' '}
                    {item.facultyCount ?? 0} faculty
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/timetable"
                    className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-800"
                  >
                    Inspect Grid
                  </Link>
                  {item.approvalStatus === 'PENDING_APPROVAL' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          reviewMut.mutate({
                            semesterId: semId,
                            sectionId: secId,
                            academicYearId: ayId,
                            action: 'APPROVED',
                          })
                        }
                        disabled={reviewMut.isPending}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRejectTarget({
                            semesterId: semId,
                            sectionId: secId,
                            academicYearId: ayId,
                            action: 'CORRECTION_REQUIRED',
                            label: `${semName} — ${secName}`,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                      >
                        Request Correction
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRejectTarget({
                            semesterId: semId,
                            sectionId: secId,
                            academicYearId: ayId,
                            action: 'REJECTED',
                            label: `${semName} — ${secName}`,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 space-y-2.5">
          <p className="text-xs font-semibold text-[#0F172A] dark:text-white">
            {rejectTarget.action === 'REJECTED' ? 'Reject Timetable' : 'Request Corrections'}: {rejectTarget.label}
          </p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="Enter reason or required corrections for the Class Adviser..."
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRejectTarget(null);
                setReason('');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!reason.trim() || reviewMut.isPending}
              onClick={() =>
                reviewMut.mutate({
                  semesterId: rejectTarget.semesterId,
                  sectionId: rejectTarget.sectionId,
                  academicYearId: rejectTarget.academicYearId,
                  action: rejectTarget.action,
                  rejectionReason: reason.trim(),
                })
              }
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              Submit Feedback
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function formatAttendanceStatus(status: string): string {
  if (status === 'DRAFT') return 'Draft';
  if (status === 'SUBMITTED') return 'Pending HOD Verification';
  if (status === 'CORRECTION_REQUIRED') return 'Correction Required';
  if (status === 'FINALIZED') return 'Approved';
  if (status === 'REJECTED') return 'Rejected';
  return status;
}

function HodAttendanceVerificationCard() {
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);
  const [statusFilter, setStatusFilter] = useState('SUBMITTED');
  const [dateFilter, setDateFilter] = useState('');
  const [rejectTarget, setRejectTarget] = useState<{
    sessionId: string;
    action: 'REJECTED' | 'CORRECTION_REQUIRED';
    label: string;
  } | null>(null);
  const [reason, setReason] = useState('');

  const { data: monitoring, isLoading } = useQuery({
    queryKey: ['hod-attendance-monitoring', statusFilter, dateFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (dateFilter) params.set('dateString', dateFilter);
      const { data } = await api.get(`/attendance/monitoring?${params.toString()}`);
      return data.data;
    },
  });

  const verifyMut = useMutation({
    mutationFn: (payload: {
      sessionId: string;
      action: 'APPROVED' | 'REJECTED' | 'CORRECTION_REQUIRED';
      rejectionReason?: string;
    }) =>
      api.post(`/attendance/sessions/${payload.sessionId}/verify`, {
        action: payload.action,
        rejectionReason: payload.rejectionReason,
      }),
    onSuccess: (_res, vars) => {
      const msg =
        vars.action === 'APPROVED'
          ? 'Attendance verified and approved'
          : vars.action === 'CORRECTION_REQUIRED'
          ? 'Correction request sent to faculty'
          : 'Attendance rejected';
      addToast('success', msg);
      qc.invalidateQueries({ queryKey: ['hod-attendance-monitoring'] });
      qc.invalidateQueries({ queryKey: ['attendance-sessions'] });
      setRejectTarget(null);
      setReason('');
    },
    onError: (err: any) => {
      addToast('error', err?.response?.data?.message || 'Failed to verify attendance');
    },
  });

  const sessions = monitoring?.sessions || [];
  const summary = monitoring?.summary || {};

  return (
    <div className="card-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
            <CalendarCheck className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Attendance Verification{' '}
              {summary.pendingVerification > 0 ? `(${summary.pendingVerification} Pending)` : ''}
            </h2>
            <p className="text-xs text-[#64748B]">
              Verify department attendance submitted by faculty, request corrections, or reject with a reason.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
          >
            <option value="SUBMITTED">Pending HOD Verification</option>
            <option value="">All Statuses</option>
            <option value="FINALIZED">Approved</option>
            <option value="CORRECTION_REQUIRED">Correction Required</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
          />
          <Link
            to="/attendance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Open Attendance &amp; History
          </Link>
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#64748B]">Loading department attendance submissions...</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-[#64748B]">No attendance submissions match the selected filter.</p>
      ) : (
        <div className="space-y-2.5">
          {sessions.slice(0, 6).map((s: any) => (
            <div
              key={s._id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A] dark:text-white">
                    {s.subjectId?.name} ({s.subjectId?.code}) — Sec {s.sectionId?.name}
                  </span>
                  <StatusBadge status={formatAttendanceStatus(s.status)} />
                </div>
                <p className="text-xs text-[#64748B]">
                  Faculty: {s.facultyId?.fullName || '-'} • {s.dateString} • Period {s.periodNumber} • Present:{' '}
                  {s.presentCount ?? 0} / Absent: {s.absentCount ?? 0}
                </p>
                {s.rejectionReason && (
                  <p className="text-xs text-rose-600">Reason: {s.rejectionReason}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/attendance"
                  className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium hover:bg-white dark:hover:bg-slate-800"
                >
                  Review Students
                </Link>
                {s.status === 'SUBMITTED' && (
                  <>
                    <button
                      type="button"
                      disabled={verifyMut.isPending}
                      onClick={() => verifyMut.mutate({ sessionId: s._id, action: 'APPROVED' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRejectTarget({
                          sessionId: s._id,
                          action: 'CORRECTION_REQUIRED',
                          label: `${s.subjectId?.code || ''} Sec ${s.sectionId?.name || ''} (${s.dateString})`,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                    >
                      Request Correction
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRejectTarget({
                          sessionId: s._id,
                          action: 'REJECTED',
                          label: `${s.subjectId?.code || ''} Sec ${s.sectionId?.name || ''} (${s.dateString})`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {rejectTarget && (
        <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 space-y-2.5">
          <p className="text-xs font-semibold text-[#0F172A] dark:text-white">
            {rejectTarget.action === 'REJECTED' ? 'Reject Attendance' : 'Request Corrections'}: {rejectTarget.label}
          </p>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="Enter mandatory reason or correction instructions for the faculty..."
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setRejectTarget(null);
                setReason('');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!reason.trim() || verifyMut.isPending}
              onClick={() =>
                verifyMut.mutate({
                  sessionId: rejectTarget.sessionId,
                  action: rejectTarget.action,
                  rejectionReason: reason.trim(),
                })
              }
              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              Submit Feedback
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminAttendanceMonitoringCard() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data: monitoring, isLoading } = useQuery({
    queryKey: ['admin-attendance-monitoring', search, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await api.get(`/attendance/monitoring?${params.toString()}`);
      return data.data;
    },
  });

  const summary = monitoring?.summary || {};
  const sessions = monitoring?.sessions || [];

  return (
    <div className="card-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">Attendance Monitoring</h2>
          <p className="text-xs text-[#64748B]">
            Institution-wide visibility into faculty attendance submissions and HOD verification status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dept, class, faculty, HOD..."
            className="px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-700 text-xs bg-white dark:bg-slate-900"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Pending HOD Verification</option>
            <option value="FINALIZED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="CORRECTION_REQUIRED">Correction Required</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-[#E2E8F0] dark:border-slate-800">
          <p className="text-[11px] text-[#64748B]">Total Submissions</p>
          <p className="text-lg font-bold text-[#0F172A] dark:text-white">{summary.totalSubmissions ?? 0}</p>
        </div>
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
          <p className="text-[11px] text-amber-800 dark:text-amber-300">Pending HOD Verification</p>
          <p className="text-lg font-bold text-amber-700 dark:text-amber-200">{summary.pendingVerification ?? 0}</p>
        </div>
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
          <p className="text-[11px] text-emerald-800 dark:text-emerald-300">Approved</p>
          <p className="text-lg font-bold text-emerald-700 dark:text-emerald-200">{summary.approved ?? 0}</p>
        </div>
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40">
          <p className="text-[11px] text-rose-800 dark:text-rose-300">Rejected</p>
          <p className="text-lg font-bold text-rose-700 dark:text-rose-200">{summary.rejected ?? 0}</p>
        </div>
        <div className="p-3 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/40">
          <p className="text-[11px] text-orange-800 dark:text-orange-300">Awaiting Correction</p>
          <p className="text-lg font-bold text-orange-700 dark:text-orange-200">{summary.correctionRequired ?? 0}</p>
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-[#64748B]">Loading monitoring table...</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-[#64748B]">No attendance submissions found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[#64748B] border-b border-[#E2E8F0] dark:border-slate-800">
                <th className="py-2 pr-3">Department</th>
                <th className="py-2 pr-3">Class &amp; Section</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Faculty</th>
                <th className="py-2 pr-3">Date &amp; Period</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">HOD</th>
                <th className="py-2 pr-3">Verified At</th>
                <th className="py-2">Reason / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
              {sessions.slice(0, 15).map((s: any) => (
                <tr key={s._id}>
                  <td className="py-2 pr-3 font-medium">{s.departmentId?.code || s.departmentId?.name || '-'}</td>
                  <td className="py-2 pr-3">Sec {s.sectionId?.name || '-'}</td>
                  <td className="py-2 pr-3">
                    {s.subjectId?.name || '-'} ({s.subjectId?.code || '-'})
                  </td>
                  <td className="py-2 pr-3">{s.facultyId?.fullName || '-'}</td>
                  <td className="py-2 pr-3">
                    {s.dateString} • P{s.periodNumber}
                  </td>
                  <td className="py-2 pr-3">
                    <StatusBadge status={formatAttendanceStatus(s.status)} />
                  </td>
                  <td className="py-2 pr-3">{s.hodId?.fullName || s.finalizedBy?.fullName || '-'}</td>
                  <td className="py-2 pr-3">
                    {s.verifiedAt || s.finalizedAt ? new Date(s.verifiedAt || s.finalizedAt).toLocaleString() : '-'}
                  </td>
                  <td className="py-2 text-rose-600">{s.rejectionReason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
