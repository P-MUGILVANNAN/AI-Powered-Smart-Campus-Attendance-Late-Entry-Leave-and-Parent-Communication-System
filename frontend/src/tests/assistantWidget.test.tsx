import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CampusAssistantWidget } from '../components/ai/CampusAssistantWidget';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn().mockResolvedValue({ data: { data: { answer: 'Test response' } } }),
  },
}));

vi.mock('../store/authStore', () => {
  const state = {
    user: {
      id: 'admin-1',
      email: 'admin@campussync.example',
      fullName: 'College Admin',
      role: 'COLLEGE_ADMIN',
      additionalRoles: [],
      permissions: [],
    },
  };
  return {
    useAuthStore: (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state),
  };
});

describe('CampusAssistantWidget Draggable Behavior', () => {
  let storage: Record<string, string> = {};

  beforeEach(() => {
    if (typeof window.PointerEvent === 'undefined') {
      (window as unknown as { PointerEvent: typeof MouseEvent }).PointerEvent = window.MouseEvent;
    }
    storage = {};
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: (k: string) => storage[k] ?? null,
        setItem: (k: string, v: string) => {
          storage[k] = v;
        },
        removeItem: (k: string) => {
          delete storage[k];
        },
      },
      configurable: true,
    });
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  });

  it('allows dragging the floating icon, clamps to viewport, persists in localStorage, and resets position', async () => {
    render(<CampusAssistantWidget />);

    const widget = screen.getByTestId('campus-assistant-widget');
    const toggleBtn = screen.getByRole('button', { name: /Open Campus AI Assistant/i });
    expect(toggleBtn).toHaveClass('cursor-grab');

    // Drag floating icon to (300, 200)
    fireEvent.pointerDown(toggleBtn, { clientX: 1200, clientY: 720, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 200 });
    expect(toggleBtn).toHaveClass('cursor-grabbing');
    fireEvent.pointerUp(window);

    expect(storage['campussync_assistant_pos']).toBeTruthy();
    const saved = JSON.parse(storage['campussync_assistant_pos']);
    expect(saved.x).toBeGreaterThanOrEqual(8);
    expect(saved.y).toBeGreaterThanOrEqual(8);

    // Clicking without dragging opens chat
    await new Promise((r) => setTimeout(r, 10));
    fireEvent.click(toggleBtn);
    expect(screen.getByText('Campus AI Assistant')).toBeInTheDocument();

    // Dragging via header moves the chat window
    const header = screen.getByTestId('assistant-drag-handle');
    expect(header).toHaveClass('cursor-grab');
    fireEvent.pointerDown(header, { clientX: 300, clientY: 200, button: 0, pointerType: 'mouse' });
    fireEvent.pointerMove(window, { clientX: 450, clientY: 260 });
    fireEvent.pointerUp(window);
    expect(widget.style.left).not.toBe('');

    // Typing in input does not trigger drag
    const input = screen.getByPlaceholderText('Ask a question...');
    fireEvent.change(input, { target: { value: 'Hello' } });
    expect(input).toHaveValue('Hello');

    // Maximize & Reset Position
    fireEvent.click(screen.getByRole('button', { name: /Maximize/i }));
    expect(screen.getByRole('button', { name: /Restore size/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Reset Position/i }));
    expect(storage['campussync_assistant_pos']).toBeUndefined();
    expect(widget.style.bottom).toBe('20px');
    expect(widget.style.right).toBe('20px');

    // Close works
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));
    expect(screen.getByRole('button', { name: /Open Campus AI Assistant/i })).toBeInTheDocument();
  });
});
