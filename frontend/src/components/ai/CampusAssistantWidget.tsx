import { useState } from 'react';
import { Bot, Send, X, Minimize2, Trash2, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface ChatMsg {
  sender: 'user' | 'assistant';
  text: string;
}

const SUGGESTED_BY_ROLE: Record<string, string[]> = {
  STUDENT: [
    'What is my current attendance?',
    'How many classes should I attend to reach 75%?',
    'How many classes can I miss?',
    'Which subject has the lowest attendance?',
    'How many times was I late this month?',
  ],
  PARENT: [
    "What is my child's attendance today?",
    'How many classes should my child attend to reach 75%?',
  ],
  DEFAULT: [
    'What is my current attendance?',
    'Show students below 75% in my assigned class',
    "Show today's absentees",
  ],
};

export function CampusAssistantWidget() {
  const user = useAuthStore((s) => s.user);
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am Campus AI Assistant. Ask me about attendance percentages, recovery periods, late arrivals, or leave status.',
    },
  ]);

  if (!user) return null;

  const suggestions = SUGGESTED_BY_ROLE[user.role] || SUGGESTED_BY_ROLE.DEFAULT;

  const sendQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setMessages((m) => [...m, { sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post('/ai/assistant', { query: trimmed });
      const answer = res.data?.data?.answer || 'Unable to process your request right now.';
      setMessages((m) => [...m, { sender: 'assistant', text: answer }]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          sender: 'assistant',
          text: 'Sorry, I could not reach the assistant service. Please check your dashboard.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!isOpen ? (
        <button
          onClick={() => setIsOpen(true)}
          aria-label="Open Campus AI Assistant"
          className="w-13 h-13 p-3.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center justify-center"
        >
          <Bot className="w-6 h-6" />
        </button>
      ) : (
        <div className="w-[340px] sm:w-[380px] h-[480px] max-h-[80vh] bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#4F46E5] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#06B6D4]" />
              <div>
                <p className="text-sm font-semibold leading-tight">Campus AI Assistant</p>
                <p className="text-[11px] text-slate-300">Role-scoped intelligent helper</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  setMessages([
                    {
                      sender: 'assistant',
                      text: 'Chat cleared. How can I help you today?',
                    },
                  ])
                }
                title="Clear chat"
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Minimize"
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Close"
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8FAFC] dark:bg-slate-950">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#2563EB] text-white rounded-br-sm'
                      : 'bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-[#0F172A] dark:text-slate-100 rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B]">
                  Thinking...
                </div>
              </div>
            )}
          </div>

          <div className="px-3 py-2 border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-1.5 overflow-x-auto">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => sendQuery(s)}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-full bg-blue-50 text-[#2563EB] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuery(input);
            }}
            className="p-2.5 border-t border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question..."
              className="flex-1 text-xs px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-slate-700 bg-[#F8FAFC] dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="p-2 rounded-lg bg-[#2563EB] text-white disabled:opacity-40 hover:bg-blue-700"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
