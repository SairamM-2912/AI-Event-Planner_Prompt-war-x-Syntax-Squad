import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { AuthPage } from './pages/AuthPage';
import { OverviewPage } from './pages/OverviewPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { MyEventsPage } from './pages/MyEventsPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { SchedulerPage } from './pages/SchedulerPage';
import { BudgetPlannerPage } from './pages/BudgetPlannerPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { RiskValidationPage } from './pages/RiskValidationPage';
import { AssistantPage } from './pages/AssistantPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading Agent Trio...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/create" element={<CreateEventPage />} />
        <Route path="/events" element={<MyEventsPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/command-center" element={<CommandCenterPage />} />
        <Route path="/scheduler" element={<SchedulerPage />} />
        <Route path="/budget" element={<BudgetPlannerPage />} />
        <Route path="/checklist" element={<ChecklistPage />} />
        <Route path="/risk-validation" element={<RiskValidationPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
