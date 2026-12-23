import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

const REPORT_OPTIONS = [
  { value: 'student_attendance', label: 'Student-wise Attendance Report' },
  { value: 'attendance_shortage', label: 'Attendance Shortage Report (< 75%)' },
  { value: 'daily_attendance', label: 'Daily Attendance Report' },
  { value: 'monthly_attendance', label: 'Monthly Attendance Report' },
  { value: 'daily_late_entry', label: 'Daily Late Entry Report' },
  { value: 'monthly_late_entry', label: 'Monthly Late Entry Report' },
  { value: 'repeated_late_arrival', label: 'Repeated Late Arrival Report' },
  { value: 'leave_application', label: 'Leave Application Report' },
  { value: 'approved_leave', label: 'Approved Leave Report' },
  { value: 'rejected_leave', label: 'Rejected Leave Report' },
  { value: 'gate_pass', label: 'Gate Pass Report' },
  { value: 'early_exit', label: 'Early Exit Report' },
  { value: 'faculty_submission', label: 'Faculty Attendance Submission Report' },
  { value: 'parent_notification', label: 'Parent Notification Delivery Report' },
  { value: 'ai_student_risk', label: 'AI Student Risk Report' },
  { value: 'attendance_prediction', label: 'Attendance Prediction Report' },
  { value: 'counselling_followup', label: 'Counselling Follow-up Report' },
  { value: 'user_activity', label: 'User Activity Report' },
];

export function ReportsPage() {
  const [reportType, setReportType] = useState('student_attendance');
  const addToast = useToastStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['report', reportType],
    queryFn: async () => (await api.get(`/reports/${reportType}`)).data.data,
  });

  const downloadFormat = async (format: 'pdf' | 'excel' | 'csv') => {
    try {
      const res = await api.get(`/reports/${reportType}/export?format=${format}`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}.${format === 'excel' ? 'xlsx' : format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      addToast('error', `Failed to export ${format.toUpperCase()}`);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Reports & Analytics</h1>
            <p className="text-sm text-[#64748B]">Generate database-driven institutional reports in PDF, Excel, and CSV formats.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => downloadFormat('pdf')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> PDF
            </button>
            <button onClick={() => downloadFormat('excel')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#16A34A] text-white text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> Excel
            </button>
            <button onClick={() => downloadFormat('csv')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] text-xs font-semibold">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        <div className="card-surface p-4">
          <label className="block text-xs font-medium text-[#64748B] mb-1.5">Select Report Type</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="w-full max-w-md px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {REPORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{data?.title || 'Report Preview'}</h3>
            <span className="text-xs text-[#64748B]">{(data?.rows || []).length} records</span>
          </div>
          <div className="overflow-x-auto">
            {isLoading ? (
              <p className="p-8 text-center text-sm text-[#64748B]">Generating report...</p>
            ) : (data?.rows || []).length === 0 ? (
              <p className="p-8 text-center text-sm text-[#64748B]">No data available for this report.</p>
            ) : (
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] dark:bg-slate-800/60 border-b border-[#E2E8F0]">
                    {(data?.columns || []).map((c: string) => (
                      <th key={c} className="px-4 py-2.5 text-xs font-semibold text-[#64748B]">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
                  {data.rows.slice(0, 50).map((row: any, idx: number) => (
                    <tr key={idx}>
                      {data.columns.map((c: string) => (
                        <td key={c} className="px-4 py-2.5">{String(row[c] ?? '-')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
