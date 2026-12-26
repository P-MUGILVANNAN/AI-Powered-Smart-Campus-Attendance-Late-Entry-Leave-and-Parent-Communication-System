import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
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

  const { data, isLoading } = useQuery({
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
  const kpis = data?.kpis || {};
  const deptChart = data?.charts?.departmentComparison || [];
  const riskChart = (data?.charts?.riskDistribution || []).map((r: any) => ({
    name: r._id || 'Unknown',
    value: r.count,
  }));

  return (
    <>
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
          No linked students found for your parent account.
        </div>
      )}
    </>
  );
}
