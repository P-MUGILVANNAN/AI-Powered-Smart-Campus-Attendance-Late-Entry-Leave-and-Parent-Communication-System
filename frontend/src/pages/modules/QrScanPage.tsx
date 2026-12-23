import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, QrCode } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

export function QrScanPage() {
  const [payloadText, setPayloadText] = useState('');
  const [result, setResult] = useState<string>('');
  const [cameraError, setCameraError] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const addToast = useToastStore((s) => s.addToast);

  const submitQrPayload = async (rawText: string) => {
    setLoading(true);
    setResult('');
    try {
      const parsed = JSON.parse(rawText);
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

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    try {
      const devices = await Html5Qrcode.getCameras();
      if (!devices || devices.length === 0) {
        setCameraError('No camera device found on this machine. Use the manual QR payload fallback below.');
        return;
      }
      const scanner = new Html5Qrcode('qr-camera-region');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          void stopCamera();
          setPayloadText(decodedText);
          void submitQrPayload(decodedText);
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err: any) {
      setCameraError(
        err?.message || 'Camera permission denied or unsupported in this browser. Use the manual QR payload fallback below.'
      );
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitQrPayload(payloadText);
  };

  return (
    <DashboardLayout>
      <div className="max-w-xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">QR Attendance Scanner</h1>
          <p className="text-sm text-[#64748B]">
            Use your device camera or paste the active session QR payload displayed by your faculty.
          </p>
        </div>

        <div className="card-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#2563EB]" /> Camera QR Scanner
            </span>
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700"
              >
                <Camera className="w-3.5 h-3.5" /> Start Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
              >
                <CameraOff className="w-3.5 h-3.5" /> Stop Camera
              </button>
            )}
          </div>

          <div
            id="qr-camera-region"
            className="w-full min-h-[220px] rounded-xl border border-dashed border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800/50 flex items-center justify-center overflow-hidden"
          >
            {!cameraActive && (
              <div className="text-center p-4 text-xs text-[#64748B]">
                <QrCode className="w-10 h-10 mx-auto mb-2 text-[#2563EB]/60" />
                Click "Start Camera" to scan a live faculty QR code.
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300">
              {cameraError}
            </div>
          )}
        </div>

        <div className="card-surface p-5 space-y-4">
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <label className="block text-xs font-medium text-[#64748B]">
              Manual / Simulated QR JSON Payload (sessionId & token)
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
