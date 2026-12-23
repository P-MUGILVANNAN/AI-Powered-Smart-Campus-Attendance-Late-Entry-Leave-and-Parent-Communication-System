import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, AlertTriangle, Sparkles } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../components/ui/Toast';

export function AiInsightsPage() {
  const user = useAuthStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [prediction, setPrediction] = useState<any>(null);
  const [running, setRunning] = useState(false);

  const { data: status } = useQuery({
    queryKey: ['ai-status'],
    queryFn: async () => (await api.get('/ai/status')).data.data,
  });

  const { data: metrics } = useQuery({
    queryKey: ['ai-metrics'],
    queryFn: async () => (await api.get('/ai/metrics')).data.data,
    enabled: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || ''),
  });

  const { data: anomalies } = useQuery({
    queryKey: ['ai-anomalies'],
    queryFn: async () => (await api.get('/ai/anomalies')).data.data,
    enabled: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || ''),
  });

  const { data: students } = useQuery({
    queryKey: ['students-dd'],
    queryFn: async () => (await api.get('/students?limit=100')).data.data,
    enabled: user?.role !== 'STUDENT',
  });

  const runPrediction = async () => {
    if (!selectedStudentId) return;
    setRunning(true);
    try {
      const res = await api.post(`/ai/predict/${selectedStudentId}`);
      setPrediction(res.data.data);
      addToast('success', 'AI prediction generated');
    } catch {
      addToast('error', 'Failed to run prediction');
    } finally {
      setRunning(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">AI Analytics & Predictions</h1>
            <p className="text-sm text-[#64748B]">Scikit-learn attendance risk prediction, future forecasting, and anomaly review.</p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium">
            <Activity className={`w-4 h-4 ${status?.available ? 'text-[#16A34A]' : 'text-[#F59E0B]'}`} />
            ML Service: {status?.available ? 'Online' : 'Offline (Fallback Mode)'}
          </div>
        </div>

        {user?.role !== 'STUDENT' && (
          <div className="card-surface p-5 space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2563EB]" /> Run Student AI Risk & Future Attendance Prediction
            </h3>
            <div className="flex flex-wrap gap-3">
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="flex-1 min-w-[240px] px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Select Student...</option>
                {(students || []).map((s: any) => (
                  <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>
                ))}
              </select>
              <button
                onClick={runPrediction}
                disabled={!selectedStudentId || running}
                className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold disabled:opacity-50"
              >
                {running ? 'Analyzing...' : 'Generate AI Insights'}
              </button>
            </div>

            {prediction && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-3 text-sm">
                {prediction.insufficientData ? (
                  <p className="text-[#F59E0B]">{prediction.message}</p>
                ) : prediction.aiAvailable === false ? (
                  <p className="text-[#F59E0B]">{prediction.message}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <p className="text-xs text-[#64748B]">Shortage Risk</p>
                      <div className="mt-1"><StatusBadge status={prediction.risk?.risk_category} /></div>
                      <p className="text-xs text-[#64748B] mt-1">
                        Probability: {((prediction.risk?.shortage_probability || 0) * 100).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">Predicted Attendance</p>
                      <p className="font-semibold mt-1">
                        7d: {prediction.prediction?.predicted_7_days}% • 30d: {prediction.prediction?.predicted_30_days}%
                      </p>
                      <p className="text-xs text-[#64748B]">End Sem: {prediction.prediction?.predicted_end_of_semester}% ({prediction.prediction?.trend})</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#64748B]">Top Recommendation</p>
                      <p className="text-xs mt-1">{prediction.recommendations?.[0]?.recommended_action || '-'}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {metrics?.shortage_classification && (
          <div className="card-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold">ML Model Evaluation Metrics ({metrics.model_version})</h3>
            <p className="text-xs text-[#64748B]">{metrics.dataset_note}</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0]">
                    <th className="py-2 pr-4">Model</th>
                    <th className="py-2 pr-4">Accuracy</th>
                    <th className="py-2 pr-4">Precision</th>
                    <th className="py-2 pr-4">Recall</th>
                    <th className="py-2 pr-4">F1</th>
                    <th className="py-2">ROC-AUC</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(metrics.shortage_classification.candidates || {}).map(([name, m]: [string, any]) => (
                    <tr key={name} className="border-b border-[#E2E8F0]/60">
                      <td className="py-2 pr-4 font-medium">
                        {name} {name === metrics.shortage_classification.selected_model ? '(Selected)' : ''}
                      </td>
                      <td className="py-2 pr-4">{m.accuracy}</td>
                      <td className="py-2 pr-4">{m.precision}</td>
                      <td className="py-2 pr-4">{m.recall}</td>
                      <td className="py-2 pr-4">{m.f1_score}</td>
                      <td className="py-2">{m.roc_auc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {anomalies && (
          <div className="card-surface p-5">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" /> Attendance Anomaly Review Flags
            </h3>
            {anomalies.length === 0 ? (
              <p className="text-sm text-[#64748B]">No anomaly flags detected.</p>
            ) : (
              <div className="space-y-2">
                {anomalies.map((a: any) => (
                  <div key={a._id} className="p-3 rounded-lg border border-[#E2E8F0] flex justify-between text-xs">
                    <div>
                      <p className="font-semibold">{a.anomalyType} • {a.studentId?.fullName}</p>
                      <p className="text-[#64748B]">{a.description}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
