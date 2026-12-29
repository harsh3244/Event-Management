import { Navigate, useLocation } from 'react-router-dom'
import { ShieldAlert, Ban } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { Skeleton } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'

export function ProtectedRoute({
  children,
  requireSuperAdmin = false,
  skipOnboardingCheck = false,
}: {
  children: React.ReactNode
  requireSuperAdmin?: boolean
  skipOnboardingCheck?: boolean
}) {
  const { user, profile, loading, isSuperAdmin, isSuspended, logout } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?redirect=${redirect}`} replace />
  }

  if (!profile) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/signup?reason=no-account&redirect=${redirect}`} replace />
  }

  if (isSuspended) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border bg-card p-8 shadow-sm">
          <Ban className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="mt-4 text-xl font-bold">Account Suspended</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your OpenVenue account has been suspended by platform moderation. Contact support if
            you believe this is an error.
          </p>
          <Button className="mt-6" variant="outline" onClick={() => logout()}>
            Sign Out
          </Button>
        </div>
      </div>
    )
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-2xl border bg-card p-8 shadow-sm">
          <ShieldAlert className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="mt-4 text-xl font-bold">Super Admin Access Required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This area requires the Firebase custom claim <code>superAdmin: true</code>. See the
            Admin Setup Guide in README.md to grant initial access securely.
          </p>
        </div>
      </div>
    )
  }

  if (
    !skipOnboardingCheck &&
    profile &&
    profile.onboardingCompleted === false &&
    location.pathname !== '/onboarding'
  ) {
    const redirect = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/onboarding?redirect=${redirect}`} replace />
  }

  return <>{children}</>
}
