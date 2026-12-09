import React, { useEffect, useState } from 'react';
import { AlertTriangle, DollarSign, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { BudgetItem } from '../types';
import { Card, EmptyState } from '../components/ui';

export const BudgetPlannerPage: React.FC = () => {
  const { selectedEvent } = useAuth();
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [category, setCategory] = useState('Venue');
  const [itemName, setItemName] = useState('');
  const [estimated, setEstimated] = useState(0);
  const [actual, setActual] = useState(0);
  const [isContingency, setIsContingency] = useState(false);

  const load = async () => {
    if (!selectedEvent) return;
    setItems(await api.listBudgets(selectedEvent.id));
  };

  useEffect(() => {
    load();
  }, [selectedEvent?.id]);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<DollarSign className="w-5 h-5" />}
        title="No Event Selected"
        description="Select or create an event to manage its budget breakdown and expenses."
      />
    );
  }

  const totalBudget = Number(selectedEvent.budget || 0);
  const totalEstimated = items.reduce((sum, i) => sum + Number(i.estimated_amount || 0), 0);
  const totalActual = items.reduce((sum, i) => sum + Number(i.actual_amount || 0), 0);
  const remaining = totalBudget - totalEstimated;
  const overspending = totalBudget > 0 && totalEstimated > totalBudget;

  const byCategory = Object.values(
    items.reduce<Record<string, { category: string; estimated: number; actual: number }>>((acc, i) => {
      acc[i.category] = acc[i.category] || { category: i.category, estimated: 0, actual: 0 };
      acc[i.category].estimated += Number(i.estimated_amount || 0);
      acc[i.category].actual += Number(i.actual_amount || 0);
      return acc;
    }, {})
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createBudget(selectedEvent.id, {
      category,
      item_name: itemName,
      estimated_amount: Number(estimated),
      actual_amount: Number(actual),
      is_contingency: isContingency || category.toLowerCase() === 'contingency',
    });
    setItemName('');
    setEstimated(0);
    setActual(0);
    setIsContingency(false);
    await load();
  };

  const handleUpdateActual = async (item: BudgetItem, newActual: number) => {
    const updated = await api.updateBudget(selectedEvent.id, item.id, { actual_amount: newActual });
    setItems((prev) => prev.map((b) => (b.id === item.id ? updated : b)));
  };

  const handleDelete = async (id: string) => {
    await api.deleteBudget(selectedEvent.id, id);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Intelligent Budget Planner — {selectedEvent.event_name}</h2>
        <p className="text-sm text-slate-400">Track category allocations, estimated vs actual expenses, and contingency.</p>
      </div>

      {overspending && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-center gap-2 text-xs text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Overspending Alert: Estimated expenses ({totalEstimated.toLocaleString()} {selectedEvent.currency}) exceed available budget ({totalBudget.toLocaleString()} {selectedEvent.currency}).
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-400">Total Budget</div>
          <div className="text-xl font-bold text-white mt-1">
            {totalBudget.toLocaleString()} {selectedEvent.currency}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-400">Total Estimated</div>
          <div className="text-xl font-bold text-violet-300 mt-1">
            {totalEstimated.toLocaleString()} {selectedEvent.currency}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-400">Total Actual</div>
          <div className="text-xl font-bold text-cyan-300 mt-1">
            {totalActual.toLocaleString()} {selectedEvent.currency}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-400">Remaining (Est.)</div>
          <div className={`text-xl font-bold mt-1 ${remaining < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {remaining.toLocaleString()} {selectedEvent.currency}
          </div>
        </Card>
      </div>

      {byCategory.length > 0 && (
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-white mb-4">Category Breakdown (Estimated vs Actual)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#131320',
                    borderColor: 'rgba(139,92,246,0.3)',
                    borderRadius: '8px',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="estimated" name="Estimated" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name="Actual" fill="#06b6d4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            >
              {['Venue', 'Catering', 'Equipment', 'Marketing', 'Staffing', 'Logistics', 'Contingency', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-1">Item Name</label>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., Main Hall Rental"
              className="w-full px-3 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Estimated</label>
            <input
              type="number"
              min={0}
              step="10"
              value={estimated}
              onChange={(e) => setEstimated(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Actual</label>
            <input
              type="number"
              min={0}
              step="10"
              value={actual}
              onChange={(e) => setActual(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white"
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

      <Card className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-white/10 text-xs text-slate-400 bg-white/[0.02]">
              <th className="py-2.5 px-4 font-medium">Category</th>
              <th className="py-2.5 px-4 font-medium">Item</th>
              <th className="py-2.5 px-4 font-medium">Estimated</th>
              <th className="py-2.5 px-4 font-medium">Actual Spend</th>
              <th className="py-2.5 px-4 font-medium">Contingency</th>
              <th className="py-2.5 px-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {items.map((b) => (
              <tr key={b.id}>
                <td className="py-2.5 px-4 font-medium text-violet-300">{b.category}</td>
                <td className="py-2.5 px-4 text-white">{b.item_name}</td>
                <td className="py-2.5 px-4 text-slate-300">{Number(b.estimated_amount).toLocaleString()}</td>
                <td className="py-2.5 px-4">
                  <input
                    type="number"
                    min={0}
                    defaultValue={b.actual_amount}
                    onBlur={(e) => handleUpdateActual(b, Number(e.target.value))}
                    className="w-28 px-2 py-1 text-xs bg-[#12121e] border border-white/10 rounded text-white"
                  />
                </td>
                <td className="py-2.5 px-4 text-xs text-slate-400">{b.is_contingency ? 'Yes' : 'No'}</td>
                <td className="py-2.5 px-4 text-right">
                  <button onClick={() => handleDelete(b.id)} className="p-1 text-slate-400 hover:text-rose-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                  No budget items yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
