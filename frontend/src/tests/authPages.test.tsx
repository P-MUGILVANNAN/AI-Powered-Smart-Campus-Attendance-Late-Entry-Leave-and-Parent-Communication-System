import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn(),
  },
}));

vi.mock('../store/authStore', () => {
  const state = {
    user: null,
    accessToken: null,
    refreshToken: null,
    setAuth: vi.fn(),
    setTokens: vi.fn(),
    logout: vi.fn(),
  };
  return {
    useAuthStore: (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state),
  };
});

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="auth-current-path">{location.pathname}</div>;
}

function renderAuthFlow(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationDisplay />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />
        <Route path="/student/dashboard" element={<div>Student Dashboard</div>} />
        <Route path="/faculty/dashboard" element={<div>Faculty Dashboard</div>} />
        <Route path="/security/dashboard" element={<div>Security Dashboard</div>} />
        <Route path="/parent/dashboard" element={<div>Parent Dashboard</div>} />
        <Route path="/admin/dashboard" element={<div>Admin Dashboard</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Authentication Pages & Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('supports Home -> Sign In -> Home navigation and disables public registration', () => {
    renderAuthFlow('/');

    // Home -> Sign In
    fireEvent.click(screen.getByRole('link', { name: /Access Portal/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/login');
    expect(screen.queryByRole('link', { name: /Create an Account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Register/i })).not.toBeInTheDocument();

    // Sign In -> Home
    fireEvent.click(screen.getByRole('link', { name: /Back to Home/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/');

    // Visiting /register redirects to /login
    renderAuthFlow('/register');
    expect(screen.getAllByTestId('auth-current-path')[1]).toHaveTextContent('/login');
  });

  it('toggles password visibility on Sign In and handles incorrect password error', async () => {
    renderAuthFlow('/login');

    const passwordInput = screen.getByLabelText(/^Password$/i) as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: /Show password/i }));
    expect(passwordInput.type).toBe('text');

    fireEvent.change(screen.getByLabelText(/Email or Institutional ID/i), {
      target: { value: 'student@campussync.example' },
    });
    fireEvent.change(passwordInput, { target: { value: 'WrongPass1' } });

    vi.mocked(api.post).mockRejectedValueOnce({
      response: { data: { message: 'Invalid email/ID or password' } },
    });

    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email/ID or password');
    });
  });

  it.each([
    ['STUDENT', '/student/dashboard'],
    ['FACULTY', '/faculty/dashboard'],
    ['SECURITY', '/security/dashboard'],
    ['PARENT', '/parent/dashboard'],
    ['COLLEGE_ADMIN', '/admin/dashboard'],
  ])('redirects %s to %s after successful login', async (role, expectedPath) => {
    renderAuthFlow('/login');

    fireEvent.change(screen.getByLabelText(/Email or Institutional ID/i), {
      target: { value: `${role.toLowerCase()}@campussync.example` },
    });
    fireEvent.change(screen.getByLabelText(/^Password$/i), {
      target: { value: 'ValidPass1!' },
    });

    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        data: {
          accessToken: 'acc-1',
          refreshToken: 'ref-1',
          user: {
            id: 'u-1',
            fullName: 'Test User',
            email: `${role.toLowerCase()}@campussync.example`,
            role,
            additionalRoles: [],
            permissions: [],
          },
        },
      },
    });

    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-current-path')).toHaveTextContent(expectedPath);
    });
  });

  it('autofills both email and password when clicking a development demo user', () => {
    renderAuthFlow('/login');

    fireEvent.click(screen.getByRole('button', { name: /Super Admin/i }));

    expect(screen.getByLabelText(/Email or Institutional ID/i)).toHaveValue('superadmin@campussync.example');
    expect(screen.getByLabelText(/^Password$/i)).toHaveValue('Demo@2026!');
  });
});
