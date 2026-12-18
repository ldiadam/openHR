import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { CompanyProvider, useCompany } from './context/CompanyContext';
import { ToggleableModuleId } from '../../shared/modules';
import { Layout } from './components/Layout';
import { InstallPwaPrompt } from './components/InstallPwaPrompt';
import { LoadingScreen } from './components/LoadingScreen';
import { Toaster } from '@/components/ui/sonner';
import { ConfirmDialogHost } from '@/components/ui/confirm-dialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { installGlobalErrorHandlers } from './utils/errorReporter';
import { Login } from './pages/Login';
import { ResetPassword } from './pages/ResetPassword';

import { EmployeeHome } from './pages/EmployeeHome';
import { EmployeeAttendance } from './pages/EmployeeAttendance';
import { EmployeeCalendar } from './pages/EmployeeCalendar';
import { EmployeeRequests } from './pages/EmployeeRequests';
import { EmployeePayslips } from './pages/EmployeePayslips';
import { EmployeeProfile } from './pages/EmployeeProfile';
const HRDashboard = React.lazy(() => import('./pages/HRDashboard').then((m) => ({ default: m.HRDashboard })));
const HREmployees = React.lazy(() => import('./pages/HREmployees').then((m) => ({ default: m.HREmployees })));
const HREmployeeAdd = React.lazy(() => import('./pages/HREmployeeAdd').then((m) => ({ default: m.HREmployeeAdd })));
const HREmployeeEdit = React.lazy(() => import('./pages/HREmployeeEdit').then((m) => ({ default: m.HREmployeeEdit })));
const HREmployeeDetail = React.lazy(() => import('./pages/HREmployeeDetail').then((m) => ({ default: m.HREmployeeDetail })));
const HRAttendance = React.lazy(() => import('./pages/HRAttendance').then((m) => ({ default: m.HRAttendance })));
const HRLeave = React.lazy(() => import('./pages/HRLeave').then((m) => ({ default: m.HRLeave })));
const LeaveApplicationForm = React.lazy(() => import('./pages/LeaveApplicationForm').then((m) => ({ default: m.LeaveApplicationForm })));
const HRShifts = React.lazy(() => import('./pages/HRShifts').then((m) => ({ default: m.HRShifts })));
const HRPayroll = React.lazy(() => import('./pages/HRPayroll').then((m) => ({ default: m.HRPayroll })));
const HRKasbon = React.lazy(() => import('./pages/HRKasbon').then((m) => ({ default: m.HRKasbon })));
const HRPettyCash = React.lazy(() => import('./pages/HRPettyCash').then((m) => ({ default: m.HRPettyCash })));
const PurchaseRequestsPage = React.lazy(() => import('./pages/PurchaseRequestsPage').then((m) => ({ default: m.PurchaseRequestsPage })));
const OfficeExpensesPage = React.lazy(() => import('./pages/OfficeExpensesPage').then((m) => ({ default: m.OfficeExpensesPage })));
const TasksPage = React.lazy(() => import('./pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const AnnouncementsPage = React.lazy(() => import('./pages/AnnouncementsPage').then((m) => ({ default: m.AnnouncementsPage })));
const AssetsPage = React.lazy(() => import('./pages/AssetsPage').then((m) => ({ default: m.AssetsPage })));
const OffboardingPage = React.lazy(() => import('./pages/OffboardingPage').then((m) => ({ default: m.OffboardingPage })));
const PerformancePage = React.lazy(() => import('./pages/PerformancePage').then((m) => ({ default: m.PerformancePage })));
const RecruitmentPage = React.lazy(() => import('./pages/RecruitmentPage').then((m) => ({ default: m.RecruitmentPage })));
const PublicCareersPage = React.lazy(() => import('./pages/PublicCareersPage').then((m) => ({ default: m.PublicCareersPage })));
const HRDocuments = React.lazy(() => import('./pages/HRDocuments').then((m) => ({ default: m.HRDocuments })));
const SigningComplete = React.lazy(() => import('./pages/SigningComplete').then((m) => ({ default: m.SigningComplete })));
const PublicPettyCashVerify = React.lazy(() => import('./pages/PublicPettyCashVerify').then((m) => ({ default: m.PublicPettyCashVerify })));
const PublicIdVerify = React.lazy(() => import('./pages/PublicIdVerify').then((m) => ({ default: m.PublicIdVerify })));
const PublicOnboardingPage = React.lazy(() => import('./pages/PublicOnboardingPage').then((m) => ({ default: m.PublicOnboardingPage })));
const PublicSignPage = React.lazy(() => import('./pages/PublicSignPage').then((m) => ({ default: m.PublicSignPage })));
const SetupWizardPage = React.lazy(() => import('./pages/SetupWizardPage').then((m) => ({ default: m.SetupWizardPage })));
const HRReports = React.lazy(() => import('./pages/HRReports').then((m) => ({ default: m.HRReports })));
const HRSettings = React.lazy(() => import('./pages/HRSettings').then((m) => ({ default: m.HRSettings })));
const LevelBuilder = React.lazy(() => import('./pages/LevelBuilder').then((m) => ({ default: m.LevelBuilder })));
const DirectoryPage = React.lazy(() => import('./pages/DirectoryPage').then((m) => ({ default: m.DirectoryPage })));
const DisciplinaryPage = React.lazy(() => import('./pages/DisciplinaryPage').then((m) => ({ default: m.DisciplinaryPage })));
const TrainingPage = React.lazy(() => import('./pages/TrainingPage').then((m) => ({ default: m.TrainingPage })));
const BenefitsPage = React.lazy(() => import('./pages/BenefitsPage').then((m) => ({ default: m.BenefitsPage })));
const FeedPage = React.lazy(() => import('./pages/FeedPage').then((m) => ({ default: m.FeedPage })));
const SurveysPage = React.lazy(() => import('./pages/SurveysPage').then((m) => ({ default: m.SurveysPage })));
const HelpdeskPage = React.lazy(() => import('./pages/HelpdeskPage').then((m) => ({ default: m.HelpdeskPage })));
const TimesheetsPage = React.lazy(() => import('./pages/TimesheetsPage').then((m) => ({ default: m.TimesheetsPage })));
const TravelPage = React.lazy(() => import('./pages/TravelPage').then((m) => ({ default: m.TravelPage })));
const PrivacyPolicyPage = React.lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = React.lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const DataDeletionPage = React.lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.DataDeletionPage })));

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  allowedRoles?: string[];
  allowSelfService?: boolean;
  requiredModule?: ToggleableModuleId;
}> = ({ children, allowedRoles, allowSelfService = true, requiredModule }) => {
  const { user, loading } = useAuth();
  const { isModuleEnabled } = useCompany();

  if (loading) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // ESS pages are one switchable area; fall back to the HR dashboard when the
  // account has no employee record linked to it.
  if (allowSelfService && !user.employeeId) {
    return <Navigate to={user.role === 'employee' ? '/login' : '/'} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'employee' ? '/app' : '/'} replace />;
  }

  if (requiredModule && !isModuleEnabled(requiredModule)) {
    return <Navigate to={user.role === 'employee' ? '/app' : '/'} replace />;
  }

  return <Layout>{children}</Layout>;
};

const RootRedirect: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'employee') return <Navigate to="/app" replace />;
  return <HRDashboard />;
};

export const App: React.FC = () => {
  React.useEffect(() => {
    installGlobalErrorHandlers();
  }, []);

  return (
    <ErrorBoundary>
    <LanguageProvider>
      <CompanyProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<LoadingScreen />}>
            <Routes>
          {/* Public Authentication */}
          <Route path="/setup" element={<SetupWizardPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/accept-invite" element={<ResetPassword />} />
          {/* Public: DocuSeal redirects signers here, and they are usually
              external parties with no openHR login. */}
          <Route path="/signing/complete" element={<SigningComplete />} />
          {/* Public: QR code verification & read-only view for Petty Cash PDF reports */}
          <Route path="/verify/petty-cash/:id" element={<PublicPettyCashVerify />} />
          <Route path="/verify/id-card/:id" element={<PublicIdVerify />} />
          <Route path="/card/:id" element={<PublicIdVerify />} />
          {/* Public: External Careers & Job Application Portal */}
          <Route path="/careers" element={<PublicCareersPage />} />
        {/* Public: New-hire data form (unique link) */}
        <Route path="/onboarding/:token" element={<PublicOnboardingPage />} />
        {/* Public: Simple e-sign page (onboarding offer letters / contracts) */}
        <Route path="/sign/:token" element={<PublicSignPage />} />
          {/* Public: Static Legal Pages */}
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/data-deletion" element={<DataDeletionPage />} />

          {/* Root redirect */}
          <Route
            path="/"
            element={
              <ProtectedRoute allowSelfService={false}>
                <RootRedirect />
              </ProtectedRoute>
            }
          />

          {/* Employee Self-Service Mobile Routes */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <EmployeeHome />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/attendance"
            element={
              <ProtectedRoute>
                <EmployeeAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/calendar"
            element={
              <ProtectedRoute>
                <EmployeeCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/requests"
            element={
              <ProtectedRoute>
                <EmployeeRequests />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/payslips"
            element={
              <ProtectedRoute>
                <EmployeePayslips />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/profile"
            element={
              <ProtectedRoute>
                <EmployeeProfile />
              </ProtectedRoute>
            }
          />

          {/* HR & Management Desktop Routes */}
          <Route
            path="/employees"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']}>
                <HREmployees />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/add"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin']}>
                <HREmployeeAdd />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/:id/edit"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin']}>
                <HREmployeeEdit />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees/:id"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']}>
                <HREmployeeDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attendance"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="attendance">
                <HRAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leave"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="leave">
                <HRLeave />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leave-applications"
            element={<Navigate to="/leave" replace />}
          />
          <Route
            path="/app/leave-application"
            element={<Navigate to="/app/requests?type=leave" replace />}
          />
          <Route
            path="/shifts"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="shifts">
                <HRShifts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payroll"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance']} requiredModule="payroll">
                <HRPayroll />
              </ProtectedRoute>
            }
          />
          <Route
            path="/kasbon"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="claims">
                <HRKasbon />
              </ProtectedRoute>
            }
          />
          <Route
            path="/petty-cash"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="petty_cash">
                <HRPettyCash />
              </ProtectedRoute>
            }
          />
          <Route
            path="/purchase-requests"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="purchase_requests">
                <PurchaseRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/office-expenses"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="office_expenses">
                <OfficeExpensesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="tasks">
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tasks/:taskId"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="tasks">
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/tasks"
            element={
              <ProtectedRoute requiredModule="tasks">
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/tasks/:taskId"
            element={
              <ProtectedRoute requiredModule="tasks">
                <TasksPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/announcements"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="announcements">
                <AnnouncementsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/announcements"
            element={
              <ProtectedRoute requiredModule="announcements">
                <AnnouncementsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/assets"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="assets">
                <AssetsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/assets"
            element={
              <ProtectedRoute requiredModule="assets">
                <AssetsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/offboarding"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="offboarding">
                <OffboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/performance"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="performance">
                <PerformancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/performance"
            element={
              <ProtectedRoute requiredModule="performance">
                <PerformancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recruitment"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="recruitment">
                <RecruitmentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/directory"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="directory">
                <DirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/directory"
            element={
              <ProtectedRoute requiredModule="directory">
                <DirectoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/disciplinary"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="disciplinary">
                <DisciplinaryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/disciplinary"
            element={
              <ProtectedRoute requiredModule="disciplinary">
                <DisciplinaryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/training"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager']} requiredModule="training">
                <TrainingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/training"
            element={
              <ProtectedRoute requiredModule="training">
                <TrainingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/benefits"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="benefits">
                <BenefitsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/benefits"
            element={
              <ProtectedRoute requiredModule="benefits">
                <BenefitsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/feed"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="feed">
                <FeedPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/feed"
            element={
              <ProtectedRoute requiredModule="feed">
                <FeedPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/surveys"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="surveys">
                <SurveysPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/surveys"
            element={
              <ProtectedRoute requiredModule="surveys">
                <SurveysPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/helpdesk"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="helpdesk">
                <HelpdeskPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/helpdesk"
            element={
              <ProtectedRoute requiredModule="helpdesk">
                <HelpdeskPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/timesheets"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="timesheets">
                <TimesheetsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/timesheets"
            element={
              <ProtectedRoute requiredModule="timesheets">
                <TimesheetsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/travel"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'manager', 'finance']} requiredModule="travel">
                <TravelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/app/travel"
            element={
              <ProtectedRoute requiredModule="travel">
                <TravelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="reports">
                <HRReports />
              </ProtectedRoute>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin', 'finance', 'manager']} requiredModule="signing">
                <HRDocuments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin']}>
                <HRSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/levels"
            element={
              <ProtectedRoute allowSelfService={false} allowedRoles={['owner_admin']}>
                <LevelBuilder />
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
    <InstallPwaPrompt />
    <Toaster richColors position="top-right" />
    <ConfirmDialogHost />
    </CompanyProvider>
  </LanguageProvider>
  </ErrorBoundary>
  );
};
