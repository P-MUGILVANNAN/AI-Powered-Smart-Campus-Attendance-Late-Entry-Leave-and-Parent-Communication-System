import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../pages/public/HomePage';
import { LoginPage } from '../pages/auth/LoginPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotResetPasswordPages';
import { StatusBadge } from '../components/ui/StatusBadge';
import { DataTable } from '../components/ui/DataTable';

describe('CampusSync AI Frontend Test Suite', () => {
  it('renders public HomePage with CampusSync AI branding and contact form', () => {
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );
    expect(screen.getAllByText(/CampusSync AI/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Intelligent Attendance, Gate Tracking/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Full Name \*/i)).toBeInTheDocument();
  });

  it('renders LoginPage with email and password inputs', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Sign in to your account/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/user@campussync.example/i)).toBeInTheDocument();
  });

  it('renders ForgotPasswordPage', () => {
    render(
      <MemoryRouter>
        <ForgotPasswordPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/Forgot Password/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Email address/i)).toBeInTheDocument();
  });

  it('renders StatusBadge and DataTable with pagination', () => {
    render(<StatusBadge status="APPROVED" />);
    expect(screen.getByText('APPROVED')).toBeInTheDocument();

    render(
      <DataTable
        data={[{ _id: '1', name: 'CSE' }]}
        columns={[{ key: 'name', header: 'Department' }]}
        page={1}
        totalPages={3}
        total={25}
        onPageChange={() => {}}
      />
    );
    expect(screen.getByText('CSE')).toBeInTheDocument();
    expect(screen.getByText(/Page 1 of 3/i)).toBeInTheDocument();
  });
});
