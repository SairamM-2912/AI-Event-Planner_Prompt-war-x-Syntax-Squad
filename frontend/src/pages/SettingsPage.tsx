import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { IntegrationStatus, NotificationPreferences } from '../types';
import { Card, StatusBadge } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [prefs, setPrefs] = useState<NotificationPreferences>(
    user?.notification_preferences || {
      plan_completed: true,
      needs_attention: true,
      ready_for_approval: true,
      execution_failures: true,
      event_updates: true,
    }
  );
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    api.getIntegrations().then(setIntegrations).catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateMe({ name, notification_preferences: prefs });
    await refreshUser();
    setSavedMsg('Settings saved.');
    setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Settings & Integrations</h2>
        <p className="text-sm text-slate-400">Manage your profile, email notifications, and backend integration status.</p>
      </div>

      {savedMsg && <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-300">{savedMsg}</div>}

      <Card className="p-5">
        <form onSubmit={handleSave} className="space-y-4">
          <h3 className="text-sm font-semibold text-white">Profile & Notification Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3 py-2 text-sm border border-white/10 bg-white/[0.02] text-slate-500 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {(
              [
                ['plan_completed', 'Event plan generation completed'],
                ['needs_attention', 'Event plan needs attention'],
                ['ready_for_approval', 'Event plan ready for approval'],
                ['execution_failures', 'Important execution failures'],
                ['event_updates', 'Plan approval & event updates'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => setPrefs({ ...prefs, [key]: e.target.checked })}
                  className="h-4 w-4 rounded border-white/20 bg-[#12121e] text-violet-500"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-xs font-semibold rounded-lg"
          >
            Save Preferences
          </button>
        </form>
      </Card>

      {integrations && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">System Integration Status</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center justify-between p-3 rounded-lg border border-white/10 bg-white/[0.02]">
              <span className="text-slate-300">Database</span>
              <StatusBadge status={integrations.database_connected ? 'completed' : 'failed'} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-white/10 bg-white/[0.02]">
              <span className="text-slate-300">OpenAI API</span>
              <StatusBadge status={integrations.openai_configured ? 'completed' : 'needs_attention'} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-white/10 bg-white/[0.02]">
              <span className="text-slate-300">n8n Orchestration</span>
              <StatusBadge status={integrations.n8n_configured ? 'completed' : 'waiting'} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-white/10 bg-white/[0.02]">
              <span className="text-slate-300">SMTP Email</span>
              <StatusBadge status={integrations.smtp_configured ? 'completed' : 'waiting'} />
            </div>
          </div>
          <div className="text-xs text-slate-400 pt-1">
            Configured Models: Mastermind ({integrations.models.mastermind}), Workhorse ({integrations.models.workhorse}), Devil&apos;s Advocate ({integrations.models.devils_advocate}), Assistant ({integrations.models.assistant})
          </div>
        </Card>
      )}
    </div>
  );
};
