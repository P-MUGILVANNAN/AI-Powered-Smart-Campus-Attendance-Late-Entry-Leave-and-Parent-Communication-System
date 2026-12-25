import { ReactNode, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { ToastContainer } from './components/ui/Toast';
import { DashboardShell } from './components/layout/DashboardLayout';
import { HomePage } from './pages/public/HomePage';
import {
  AboutPage,
  ContactPage,
  FeaturesPage,
  HowItWorksPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/public/StaticPages';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/ForgotResetPasswordPages';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AcademicsPage } from './pages/modules/AcademicsPage';
import { StudentsPage } from './pages/modules/StudentsPage';
import { StudentDetailPage } from './pages/modules/StudentDetailPage';
import { FacultyPage } from './pages/modules/FacultyPage';
import { TimetablePage } from './pages/modules/TimetablePage';
import { AttendancePage } from './pages/modules/AttendancePage';
import { QrScanPage } from './pages/modules/QrScanPage';
import { LateEntriesPage } from './pages/modules/LateEntriesPage';
import { LeavesPage } from './pages/modules/LeavesPage';
import { GatePassesPage } from './pages/modules/GatePassesPage';
import { CounsellingPage } from './pages/modules/CounsellingPage';
import { AiInsightsPage } from './pages/modules/AiInsightsPage';
import { CommunicationPage } from './pages/modules/CommunicationPage';
import { ReportsPage } from './pages/modules/ReportsPage';
import { SettingsPage } from './pages/modules/SettingsPage';
import { AuditLogsPage } from './pages/modules/AuditLogsPage';
import { ProfilePage } from './pages/modules/ProfilePage';
import { UsersRolesPage } from './pages/modules/UsersRolesPage';
import { ParentsPage } from './pages/modules/ParentsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [pathname]);
  return null;
}

import { RoleName } from './types';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleRoute({ roles, children }: { roles: RoleName[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const userRoles = new Set<RoleName>(user ? [user.role, ...(user.additionalRoles || [])] : []);
  if (!roles.some((r) => userRoles.has(r))) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <ToastContainer />
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />

          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected Portal Routes (persistent DashboardShell preserves sidebar scroll) */}
          <Route element={<ProtectedRoute><DashboardShell /></ProtectedRoute>}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/academics" element={<AcademicsPage />} />
            <Route path="/students" element={<StudentsPage />} />
            <Route path="/students/:id" element={<StudentDetailPage />} />
            <Route path="/faculty" element={<FacultyPage />} />
            <Route path="/timetable" element={<TimetablePage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/qr-scan" element={<QrScanPage />} />
            <Route path="/late-entries" element={<LateEntriesPage />} />
            <Route path="/leaves" element={<LeavesPage />} />
            <Route path="/gate-passes" element={<GatePassesPage />} />
            <Route path="/counselling" element={<CounsellingPage />} />
            <Route path="/ai-insights" element={<AiInsightsPage />} />
            <Route path="/communication" element={<CommunicationPage />} />
            <Route
              path="/reports"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR']}>
                  <ReportsPage />
                </RoleRoute>
              }
            />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/users-roles" element={<UsersRolesPage />} />
            <Route path="/parents" element={<ParentsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
