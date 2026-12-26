import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../components/ui/Toast';

export function AiInsightsPage() {
  const user = useAuthStore((s) => s.user);
  const addToast = useToastStore((s) => s.addToast);
  const isStudent = user?.role === 'STUDENT';
  const isAdminOrHod = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD'].includes(user?.role || '');
  const canViewAnomalies = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR'].includes(user?.role || '');

  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [prediction, setPrediction] = useState<any>(null);
  const [predictError, setPredictError] = useState('');
  const [running, setRunning] = useState(false);

  const { data: status } = useQuery({
    queryKey: ['ai-status'],
    queryFn: async () => (await api.get('/ai/status')).data.data,
  });

  const {
    data: myInsights,
    isLoading: myLoading,
    isError: myError,
    refetch: refetchMyInsights,
  } = useQuery({
    queryKey: ['ai-my-insights', user?.id],
    queryFn: async () => (await api.get('/ai/my-insights')).data.data,
    enabled: isStudent,
  });

  const {
    data: metrics,
    isLoading: metricsLoading,
    isError: metricsError,
    refetch: refetchMetrics,
  } = useQuery({
    queryKey: ['ai-metrics'],
    queryFn: async () => (await api.get('/ai/metrics')).data.data,
    enabled: isAdminOrHod,
  });

  const {
    data: anomalies,
    isLoading: anomaliesLoading,
    isError: anomaliesError,
    refetch: refetchAnomalies,
  } = useQuery({
    queryKey: ['ai-anomalies', user?.role],
    queryFn: async () => (await api.get('/ai/anomalies')).data.data,
    enabled: canViewAnomalies,
  });

  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
    refetch: refetchStudents,
  } = useQuery({
    queryKey: ['students-dd', user?.role],
    queryFn: async () => (await api.get('/students?limit=100')).data.data,
    enabled: !isStudent,
  });

  const runPrediction = async (targetId: string) => {
    if (!targetId) return;
    setRunning(true);
    setPredictError('');
    try {
      const res = await api.post(`/ai/predict/${targetId}`);
      setPrediction(res.data.data);
      if (isStudent) {
        await refetchMyInsights();
      }
      addToast(
        res.data.data?.aiAvailable === false ? 'info' : 'success',
        res.data.data?.aiAvailable === false
          ? 'ML service offline — showing historical analytics'
          : 'AI prediction generated'
      );
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to run AI prediction';
      setPredictError(msg);
      addToast('error', msg);
    } finally {
      setRunning(false);
    }
  };

  const renderStudentView = () => {
    if (myLoading) {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card-surface p-5 h-28 animate-pulse bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
          <div className="card-surface p-6 h-64 animate-pulse bg-slate-100 dark:bg-slate-800" />
        </div>
      );
    }

    if (myError) {
      return (
        <div role="alert" className="card-surface p-6 border border-red-200 bg-red-50/60 dark:bg-red-950/20 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#DC2626]">Unable to load AI Analytics</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                There was an error retrieving your attendance analytics. Please try again.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetchMyInsights()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      );
    }

    if (!myInsights?.hasData) {
      return (
        <div className="card-surface p-8 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-[#64748B] mx-auto opacity-70" />
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
            No analytics data available yet
          </h3>
          <p className="text-xs text-[#64748B] max-w-md mx-auto">
            {myInsights?.message ||
              'Once your attendance records are logged by faculty, your attendance trends, risk predictions, and recommendations will appear here.'}
          </p>
        </div>
      );
    }

    const summary = myInsights.deterministicSummary;
    const overall = summary?.overall || {};
    const subjectData = (summary?.subjectWise || []).map((s: any) => ({
      name: s.subjectCode || s.subjectName,
      percentage: s.recovery?.currentPercentage ?? 0,
    }));
    const risk = myInsights.risk;
    const pred = myInsights.prediction;
    const recs = myInsights.recommendations || [];

    return (
      <div className="space-y-6">
        {myInsights.aiAvailable === false && (
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <span>
              {myInsights.message ||
                'ML predictions are temporarily unavailable. Showing your available historical analytics and attendance summary.'}
            </span>
          </div>
        )}

        {myInsights.insufficientData && myInsights.aiAvailable !== false && (
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-start gap-3 text-xs text-blue-900 dark:text-blue-200">
            <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
            <span>{myInsights.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface p-5">
            <p className="text-xs font-medium text-[#64748B]">Current Attendance</p>
            <p className="text-2xl font-bold text-[#0F172A] dark:text-white mt-1">
              {overall.percentage !== null && overall.percentage !== undefined ? `${overall.percentage}%` : 'N/A'}
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              {overall.totalAttended ?? 0} / {overall.totalConducted ?? 0} periods attended
            </p>
          </div>

          <div className="card-surface p-5">
            <p className="text-xs font-medium text-[#64748B]">Shortage Risk</p>
            <div className="mt-2">
              {risk?.riskCategory ? (
                <StatusBadge status={risk.riskCategory} />
              ) : (
                <span className="text-sm font-semibold text-[#64748B]">Not assessed yet</span>
              )}
            </div>
            <p className="text-xs text-[#64748B] mt-2">
              {risk?.shortageProbability !== undefined
                ? `Probability: ${(risk.shortageProbability * 100).toFixed(1)}%`
                : 'Requires 5+ conducted periods'}
            </p>
          </div>

          <div className="card-surface p-5">
            <p className="text-xs font-medium text-[#64748B]">End-Semester Forecast</p>
            <p className="text-2xl font-bold text-[#0F172A] dark:text-white mt-1">
              {pred?.predictedEndOfSemester !== undefined ? `${pred.predictedEndOfSemester}%` : 'N/A'}
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              {pred ? `7d: ${pred.predicted7Days}% • 30d: ${pred.predicted30Days}% (${pred.trend})` : 'No forecast yet'}
            </p>
          </div>

          <div className="card-surface p-5">
            <p className="text-xs font-medium text-[#64748B]">Late Entries &amp; Leaves</p>
            <p className="text-2xl font-bold text-[#0F172A] dark:text-white mt-1">
              {myInsights.lateCount ?? 0} / {myInsights.leaveCount ?? 0}
            </p>
            <p className="text-xs text-[#64748B] mt-1">Late arrivals / Approved leaves</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#2563EB]" /> Subject-Wise Attendance Trend
              </h3>
              <button
                type="button"
                disabled={running || (overall.totalConducted ?? 0) < 5}
                onClick={() => myInsights.student?._id && runPrediction(myInsights.student._id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                {running ? 'Analyzing...' : 'Refresh Prediction'}
              </button>
            </div>
            {subjectData.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">No subject-wise attendance records yet.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="percentage" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="card-surface p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" /> AI Recommendations
            </h3>
            {recs.length === 0 ? (
              <p className="text-xs text-[#64748B] py-8 text-center">
                No recommendations generated yet. Click Refresh Prediction once you have 5+ attendance periods.
              </p>
            ) : (
              <div className="space-y-2.5">
                {recs.map((rec: any, idx: number) => (
                  <div key={rec._id || idx} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0F172A] dark:text-white">{rec.problem}</p>
                      <StatusBadge status={rec.priority || 'MEDIUM'} />
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300">{rec.recommendedAction || rec.recommended_action}</p>
                    {(rec.expectedImprovement || rec.expected_improvement) && (
                      <p className="text-[11px] text-[#16A34A]">{rec.expectedImprovement || rec.expected_improvement}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const resolvedRisk = prediction?.risk || prediction?.historicalRisk;
  const resolvedPred = prediction?.prediction || prediction?.historicalPrediction;
  const resolvedRecs = prediction?.recommendations || prediction?.historicalRecommendations || [];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">AI Analytics &amp; Predictions</h1>
            <p className="text-sm text-[#64748B]">
              {isStudent
                ? 'Your personal attendance risk prediction, forecast, and recommendations.'
                : 'Scikit-learn attendance risk prediction, future forecasting, and anomaly review.'}
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium">
            <Activity className={`w-4 h-4 ${status?.available ? 'text-[#16A34A]' : 'text-[#F59E0B]'}`} />
            ML Service: {status?.available ? 'Online' : 'Offline (Fallback Mode)'}
          </div>
        </div>

        {isStudent ? (
          renderStudentView()
        ) : (
          <>
            <div className="card-surface p-5 space-y-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2563EB]" /> Run Student AI Risk &amp; Future Attendance Prediction
              </h3>

              {studentsError ? (
                <div className="flex items-center justify-between p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  <span>Failed to load student list.</span>
                  <button type="button" onClick={() => refetchStudents()} className="underline font-semibold">
                    Retry
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <select
                    aria-label="Select Student"
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    disabled={studentsLoading}
                    className="flex-1 min-w-[240px] px-3 py-2 text-sm rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="">{studentsLoading ? 'Loading students...' : 'Select Student...'}</option>
                    {(students || []).map((s: any) => (
                      <option key={s._id} value={s._id}>{s.fullName} ({s.registerNumber})</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => runPrediction(selectedStudentId)}
                    disabled={!selectedStudentId || running}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {running && <Loader2 className="w-4 h-4 animate-spin" />}
                    {running ? 'Analyzing...' : 'Generate AI Insights'}
                  </button>
                </div>
              )}

              {!studentsLoading && !studentsError && (students || []).length === 0 && (
                <p className="text-xs text-[#64748B]">No analytics data available yet — no students found in your scope.</p>
              )}

              {predictError && (
                <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 flex items-center justify-between text-xs text-[#DC2626]">
                  <span>{predictError}</span>
                  <button type="button" onClick={() => runPrediction(selectedStudentId)} className="underline font-semibold">
                    Retry
                  </button>
                </div>
              )}

              {prediction && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-[#E2E8F0] dark:border-slate-700 space-y-3 text-sm">
                  {prediction.insufficientData && (
                    <p className="text-[#F59E0B] text-xs">{prediction.message}</p>
                  )}
                  {prediction.aiAvailable === false && (
                    <p className="text-[#F59E0B] text-xs">{prediction.message}</p>
                  )}
                  {(resolvedRisk || resolvedPred || prediction.deterministicSummary) && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-[#64748B]">Shortage Risk</p>
                        <div className="mt-1">
                          {resolvedRisk ? (
                            <StatusBadge status={resolvedRisk.risk_category || resolvedRisk.riskCategory} />
                          ) : (
                            <span className="text-xs text-[#64748B]">Unavailable</span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">
                          Probability: {(((resolvedRisk?.shortage_probability ?? resolvedRisk?.shortageProbability) || 0) * 100).toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[#64748B]">Predicted Attendance</p>
                        {resolvedPred ? (
                          <>
                            <p className="font-semibold mt-1">
                              7d: {resolvedPred.predicted_7_days ?? resolvedPred.predicted7Days}% • 30d: {resolvedPred.predicted_30_days ?? resolvedPred.predicted30Days}%
                            </p>
                            <p className="text-xs text-[#64748B]">
                              End Sem: {resolvedPred.predicted_end_of_semester ?? resolvedPred.predictedEndOfSemester}% ({resolvedPred.trend})
                            </p>
                          </>
                        ) : (
                          <p className="text-xs mt-1 text-[#64748B]">
                            Current: {prediction.deterministicSummary?.overall?.percentage ?? 'N/A'}%
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-xs text-[#64748B]">Top Recommendation</p>
                        <p className="text-xs mt-1">
                          {resolvedRecs[0]?.recommended_action || resolvedRecs[0]?.recommendedAction || '-'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {isAdminOrHod && (
              <div className="card-surface p-5 space-y-3">
                <h3 className="text-sm font-semibold">
                  ML Model Evaluation Metrics {metrics?.model_version ? `(${metrics.model_version})` : ''}
                </h3>
                {metricsLoading ? (
                  <div className="h-24 animate-pulse bg-slate-100 dark:bg-slate-800 rounded-lg" />
                ) : metricsError ? (
                  <div className="flex items-center justify-between text-xs text-[#DC2626]">
                    <span>Failed to load model metrics.</span>
                    <button type="button" onClick={() => refetchMetrics()} className="underline font-semibold">Retry</button>
                  </div>
                ) : metrics?.shortage_classification ? (
                  <>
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
                  </>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    ML service is currently offline; live model evaluation metrics are temporarily unavailable.
                  </p>
                )}
              </div>
            )}

            {canViewAnomalies && (
              <div className="card-surface p-5">
                <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#F59E0B]" /> Attendance Anomaly Review Flags
                </h3>
                {anomaliesLoading ? (
                  <div className="h-20 animate-pulse bg-slate-100 dark:bg-slate-800 rounded-lg" />
                ) : anomaliesError ? (
                  <div className="flex items-center justify-between text-xs text-[#DC2626]">
                    <span>Failed to load anomaly alerts.</span>
                    <button type="button" onClick={() => refetchAnomalies()} className="underline font-semibold">Retry</button>
                  </div>
                ) : !anomalies || anomalies.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No analytics data available yet — no anomaly flags detected.</p>
                ) : (
                  <div className="space-y-2">
                    {anomalies.map((a: any) => (
                      <div key={a._id} className="p-3 rounded-lg border border-[#E2E8F0] dark:border-slate-800 flex justify-between text-xs">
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
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
