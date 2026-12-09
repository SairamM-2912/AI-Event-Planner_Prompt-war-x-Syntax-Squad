import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertCircle, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { EventExecution } from '../types';
import { Card, EmptyState, StatusBadge } from '../components/ui';

export const CommandCenterPage: React.FC = () => {
  const { selectedEvent, refreshEvents } = useAuth();
  const [executions, setExecutions] = useState<EventExecution[]>([]);
  const [selectedExecId, setSelectedExecId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!selectedEvent) return;
    try {
      const list = await api.listExecutions(selectedEvent.id);
      setExecutions(list);
      if (list.length > 0 && (!selectedExecId || !list.some((x) => x.id === selectedExecId))) {
        setSelectedExecId(list[0].id);
      }
    } catch (e: any) {
      setError(e.message);
    }
  };

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
  }, [selectedEvent?.id]);

  const activeExec = executions.find((e) => e.id === selectedExecId) || executions[0];

  useEffect(() => {
    if (!activeExec) return;
    if (!['pending', 'running', 'waiting'].includes(activeExec.execution_status)) return;
    const timer = setInterval(() => {
      load();
      refreshEvents();
    }, 2000);
    return () => clearInterval(timer);
  }, [activeExec?.id, activeExec?.execution_status]);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<Activity className="w-5 h-5" />}
        title="No Event Selected"
        description="Select or create an event to monitor live Mastermind, Workhorse, and Devil's Advocate execution."
      />
    );
  }

  const handleTrigger = async () => {
    setError(null);
    try {
      const ex = await api.generatePlan(selectedEvent.id);
      setSelectedExecId(ex.id);
      await load();
      await refreshEvents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const getAgentStageStatus = (agentName: string) => {
    if (!activeExec) return 'pending';
    const logs = activeExec.agent_logs.filter((l) => l.agent_name.toLowerCase().includes(agentName.toLowerCase()));
    if (logs.some((l) => l.status === 'failed')) return 'failed';
    if (activeExec.current_agent?.toLowerCase().includes(agentName.toLowerCase())) return 'running';
    if (logs.some((l) => l.status === 'completed')) return 'completed';
    if (activeExec.execution_status === 'failed') return 'failed';
    return 'pending';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Agent Command Center — {selectedEvent.event_name}</h2>
          <p className="text-sm text-slate-400">
            Live execution visibility across Mastermind, Workhorse, Devil&apos;s Advocate, and Correction Controller.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white/[0.04] border border-white/10 text-slate-200 rounded-lg hover:bg-white/[0.08]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            onClick={handleTrigger}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white rounded-lg shadow-lg shadow-violet-600/20"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Run Agent Pipeline
          </button>
          {activeExec && ['completed', 'needs_attention'].includes(activeExec.execution_status) && (
            <Link
              to={`/events/${selectedEvent.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Review & Approve
            </Link>
          )}
        </div>
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}

      {loading ? (
        <div className="text-sm text-slate-400">Loading execution telemetry...</div>
      ) : !activeExec ? (
        <EmptyState
          icon={<Activity className="w-5 h-5" />}
          title="No Executions Yet"
          description='Click "Run Agent Pipeline" above to initialize Mastermind, Workhorse, and Devil’s Advocate.'
        />
      ) : (
        <>
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-white">Execution Status</span>
                  <StatusBadge status={activeExec.execution_status} />
                  <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-slate-300 font-medium">
                    Mode: {activeExec.orchestration_mode}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {activeExec.current_activity || 'Idle'} • Correction Round: {activeExec.correction_round} / 3
                </p>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div>Started: {new Date(activeExec.started_at).toLocaleString()}</div>
                {activeExec.completed_at && <div>Finished: {new Date(activeExec.completed_at).toLocaleString()}</div>}
              </div>
            </div>

            <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  activeExec.execution_status === 'failed'
                    ? 'bg-rose-500'
                    : activeExec.execution_status === 'needs_attention'
                    ? 'bg-orange-500'
                    : 'bg-gradient-to-r from-violet-500 via-purple-500 to-cyan-400'
                }`}
                style={{ width: `${activeExec.progress}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[
                { name: 'Mastermind', role: 'Strategic Planning & Phases' },
                { name: 'Workhorse', role: 'Schedule, Budget & Checklist' },
                { name: "Devil's Advocate", role: 'Independent Quality Audit' },
              ].map((ag) => (
                <div
                  key={ag.name}
                  className="p-3.5 rounded-lg border border-white/10 bg-white/[0.03] flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{ag.name}</div>
                    <div className="text-xs text-slate-400">{ag.role}</div>
                  </div>
                  <StatusBadge status={getAgentStageStatus(ag.name)} />
                </div>
              ))}
            </div>
          </Card>

          {activeExec.workflow_errors.length > 0 && (
            <Card className="p-5 border-rose-500/30 bg-rose-500/5 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
                <AlertCircle className="w-4 h-4" />
                Workflow Errors ({activeExec.workflow_errors.length})
              </div>
              {activeExec.workflow_errors.map((err) => (
                <div key={err.id} className="text-xs text-rose-200 bg-black/30 p-3 rounded-lg border border-rose-500/20">
                  <strong>{err.workflow_name}:</strong> {err.error_message}
                </div>
              ))}
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Agent Execution Logs</h3>
              {activeExec.agent_logs.length === 0 ? (
                <p className="text-xs text-slate-400">Waiting for agent logs...</p>
              ) : (
                <div className="space-y-2.5">
                  {activeExec.agent_logs.map((log) => (
                    <div key={log.id} className="p-3 rounded-lg border border-white/10 bg-white/[0.02] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{log.agent_name}</span>
                        <StatusBadge status={log.status} />
                      </div>
                      <div className="text-slate-300">{log.activity}</div>
                      <div className="text-[11px] text-slate-500">
                        {new Date(log.started_at).toLocaleTimeString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="text-sm font-semibold text-white">Audit Findings ({activeExec.audit_reports.length})</h3>
              {activeExec.audit_reports.length === 0 ? (
                <p className="text-xs text-slate-400">No audit findings recorded yet.</p>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {activeExec.audit_reports.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg border border-white/10 bg-white/[0.02] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-violet-300">
                          {a.finding_id} • R{a.round_number} ({a.affected_component})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={a.severity} />
                          <StatusBadge status={a.correction_status} />
                        </div>
                      </div>
                      <p className="text-slate-200">{a.finding}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
