import React, { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ScheduleItem } from '../types';
import { Card, EmptyState, StatusBadge } from '../components/ui';

export const SchedulerPage: React.FC = () => {
  const { selectedEvent } = useAuth();
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<'timeline' | 'calendar'>('timeline');
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [isMilestone, setIsMilestone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!selectedEvent) return;
    setLoading(true);
    try {
      setItems(await api.listSchedules(selectedEvent.id));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedEvent?.id]);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<Calendar className="w-5 h-5" />}
        title="No Event Selected"
        description="Select or create an event to view and manage its operational schedule."
      />
    );
  }

  const sorted = [...items].sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime());
  const conflicts = new Set<string>();
  for (let i = 1; i < sorted.length; i++) {
    if (new Date(sorted[i].start_time) < new Date(sorted[i - 1].end_time)) {
      conflicts.add(sorted[i].id);
      conflicts.add(sorted[i - 1].id);
    }
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const s = new Date(startTime);
      const en = new Date(endTime);
      const dur = Math.max(1, Math.round((en.getTime() - s.getTime()) / 60000));
      await api.createSchedule(selectedEvent.id, {
        title,
        start_time: s.toISOString(),
        end_time: en.toISOString(),
        duration: dur,
        is_milestone: isMilestone,
      });
      setTitle('');
      setStartTime('');
      setEndTime('');
      setIsMilestone(false);
      await load();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteSchedule(selectedEvent.id, id);
    await load();
  };

  const byDay = sorted.reduce<Record<string, ScheduleItem[]>>((acc, item) => {
    const day = new Date(item.start_time).toLocaleDateString();
    acc[day] = acc[day] || [];
    acc[day].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Smart Event Scheduler — {selectedEvent.event_name}</h2>
          <p className="text-sm text-slate-400">Timeline, milestones, and automated overlap detection.</p>
        </div>
        <div className="flex rounded-lg border border-white/10 bg-[#12121e] overflow-hidden">
          <button
            onClick={() => setView('timeline')}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'timeline' ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white' : 'text-slate-300'
            }`}
          >
            Timeline View
          </button>
          <button
            onClick={() => setView('calendar')}
            className={`px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'calendar' ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white' : 'text-slate-300'
            }`}
          >
            Calendar View
          </button>
        </div>
      </div>

      {conflicts.size > 0 && (
        <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/30 flex items-center gap-2 text-xs text-orange-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Schedule conflict detected: {conflicts.size} entries have overlapping time windows.</span>
        </div>
      )}

      <Card className="p-4">
        {error && <div className="mb-3 text-xs text-rose-400">{error}</div>}
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Session / Activity</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Registration & Check-In"
              className="w-full px-3 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Start</label>
            <input
              type="datetime-local"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full px-2 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">End</label>
            <input
              type="datetime-local"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full px-2 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-slate-300">
              <input type="checkbox" checked={isMilestone} onChange={(e) => setIsMilestone(e.target.checked)} />
              Milestone
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-xs font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>
      </Card>

      {loading ? (
        <div className="text-sm text-slate-400">Loading schedule...</div>
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="No Schedule Entries"
          description="Add schedule items above or run the Agent Trio pipeline to generate an operational timeline."
        />
      ) : view === 'timeline' ? (
        <Card className="divide-y divide-white/[0.06]">
          {sorted.map((s) => (
            <div key={s.id} className={`p-4 flex items-center justify-between gap-4 ${conflicts.has(s.id) ? 'bg-orange-500/5' : ''}`}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{s.title}</span>
                  {s.is_milestone && (
                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-violet-500/20 text-violet-300 border border-violet-500/30 rounded">
                      MILESTONE
                    </span>
                  )}
                  {conflicts.has(s.id) && (
                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-orange-500/20 text-orange-300 border border-orange-500/30 rounded">
                      OVERLAP
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {new Date(s.start_time).toLocaleString()} → {new Date(s.end_time).toLocaleTimeString()} ({s.duration} min)
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={s.status} />
                <button onClick={() => handleDelete(s.id)} className="p-1.5 text-slate-400 hover:text-rose-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(byDay).map(([day, dayItems]) => (
            <Card key={day} className="p-4 space-y-3">
              <div className="text-xs font-semibold text-violet-300 uppercase tracking-wide border-b border-white/10 pb-2">
                {day}
              </div>
              <div className="space-y-2">
                {dayItems.map((s) => (
                  <div key={s.id} className="p-2.5 rounded-lg border border-white/10 bg-white/[0.03] text-xs">
                    <div className="font-semibold text-white">{s.title}</div>
                    <div className="text-slate-400 mt-0.5">
                      {new Date(s.start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} –{' '}
                      {new Date(s.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
