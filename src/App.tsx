import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { useAppStore } from '@/store/useAppStore'

import { HomePage } from '@/pages/public/HomePage'
import { ExplorePage } from '@/pages/public/ExplorePage'
import { EventDetailPage, VerifyCertificatePage } from '@/pages/public/EventDetailPage'
import { EventRegisterPage } from '@/pages/public/EventRegisterPage'
import {
  ForgotPasswordPage,
  InviteAcceptPage,
  LoginPage,
  OnboardingPage,
  SignupPage,
} from '@/pages/auth/AuthPages'

import { ParticipantDashboard } from '@/pages/participant/ParticipantDashboard'
import { ParticipantMyEventsPage } from '@/pages/participant/ParticipantMyEventsPage'
import { ParticipantTicketsPage } from '@/pages/participant/ParticipantTicketsPage'
import { ParticipantSchedulePage } from '@/pages/participant/ParticipantSchedulePage'
import {
  ParticipantSubmissionsPage,
  ParticipantTeamsPage,
} from '@/pages/participant/ParticipantTeamsSubmissionsPage'
import { ParticipantCertificatesPage } from '@/pages/participant/ParticipantCertificatesPage'
import { ParticipantNotificationsPage } from '@/pages/participant/ParticipantNotificationsPage'
import { ParticipantProfilePage } from '@/pages/participant/ParticipantProfilePage'

import {
  OrganizerDashboard,
  OrganizerEventsPage,
  OrganizationsPage,
} from '@/pages/organizer/OrganizerDashboard'
import { CreateEventWizardPage } from '@/pages/organizer/CreateEventWizardPage'
import {
  EventOverviewPage,
  EventRegistrationsPage,
} from '@/pages/organizer/EventOverviewRegistrationsPage'
import { EventAttendancePage } from '@/pages/organizer/EventAttendancePage'
import { EventTeamPage, EventTasksPage } from '@/pages/organizer/EventTeamTasksPage'
import { EventVenueSlotsPage } from '@/pages/organizer/EventVenueSlotsPage'
import { EventHackathonWorkshopPage } from '@/pages/organizer/EventHackathonWorkshopPage'
import { EventGrievancesAnnouncementsPage } from '@/pages/organizer/EventGrievancesAnnouncementsPage'
import {
  EventCertificatesPage,
  EventReportsPage,
} from '@/pages/organizer/EventCertificatesReportsPage'
import {
  EventOperationsModulesPage,
  EventSettingsPage,
} from '@/pages/organizer/EventOperationsModulesPage'

import {
  AdminDashboardPage,
  AdminEventsPage,
  AdminOrganizationsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminUsersPage,
} from '@/pages/admin/AdminPages'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

export function App() {
  const { theme, setOnline } = useAppStore()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [theme, setOnline])

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            {/* Public Website */}
            <Route path="/" element={<HomePage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/events/:slug" element={<EventDetailPage />} />
            <Route
              path="/events/:slug/register"
              element={
                <ProtectedRoute>
                  <EventRegisterPage />
                </ProtectedRoute>
              }
            />
            <Route path="/verify" element={<VerifyCertificatePage />} />
            <Route path="/verify/:certificateId" element={<VerifyCertificatePage />} />

            {/* Auth & Onboarding */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute skipOnboardingCheck>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/invite/:inviteId"
              element={
                <ProtectedRoute>
                  <InviteAcceptPage />
                </ProtectedRoute>
              }
            />

            {/* Participant Workspace */}
            <Route
              path="/participant/dashboard"
              element={
                <ProtectedRoute>
                  <ParticipantDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/my-events"
              element={
                <ProtectedRoute>
                  <ParticipantMyEventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/tickets"
              element={
                <ProtectedRoute>
                  <ParticipantTicketsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/schedule"
              element={
                <ProtectedRoute>
                  <ParticipantSchedulePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/teams"
              element={
                <ProtectedRoute>
                  <ParticipantTeamsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/submissions"
              element={
                <ProtectedRoute>
                  <ParticipantSubmissionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/certificates"
              element={
                <ProtectedRoute>
                  <ParticipantCertificatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/notifications"
              element={
                <ProtectedRoute>
                  <ParticipantNotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/participant/profile"
              element={
                <ProtectedRoute>
                  <ParticipantProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Organizer Workspace */}
            <Route
              path="/organizer/dashboard"
              element={
                <ProtectedRoute>
                  <OrganizerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events"
              element={
                <ProtectedRoute>
                  <OrganizerEventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/create-event"
              element={
                <ProtectedRoute>
                  <CreateEventWizardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/organizations"
              element={
                <ProtectedRoute>
                  <OrganizationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/overview"
              element={
                <ProtectedRoute>
                  <EventOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/registrations"
              element={
                <ProtectedRoute>
                  <EventRegistrationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/attendance"
              element={
                <ProtectedRoute>
                  <EventAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/team"
              element={
                <ProtectedRoute>
                  <EventTeamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/tasks"
              element={
                <ProtectedRoute>
                  <EventTasksPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/venue"
              element={
                <ProtectedRoute>
                  <EventVenueSlotsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/hackathon"
              element={
                <ProtectedRoute>
                  <EventHackathonWorkshopPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/grievances"
              element={
                <ProtectedRoute>
                  <EventGrievancesAnnouncementsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/certificates"
              element={
                <ProtectedRoute>
                  <EventCertificatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/modules"
              element={
                <ProtectedRoute>
                  <EventOperationsModulesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/reports"
              element={
                <ProtectedRoute>
                  <EventReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/organizer/events/:eventId/settings"
              element={
                <ProtectedRoute>
                  <EventSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Super Admin Panel */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/events"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminEventsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/organizations"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminOrganizationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute requireSuperAdmin>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster position="top-right" richColors closeButton />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App
