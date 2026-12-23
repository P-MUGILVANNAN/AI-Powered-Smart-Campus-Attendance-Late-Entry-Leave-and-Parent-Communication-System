import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { api } from '../../services/api';
import { useToastStore } from '../../components/ui/Toast';

const CATEGORIES = [
  { key: 'general', label: 'General' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'late_entry', label: 'Late Entry' },
  { key: 'leave', label: 'Leave' },
  { key: 'notification', label: 'Notification' },
  { key: 'ai', label: 'AI Settings' },
  { key: 'security', label: 'Security' },
];

export function SettingsPage() {
  const [category, setCategory] = useState('general');
  const [jsonText, setJsonText] = useState('');
  const qc = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['settings', category],
    queryFn: async () => {
      const res = await api.get(`/settings?category=${category}`);
      const item = res.data.data?.[0]?.settings || {};
      setJsonText(JSON.stringify(item, null, 2));
      return item;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = JSON.parse(jsonText || '{}');
      return api.put('/settings', { category, settings: parsed });
    },
    onSuccess: () => {
      addToast('success', 'Settings saved successfully');
      qc.invalidateQueries({ queryKey: ['settings', category] });
    },
    onError: () => addToast('error', 'Invalid JSON or failed to save settings'),
  });

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">System Settings</h1>
          <p className="text-sm text-[#64748B]">Configure institution policies, attendance thresholds, notifications, and AI parameters.</p>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                category === c.key ? 'bg-[#2563EB] text-white border-[#2563EB]' : 'bg-white border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="card-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold capitalize">{category.replace('_', ' ')} Configuration</h3>
            <span className="text-xs text-[#64748B]">Secrets are never exposed in API responses</span>
          </div>
          <textarea
            rows={10}
            value={jsonText || JSON.stringify(data || {}, null, 2)}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full p-3 text-xs font-mono rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800"
          />
          <button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending}
            className="px-5 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold"
          >
            {saveMutation.isPending ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </DashboardLayout>
  );
}
