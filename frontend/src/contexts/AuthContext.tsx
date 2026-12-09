import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../services/api';
import { EventItem, User } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  events: EventItem[];
  selectedEventId: string | null;
  selectedEvent: EventItem | null;
  setSelectedEventId: (id: string | null) => void;
  refreshEvents: () => Promise<void>;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(() =>
    localStorage.getItem('agent_trio_selected_event')
  );

  const refreshEvents = async () => {
    if (!getToken()) return;
    const list = await api.listEvents();
    setEvents(list);
    if (list.length > 0 && (!selectedEventId || !list.some((e) => e.id === selectedEventId))) {
      setSelectedEventId(list[0].id);
      localStorage.setItem('agent_trio_selected_event', list[0].id);
    } else if (list.length === 0) {
      setSelectedEventId(null);
      localStorage.removeItem('agent_trio_selected_event');
    }
  };

  const refreshUser = async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.getMe();
      setUser(me);
      await refreshEvents();
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const handleSelectEvent = (id: string | null) => {
    setSelectedEventId(id);
    if (id) localStorage.setItem('agent_trio_selected_event', id);
    else localStorage.removeItem('agent_trio_selected_event');
  };

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setToken(res.access_token);
    setUser(res.user);
    await refreshEvents();
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await api.register({ name, email, password });
    setToken(res.access_token);
    setUser(res.user);
    await refreshEvents();
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setToken(null);
    setUser(null);
    setEvents([]);
    handleSelectEvent(null);
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId) || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        events,
        selectedEventId,
        selectedEvent,
        setSelectedEventId: handleSelectEvent,
        refreshEvents,
        refreshUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
