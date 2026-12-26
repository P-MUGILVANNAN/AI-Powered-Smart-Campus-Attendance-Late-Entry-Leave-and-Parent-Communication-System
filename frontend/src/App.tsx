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
import { ForgotPasswordPage, ResetPasswordPage } from './pages/auth/ForgotResetPasswordPages';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { AcademicsPage } from './pages/modules/AcademicsPage';
import { StudentsPage } from './pages/modules/StudentsPage';
import { StudentDetailPage } from './pages/modules/StudentDetailPage';
import { FacultyPage } from './pages/modules/FacultyPage';
import { TimetablePage } from './pages/modules/TimetablePage';
import { AttendancePage } from './pages/modules/AttendancePage';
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
import { SecurityPage } from './pages/modules/SecurityPage';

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

import { getDashboardPathForRole, RoleName } from './types';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RoleDashboardRedirect() {
  const user = useAuthStore((s) => s.user);
  return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
}

function RoleRoute({ roles, children }: { roles: RoleName[]; children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const userRoles = new Set<RoleName>(user ? [user.role, ...(user.additionalRoles || [])] : []);
  if (!roles.some((r) => userRoles.has(r))) {
    return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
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

          {/* Auth Routes (public registration disabled; admin creates all accounts) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<Navigate to="/login" replace />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected Portal Routes (persistent DashboardShell preserves sidebar scroll) */}
          <Route element={<ProtectedRoute><DashboardShell /></ProtectedRoute>}>
            <Route path="/dashboard" element={<RoleDashboardRedirect />} />
            <Route
              path="/admin/dashboard"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD']}>
                  <DashboardPage />
                </RoleRoute>
              }
            />
            <Route
              path="/student/dashboard"
              element={
                <RoleRoute roles={['STUDENT']}>
                  <DashboardPage />
                </RoleRoute>
              }
            />
            <Route
              path="/faculty/dashboard"
              element={
                <RoleRoute roles={['FACULTY', 'CLASS_ADVISOR']}>
                  <DashboardPage />
                </RoleRoute>
              }
            />
            <Route
              path="/security/dashboard"
              element={
                <RoleRoute roles={['SECURITY']}>
                  <DashboardPage />
                </RoleRoute>
              }
            />
            <Route
              path="/parent/dashboard"
              element={
                <RoleRoute roles={['PARENT']}>
                  <DashboardPage />
                </RoleRoute>
              }
            />
            <Route
              path="/academics"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN']}>
                  <AcademicsPage />
                </RoleRoute>
              }
            />
            <Route
              path="/students"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR']}>
                  <StudentsPage />
                </RoleRoute>
              }
            />
            <Route
              path="/students/:id"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'FACULTY', 'CLASS_ADVISOR', 'STUDENT', 'PARENT']}>
                  <StudentDetailPage />
                </RoleRoute>
              }
            />
            <Route
              path="/faculty"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD']}>
                  <FacultyPage />
                </RoleRoute>
              }
            />
            <Route
              path="/security"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN']}>
                  <SecurityPage />
                </RoleRoute>
              }
            />
            <Route path="/timetable" element={<TimetablePage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/late-entries" element={<LateEntriesPage />} />
            <Route path="/leaves" element={<LeavesPage />} />
            <Route path="/gate-passes" element={<GatePassesPage />} />
            <Route path="/counselling" element={<CounsellingPage />} />
            <Route
              path="/ai-insights"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR', 'STUDENT']}>
                  <AiInsightsPage />
                </RoleRoute>
              }
            />
            <Route path="/communication" element={<CommunicationPage />} />
            <Route
              path="/reports"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR']}>
                  <ReportsPage />
                </RoleRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN']}>
                  <SettingsPage />
                </RoleRoute>
              }
            />
            <Route path="/audit-logs" element={<AuditLogsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route
              path="/users-roles"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN']}>
                  <UsersRolesPage />
                </RoleRoute>
              }
            />
            <Route
              path="/parents"
              element={
                <RoleRoute roles={['SUPER_ADMIN', 'COLLEGE_ADMIN', 'HOD', 'CLASS_ADVISOR']}>
                  <ParentsPage />
                </RoleRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
