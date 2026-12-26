import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bot,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface ChatMsg {
  sender: 'user' | 'assistant';
  text: string;
}

interface Position {
  x: number;
  y: number;
}

const STORAGE_KEY = 'campussync_assistant_pos';
const VIEWPORT_MARGIN = 8;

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

function loadSavedPosition(): Position | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Position>;
    if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function savePosition(pos: Position | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (pos === null) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
    }
  } catch {
    // ignore storage errors
  }
}

function clampToViewport(x: number, y: number, width: number, height: number): Position {
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, y), maxY),
  };
}

export function CampusAssistantWidget() {
  const user = useAuthStore((s) => s.user);
  const [isOpen, setIsOpen] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am Campus AI Assistant. Ask me about attendance percentages, recovery periods, late arrivals, or leave status.',
    },
  ]);

  const [position, setPosition] = useState<Position | null>(() => loadSavedPosition());
  const [isDragging, setIsDragging] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    width: number;
    height: number;
    didMove: boolean;
    lastPos: Position | null;
  } | null>(null);
  const suppressNextClickRef = useRef(false);

  // Re-clamp position whenever open/maximized state or viewport size changes
  const clampCurrentPosition = useCallback(() => {
    setPosition((prev) => {
      if (!prev || !containerRef.current) return prev;
      const rect = containerRef.current.getBoundingClientRect();
      const clamped = clampToViewport(prev.x, prev.y, rect.width || 56, rect.height || 56);
      if (clamped.x === prev.x && clamped.y === prev.y) return prev;
      savePosition(clamped);
      return clamped;
    });
  }, []);

  useEffect(() => {
    clampCurrentPosition();
  }, [isOpen, isMaximized, clampCurrentPosition]);

  useEffect(() => {
    window.addEventListener('resize', clampCurrentPosition);
    return () => window.removeEventListener('resize', clampCurrentPosition);
  }, [clampCurrentPosition]);

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const state = dragStateRef.current;
      if (!state) return;

      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;

      if (!state.didMove && Math.hypot(dx, dy) > 4) {
        state.didMove = true;
        suppressNextClickRef.current = true;
      }

      if (state.didMove) {
        const nextPos = clampToViewport(
          state.origX + dx,
          state.origY + dy,
          state.width,
          state.height
        );
        state.lastPos = nextPos;
        setPosition(nextPos);
      }
    };

    const handlePointerUp = () => {
      const state = dragStateRef.current;
      if (state?.didMove && state.lastPos) {
        setPosition(state.lastPos);
        savePosition(state.lastPos);
      }
      dragStateRef.current = null;
      setIsDragging(false);
      // Reset click suppression after the current pointerup/click event cycle
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 0);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isDragging]);

  if (!user) return null;

  const suggestions = SUGGESTED_BY_ROLE[user.role] || SUGGESTED_BY_ROLE.DEFAULT;

  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    // Do not start dragging when clicking interactive header buttons
    const target = e.target as HTMLElement | null;
    if (isOpen && target?.closest('button')) return;

    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();

    suppressNextClickRef.current = false;
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: position ? position.x : rect.left,
      origY: position ? position.y : rect.top,
      width: rect.width || (isOpen ? 360 : 52),
      height: rect.height || (isOpen ? 480 : 52),
      didMove: false,
      lastPos: null,
    };
    setIsDragging(true);
  };

  const handleResetPosition = () => {
    setPosition(null);
    savePosition(null);
  };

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

  const positionStyle: React.CSSProperties = position
    ? { left: `${position.x}px`, top: `${position.y}px` }
    : { bottom: '20px', right: '20px' };

  return (
    <div
      ref={containerRef}
      data-testid="campus-assistant-widget"
      style={positionStyle}
      className={`fixed z-40 ${isDragging ? 'select-none' : ''}`}
    >
      {!isOpen ? (
        <button
          type="button"
          onPointerDown={startDrag}
          onClick={() => {
            if (suppressNextClickRef.current) {
              suppressNextClickRef.current = false;
              return;
            }
            setIsOpen(true);
          }}
          aria-label="Open Campus AI Assistant"
          title="Drag to move or click to open Campus AI Assistant"
          className={`touch-none w-13 h-13 p-3.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-lg hover:shadow-xl transition-shadow flex items-center justify-center ${
            isDragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
          }`}
        >
          <Bot className="w-6 h-6" />
        </button>
      ) : (
        <div
          className={`${
            isMaximized
              ? 'w-[min(92vw,520px)] h-[min(85vh,640px)]'
              : 'w-[min(92vw,380px)] sm:w-[380px] h-[480px] max-h-[80vh]'
          } bg-white dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-[width,height] duration-150`}
        >
          {/* Draggable Header */}
          <div
            data-testid="assistant-drag-handle"
            onPointerDown={startDrag}
            className={`touch-none px-4 py-3 bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#4F46E5] text-white flex items-center justify-between ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#06B6D4] shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight truncate">Campus AI Assistant</p>
                <p className="text-[11px] text-slate-300 truncate">Role-scoped intelligent helper</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetPosition}
                title="Reset Position"
                aria-label="Reset Position"
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setMessages([
                    {
                      sender: 'assistant',
                      text: 'Chat cleared. How can I help you today?',
                    },
                  ])
                }
                title="Clear chat"
                aria-label="Clear chat"
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized((m) => !m)}
                title={isMaximized ? 'Restore size' : 'Maximize'}
                aria-label={isMaximized ? 'Restore size' : 'Maximize'}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Minimize"
                aria-label="Minimize"
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMaximized(false);
                  setIsOpen(false);
                }}
                title="Close"
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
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
                type="button"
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
              aria-label="Send message"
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
