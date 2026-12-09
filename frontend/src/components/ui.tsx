import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-800/80 text-slate-300 border-slate-700/80',
  pending: 'bg-slate-800/80 text-slate-300 border-slate-700/80',
  unapproved: 'bg-slate-800/80 text-slate-300 border-slate-700/80',
  scheduled: 'bg-slate-800/80 text-slate-300 border-slate-700/80',
  generating: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  running: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  in_progress: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  pending_approval: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  waiting: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  needs_attention: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  changes_requested: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  delayed: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  approved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  passed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  resolved: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  blocked: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  critical: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  high: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  low: 'bg-slate-800/80 text-slate-300 border-slate-700/80',
  open: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const key = (status || 'pending').toLowerCase();
  const cls = STATUS_STYLES[key] || 'bg-slate-800/80 text-slate-300 border-slate-700/80';
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
      {label}
    </span>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`dark-card rounded-xl backdrop-blur-md transition-all duration-200 ${className}`}>{children}</div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <Card className="p-10 text-center">
    <div className="mx-auto w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/25 text-violet-300 flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
    <p className="text-sm text-slate-400 mt-1 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </Card>
);
