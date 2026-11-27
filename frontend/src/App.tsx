import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  GuestOnlyRoute,
  ProtectedRoute,
  RoleGuard,
} from '@/components/layout/RouteGuards';

const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('@/pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const GoogleCallbackPage = lazy(() =>
  import('@/pages/auth/GoogleCallbackPage').then((m) => ({
    default: m.GoogleCallbackPage,
  }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const ResetPasswordPage = lazy(() =>
  import('@/pages/auth/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const DashboardPage = lazy(() =>
  import('@/pages/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const UsersPage = lazy(() =>
  import('@/pages/users/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const DoctorsPage = lazy(() =>
  import('@/pages/doctors/DoctorsPage').then((m) => ({ default: m.DoctorsPage }))
);
const PatientsPage = lazy(() =>
  import('@/pages/patients/PatientsPage').then((m) => ({
    default: m.PatientsPage,
  }))
);
const PatientDetailPage = lazy(() =>
  import('@/pages/patients/PatientDetailPage').then((m) => ({
    default: m.PatientDetailPage,
  }))
);
const AppointmentsPage = lazy(() =>
  import('@/pages/appointments/AppointmentsPage').then((m) => ({
    default: m.AppointmentsPage,
  }))
);
const ConsultationPage = lazy(() =>
  import('@/pages/consultation/ConsultationPage').then((m) => ({
    default: m.ConsultationPage,
  }))
);
const MedicinesPage = lazy(() =>
  import('@/pages/medicines/MedicinesPage').then((m) => ({
    default: m.MedicinesPage,
  }))
);
const PrescriptionsPage = lazy(() =>
  import('@/pages/prescriptions/PrescriptionsPage').then((m) => ({
    default: m.PrescriptionsPage,
  }))
);
const BillingsPage = lazy(() =>
  import('@/pages/billings/BillingsPage').then((m) => ({
    default: m.BillingsPage,
  }))
);
const ReportsPage = lazy(() =>
  import('@/pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const IntegrationsPage = lazy(() =>
  import('@/pages/integrations/IntegrationsPage').then((m) => ({
    default: m.IntegrationsPage,
  }))
);
const QuickCheckInPage = lazy(() =>
  import('@/pages/frontdesk/QuickCheckInPage').then((m) => ({
    default: m.QuickCheckInPage,
  }))
);
const TriageWorkbenchPage = lazy(() =>
  import('@/pages/triage/TriageWorkbenchPage').then((m) => ({
    default: m.TriageWorkbenchPage,
  }))
);
const QueueDisplayPage = lazy(() =>
  import('@/pages/display/QueueDisplayPage').then((m) => ({
    default: m.QueueDisplayPage,
  }))
);
const PatientAppointmentsView = lazy(() =>
  import('@/pages/patient-portal/PatientPortalViews').then((m) => ({
    default: m.PatientAppointmentsView,
  }))
);
const PatientMedicalRecordsView = lazy(() =>
  import('@/pages/patient-portal/PatientPortalViews').then((m) => ({
    default: m.PatientMedicalRecordsView,
  }))
);
const PatientPrescriptionsView = lazy(() =>
  import('@/pages/patient-portal/PatientPortalViews').then((m) => ({
    default: m.PatientPrescriptionsView,
  }))
);
const PatientBillingsView = lazy(() =>
  import('@/pages/patient-portal/PatientPortalViews').then((m) => ({
    default: m.PatientBillingsView,
  }))
);
const PatientProfileView = lazy(() =>
  import('@/pages/patient-portal/PatientPortalViews').then((m) => ({
    default: m.PatientProfileView,
  }))
);

function PageLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[60vh] flex flex-col items-center justify-center gap-3 bg-[var(--surface-canvas)] p-6"
    >
      <div className="h-9 w-9 rounded-full border-3 border-cyan-600/20 border-t-cyan-600 animate-spin" />
      <p className="text-xs font-medium text-slate-600">Memuat halaman...</p>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoadingFallback />}>
          <Routes>
            {/* Public TV Display Antrean (tanpa login) */}
            <Route path="/display" element={<QueueDisplayPage />} />

            {/* Guest / Auth Routes */}
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            {/* OAuth Callback (selalu bisa diakses untuk memproses token) */}
            <Route path="/auth/callback" element={<GoogleCallbackPage />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />

                <Route
                  path="/users"
                  element={
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK']}>
                      <UsersPage />
                    </RoleGuard>
                  }
                />

                <Route path="/doctors" element={<DoctorsPage />} />

                <Route
                  path="/patients"
                  element={
                    <RoleGuard
                      allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER']}
                    >
                      <PatientsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/patients/:id"
                  element={
                    <RoleGuard
                      allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER']}
                    >
                      <PatientDetailPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/quick-checkin"
                  element={
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK']}>
                      <QuickCheckInPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/triage"
                  element={
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK', 'PERAWAT', 'DOKTER']}>
                      <TriageWorkbenchPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/appointments"
                  element={
                    <RoleGuard
                      allowedRoles={[
                        'SUPER_ADMIN',
                        'ADMIN_KLINIK',
                        'PERAWAT',
                        'DOKTER',
                        'KASIR',
                      ]}
                    >
                      <AppointmentsPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/doctor-workbench"
                  element={
                    <RoleGuard allowedRoles={['DOKTER']}>
                      <ConsultationPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/consultation/:appointmentId"
                  element={
                    <RoleGuard allowedRoles={['DOKTER']}>
                      <ConsultationPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/medicines"
                  element={
                    <RoleGuard
                      allowedRoles={[
                        'SUPER_ADMIN',
                        'ADMIN_KLINIK',
                        'APOTEKER',
                        'DOKTER',
                        'KASIR',
                      ]}
                    >
                      <MedicinesPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/prescriptions"
                  element={
                    <RoleGuard
                      allowedRoles={[
                        'SUPER_ADMIN',
                        'ADMIN_KLINIK',
                        'APOTEKER',
                        'DOKTER',
                        'KASIR',
                      ]}
                    >
                      <PrescriptionsPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/billings"
                  element={
                    <RoleGuard
                      allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR']}
                    >
                      <BillingsPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/reports"
                  element={
                    <RoleGuard
                      allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK', 'KASIR']}
                    >
                      <ReportsPage />
                    </RoleGuard>
                  }
                />

                <Route
                  path="/integrations"
                  element={
                    <RoleGuard allowedRoles={['SUPER_ADMIN', 'ADMIN_KLINIK']}>
                      <IntegrationsPage />
                    </RoleGuard>
                  }
                />

                {/* Portal Pasien */}
                <Route
                  path="/portal/appointments"
                  element={
                    <RoleGuard allowedRoles={['PASIEN']}>
                      <PatientAppointmentsView />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/portal/medical-records"
                  element={
                    <RoleGuard allowedRoles={['PASIEN']}>
                      <PatientMedicalRecordsView />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/portal/prescriptions"
                  element={
                    <RoleGuard allowedRoles={['PASIEN']}>
                      <PatientPrescriptionsView />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/portal/billings"
                  element={
                    <RoleGuard allowedRoles={['PASIEN']}>
                      <PatientBillingsView />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/portal/profile"
                  element={
                    <RoleGuard allowedRoles={['PASIEN']}>
                      <PatientProfileView />
                    </RoleGuard>
                  }
                />

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}

export default App;
