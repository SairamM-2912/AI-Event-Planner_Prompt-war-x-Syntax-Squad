import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bot,
  BrainCircuit,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck2,
  PlusCircle,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { BudgetItem, EventExecution, ScheduleItem, TaskItem } from '../types';
import { Card, StatusBadge } from '../components/ui';

export const OverviewPage: React.FC = () => {
  const { user, events, selectedEvent } = useAuth();
  const [summary, setSummary] = useState<any>(null);
  const [executions, setExecutions] = useState<EventExecution[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [budgets, setBudgets] = useState<BudgetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .getDashboardSummary()
      .then(setSummary)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedEvent) {
      setExecutions([]);
      setTasks([]);
      setSchedules([]);
      setBudgets([]);
      return;
    }
    Promise.all([
      api.listExecutions(selectedEvent.id).catch(() => []),
      api.listTasks(selectedEvent.id).catch(() => []),
      api.listSchedules(selectedEvent.id).catch(() => []),
      api.listBudgets(selectedEvent.id).catch(() => []),
    ]).then(([ex, tk, sc, bg]) => {
      setExecutions(ex);
      setTasks(tk);
      setSchedules(sc);
      setBudgets(bg);
    });
  }, [selectedEvent?.id]);

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center text-sm text-slate-400">
        Loading Agent Trio command overview...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-sm text-rose-300">
        {error}
      </div>
    );
  }

  const counts = summary?.counts || {};
  const budgetOverview = summary?.budget_overview || {};
  const recentActivity: any[] = summary?.recent_activity || [];
  const activeExecCount = recentActivity.filter((r) =>
    ['pending', 'running', 'waiting'].includes((r.execution_status || '').toLowerCase())
  ).length;

  const statusBreakdown = Object.entries(summary?.status_breakdown || {}).map(([name, value]) => ({
    name: name.replace(/_/g, ' '),
    count: value,
  }));

  const stats = [
    {
      label: 'Total Events',
      value: counts.total_events ?? 0,
      sub: `${counts.draft_events ?? 0} drafts in workspace`,
      icon: Calendar,
      to: '/events',
      accent: 'from-violet-500/20 to-purple-500/5 text-violet-300 border-violet-500/30',
    },
    {
      label: 'Upcoming Events',
      value: counts.upcoming_events ?? 0,
      sub: `${counts.completed_events ?? 0} completed`,
      icon: Clock,
      to: '/scheduler',
      accent: 'from-cyan-500/20 to-blue-500/5 text-cyan-300 border-cyan-500/30',
    },
    {
      label: 'Active AI Executions',
      value: activeExecCount,
      sub: `${recentActivity.length} total pipeline runs`,
      icon: Activity,
      to: '/command-center',
      accent: 'from-fuchsia-500/20 to-pink-500/5 text-fuchsia-300 border-fuchsia-500/30',
    },
    {
      label: 'Pending Approvals',
      value: counts.pending_approvals ?? 0,
      sub: 'Awaiting human sign-off',
      icon: FileCheck2,
      to: '/risk-validation',
      accent: 'from-amber-500/20 to-orange-500/5 text-amber-300 border-amber-500/30',
    },
  ];

  // Derive live agent statuses from the latest execution of the active event
  const latestExec = executions[0];
  const deriveAgent = (name: string, stagePct: number) => {
    if (!latestExec) {
      return { status: 'pending', activity: 'Ready to initialize', progress: 0 };
    }
    const logs = latestExec.agent_logs.filter((l) => l.agent_name.toLowerCase().includes(name.toLowerCase()));
    if (logs.some((l) => l.status === 'failed')) {
      return {
        status: 'failed',
        activity: logs.find((l) => l.status === 'failed')?.activity || 'Execution error',
        progress: latestExec.progress,
      };
    }
    if (latestExec.current_agent?.toLowerCase().includes(name.toLowerCase())) {
      return {
        status: 'running',
        activity: latestExec.current_activity || 'Processing...',
        progress: Math.min(latestExec.progress, 100),
      };
    }
    if (logs.some((l) => l.status === 'completed')) {
      return {
        status: 'completed',
        activity: logs[logs.length - 1]?.activity || 'Completed stage',
        progress: 100,
      };
    }
    if (latestExec.execution_status === 'completed' || latestExec.execution_status === 'needs_attention') {
      return { status: 'completed', activity: 'Stage finished', progress: 100 };
    }
    return {
      status: latestExec.execution_status === 'failed' ? 'failed' : 'waiting',
      activity: latestExec.progress >= stagePct ? 'Queued' : 'Waiting for upstream agent',
      progress: 0,
    };
  };

  const mastermindState = deriveAgent('Mastermind', 15);
  const workhorseState = deriveAgent('Workhorse', 40);
  const devilsState = deriveAgent("Devil's Advocate", 70);

  const agentCards = [
    {
      name: 'Mastermind',
      role: 'Strategic Planning & Phases',
      icon: BrainCircuit,
      state: mastermindState,
      barColor: 'from-violet-500 to-purple-400',
      iconBg: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    },
    {
      name: 'Workhorse',
      role: 'Schedule, Budget & Checklist',
      icon: Cpu,
      state: workhorseState,
      barColor: 'from-cyan-500 to-blue-400',
      iconBg: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    },
    {
      name: "Devil's Advocate",
      role: 'Independent Audit & Risk',
      icon: ShieldAlert,
      state: devilsState,
      barColor: 'from-fuchsia-500 to-rose-400',
      iconBg: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30',
    },
  ];

  // Compute real AI Insights from database state
  const insights: { type: 'warning' | 'info' | 'risk'; title: string; detail: string; to: string }[] = [];
  if (selectedEvent) {
    const totalEst = budgets.reduce((s, b) => s + Number(b.estimated_amount || 0), 0);
    if (Number(selectedEvent.budget) > 0 && totalEst > Number(selectedEvent.budget)) {
      insights.push({
        type: 'warning',
        title: 'Budget Overspend Detected',
        detail: `${selectedEvent.event_name}: Estimated ${totalEst.toLocaleString()} ${selectedEvent.currency} exceeds ${Number(selectedEvent.budget).toLocaleString()} ${selectedEvent.currency}.`,
        to: '/budget',
      });
    }
    const sortedSched = [...schedules].sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
    let overlapCount = 0;
    for (let i = 1; i < sortedSched.length; i++) {
      if (new Date(sortedSched[i].start_time) < new Date(sortedSched[i - 1].end_time)) overlapCount++;
    }
    if (overlapCount > 0) {
      insights.push({
        type: 'warning',
        title: 'Schedule Conflicts Found',
        detail: `${overlapCount} overlapping time window(s) detected in ${selectedEvent.event_name}.`,
        to: '/scheduler',
      });
    }
    const openAudits = (latestExec?.audit_reports || []).filter((a) => a.correction_status === 'open');
    if (openAudits.length > 0) {
      insights.push({
        type: 'risk',
        title: `${openAudits.length} Unresolved Audit Finding(s)`,
        detail: openAudits[0].finding,
        to: '/risk-validation',
      });
    }
    const soonTasks = tasks.filter((t) => {
      if (t.status === 'completed' || !t.due_date) return false;
      const diff = (new Date(t.due_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    });
    if (soonTasks.length > 0) {
      insights.push({
        type: 'info',
        title: `${soonTasks.length} Upcoming Deadline(s) Within 7 Days`,
        detail: `Next due: "${soonTasks[0].title}"`,
        to: `/events/${selectedEvent.id}`,
      });
    }
  }

  const upcomingEvents = events
    .filter((e) => e.status !== 'completed')
    .slice(0, 4);

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const taskProgress = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Welcome Section */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 bg-violet-500/10 border border-violet-500/25 px-2.5 py-0.5 rounded-full mb-2">
            <Sparkles className="w-3 h-3" />
            AI Operations Command
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Welcome back, {user?.name?.split(' ')[0] || 'Planner'}
          </h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Monitor Mastermind, Workhorse, and Devil&apos;s Advocate across your active event portfolio.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/assistant"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors"
          >
            <Bot className="w-4 h-4 text-cyan-400" />
            Ask AI Assistant
          </Link>
          <Link
            to="/create"
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-lg shadow-violet-600/25 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            Create Event
          </Link>
        </div>
      </div>

      {/* 4 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, icon: Icon, to, accent }) => (
          <Link key={label} to={to} className="block group">
            <Card className="p-5 dark-card-hover h-full">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">{label}</span>
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br border flex items-center justify-center ${accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between mt-3">
                <span className="text-2xl font-bold text-white">{value}</span>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-violet-300 transition-colors" />
              </div>
              <div className="text-xs text-slate-400 mt-1">{sub}</div>
            </Card>
          </Link>
        ))}
      </div>

      {/* AI Agent Activity — 3 Distinct Agent Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            AI Agent Activity {selectedEvent ? `— ${selectedEvent.event_name}` : ''}
          </h3>
          <Link to="/command-center" className="text-xs font-medium text-violet-300 hover:text-violet-200">
            Open Command Center →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {agentCards.map(({ name, role, icon: Icon, state, barColor, iconBg }) => (
            <Link key={name} to="/command-center" className="block">
              <Card className="p-5 dark-card-hover h-full space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${iconBg}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{name}</div>
                      <div className="text-[11px] text-slate-400">{role}</div>
                    </div>
                  </div>
                  <StatusBadge status={state.status} />
                </div>
                <p className="text-xs text-slate-300 line-clamp-2 min-h-[32px]">{state.activity}</p>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Progress</span>
                    <span>{state.progress}%</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-300`}
                      style={{ width: `${state.progress}%` }}
                    />
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Event Overview + AI Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Events & Completion Progress */}
        <Card className="p-5 lg:col-span-2 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Event Overview & Timelines</h3>
            <Link to="/events" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              View All
            </Link>
          </div>

          {selectedEvent && (
            <div className="p-3.5 rounded-lg bg-white/[0.03] border border-violet-500/20 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs text-slate-400">Active Event Completion</div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {selectedEvent.event_name} — {completedTasks}/{tasks.length} tasks done
                </div>
              </div>
              <div className="w-44 space-y-1">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Completion</span>
                  <span className="text-violet-300 font-medium">{taskProgress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-cyan-400"
                    style={{ width: `${taskProgress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">No active or upcoming events. Create one to get started.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {upcomingEvents.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/events/${ev.id}`}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-white/[0.02] px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{ev.event_name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {ev.event_category} • {ev.format} •{' '}
                      {ev.event_date ? new Date(ev.event_date).toLocaleDateString() : 'Date TBD'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={ev.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* AI Insights */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">AI Insights</h3>
            <span className="text-[11px] text-slate-400">Live Checks</span>
          </div>

          {insights.length === 0 ? (
            <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {selectedEvent
                  ? 'No critical budget, schedule, or audit warnings detected for the active event.'
                  : 'Create or select an event to surface live budget, schedule, and audit insights.'}
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {insights.map((ins, idx) => (
                <Link
                  key={idx}
                  to={ins.to}
                  className={`block p-3 rounded-lg border text-xs transition-colors ${
                    ins.type === 'risk'
                      ? 'bg-rose-500/10 border-rose-500/25 hover:border-rose-400/50 text-rose-200'
                      : ins.type === 'warning'
                      ? 'bg-amber-500/10 border-amber-500/25 hover:border-amber-400/50 text-amber-200'
                      : 'bg-cyan-500/10 border-cyan-500/25 hover:border-cyan-400/50 text-cyan-200'
                  }`}
                >
                  <div className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {ins.title}
                  </div>
                  <p className="mt-1 opacity-85 line-clamp-2">{ins.detail}</p>
                </Link>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-white/[0.06] space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Portfolio Budget</span>
              <span className="font-semibold text-white">
                ${Number(budgetOverview.total_allocated || 0).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Estimated Spend</span>
              <span className="font-semibold text-cyan-300">
                ${Number(budgetOverview.total_estimated || 0).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Actual Spend</span>
              <span className="font-semibold text-violet-300">
                ${Number(budgetOverview.total_actual || 0).toLocaleString()}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Bottom: Status Chart + Recent Execution Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5 lg:col-span-1">
          <h3 className="text-sm font-semibold text-white mb-4">Events by Status</h3>
          {statusBreakdown.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-xs text-slate-400">
              No event data yet.
            </div>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131320',
                      borderColor: 'rgba(139,92,246,0.3)',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Recent Agent Executions</h3>
            <Link to="/command-center" className="text-xs font-medium text-violet-300 hover:text-violet-200">
              Inspect Logs
            </Link>
          </div>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-400">No agent executions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-2 pr-4 font-medium">Event</th>
                    <th className="py-2 pr-4 font-medium">Current Agent</th>
                    <th className="py-2 pr-4 font-medium">Progress</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {recentActivity.map((item: any) => (
                    <tr key={item.execution_id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 font-medium text-white">{item.event_name}</td>
                      <td className="py-2.5 pr-4 text-slate-300">{item.current_agent || 'Completed'}</td>
                      <td className="py-2.5 pr-4 text-slate-300">{item.progress}%</td>
                      <td className="py-2.5 pr-4">
                        <StatusBadge status={item.execution_status} />
                      </td>
                      <td className="py-2.5 text-slate-400 text-xs">
                        {new Date(item.started_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
