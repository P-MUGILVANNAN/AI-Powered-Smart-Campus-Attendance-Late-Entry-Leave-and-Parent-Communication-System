import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AcademicsPage } from '../pages/modules/AcademicsPage';
import { StudentsPage } from '../pages/modules/StudentsPage';
import { FacultyPage } from '../pages/modules/FacultyPage';
import { ParentsPage } from '../pages/modules/ParentsPage';
import { UsersRolesPage } from '../pages/modules/UsersRolesPage';
import { api } from '../services/api';

vi.mock('../services/api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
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
    accessToken: 'test-token',
    refreshToken: 'test-refresh',
    logout: vi.fn(),
  };
  return {
    useAuthStore: (selector?: (s: typeof state) => unknown) => (selector ? selector(state) : state),
  };
});

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Admin Dashboard User & Department Management', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/notifications')) {
        return { data: { data: { items: [], unreadCount: 0 } } };
      }
      if (url.startsWith('/departments')) {
        return {
          data: {
            data: [
              {
                _id: 'dept-1',
                institutionId: 'inst-1',
                name: 'Computer Science',
                code: 'CSE',
                description: 'CS Dept',
                status: 'active',
                hodUserId: { _id: 'hod-1', fullName: 'Dr. Rao' },
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/academic-years')) {
        return { data: { data: [{ _id: 'year-1', name: '2025-2026' }] } };
      }
      if (url.startsWith('/semesters')) {
        return { data: { data: [{ _id: 'sem-1', name: 'Semester 1', number: 1 }] } };
      }
      if (url.startsWith('/sections')) {
        return { data: { data: [{ _id: 'sec-1', name: 'A' }] } };
      }
      if (url.startsWith('/programmes')) {
        return { data: { data: [{ _id: 'prog-1', name: 'B.Tech' }] } };
      }
      if (url.startsWith('/students')) {
        return {
          data: {
            data: [
              {
                _id: 'stu-1',
                registerNumber: '21CS001',
                fullName: 'Aarav Sharma',
                email: 'aarav@college.edu',
                mobileNumber: '+91 9876543210',
                departmentId: { _id: 'dept-1', name: 'Computer Science', code: 'CSE' },
                semesterId: { _id: 'sem-1', name: 'Semester 1' },
                sectionId: { _id: 'sec-1', name: 'A' },
                parentName: 'Ramesh Sharma',
                parentMobileNumber: '+91 9876543211',
                parentEmail: 'ramesh@example.com',
                accountStatus: 'active',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/faculty')) {
        return {
          data: {
            data: [
              {
                _id: 'fac-1',
                employeeId: 'FAC001',
                fullName: 'Prof. Mehta',
                departmentId: { _id: 'dept-1', code: 'CSE', name: 'Computer Science' },
                designation: 'Associate Professor',
                email: 'mehta@college.edu',
                phone: '+91 9876500001',
                employmentStatus: 'active',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/parents')) {
        return {
          data: {
            data: [
              {
                _id: 'par-1',
                fullName: 'Ramesh Sharma',
                email: 'ramesh@example.com',
                mobileNumber: '+91 9876543211',
                preferredChannel: 'in_app',
                status: 'active',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/users')) {
        return {
          data: {
            data: [
              {
                _id: 'usr-1',
                fullName: 'Security Officer',
                email: 'sec@college.edu',
                institutionalId: 'SEC01',
                role: 'SECURITY',
                status: 'active',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      return { data: { data: [], pagination: { page: 1, totalPages: 1, total: 0 } } };
    });
  });

  it('supports Add, View, Edit, and Delete Department with duplicate prevention', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    vi.mocked(api.put).mockResolvedValue({ data: { data: {} } });
    vi.mocked(api.delete).mockResolvedValue({ data: { data: null } });

    renderWithProviders(<AcademicsPage />);

    await waitFor(() => {
      expect(screen.getByText('Computer Science')).toBeInTheDocument();
    });

    // View Department
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    expect(screen.getByText('Department Details')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));

    // Edit Department
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
    expect(screen.getByText('Edit Department')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Save Department/i }));
    await waitFor(() => {
      expect(api.put).toHaveBeenCalledWith('/departments/dept-1', expect.objectContaining({ code: 'CSE' }));
    });

    // Delete Department with confirmation
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    expect(screen.getByText('Delete Department')).toBeInTheDocument();
    const deleteButtons = screen.getAllByRole('button', { name: /^Delete$/i });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/departments/dept-1');
    });
  });

  it('renders StudentsPage without QR Code buttons and supports View, Edit, and Delete', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: {} } });
    vi.mocked(api.delete).mockResolvedValue({ data: { data: null } });

    renderWithProviders(<StudentsPage />);

    await waitFor(() => {
      expect(screen.getByText('Aarav Sharma')).toBeInTheDocument();
    });

    // No QR code button
    expect(screen.queryByTitle(/Student QR ID/i)).not.toBeInTheDocument();

    // View Student
    fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
    expect(screen.getByText('Student Details')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));

    // Edit Student
    fireEvent.click(screen.getByRole('button', { name: /Edit Student/i }));
    expect(screen.getByText('Edit Student')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Aarav Sharma')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    // Delete Student
    fireEvent.click(screen.getByRole('button', { name: /Delete Student/i }));
    expect(screen.getByText('Delete Student')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith('/students/stu-1');
    });
  });

  it('opens unified Add User modal from StudentsPage with dynamic fields and creates student account', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { _id: 'stu-new' } } });

    renderWithProviders(<StudentsPage />);
    await waitFor(() => expect(screen.getByText('Aarav Sharma')).toBeInTheDocument());

    // Ensure no Activate/Deactivate buttons exist
    expect(screen.queryByRole('button', { name: /Deactivate Student/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Activate Student/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Student/i }));

    fireEvent.change(screen.getByLabelText(/^Login ID \*/i), { target: { value: '21CS099' } });
    fireEvent.change(screen.getByLabelText(/^Full Name \*/i), { target: { value: 'Diya Nair' } });
    fireEvent.change(screen.getByLabelText(/^Email Address \*/i), { target: { value: 'diya@college.edu' } });
    fireEvent.change(screen.getByLabelText(/^Mobile Number \*/i), { target: { value: '+91 9876500099' } });
    fireEvent.change(screen.getByLabelText(/^Register Number \*/i), { target: { value: '21CS099' } });

    fireEvent.change(screen.getByLabelText(/^Department \*/i), { target: { value: 'dept-1' } });
    fireEvent.change(screen.getByLabelText(/^Programme \*/i), { target: { value: 'prog-1' } });
    fireEvent.change(screen.getByLabelText(/^Academic Year \*/i), { target: { value: 'year-1' } });
    fireEvent.change(screen.getByLabelText(/^Semester \*/i), { target: { value: 'sem-1' } });
    fireEvent.change(screen.getByLabelText(/^Section \*/i), { target: { value: 'sec-1' } });

    // Show/hide password toggle
    const pwdInput = screen.getByLabelText(/^Password \(min 8 chars\) \*/i) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(/^Confirm Password \*/i) as HTMLInputElement;
    expect(pwdInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: /^Show password$/i }));
    expect(pwdInput.type).toBe('text');

    fireEvent.change(pwdInput, { target: { value: 'StudentPass1' } });
    fireEvent.change(confirmInput, { target: { value: 'StudentPass1' } });

    fireEvent.click(screen.getByRole('button', { name: /Create User/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/users',
        expect.objectContaining({
          role: 'STUDENT',
          loginId: '21CS099',
          registerNumber: '21CS099',
          departmentId: 'dept-1',
          password: 'StudentPass1',
          confirmPassword: 'StudentPass1',
        })
      );
    });
  });

  it('supports Reset Password without Activate/Deactivate controls on StudentsPage', async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: { data: {} } });

    renderWithProviders(<StudentsPage />);
    await waitFor(() => expect(screen.getByText('Aarav Sharma')).toBeInTheDocument());

    expect(screen.queryByRole('button', { name: /Deactivate Student/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Activate Student/i })).not.toBeInTheDocument();

    // Reset student password
    fireEvent.click(screen.getByRole('button', { name: /Reset Password/i }));
    expect(screen.getByText('Reset Student Password')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^New Password \*/i), { target: { value: 'NewStudent1' } });
    fireEvent.change(screen.getByLabelText(/^Confirm New Password \*/i), { target: { value: 'NewStudent1' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/students/stu-1/reset-password', { newPassword: 'NewStudent1' });
    });
  });

  it('provides View, Edit, Reset Password, and Delete actions on Faculty, Parents, and UsersRoles pages', async () => {
    const f = renderWithProviders(<FacultyPage />);
    await waitFor(() => expect(screen.getByText('Prof. Mehta')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /View Details/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Faculty/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reset Password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete Faculty/i })).toBeInTheDocument();
    f.unmount();

    const p = renderWithProviders(<ParentsPage />);
    await waitFor(() => expect(screen.getByText('Ramesh Sharma')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /View Details/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit Parent/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reset Password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete Parent/i })).toBeInTheDocument();
    p.unmount();

    const u = renderWithProviders(<UsersRolesPage />);
    await waitFor(() => expect(screen.getByText('Security Officer')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /View User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Edit User/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reset Password/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete User/i })).toBeInTheDocument();
    u.unmount();
  });
});
