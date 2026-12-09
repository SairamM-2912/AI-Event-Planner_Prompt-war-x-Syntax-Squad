import React, { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Calendar,
  CheckSquare,
  DollarSign,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/events', label: 'My Events', icon: FolderKanban },
  { to: '/create', label: 'Create Event', icon: PlusCircle },
  { to: '/command-center', label: 'Agent Command Center', icon: Activity },
  { to: '/scheduler', label: 'Scheduler', icon: Calendar },
  { to: '/budget', label: 'Budget Planner', icon: DollarSign },
  { to: '/checklist', label: 'Smart Checklist', icon: CheckSquare },
  { to: '/risk-validation', label: 'Risk & Validation', icon: ShieldAlert },
  { to: '/assistant', label: 'AI Assistant', icon: Bot },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC = () => {
  const { user, events, selectedEventId, setSelectedEventId, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const currentNav = NAV_ITEMS.find((n) => n.to === location.pathname);
  const pageTitle = currentNav?.label || 'Event Workspace';
  const attentionCount = events.filter((e) => e.status === 'needs_attention' || e.status === 'pending_approval').length;

  return (
    <div className="min-h-screen flex bg-[#09090f] text-slate-100 relative overflow-x-hidden">
      {/* Ambient subtle top glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-violet-950/25 via-indigo-950/10 to-transparent z-0" />

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Dark Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0d0d16]/95 backdrop-blur-xl border-r border-violet-500/15 flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-violet-500/15">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 text-white flex items-center justify-center shadow-lg shadow-violet-600/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white leading-none">Agent Trio</div>
              <div className="text-[11px] text-violet-300/75 mt-1">AI Event Platform</div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-md shadow-violet-600/25 border border-violet-400/25'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User Profile & Logout at bottom */}
        <div className="p-3 border-t border-violet-500/15 bg-black/20">
          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white/[0.03] border border-white/[0.05]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">{user?.name}</div>
                <div className="text-[11px] text-slate-400 truncate">{user?.email}</div>
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="h-16 bg-[#0d0d16]/80 backdrop-blur-xl border-b border-violet-500/15 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-semibold text-white truncate">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            {events.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs text-slate-400 font-medium">Active Event:</span>
                <select
                  value={selectedEventId || ''}
                  onChange={(e) => setSelectedEventId(e.target.value || null)}
                  className="text-xs sm:text-sm border border-violet-500/25 rounded-lg px-3 py-1.5 bg-[#131320] text-slate-100 max-w-[220px] focus:outline-none focus:ring-2 focus:ring-violet-500"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.event_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <NavLink
              to="/risk-validation"
              title="Notifications & Pending Approvals"
              className="relative p-2 rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:text-white hover:border-violet-500/40 transition-colors"
            >
              <Bell className="w-4 h-4" />
              {attentionCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 text-[10px] font-bold text-white flex items-center justify-center">
                  {attentionCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/settings"
              className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-lg border border-white/10 bg-white/[0.03] hover:border-violet-500/40 transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-500 to-cyan-500 text-white text-[11px] font-bold flex items-center justify-center">
                {(user?.name || 'U').charAt(0).toUpperCase()}
              </div>
              <span className="text-xs font-medium text-slate-200 max-w-[100px] truncate">{user?.name}</span>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
