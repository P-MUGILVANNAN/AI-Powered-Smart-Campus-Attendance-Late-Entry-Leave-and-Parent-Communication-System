import { useState } from 'react';
import { QrCode, CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function QrScanPage() {
  const [payloadText, setPayloadText] = useState('');
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const addToast = useToastStore((s) => s.addToast);

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResult('');
    try {
      const parsed = JSON.parse(payloadText);
      const res = await api.post('/qr-attendance/scan', {
        sessionId: parsed.sessionId,
        token: parsed.token,
      });
      setResult(res.data.message || 'Attendance marked!');
      addToast('success', 'Attendance recorded via QR!');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Invalid or expired QR payload';
      addToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">QR Attendance Scanner</h1>
          <p className="text-sm text-[#64748B]">
            Scan or paste the active session QR payload displayed by your faculty.
          </p>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center mx-auto">
            <QrCode className="w-8 h-8" />
          </div>
          <form onSubmit={handleScanSubmit} className="space-y-3">
            <label className="block text-xs font-medium text-[#64748B]">
              QR JSON Payload (sessionId & token)
            </label>
            <textarea
              required
              rows={3}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              placeholder='{"sessionId":"...","token":"..."}'
              className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white font-semibold text-sm hover:bg-blue-700"
            >
              {loading ? 'Verifying...' : 'Verify & Mark Attendance'}
            </button>
          </form>

          {result && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-[#16A34A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {result}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
