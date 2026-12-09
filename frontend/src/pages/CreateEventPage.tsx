import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Save, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Card } from '../components/ui';

const CATEGORIES = [
  { value: 'college', label: 'College Event (Hackathon, Fest, Workshop, Seminar)' },
  { value: 'personal', label: 'Personal Event (Birthday, Anniversary, Party, Reunion)' },
  { value: 'wedding', label: 'Wedding & Celebration' },
  { value: 'corporate', label: 'Corporate Event (Conference, Launch, Team Event)' },
  { value: 'custom', label: 'Custom Event' },
];

const STEPS = ['Event Basics', 'Date & Location', 'Budget & Attendees', 'Preferences', 'Review & Generate'];

const INPUT_CLS =
  'w-full px-3.5 py-2 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500';

export const CreateEventPage: React.FC = () => {
  const { refreshEvents, setSelectedEventId } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    event_name: '',
    event_category: 'corporate',
    custom_event_type: '',
    description: '',
    event_date: '',
    end_date: '',
    duration: '1 day',
    venue: '',
    location: '',
    format: 'offline' as 'online' | 'offline' | 'hybrid',
    budget: 10000,
    currency: 'USD',
    budget_flexibility: 'moderate' as 'strict' | 'moderate' | 'flexible',
    attendee_count: 100,
    special_requirements: '',
    facilities: '',
    catering: '',
    equipment: '',
    accommodation: '',
    additional_instructions: '',
  });

  const validateStep = (s: number): string | null => {
    if (s === 0) {
      if (form.event_name.trim().length < 2) return 'Event name is required (at least 2 characters).';
      if (form.description.trim().length < 5) return 'Event description is required (at least 5 characters).';
      if (form.event_category === 'custom' && !form.custom_event_type.trim()) {
        return 'Please specify the custom event type.';
      }
    }
    if (s === 1) {
      if (form.event_date && form.end_date && new Date(form.end_date) < new Date(form.event_date)) {
        return 'End date cannot be earlier than start date.';
      }
    }
    if (s === 2) {
      if (form.budget < 0) return 'Budget cannot be negative.';
      if (form.attendee_count < 1) return 'Attendee count must be at least 1.';
    }
    return null;
  };

  const buildPayload = () => ({
    event_name: form.event_name.trim(),
    event_category: form.event_category,
    custom_event_type: form.custom_event_type.trim() || null,
    description: form.description.trim(),
    event_date: form.event_date ? new Date(form.event_date).toISOString() : null,
    end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
    duration: form.duration.trim() || null,
    venue: form.venue.trim() || null,
    location: form.location.trim() || null,
    format: form.format,
    budget: Number(form.budget),
    currency: form.currency,
    budget_flexibility: form.budget_flexibility,
    attendee_count: Number(form.attendee_count),
    preferences: {
      special_requirements: form.special_requirements,
      facilities: form.facilities,
      catering: form.catering,
      equipment: form.equipment,
      accommodation: form.accommodation,
      additional_instructions: form.additional_instructions,
    },
    status: 'draft',
  });

  const handleSaveDraft = async (): Promise<string | null> => {
    const err = validateStep(0) || validateStep(1) || validateStep(2);
    if (err) {
      setError(err);
      return null;
    }
    setError(null);
    setSaving(true);
    try {
      const payload = buildPayload();
      const saved = draftId ? await api.updateEvent(draftId, payload) : await api.createEvent(payload);
      setDraftId(saved.id);
      await refreshEvents();
      setSelectedEventId(saved.id);
      return saved.id;
    } catch (e: any) {
      setError(e.message || 'Failed to save draft');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const eventId = await handleSaveDraft();
      if (!eventId) {
        setGenerating(false);
        return;
      }
      await api.generatePlan(eventId);
      await refreshEvents();
      setSelectedEventId(eventId);
      navigate('/command-center');
    } catch (e: any) {
      setError(e.message || 'Failed to start AI event generation');
      setGenerating(false);
    }
  };

  const nextStep = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">Create New Event</h2>
        <p className="text-sm text-slate-400">
          Complete the 5-step wizard. Save as a draft anytime or confirm to launch the Agent Trio pipeline.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx < step && setStep(idx)}
            className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
              idx === step
                ? 'border-violet-500/60 bg-violet-500/15 text-violet-200 font-semibold'
                : idx < step
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-medium cursor-pointer'
                : 'border-white/10 bg-white/[0.02] text-slate-500'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center text-[10px] shrink-0">
                {idx < step ? <Check className="w-3 h-3" /> : idx + 1}
              </span>
              <span className="truncate">{label}</span>
            </div>
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">{error}</div>
      )}

      <Card className="p-6 space-y-5">
        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Event Name *</label>
              <input
                type="text"
                value={form.event_name}
                onChange={(e) => setForm({ ...form, event_name: e.target.value })}
                placeholder="e.g., Annual Tech Innovation Summit 2026"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Event Category *</label>
              <select
                value={form.event_category}
                onChange={(e) => setForm({ ...form, event_category: e.target.value })}
                className={INPUT_CLS}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {form.event_category === 'custom' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Custom Event Type *</label>
                <input
                  type="text"
                  value={form.custom_event_type}
                  onChange={(e) => setForm({ ...form, custom_event_type: e.target.value })}
                  placeholder="e.g., Charity Gala / Community Hackathon"
                  className={INPUT_CLS}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Event Description *</label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe goals, target audience, key themes, and deliverables..."
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Start Date & Time</label>
              <input
                type="datetime-local"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">End Date & Time</label>
              <input
                type="datetime-local"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Duration</label>
              <input
                type="text"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="e.g., 8 hours, 2 days"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Format</label>
              <select
                value={form.format}
                onChange={(e) => setForm({ ...form, format: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="offline">Offline (In-Person)</option>
                <option value="online">Online (Virtual)</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Venue</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="e.g., Grand Convention Hall"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Location / City</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., San Francisco, CA"
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Total Available Budget *</label>
              <input
                type="number"
                min={0}
                step="100"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Currency</label>
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className={INPUT_CLS}
              >
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Expected Attendees *</label>
              <input
                type="number"
                min={1}
                value={form.attendee_count}
                onChange={(e) => setForm({ ...form, attendee_count: Number(e.target.value) })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Budget Flexibility</label>
              <select
                value={form.budget_flexibility}
                onChange={(e) => setForm({ ...form, budget_flexibility: e.target.value as any })}
                className={INPUT_CLS}
              >
                <option value="strict">Strict (Fixed Cap)</option>
                <option value="moderate">Moderate (±10%)</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: 'catering', label: 'Catering Requirements', placeholder: 'e.g., Vegetarian lunch, coffee breaks' },
              { key: 'equipment', label: 'Equipment & AV', placeholder: 'e.g., Projectors, wireless mics, livestream kit' },
              { key: 'facilities', label: 'Facilities', placeholder: 'e.g., Breakout rooms, Wi-Fi, registration desk' },
              { key: 'accommodation', label: 'Accommodation', placeholder: 'e.g., Hotel blocks for speakers' },
              { key: 'special_requirements', label: 'Special Requirements', placeholder: 'e.g., Accessibility, security, permits' },
              { key: 'additional_instructions', label: 'Additional Instructions', placeholder: 'Any extra guidance for the AI agents' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">{label}</label>
                <input
                  type="text"
                  value={(form as any)[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  placeholder={placeholder}
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="p-4 bg-white/[0.03] border border-white/10 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Event Name</span>
                <span className="font-semibold text-white">{form.event_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Category & Format</span>
                <span className="text-slate-200">
                  {form.event_category} • {form.format}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Budget & Attendees</span>
                <span className="text-slate-200">
                  {form.budget.toLocaleString()} {form.currency} ({form.budget_flexibility}) • {form.attendee_count} attendees
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Location</span>
                <span className="text-slate-200">{form.venue || form.location || 'TBD'}</span>
              </div>
            </div>

            <div className="p-4 bg-violet-500/10 border border-violet-500/25 rounded-lg text-xs text-violet-200 space-y-1">
              <div className="font-semibold text-violet-100">What Agent Trio will generate upon confirmation:</div>
              <ul className="list-disc list-inside space-y-0.5 text-violet-300">
                <li>Mastermind: Strategic phases, prioritized tasks, dependencies, and risk matrix</li>
                <li>Workhorse: Conflict-free timeline, itemized budget with contingency, and operational checklist</li>
                <li>Devil&apos;s Advocate: Independent audit & up to 3 targeted correction rounds before approval</li>
              </ul>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-200 bg-white/[0.04] border border-white/10 rounded-lg hover:bg-white/[0.08]"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || generating}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-white/[0.04] border border-white/10 rounded-lg hover:bg-white/[0.08]"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
          </div>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 rounded-lg shadow-lg shadow-violet-600/20"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 disabled:opacity-50 rounded-lg shadow-lg shadow-violet-600/25"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? 'Launching Agents...' : 'Confirm & Generate Event Plan'}
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};
