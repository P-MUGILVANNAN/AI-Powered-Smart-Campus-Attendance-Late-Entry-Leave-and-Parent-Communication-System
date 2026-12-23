import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { DataTable } from '../../components/ui/DataTable';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function AuditLogsPage() {
  const [tab, setTab] = useState<'audit' | 'enquiries' | 'jobs'>('audit');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data: jobsData } = useQuery({
    queryKey: ['scheduled-jobs'],
    queryFn: async () => (await api.get('/jobs')).data.data,
    enabled: tab === 'jobs',
  });

  const runJob = useMutation({
    mutationFn: async (jobName: string) => api.post(`/jobs/${jobName}/run`),
    onSuccess: (res) => {
      addToast('success', res.data.message);
      qc.invalidateQueries({ queryKey: ['scheduled-jobs'] });
    },
    onError: () => addToast('error', 'Failed to run job'),
  });

  const { data: auditData, isLoading: auditLoading } = useQuery({
    queryKey: ['audit-logs', page],
    queryFn: async () => (await api.get(`/audit-logs?page=${page}&limit=10`)).data,
    enabled: tab === 'audit',
  });

  const { data: enqData, isLoading: enqLoading } = useQuery({
    queryKey: ['enquiries', page],
    queryFn: async () => (await api.get(`/enquiries?page=${page}&limit=10`)).data,
    enabled: tab === 'enquiries',
  });

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Audit Logs & Enquiries</h1>
          <p className="text-sm text-[#64748B]">Track sensitive system actions and manage public contact enquiries.</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => { setTab('audit'); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'audit' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}
          >
            Audit Logs
          </button>
          <button
            onClick={() => { setTab('enquiries'); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'enquiries' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}
          >
            Contact Enquiries
          </button>
          <button
            onClick={() => { setTab('jobs'); setPage(1); }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold border ${tab === 'jobs' ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'}`}
          >
            Scheduled Jobs
          </button>
        </div>

        {tab === 'jobs' ? (
          <div className="card-surface p-5 space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                'daily_attendance_summary',
                'pending_attendance_reminders',
                'absence_alerts',
                'late_escalation',
                'attendance_shortage_detection',
                'weekly_parent_summary',
                'monthly_attendance_reports',
                'leave_approval_reminders',
                'gate_pass_expiry',
                'ai_risk_recalculation',
                'attendance_prediction_refresh',
                'notification_retry',
                'counselling_reminders',
                'refresh_session_cleanup',
              ].map((j) => (
                <button
                  key={j}
                  onClick={() => runJob.mutate(j)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Play className="w-3.5 h-3.5" /> Run {j.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
            <div className="divide-y divide-[#E2E8F0]">
              {(jobsData || []).map((job: any) => (
                <div key={job._id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold">{job.jobName} ({job.cronExpression})</p>
                    <p className="text-[#64748B]">{job.lastSummary || 'Not run yet'}</p>
                  </div>
                  <StatusBadge status={job.lastStatus} />
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'audit' ? (
          <DataTable
            data={auditData?.data || []}
            isLoading={auditLoading}
            columns={[
              { key: 'createdAt', header: 'Time', render: (r: any) => new Date(r.createdAt).toLocaleString() },
              { key: 'actor', header: 'Actor', render: (r: any) => r.actorId?.fullName || 'System' },
              { key: 'action', header: 'Action', render: (r: any) => <StatusBadge status={r.action} /> },
              { key: 'resourceType', header: 'Resource' },
              { key: 'description', header: 'Description' },
            ]}
            page={auditData?.pagination?.page || 1}
            totalPages={auditData?.pagination?.totalPages || 1}
            total={auditData?.pagination?.total}
            onPageChange={setPage}
          />
        ) : (
          <DataTable
            data={enqData?.data || []}
            isLoading={enqLoading}
            columns={[
              { key: 'name', header: 'Name' },
              { key: 'email', header: 'Email' },
              { key: 'institutionName', header: 'Institution' },
              { key: 'subject', header: 'Subject' },
              { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
            ]}
            page={enqData?.pagination?.page || 1}
            totalPages={enqData?.pagination?.totalPages || 1}
            total={enqData?.pagination?.total}
            onPageChange={setPage}
          />
        )}
      </div>
    </DashboardLayout>
  );
}
