interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const norm = status.toUpperCase();
  let cls = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  if (
    ['ACTIVE', 'APPROVED', 'PRESENT', 'FINALIZED', 'RESOLVED', 'LOW RISK', 'LOW', 'SENT', 'DELIVERED'].includes(norm)
  ) {
    cls = 'bg-emerald-50 text-[#16A34A] border border-emerald-200 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-400';
  } else if (
    ['PENDING', 'PENDING_PARENT', 'PENDING_ADVISOR', 'PENDING_HOD', 'SUBMITTED', 'LATE', 'MODERATE RISK', 'WARNING', 'DRAFT', 'IN_PROGRESS'].includes(norm)
  ) {
    cls = 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-400';
  } else if (
    ['ABSENT', 'REJECTED', 'CRITICAL RISK', 'HIGH RISK', 'EXPIRED', 'LOCKED', 'INACTIVE', 'FAILED', 'HOD_REVIEW', 'ESCALATED'].includes(norm)
  ) {
    cls = 'bg-red-50 text-[#DC2626] border border-red-200 dark:bg-red-950/60 dark:border-red-800 dark:text-red-400';
  } else if (['ON_DUTY', 'MEDICAL_LEAVE', 'APPROVED_LEAVE', 'USED', 'INFO'].includes(norm)) {
    cls = 'bg-blue-50 text-[#2563EB] border border-blue-200 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-400';
  }

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
