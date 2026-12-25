import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    post: vi.fn(),
  },
}));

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
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<div>Dashboard</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Authentication Pages & Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
  });

  it('supports Home -> Sign In -> Register -> Sign In -> Home and Register -> Home navigation', () => {
    renderAuthFlow('/');

    // Home -> Sign In
    fireEvent.click(screen.getByRole('link', { name: /Access Portal/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/login');

    // Sign In -> Register
    fireEvent.click(screen.getByRole('link', { name: /Create an Account/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/register');

    // Register -> Sign In
    fireEvent.click(screen.getByRole('link', { name: /Sign In/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/login');

    // Sign In -> Home
    fireEvent.click(screen.getByRole('link', { name: /Back to Home/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/');

    // Home -> Register -> Home
    fireEvent.click(screen.getByRole('link', { name: /Access Portal/i }));
    fireEvent.click(screen.getByRole('link', { name: /Create an Account/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/register');
    fireEvent.click(screen.getByRole('link', { name: /Back to Home/i }));
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/');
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

  it('prevents admin role selection and validates registration inputs client-side', () => {
    renderAuthFlow('/register');

    const roleSelect = screen.getByLabelText(/^Role$/i);
    const options = Array.from(roleSelect.querySelectorAll('option')).map((o) => o.value);
    expect(options).not.toContain('SUPER_ADMIN');
    expect(options).not.toContain('COLLEGE_ADMIN');

    // Weak password and mismatched confirmation
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Aarav Sharma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'aarav@college.edu' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+91 9876543210' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'weak' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password$/i), { target: { value: 'different' } });

    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    expect(screen.getByText(/Password must be at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('handles duplicate email error and successful registration redirect to Sign In', async () => {
    renderAuthFlow('/register');

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Aarav Sharma' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'aarav@college.edu' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+91 9876543210' } });
    fireEvent.change(screen.getByLabelText(/^Role$/i), { target: { value: 'STUDENT' } });
    fireEvent.change(screen.getByLabelText(/^Password$/i), { target: { value: 'StrongPass1' } });
    fireEvent.change(screen.getByLabelText(/^Confirm Password$/i), { target: { value: 'StrongPass1' } });

    // Duplicate email response
    vi.mocked(api.post).mockRejectedValueOnce({
      response: { data: { message: 'An account with this email address already exists' } },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An account with this email address already exists'
      );
    });
    expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/register');

    // Successful registration -> redirects to /login
    vi.mocked(api.post).mockResolvedValueOnce({
      data: { message: 'Registration successful. Please sign in.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Register$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('auth-current-path')).toHaveTextContent('/login');
    });
    expect(screen.getByRole('status')).toHaveTextContent('Registration successful. Please sign in.');
  });
});
