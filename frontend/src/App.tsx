import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  GuestOnlyRoute,
  ProtectedRoute,
  RoleGuard,
} from '@/components/layout/RouteGuards';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { GoogleCallbackPage } from '@/pages/auth/GoogleCallbackPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { UsersPage } from '@/pages/users/UsersPage';
import { DoctorsPage } from '@/pages/doctors/DoctorsPage';
import { PatientsPage } from '@/pages/patients/PatientsPage';
import { PatientDetailPage } from '@/pages/patients/PatientDetailPage';
import { AppointmentsPage } from '@/pages/appointments/AppointmentsPage';
import { ConsultationPage } from '@/pages/consultation/ConsultationPage';
import { MedicinesPage } from '@/pages/medicines/MedicinesPage';
import { PrescriptionsPage } from '@/pages/prescriptions/PrescriptionsPage';
import { BillingsPage } from '@/pages/billings/BillingsPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { IntegrationsPage } from '@/pages/integrations/IntegrationsPage';
import { QuickCheckInPage } from '@/pages/frontdesk/QuickCheckInPage';
import { TriageWorkbenchPage } from '@/pages/triage/TriageWorkbenchPage';
import { QueueDisplayPage } from '@/pages/display/QueueDisplayPage';
import {
  PatientAppointmentsView,
  PatientBillingsView,
  PatientMedicalRecordsView,
  PatientPrescriptionsView,
  PatientProfileView,
} from '@/pages/patient-portal/PatientPortalViews';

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
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}

export default App;
