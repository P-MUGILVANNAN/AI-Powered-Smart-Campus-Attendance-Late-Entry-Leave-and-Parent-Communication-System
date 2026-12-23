import { LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'blue' | 'indigo' | 'cyan' | 'green' | 'amber' | 'red';
  to?: string;
}

const TONE_CLASSES: Record<NonNullable<KpiCardProps['tone']>, string> = {
  blue: 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400',
  indigo: 'bg-indigo-50 text-[#4F46E5] dark:bg-indigo-950/60 dark:text-indigo-400',
  cyan: 'bg-cyan-50 text-[#06B6D4] dark:bg-cyan-950/60 dark:text-cyan-400',
  green: 'bg-emerald-50 text-[#16A34A] dark:bg-emerald-950/60 dark:text-emerald-400',
  amber: 'bg-amber-50 text-[#F59E0B] dark:bg-amber-950/60 dark:text-amber-400',
  red: 'bg-red-50 text-[#DC2626] dark:bg-red-950/60 dark:text-red-400',
};

export function KpiCard({ title, value, subtitle, icon: Icon, tone = 'blue', to }: KpiCardProps) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => to && navigate(to)}
      className={`card-surface p-4 flex items-start justify-between gap-3 transition-all ${
        to ? 'cursor-pointer hover:border-[#2563EB]/50 hover:shadow-md' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#64748B] dark:text-slate-400 truncate">{title}</p>
        <p className="mt-1 text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 truncate">{subtitle}</p>
        )}
      </div>
      <div className={`p-2.5 rounded-lg shrink-0 ${TONE_CLASSES[tone]}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
