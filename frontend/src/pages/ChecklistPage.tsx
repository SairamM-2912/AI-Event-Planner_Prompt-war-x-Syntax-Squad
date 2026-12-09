import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { ChecklistItem } from '../types';
import { Card, EmptyState, StatusBadge } from '../components/ui';

export const ChecklistPage: React.FC = () => {
  const { selectedEvent } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'critical' | 'high' | 'medium' | 'low'>('medium');
  const [assignedTo, setAssignedTo] = useState('');

  const load = async () => {
    if (!selectedEvent) return;
    setItems(await api.listChecklist(selectedEvent.id));
  };

  useEffect(() => {
    load();
  }, [selectedEvent?.id]);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<CheckSquare className="w-5 h-5" />}
        title="No Event Selected"
        description="Select or create an event to manage its operational checklist."
      />
    );
  }

  const completed = items.filter((i) => i.status === 'completed').length;
  const pct = items.length > 0 ? Math.round((completed / items.length) * 100) : 0;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createChecklist(selectedEvent.id, {
      title,
      priority,
      assigned_to: assignedTo || null,
    });
    setTitle('');
    setAssignedTo('');
    await load();
  };

  const handleToggle = async (item: ChecklistItem) => {
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    const updated = await api.updateChecklist(selectedEvent.id, item.id, { status: nextStatus });
    setItems((prev) => prev.map((c) => (c.id === item.id ? updated : c)));
  };

  const handleDelete = async (id: string) => {
    await api.deleteChecklist(selectedEvent.id, id);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Smart Checklist — {selectedEvent.event_name}</h2>
          <p className="text-sm text-slate-400">
            {completed} of {items.length} items completed ({pct}%)
          </p>
        </div>
        <div className="w-48 bg-white/10 h-2 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-r from-violet-500 to-cyan-400 h-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <Card className="p-4">
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Checklist Item</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Confirm AV soundcheck with venue"
              className="w-full px-3 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full px-2.5 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            >
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Owner</label>
            <input
              type="text"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="e.g., Operations Lead"
              className="w-full px-3 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white text-xs font-semibold rounded-lg h-[34px]"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </form>
      </Card>

      <Card className="divide-y divide-white/[0.06]">
        {items.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No checklist items yet.</div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4">
              <label className="flex items-start gap-3 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={item.status === 'completed'}
                  onChange={() => handleToggle(item)}
                  className="mt-1 h-4 w-4 rounded border-white/20 bg-[#12121e] text-violet-500"
                />
                <div>
                  <div className={`text-sm font-medium ${item.status === 'completed' ? 'line-through text-slate-500' : 'text-white'}`}>
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Owner: {item.assigned_to || 'Unassigned'}
                    {item.due_date ? ` • Due ${new Date(item.due_date).toLocaleDateString()}` : ''}
                  </div>
                </div>
              </label>
              <div className="flex items-center gap-2">
                <StatusBadge status={item.priority} />
                <StatusBadge status={item.status} />
                <button onClick={() => handleDelete(item.id)} className="p-1 text-slate-400 hover:text-rose-400">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
};
