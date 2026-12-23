import { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { ToastContainer } from './components/ui/Toast';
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

function ProtectedRoute({ children }: { children: ReactNode }) {
  const token = useAuthStore((s) => s.accessToken);
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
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
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected Portal Routes */}
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/academics" element={<ProtectedRoute><AcademicsPage /></ProtectedRoute>} />
          <Route path="/students" element={<ProtectedRoute><StudentsPage /></ProtectedRoute>} />
          <Route path="/students/:id" element={<ProtectedRoute><StudentDetailPage /></ProtectedRoute>} />
          <Route path="/faculty" element={<ProtectedRoute><FacultyPage /></ProtectedRoute>} />
          <Route path="/timetable" element={<ProtectedRoute><TimetablePage /></ProtectedRoute>} />
          <Route path="/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
          <Route path="/qr-scan" element={<ProtectedRoute><QrScanPage /></ProtectedRoute>} />
          <Route path="/late-entries" element={<ProtectedRoute><LateEntriesPage /></ProtectedRoute>} />
          <Route path="/leaves" element={<ProtectedRoute><LeavesPage /></ProtectedRoute>} />
          <Route path="/gate-passes" element={<ProtectedRoute><GatePassesPage /></ProtectedRoute>} />
          <Route path="/counselling" element={<ProtectedRoute><CounsellingPage /></ProtectedRoute>} />
          <Route path="/ai-insights" element={<ProtectedRoute><AiInsightsPage /></ProtectedRoute>} />
          <Route path="/communication" element={<ProtectedRoute><CommunicationPage /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          <Route path="/audit-logs" element={<ProtectedRoute><AuditLogsPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/users-roles" element={<ProtectedRoute><UsersRolesPage /></ProtectedRoute>} />
          <Route path="/parents" element={<ProtectedRoute><ParentsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
