import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Download, History, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { EventItem, PlanVersion, TaskItem, ValidationResult } from '../types';
import { Card, StatusBadge } from '../components/ui';

export const EventDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { refreshEvents, setSelectedEventId } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [versions, setVersions] = useState<PlanVersion[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [modText, setModText] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [ev, tks, vers] = await Promise.all([api.getEvent(id), api.listTasks(id), api.listVersions(id)]);
      setEvent(ev);
      setTasks(tks);
      setVersions(vers);
      setSelectedEventId(id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const handleTaskStatus = async (task: TaskItem, status: TaskItem['status']) => {
    if (!id) return;
    const updated = await api.updateTask(id, task.id, { status });
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
  };

  const handleRevalidate = async () => {
    if (!id) return;
    setError(null);
    setMsg(null);
    try {
      const res = await api.validatePlan(id);
      setValidation(res);
      setMsg(res.valid ? 'Validation passed and new plan version saved.' : 'Validation completed with issues.');
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleApprove = async () => {
    if (!id) return;
    setError(null);
    setMsg(null);
    try {
      const updated = await api.approvePlan(id);
      setEvent(updated);
      setMsg('Event plan officially approved and versioned.');
      await refreshEvents();
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !modText.trim()) return;
    setError(null);
    try {
      await api.modifyPlan(id, modText.trim());
      navigate('/command-center');
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) return <div className="text-sm text-slate-400 py-8">Loading event plan...</div>;
  if (!event) return <div className="text-sm text-rose-400">Event not found.</div>;

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const progressPct = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold text-white">{event.event_name}</h2>
              <StatusBadge status={event.status} />
              <StatusBadge status={event.ai_validation_status} />
              <StatusBadge status={event.user_approval_status} />
            </div>
            <p className="text-sm text-slate-300 mt-2">{event.description}</p>
            <div className="flex flex-wrap gap-4 text-xs text-slate-400 mt-3">
              <span>Category: <strong className="text-slate-200">{event.event_category}</strong></span>
              <span>Format: <strong className="text-slate-200">{event.format}</strong></span>
              <span>Attendees: <strong className="text-slate-200">{event.attendee_count}</strong></span>
              <span>Budget: <strong className="text-slate-200">{Number(event.budget).toLocaleString()} {event.currency}</strong></span>
              {event.location && <span>Location: <strong className="text-slate-200">{event.location}</strong></span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleRevalidate}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/[0.04] border border-white/10 text-slate-200 rounded-lg hover:bg-white/[0.08]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Save & Revalidate
            </button>
            <button
              onClick={() => api.downloadPdf(event.id, event.event_name)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/[0.04] border border-white/10 text-slate-200 rounded-lg hover:bg-white/[0.08]"
            >
              <Download className="w-3.5 h-3.5" />
              Export PDF
            </button>
            {event.user_approval_status !== 'approved' && (
              <button
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white rounded-lg shadow-lg shadow-violet-600/25"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve Plan
              </button>
            )}
          </div>
        </div>
      </Card>

      {msg && <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-300">{msg}</div>}
      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}

      {validation && validation.issues.length > 0 && (
        <Card className="p-5 border-amber-500/30 bg-amber-500/5">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-300 mb-2">
            <ShieldCheck className="w-4 h-4" />
            Deterministic Validation Findings ({validation.issues.length})
          </div>
          <ul className="space-y-1.5 text-xs text-amber-200">
            {validation.issues.map((iss, i) => (
              <li key={i}>
                <strong>[{iss.severity}]</strong> ({iss.component}): {iss.message}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Event Progress & Strategic Tasks</h3>
            <p className="text-xs text-slate-400">
              {completedTasks} of {tasks.length} tasks completed ({progressPct}%)
            </p>
          </div>
          <div className="w-40 bg-white/10 h-1.5 rounded-full overflow-hidden">
            <div className="bg-gradient-to-r from-violet-500 to-cyan-400 h-full transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {tasks.length === 0 ? (
          <p className="text-sm text-slate-400">No tasks generated yet. Run Agent Trio from My Events or Create Event.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="py-2 pr-4 font-medium">Task</th>
                  <th className="py-2 pr-4 font-medium">Phase</th>
                  <th className="py-2 pr-4 font-medium">Priority</th>
                  <th className="py-2 pr-4 font-medium">Owner</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-white">{t.title}</div>
                      {t.description && <div className="text-xs text-slate-400">{t.description}</div>}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-300">{t.phase || '—'}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={t.priority} /></td>
                    <td className="py-2.5 pr-4 text-xs text-slate-300">{t.assigned_to || 'Unassigned'}</td>
                    <td className="py-2.5">
                      <select
                        value={t.status}
                        onChange={(e) => handleTaskStatus(t, e.target.value as any)}
                        className="text-xs bg-[#12121e] border border-white/10 rounded px-2 py-1 text-slate-200"
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">Request AI Modifications (WF-07)</h3>
          <p className="text-xs text-slate-400">
            Describe changes (e.g., &quot;Reduce catering by 15% and add a keynote Q&A session&quot;). Agent Trio will regenerate affected sections and create a new plan version.
          </p>
          <form onSubmit={handleModify} className="space-y-3">
            <textarea
              rows={3}
              value={modText}
              onChange={(e) => setModText(e.target.value)}
              placeholder="Enter modification instructions..."
              className="w-full px-3 py-2 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!modText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-50 text-white rounded-lg"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Request AI Modification
            </button>
          </form>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">Plan Version History</h3>
          </div>
          {versions.length === 0 ? (
            <p className="text-xs text-slate-400">No saved plan versions yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06] text-xs">
              {versions.map((v) => (
                <li key={v.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-violet-300">v{v.version_number}</span>
                    <span className="text-slate-300 ml-2">{v.change_summary || 'Plan snapshot'}</span>
                  </div>
                  <span className="text-slate-500">{new Date(v.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
};
