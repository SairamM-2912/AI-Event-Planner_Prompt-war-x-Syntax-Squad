import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { EventExecution, ValidationResult } from '../types';
import { Card, EmptyState, StatusBadge } from '../components/ui';

export const RiskValidationPage: React.FC = () => {
  const { selectedEvent } = useAuth();
  const [executions, setExecutions] = useState<EventExecution[]>([]);
  const [validation, setValidation] = useState<ValidationResult | null>(null);
  const [running, setRunning] = useState(false);

  const load = async () => {
    if (!selectedEvent) return;
    setExecutions(await api.listExecutions(selectedEvent.id));
  };

  useEffect(() => {
    load();
  }, [selectedEvent?.id]);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<ShieldAlert className="w-5 h-5" />}
        title="No Event Selected"
        description="Select or create an event to inspect Devil's Advocate audit findings and deterministic validation."
      />
    );
  }

  const latest = executions[0];
  const audits = latest?.audit_reports || [];

  const handleRunValidation = async () => {
    setRunning(true);
    try {
      setValidation(await api.validatePlan(selectedEvent.id));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Risk & Validation Center — {selectedEvent.event_name}</h2>
          <p className="text-sm text-slate-400">
            Devil&apos;s Advocate audit findings paired with deterministic backend validation.
          </p>
        </div>
        <button
          onClick={handleRunValidation}
          disabled={running}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-xs font-semibold rounded-lg"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {running ? 'Validating...' : 'Run Deterministic Validation'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-400">AI Validation Status</div>
          <div className="mt-1.5"><StatusBadge status={selectedEvent.ai_validation_status} /></div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-400">User Approval Status</div>
          <div className="mt-1.5"><StatusBadge status={selectedEvent.user_approval_status} /></div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-400">Correction Rounds Used</div>
          <div className="text-lg font-bold text-white mt-1">{latest?.correction_round ?? 0} / 3</div>
        </Card>
      </div>

      {validation && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Deterministic Backend Check</h3>
            <StatusBadge status={validation.valid ? 'passed' : 'needs_attention'} />
          </div>
          {validation.issues.length === 0 ? (
            <p className="text-sm text-emerald-300">All deterministic checks (budget math, dates, schedule overlaps, dependencies) passed.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {validation.issues.map((i, idx) => (
                <li key={idx} className="p-3 rounded-lg bg-white/[0.03] border border-white/10 flex items-center justify-between">
                  <span className="text-slate-200"><strong className="text-violet-300">{i.component}:</strong> {i.message}</span>
                  <StatusBadge status={i.severity} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card className="p-5 space-y-4">
        <h3 className="text-sm font-semibold text-white">Devil&apos;s Advocate Audit Findings</h3>
        {audits.length === 0 ? (
          <p className="text-sm text-slate-400">No audit findings recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {audits.map((a) => (
              <div key={a.id} className="p-4 rounded-lg border border-white/10 bg-white/[0.02] space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-violet-300">{a.finding_id}</span>
                    <StatusBadge status={a.severity} />
                    <span className="text-xs text-slate-400 capitalize">
                      Round {a.round_number} • {a.affected_component}
                    </span>
                  </div>
                  <StatusBadge status={a.correction_status} />
                </div>
                <p className="text-sm text-white">{a.finding}</p>
                <p className="text-xs text-slate-300">
                  <strong className="text-slate-200">Suggested Correction:</strong> {a.suggested_correction}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
