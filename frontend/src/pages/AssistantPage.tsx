import React, { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Card, EmptyState } from '../components/ui';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

export const AssistantPage: React.FC = () => {
  const { selectedEvent } = useAuth();
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!selectedEvent) {
    return (
      <EmptyState
        icon={<Bot className="w-5 h-5" />}
        title="No Event Selected"
        description="Select an event from the top bar to ask context-aware planning questions."
      />
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const userMsg: ChatMsg = { role: 'user', content: input.trim() };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setSending(true);
    try {
      const res = await api.queryAssistant(selectedEvent.id, userMsg.content, messages);
      setMessages([...nextHistory, { role: 'assistant', content: res.reply }]);
    } catch (err: any) {
      setError(err.message || 'Assistant request failed');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-white">AI Event Assistant — {selectedEvent.event_name}</h2>
        <p className="text-sm text-slate-400">
          Context-aware planning support grounded in your event&apos;s tasks, budget, schedule, and checklist.
        </p>
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300">{error}</div>}

      <Card className="p-4 h-[460px] flex flex-col">
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 text-sm">
              <Bot className="w-9 h-9 mb-2 text-violet-400" />
              <p>Ask a question about {selectedEvent.event_name}, e.g. &quot;How should we optimize our contingency budget?&quot;</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`p-3 rounded-xl text-sm max-w-[85%] whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-auto bg-gradient-to-r from-violet-600 to-purple-600 text-white'
                  : 'bg-white/[0.05] text-slate-100 border border-white/10'
              }`}
            >
              {m.content}
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="pt-3 mt-3 border-t border-white/10 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask the AI Event Assistant..."
            className="flex-1 px-3.5 py-2 text-sm bg-[#12121e] border border-white/10 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:opacity-50 text-white text-sm font-semibold rounded-lg"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Thinking...' : 'Send'}
          </button>
        </form>
      </Card>
    </div>
  );
};
