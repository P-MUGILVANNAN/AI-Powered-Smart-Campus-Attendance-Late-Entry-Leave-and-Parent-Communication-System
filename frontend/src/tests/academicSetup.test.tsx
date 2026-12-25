import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AcademicsPage } from '../pages/modules/AcademicsPage';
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
      id: 'super-1',
      email: 'superadmin@campussync.example',
      fullName: 'Super Admin',
      role: 'SUPER_ADMIN',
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

function renderAcademics() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AcademicsPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Academic Setup — All 12 Modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.post).mockResolvedValue({ data: { data: { _id: 'new-id' } } });
    vi.mocked(api.put).mockResolvedValue({ data: { data: { _id: 'rec-1' } } });
    vi.mocked(api.delete).mockResolvedValue({ data: { data: null } });

    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/notifications')) return { data: { data: { items: [], unreadCount: 0 } } };
      if (url.startsWith('/institutions')) {
        return {
          data: {
            data: [
              {
                _id: 'inst-1',
                name: 'CampusSync Tech',
                code: 'CST',
                email: 'info@cst.edu',
                phone: '+91 9876543210',
                address: '100 College Rd',
                city: 'Chennai',
                state: 'Tamil Nadu',
                country: 'India',
                pincode: '600001',
                status: 'active',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/campuses')) {
        return { data: { data: [{ _id: 'cam-1', institutionId: 'inst-1', name: 'Main Campus', code: 'MAIN', address: '100 Rd', city: 'Chennai', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/departments')) {
        return { data: { data: [{ _id: 'dept-1', institutionId: 'inst-1', name: 'Computer Science', code: 'CSE', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/programmes')) {
        return { data: { data: [{ _id: 'prog-1', institutionId: 'inst-1', departmentId: 'dept-1', name: 'B.Tech CSE', code: 'BTCSE', durationYears: 4, totalSemesters: 8, status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/academic-years')) {
        return { data: { data: [{ _id: 'year-1', institutionId: 'inst-1', name: '2026-2027', startDate: '2026-07-01', endDate: '2027-05-31', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/batches')) {
        return { data: { data: [{ _id: 'bat-1', institutionId: 'inst-1', programmeId: 'prog-1', name: '2026-2030', startYear: 2026, endYear: 2030, status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/semesters')) {
        return { data: { data: [{ _id: 'sem-1', institutionId: 'inst-1', academicYearId: 'year-1', name: 'Semester 1', number: 1, startDate: '2026-07-01', endDate: '2026-12-15', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/sections')) {
        return { data: { data: [{ _id: 'sec-1', institutionId: 'inst-1', departmentId: 'dept-1', programmeId: 'prog-1', semesterId: 'sem-1', name: 'A', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/subjects')) {
        return { data: { data: [{ _id: 'sub-1', institutionId: 'inst-1', departmentId: 'dept-1', programmeId: 'prog-1', semesterNumber: 1, name: 'Algorithms', code: 'CS101', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/classrooms')) {
        return { data: { data: [{ _id: 'cls-1', institutionId: 'inst-1', name: 'Room 101', code: 'R101', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/periods')) {
        return { data: { data: [{ _id: 'per-1', institutionId: 'inst-1', periodNumber: 1, name: 'Period 1', startTime: '09:00', endTime: '09:50', status: 'active' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      if (url.startsWith('/holidays')) {
        return { data: { data: [{ _id: 'hol-1', institutionId: 'inst-1', name: 'Republic Day', date: '2026-01-26', holidayType: 'PUBLIC' }], pagination: { page: 1, totalPages: 1, total: 1 } } };
      }
      return { data: { data: [], pagination: { page: 1, totalPages: 1, total: 0 } } };
    });
  });

  it('validates and creates an Institution with all required fields (email, phone, address, city, state)', async () => {
    renderAcademics();

    fireEvent.click(screen.getByRole('button', { name: /^Institutions$/i }));
    await waitFor(() => expect(screen.getByText('CampusSync Tech')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Add Institution/i }));

    // Empty submit -> shows inline errors for required fields and does not call API
    fireEvent.click(screen.getByRole('button', { name: /Save Institution/i }));
    expect(screen.getByText(/^Valid email address is required\.$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Valid phone number is required\.$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Address is required\.$/i)).toBeInTheDocument();
    expect(screen.getByText(/^City is required\.$/i)).toBeInTheDocument();
    expect(screen.getByText(/^State is required\.$/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();

    // Fill valid Institution fields
    fireEvent.change(screen.getByPlaceholderText('Enter institution name'), { target: { value: 'Apex Engineering' } });
    fireEvent.change(screen.getByPlaceholderText('e.g. CS01'), { target: { value: 'APEX' } });
    fireEvent.change(screen.getByPlaceholderText('admin@institution.edu'), { target: { value: 'admin@apex.edu' } });
    fireEvent.change(screen.getByPlaceholderText('+91 9876543210'), { target: { value: '+91 9876500111' } });
    fireEvent.change(screen.getByPlaceholderText('Street address'), { target: { value: '42 Tech Park' } });
    fireEvent.change(screen.getByPlaceholderText('City'), { target: { value: 'Bengaluru' } });
    fireEvent.change(screen.getByPlaceholderText('State'), { target: { value: 'Karnataka' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Institution/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/institutions',
        expect.objectContaining({
          name: 'Apex Engineering',
          code: 'APEX',
          email: 'admin@apex.edu',
          phone: '+91 9876500111',
          address: '42 Tech Park',
          city: 'Bengaluru',
          state: 'Karnataka',
        })
      );
    });
  });

  it('supports View, Edit, and Delete across all 12 Academic Setup tabs', async () => {
    renderAcademics();

    const tabCases = [
      { tab: 'Institutions', rowText: 'CampusSync Tech' },
      { tab: 'Campuses', rowText: 'Main Campus' },
      { tab: 'Departments', rowText: 'Computer Science' },
      { tab: 'Programmes', rowText: 'B.Tech CSE' },
      { tab: 'Academic Years', rowText: '2026-2027' },
      { tab: 'Batches', rowText: '2026-2030' },
      { tab: 'Semesters', rowText: 'Semester 1' },
      { tab: 'Sections', rowText: 'A' },
      { tab: 'Subjects', rowText: 'Algorithms' },
      { tab: 'Classrooms', rowText: 'Room 101' },
      { tab: 'Periods', rowText: 'Period 1' },
      { tab: 'Holidays', rowText: 'Republic Day' },
    ];

    for (const tc of tabCases) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${tc.tab}$`, 'i') }));
      await waitFor(() => expect(screen.getByText(tc.rowText)).toBeInTheDocument());

      // View button opens details modal
      fireEvent.click(screen.getByRole('button', { name: /View Details/i }));
      expect(screen.getByRole('button', { name: /^Close$/i })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^Close$/i }));

      // Edit button opens pre-filled edit modal
      fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
      expect(screen.getByRole('button', { name: /^Cancel$/i })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));

      // Delete button opens ConfirmDialog
      fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
      expect(screen.getByRole('button', { name: /^Cancel$/i })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^Cancel$/i }));
    }
  }, 15000);
});
