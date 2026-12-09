import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, FolderKanban, PlusCircle, Search, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { EventItem } from '../types';
import { Card, EmptyState, StatusBadge } from '../components/ui';

export const MyEventsPage: React.FC = () => {
  const { setSelectedEventId, refreshEvents } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.listEvents({
        search: search || undefined,
        category: category || undefined,
        status: status || undefined,
      });
      setEvents(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [category, status]);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete event "${name}" and all its tasks, schedules, and budgets?`)) return;
    await api.deleteEvent(id);
    await refreshEvents();
    await load();
  };

  const handleGenerate = async (id: string) => {
    try {
      await api.generatePlan(id);
      setSelectedEventId(id);
      await refreshEvents();
      navigate('/command-center');
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">My Events</h2>
          <p className="text-sm text-slate-400">Search, filter, manage, and approve your event plans.</p>
        </div>
        <Link
          to="/create"
          className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white text-xs sm:text-sm font-semibold rounded-lg shadow-lg shadow-violet-600/25"
        >
          <PlusCircle className="w-4 h-4" />
          Create Event
        </Link>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search events by name, description, or location..."
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white placeholder:text-slate-500"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="text-sm bg-[#12121e] border border-white/10 rounded-lg px-3 py-1.5 text-slate-200"
        >
          <option value="">All Categories</option>
          <option value="college">College</option>
          <option value="personal">Personal</option>
          <option value="wedding">Wedding</option>
          <option value="corporate">Corporate</option>
          <option value="custom">Custom</option>
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="text-sm bg-[#12121e] border border-white/10 rounded-lg px-3 py-1.5 text-slate-200"
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="generating">Generating</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="needs_attention">Needs Attention</option>
          <option value="approved">Approved</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
        <button
          onClick={load}
          className="px-3.5 py-1.5 text-xs font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white rounded-lg border border-white/10"
        >
          Apply
        </button>
      </Card>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}

      {loading ? (
        <div className="text-sm text-slate-400 py-8">Loading events...</div>
      ) : events.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="w-5 h-5" />}
          title="No events found"
          description="Create your first event using the 5-step wizard to let Mastermind, Workhorse, and Devil's Advocate build your plan."
          action={
            <Link
              to="/create"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-xs font-semibold rounded-lg"
            >
              Create Event
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {events.map((ev) => (
            <Card key={ev.id} className="p-5 dark-card-hover flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{ev.event_name}</h3>
                    <div className="text-xs text-slate-400 mt-0.5 capitalize">
                      {ev.event_category} • {ev.format} • {ev.attendee_count} attendees
                    </div>
                  </div>
                  <StatusBadge status={ev.status} />
                </div>
                <p className="text-sm text-slate-300 mt-3 line-clamp-2">{ev.description}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-400">
                  <span>Budget: <strong className="text-slate-200">{Number(ev.budget).toLocaleString()} {ev.currency}</strong></span>
                  {ev.location && <span>Location: <strong className="text-slate-200">{ev.location}</strong></span>}
                  <span>AI Validation: <strong className="text-violet-300">{ev.ai_validation_status}</strong></span>
                  <span>Approval: <strong className="text-cyan-300">{ev.user_approval_status}</strong></span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link
                    to={`/events/${ev.id}`}
                    onClick={() => setSelectedEventId(ev.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-violet-500/15 text-violet-200 border border-violet-500/30 hover:bg-violet-500/25 rounded-lg"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Review & Manage
                  </Link>
                  {ev.status === 'draft' && (
                    <button
                      onClick={() => handleGenerate(ev.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-500 hover:to-purple-500 rounded-lg"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate Plan
                    </button>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(ev.id, ev.event_name)}
                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-rose-500/10"
                  title="Delete event"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
