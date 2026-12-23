import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';

const TABS = [
  'Overview',
  'Personal Information',
  'Academic Information',
  'Attendance',
  'Late Entries',
  'Leave History',
  'Gate Passes',
  'Parent Details',
  'AI Insights',
  'Communication History',
  'Documents',
  'Activity History',
];

export function StudentDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState('Overview');

  const { data, isLoading } = useQuery({
    queryKey: ['student-full', id],
    queryFn: async () => (await api.get(`/students/${id}/details`)).data.data,
  });

  const stu = data?.student;

  return (
    <DashboardLayout>
      {isLoading ? (
        <div className="card-surface p-8 text-center text-sm text-[#64748B]">Loading student profile...</div>
      ) : !stu ? (
        <div className="card-surface p-8 text-center text-sm text-[#DC2626]">Student not found.</div>
      ) : (
        <div className="space-y-5">
          <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold">{stu.fullName}</h1>
              <p className="text-xs text-[#64748B] mt-0.5">
                {stu.registerNumber} • {stu.departmentId?.name} • Section {stu.sectionId?.name}
              </p>
            </div>
            <StatusBadge status={stu.accountStatus} />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                  tab === t
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="card-surface p-5 text-sm">
            {tab === 'Overview' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div><p className="text-xs text-[#64748B]">Email</p><p className="font-medium">{stu.email}</p></div>
                <div><p className="text-xs text-[#64748B]">Mobile</p><p className="font-medium">{stu.mobileNumber}</p></div>
                <div><p className="text-xs text-[#64748B]">Transport</p><p className="font-medium">{stu.transportType}</p></div>
              </div>
            )}
            {tab === 'Personal Information' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#64748B]">Full Name</p><p className="font-medium">{stu.fullName}</p></div>
                <div><p className="text-xs text-[#64748B]">Gender</p><p className="font-medium">{stu.gender || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Address</p><p className="font-medium">{stu.address || '-'}</p></div>
                <div><p className="text-xs text-[#64748B]">Emergency Contact</p><p className="font-medium">{stu.emergencyContact || '-'}</p></div>
              </div>
            )}
            {tab === 'Academic Information' && (
              <div className="space-y-2">
                {(data.enrollments || []).map((e: any) => (
                  <div key={e._id} className="p-3 rounded-lg border border-[#E2E8F0] flex justify-between">
                    <span>{e.academicYearId?.name} • {e.semesterId?.name} • Section {e.sectionId?.name}</span>
                    <StatusBadge status={e.status} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'Attendance' && (
              <div className="space-y-2">
                {(data.attendanceRecords || []).slice(0, 20).map((r: any) => (
                  <div key={r._id} className="p-2.5 rounded border border-[#E2E8F0] flex justify-between">
                    <span>{r.dateString} • {r.subjectId?.name} (P{r.periodNumber})</span>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'Late Entries' && (
              <div className="space-y-2">
                {(data.lateEntries || []).map((l: any) => (
                  <div key={l._id} className="p-2.5 rounded border border-[#E2E8F0] flex justify-between">
                    <span>{l.dateString} • {l.lateDurationMinutes} mins late ({l.reason})</span>
                    <StatusBadge status={l.escalationLevel} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'Leave History' && (
              <div className="space-y-2">
                {(data.leaves || []).map((lv: any) => (
                  <div key={lv._id} className="p-2.5 rounded border border-[#E2E8F0] flex justify-between">
                    <span>{lv.leaveTypeName} • {lv.totalDays} day(s) • {lv.reason}</span>
                    <StatusBadge status={lv.status} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'Gate Passes' && (
              <div className="space-y-2">
                {(data.gatePasses || []).map((gp: any) => (
                  <div key={gp._id} className="p-2.5 rounded border border-[#E2E8F0] flex justify-between">
                    <span>{gp.passCode} • {gp.dateString} • {gp.reason}</span>
                    <StatusBadge status={gp.status} />
                  </div>
                ))}
              </div>
            )}
            {tab === 'Parent Details' && (
              <div className="space-y-2">
                {(data.parents || []).map((p: any) => (
                  <div key={p._id} className="p-3 rounded border border-[#E2E8F0]">
                    <p className="font-semibold">{p.parentId?.fullName} ({p.relationship})</p>
                    <p className="text-xs text-[#64748B]">{p.parentId?.email} • {p.parentId?.mobileNumber}</p>
                  </div>
                ))}
              </div>
            )}
            {tab === 'AI Insights' && (
              <div className="space-y-3">
                <p>Latest Risk: <strong>{data.aiInsights?.latestRisk?.riskCategory || 'Not assessed yet'}</strong></p>
                <p>Predicted End-of-Semester: <strong>{data.aiInsights?.latestPrediction?.predictedEndOfSemester ?? 'N/A'}%</strong></p>
              </div>
            )}
            {tab === 'Communication History' && (
              <div className="space-y-2">
                {(data.communicationHistory || []).map((n: any) => (
                  <div key={n._id} className="p-2.5 rounded border border-[#E2E8F0]">
                    <p className="font-semibold">{n.title}</p>
                    <p className="text-xs text-[#64748B]">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
            {tab === 'Documents' && <p className="text-[#64748B]">Uploaded leave & gate pass documents appear in their respective applications.</p>}
            {tab === 'Activity History' && (
              <div className="space-y-2">
                {(data.activityHistory || []).map((a: any) => (
                  <div key={a._id} className="p-2.5 rounded border border-[#E2E8F0] text-xs">
                    {a.action}: {a.description}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
