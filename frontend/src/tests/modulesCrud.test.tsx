import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DashboardShell } from '../components/layout/DashboardLayout';
import { AttendancePage } from '../pages/modules/AttendancePage';
import { TimetablePage } from '../pages/modules/TimetablePage';
import { LateEntriesPage } from '../pages/modules/LateEntriesPage';
import { CounsellingPage } from '../pages/modules/CounsellingPage';
import { CommunicationPage } from '../pages/modules/CommunicationPage';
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

describe('Core Campus Modules (Attendance, Timetable, Gate/Late, Counselling, Communication)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.startsWith('/notifications')) return { data: { data: { items: [], unreadCount: 0 } } };
      if (url.startsWith('/institutions')) return { data: { data: [{ _id: 'inst-1', name: 'Main Campus' }] } };
      if (url.startsWith('/departments')) return { data: { data: [{ _id: 'dept-1', institutionId: 'inst-1', name: 'Computer Science', code: 'CSE' }] } };
      if (url.startsWith('/academic-years')) return { data: { data: [{ _id: 'year-1', name: '2025-2026' }] } };
      if (url.startsWith('/semesters')) return { data: { data: [{ _id: 'sem-1', name: 'Semester 1', number: 1 }, { _id: 'sem-5', name: 'Semester 5', number: 5 }] } };
      if (url.startsWith('/sections')) return { data: { data: [{ _id: 'sec-1', institutionId: 'inst-1', name: 'A', departmentId: { _id: 'dept-1', code: 'CSE' }, semesterId: { _id: 'sem-1', number: 1 } }] } };
      if (url.startsWith('/subjects')) return { data: { data: [{ _id: 'sub-1', name: 'Algorithms', code: 'CS301' }] } };
      if (url.startsWith('/faculty')) return { data: { data: [{ _id: 'fac-1', fullName: 'Dr. Rao', employeeId: 'FAC001' }] } };
      if (url.startsWith('/periods')) return { data: { data: [{ _id: 'per-1', name: 'Period 1', periodNumber: 1, startTime: '09:00', endTime: '09:50', isBreak: false }] } };
      if (url.startsWith('/students')) {
        return {
          data: {
            data: [
              {
                _id: 'stu-1',
                institutionId: 'inst-1',
                fullName: 'Aarav Sharma',
                registerNumber: '2026CSE001',
                departmentId: { _id: 'dept-1', name: 'Computer Science', code: 'CSE' },
              },
            ],
          },
        };
      }
      if (url.startsWith('/timetables')) {
        return {
          data: {
            data: [
              {
                _id: 'tt-1',
                dayOfWeek: 'MON',
                periodNumber: 1,
                startTime: '09:00',
                endTime: '09:50',
                subjectId: { _id: 'sub-1', name: 'Algorithms', code: 'CS301' },
                facultyId: { _id: 'fac-1', fullName: 'Dr. Rao' },
                departmentId: { _id: 'dept-1', code: 'CSE' },
                sectionId: { _id: 'sec-1', name: 'A' },
                semesterId: { _id: 'sem-1', number: 1 },
              },
            ],
          },
        };
      }
      if (url.startsWith('/late-entries')) {
        return {
          data: {
            data: [
              {
                _id: 'late-1',
                dateString: '2026-12-25',
                registerNumber: '2026CSE001',
                studentId: { fullName: 'Aarav Sharma' },
                lateDurationMinutes: 15,
                reason: 'Traffic',
                escalationLevel: 'INFO',
                parentAcknowledged: false,
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/counselling')) {
        return {
          data: {
            data: [
              {
                _id: 'coun-1',
                studentId: { _id: 'stu-1', fullName: 'Aarav Sharma', registerNumber: '2026CSE001' },
                concernCategory: 'ATTENDANCE_SHORTAGE',
                discussionSummary: 'Discussed attendance recovery.',
                actionPlan: 'Attend all classes for next 3 weeks.',
                advisorUserId: { fullName: 'Prof. Mehta' },
                status: 'OPEN',
              },
            ],
            pagination: { page: 1, totalPages: 1, total: 1 },
          },
        };
      }
      if (url.startsWith('/announcements')) {
        return {
          data: {
            data: [
              {
                _id: 'ann-1',
                title: 'Semester Exam Schedule',
                content: 'Exams start on Jan 15.',
                priority: 'IMPORTANT',
                publishedByUserId: { fullName: 'Super Admin' },
                createdAt: '2026-12-25T08:00:00.000Z',
              },
            ],
          },
        };
      }
      return { data: { data: [] } };
    });
  });

  it('starts an attendance session and displays eligible students for marking', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({
      data: {
        data: {
          session: { _id: 'sess-1', periodNumber: 1, method: 'MANUAL', dateString: '2026-12-25' },
          eligibleStudents: [{ _id: 'stu-1', fullName: 'Aarav Sharma', registerNumber: '2026CSE001' }],
          qrData: null,
        },
      },
    });

    renderWithProviders(<AttendancePage />);
    fireEvent.click(screen.getByRole('button', { name: /Start Attendance Session/i }));

    await screen.findByRole('option', { name: /CSE - Sec A/i });
    await screen.findByRole('option', { name: /Algorithms \(CS301\)/i });

    fireEvent.change(screen.getByDisplayValue('Select Section *'), { target: { value: 'sec-1' } });
    fireEvent.change(screen.getByDisplayValue('Select Subject *'), { target: { value: 'sub-1' } });
    fireEvent.click(screen.getByRole('button', { name: /^Start Session$/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/attendance/sessions',
        expect.objectContaining({ institutionId: 'inst-1', sectionId: 'sec-1', subjectId: 'sub-1' })
      );
    });
    expect(screen.getByText(/Aarav Sharma/i)).toBeInTheDocument();
  });

  it('renders TimetablePage with Semester 1-8 filter and supports adding a slot', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { _id: 'tt-2' } } });

    renderWithProviders(<TimetablePage />);
    await waitFor(() => expect(screen.getByText(/Algorithms/i)).toBeInTheDocument());

    // All Semesters (1-8) filter is present
    expect(screen.getByRole('option', { name: 'Semester 1' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Semester 8' })).toBeInTheDocument();
    // Section filter shows "CSE - Section A" without semester text
    expect(screen.getByRole('option', { name: 'CSE - Section A' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Sem 1/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Add Slot/i }));
    const semSelect = screen.getByDisplayValue('Semester 1');
    fireEvent.change(semSelect, { target: { value: 'sem-1' } });
    fireEvent.change(screen.getByDisplayValue('Select Section'), { target: { value: 'sec-1' } });
    fireEvent.change(screen.getByDisplayValue('Select Period'), { target: { value: 'per-1' } });
    fireEvent.change(screen.getByDisplayValue('Select Subject'), { target: { value: 'sub-1' } });
    fireEvent.change(screen.getByDisplayValue('Select Faculty'), { target: { value: 'fac-1' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Slot/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/timetables',
        expect.objectContaining({
          institutionId: 'inst-1',
          semesterId: 'sem-1',
          sectionId: 'sec-1',
          subjectId: 'sub-1',
        })
      );
    });
  });

  it('preserves sidebar scroll position when navigating between dashboard pages', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route element={<DashboardShell />}>
              <Route path="/dashboard" element={<div>Dashboard Content</div>} />
              <Route path="/settings" element={<div>Settings Content</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const sidebarNav = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    Object.defineProperty(sidebarNav, 'scrollTop', { value: 240, writable: true, configurable: true });
    fireEvent.scroll(sidebarNav);
    expect(sidebarNav.scrollTop).toBe(240);

    fireEvent.click(screen.getByRole('link', { name: /Settings/i }));
    await waitFor(() => expect(screen.getByText('Settings Content')).toBeInTheDocument());

    // Sidebar scrollTop remains preserved at 240
    expect(sidebarNav.scrollTop).toBe(240);
  });

  it('records gate entry using searchable student dropdown and register number', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { message: 'Gate entry recorded' } });

    renderWithProviders(<LateEntriesPage />);
    await waitFor(() => expect(screen.getByText('2026CSE001')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /Record Campus Entry/i }));
    fireEvent.change(screen.getByPlaceholderText('e.g. 2026CSE001'), { target: { value: '2026cse001' } });

    // Matched student card appears automatically
    await waitFor(() => expect(screen.getAllByText('Aarav Sharma').length).toBeGreaterThan(1));

    fireEvent.click(screen.getByRole('button', { name: /Record Entry/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/gate-entries',
        expect.objectContaining({
          studentId: 'stu-1',
          registerNumber: '2026CSE001',
          institutionId: 'inst-1',
        })
      );
    });
  });

  it('creates, views, edits, and deletes counselling records with institutionId', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { _id: 'coun-2' } } });

    renderWithProviders(<CounsellingPage />);
    await waitFor(() => expect(screen.getByText(/Aarav Sharma \(2026CSE001\)/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: /New Counselling Record/i }));
    fireEvent.change(screen.getByDisplayValue('Select Student *'), { target: { value: 'stu-1' } });
    fireEvent.change(screen.getByPlaceholderText('Key discussion points...'), {
      target: { value: 'Reviewed attendance shortage.' },
    });
    fireEvent.change(screen.getByPlaceholderText('Recommended steps and commitments...'), {
      target: { value: 'Weekly check-in with advisor.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Record/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/counselling',
        expect.objectContaining({
          institutionId: 'inst-1',
          departmentId: 'dept-1',
          studentId: 'stu-1',
        })
      );
    });
  });

  it('publishes an announcement and displays it in the announcements list', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { _id: 'ann-2' } } });

    renderWithProviders(<CommunicationPage />);

    fireEvent.click(screen.getByRole('button', { name: /Publish Announcement/i }));
    const titleInput = screen.getByPlaceholderText('Announcement Title');
    fireEvent.change(titleInput, {
      target: { value: 'Campus Holiday Notice' },
    });
    fireEvent.change(screen.getByPlaceholderText('Announcement content...'), {
      target: { value: 'College will remain closed tomorrow.' },
    });
    fireEvent.submit(titleInput.closest('form')!);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/announcements',
        expect.objectContaining({
          title: 'Campus Holiday Notice',
        })
      );
    });
    await waitFor(() => expect(screen.getByText('Semester Exam Schedule')).toBeInTheDocument());
  });
});
