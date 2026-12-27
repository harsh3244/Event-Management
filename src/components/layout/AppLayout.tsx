import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Bell,
  Calendar,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  QrCode,
  Shield,
  Sun,
  Ticket,
  User,
  Users,
  WifiOff,
  X,
  Award,
  FolderKanban,
  Building2,
  Briefcase,
} from 'lucide-react'
import { OpenVenueLogo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useAppStore, type WorkspaceMode } from '@/store/useAppStore'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const PARTICIPANT_NAV: NavItem[] = [
  { to: '/participant/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/participant/my-events', label: 'My Events', icon: Calendar },
  { to: '/participant/tickets', label: 'QR Passes', icon: QrCode },
  { to: '/participant/schedule', label: 'Schedule', icon: Ticket },
  { to: '/participant/teams', label: 'Teams', icon: Users },
  { to: '/participant/submissions', label: 'Submissions', icon: FolderKanban },
  { to: '/participant/certificates', label: 'Certificates', icon: Award },
  { to: '/participant/notifications', label: 'Notifications', icon: Bell },
  { to: '/participant/profile', label: 'Profile', icon: User },
]

const ORGANIZER_NAV: NavItem[] = [
  { to: '/organizer/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/organizer/events', label: 'My Events', icon: Calendar },
  { to: '/organizer/create-event', label: 'Create Event', icon: PlusCircle },
  { to: '/organizer/organizations', label: 'Organizations', icon: Building2 },
]

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/events', label: 'Events', icon: Calendar },
  { to: '/admin/organizations', label: 'Organizations', icon: Building2 },
  { to: '/admin/reports', label: 'Reports & Audit', icon: Shield },
  { to: '/admin/settings', label: 'Settings & Migration', icon: Briefcase },
]

export function AppFooter() {
  return (
    <footer className="no-print border-t bg-card py-12 text-sm text-muted-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-8 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <OpenVenueLogo showTagline />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Free, open-source event operations platform built on Firebase for colleges, clubs,
              hackathons, and technical communities.
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Participate
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/explore" className="hover:text-primary">
                  Explore All Events
                </Link>
              </li>
              <li>
                <Link to="/explore?type=hackathon" className="hover:text-primary">
                  Hackathons & Sprints
                </Link>
              </li>
              <li>
                <Link to="/explore?type=workshop" className="hover:text-primary">
                  Hands-on Workshops
                </Link>
              </li>
              <li>
                <Link to="/verify" className="hover:text-primary">
                  Verify Certificate
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Organize
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/organizer/create-event" className="hover:text-primary">
                  Host an Event
                </Link>
              </li>
              <li>
                <Link to="/organizer/dashboard" className="hover:text-primary">
                  Organizer Workspace
                </Link>
              </li>
              <li>
                <Link to="/organizer/organizations" className="hover:text-primary">
                  Organizations
                </Link>
              </li>
              <li>
                <Link to="/participant/dashboard" className="hover:text-primary">
                  Participant Portal
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Open Source & Trust
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <a
                  href="https://github.com/harsh3244/Event-Management"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-primary"
                >
                  GitHub Repository
                </a>
              </li>
              <li>
                <span>MIT License · Zero Paid Lock-in</span>
              </li>
              <li>
                <span>Firebase Auth & Firestore Secured</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs sm:flex-row">
          <p className="font-medium text-foreground">
            Built with love by Harshvardhan Hajgude
          </p>
          <p className="text-muted-foreground">Open Source | Free to Use</p>
        </div>
      </div>
    </footer>
  )
}

export function PublicHeader() {
  const { user, profile, logout } = useAuth()
  const { theme, toggleTheme, isOnline } = useAppStore()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [navSearch, setNavSearch] = useState('')

  const handleNavSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!navSearch.trim()) {
      navigate('/explore')
      return
    }
    navigate(`/explore?q=${encodeURIComponent(navSearch.trim())}`)
  }

  return (
    <header className="no-print sticky top-0 z-40 border-b bg-background/95 backdrop-blur-md">
      {!isOnline && (
        <div className="flex items-center justify-center gap-2 bg-amber-500 px-3 py-1 text-xs font-medium text-slate-950">
          <WifiOff className="h-3.5 w-3.5" />
          You are offline. Showing cached resources.
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            <OpenVenueLogo />
          </Link>

          <form
            onSubmit={handleNavSearch}
            className="hidden items-center rounded-full border bg-muted/50 px-3 py-1.5 transition-colors focus-within:border-primary focus-within:bg-background lg:flex"
          >
            <Compass className="mr-2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search events, hackathons..."
              className="w-48 bg-transparent text-xs outline-none placeholder:text-muted-foreground xl:w-60"
            />
          </form>
        </div>

        <nav className="hidden items-center gap-5 md:flex">
          <Link
            to="/explore?type=hackathon"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Hackathons
          </Link>
          <Link
            to="/explore?type=workshop"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Workshops
          </Link>
          <Link
            to="/explore"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Explore
          </Link>
          <Link
            to="/verify"
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Verify
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/organizer/create-event">
                <Button variant="outline" size="sm" className="rounded-full">
                  <PlusCircle className="h-3.5 w-3.5" />
                  Host Event
                </Button>
              </Link>
              <Link to="/participant/dashboard">
                <Button size="sm" className="rounded-full">
                  {profile?.fullName?.split(' ')[0] || 'Dashboard'}
                </Button>
              </Link>
              <Button variant="ghost" size="icon" onClick={() => logout()} title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/organizer/create-event">
                <Button variant="outline" size="sm" className="rounded-full">
                  Host Event
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="ghost" size="sm" className="rounded-full">
                  Login
                </Button>
              </Link>
              <Link to="/signup">
                <Button size="sm" className="rounded-full">
                  Sign up
                </Button>
              </Link>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t bg-card p-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/explore" onClick={() => setMenuOpen(false)} className="text-sm font-medium">
              Explore Events
            </Link>
            <Link to="/verify" onClick={() => setMenuOpen(false)} className="text-sm font-medium">
              Verify Certificate
            </Link>
            <Link
              to={user ? '/organizer/create-event' : '/signup'}
              onClick={() => setMenuOpen(false)}
              className="text-sm font-medium"
            >
              Host an Event
            </Link>
            {user ? (
              <>
                <Link
                  to="/participant/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="text-sm font-medium text-primary"
                >
                  Participant Dashboard ({profile?.fullName || user.email})
                </Link>
                <Link
                  to="/organizer/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="text-sm font-medium"
                >
                  Organizer Studio
                </Link>
                <Button variant="outline" size="sm" onClick={() => logout()}>
                  Sign out
                </Button>
              </>
            ) : (
              <div className="flex gap-2 pt-2">
                <Link to="/login" className="flex-1" onClick={() => setMenuOpen(false)}>
                  <Button variant="outline" className="w-full" size="sm">
                    Sign in
                  </Button>
                </Link>
                <Link to="/signup" className="flex-1" onClick={() => setMenuOpen(false)}>
                  <Button className="w-full" size="sm">
                    Sign up
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

export function WorkspaceLayout({
  mode,
  children,
}: {
  mode: WorkspaceMode
  children: React.ReactNode
}) {
  const { user, profile, isSuperAdmin, logout, resendVerification } = useAuth()
  const { theme, toggleTheme, setWorkspace, isOnline, pendingAttendance } = useAppStore()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const navItems =
    mode === 'participant' ? PARTICIPANT_NAV : mode === 'organizer' ? ORGANIZER_NAV : ADMIN_NAV

  const switchWorkspace = (next: WorkspaceMode) => {
    setWorkspace(next)
    if (next === 'participant') navigate('/participant/dashboard')
    else if (next === 'organizer') navigate('/organizer/dashboard')
    else navigate('/admin/dashboard')
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {!isOnline && (
        <div className="no-print flex items-center justify-center gap-2 bg-amber-500 px-3 py-1.5 text-xs font-medium text-slate-950">
          <WifiOff className="h-3.5 w-3.5" />
          Offline mode active
          {pendingAttendance.length > 0 && ` · ${pendingAttendance.length} pending check-in(s) queued`}
        </div>
      )}

      {user && !user.emailVerified && user.providerData.some((p) => p.providerId === 'password') && (
        <div className="no-print flex flex-wrap items-center justify-center gap-2 border-b bg-primary/10 px-4 py-2 text-xs">
          <span>Please verify your email address ({user.email}).</span>
          <button
            type="button"
            className="font-semibold text-primary underline"
            onClick={() => resendVerification()}
          >
            Resend verification email
          </button>
        </div>
      )}

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 flex-col border-r bg-card lg:flex">
          <div className="flex h-16 items-center justify-between border-b px-5">
            <Link to="/">
              <OpenVenueLogo />
            </Link>
          </div>

          <div className="border-b p-3">
            <label className="mb-1.5 block px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => switchWorkspace('participant')}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  mode === 'participant'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Participant
              </button>
              <button
                type="button"
                onClick={() => switchWorkspace('organizer')}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  mode === 'organizer'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                Organizer
              </button>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => switchWorkspace('admin')}
                className={cn(
                  'mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors',
                  mode === 'admin'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Shield className="h-3.5 w-3.5" />
                Super Admin Panel
              </button>
            )}
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            ))}

            <div className="pt-4">
              <Link
                to="/explore"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Compass className="h-4 w-4" />
                Explore Public Events
              </Link>
            </div>
          </nav>

          <div className="border-t p-3">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 p-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">
                  {profile?.fullName || user?.displayName || 'User'}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => logout()} title="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/85 px-4 backdrop-blur-md lg:px-8">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <span className="text-sm font-semibold capitalize text-muted-foreground">
                {mode} Workspace
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Link to="/explore" className="hidden sm:inline-flex">
                <Button variant="outline" size="sm">
                  <Compass className="h-4 w-4" />
                  Explore
                </Button>
              </Link>
              <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              <Link to="/participant/notifications">
                <Button variant="ghost" size="icon" aria-label="Notifications">
                  <Bell className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 flex w-72 flex-col bg-card p-4 shadow-xl">
            <div className="flex items-center justify-between border-b pb-3">
              <OpenVenueLogo />
              <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  switchWorkspace('participant')
                  setSidebarOpen(false)
                }}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-medium',
                  mode === 'participant' && 'bg-background shadow-sm',
                )}
              >
                Participant
              </button>
              <button
                type="button"
                onClick={() => {
                  switchWorkspace('organizer')
                  setSidebarOpen(false)
                }}
                className={cn(
                  'rounded-md px-2 py-1.5 text-xs font-medium',
                  mode === 'organizer' && 'bg-background shadow-sm',
                )}
              >
                Organizer
              </button>
            </div>

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => {
                  switchWorkspace('admin')
                  setSidebarOpen(false)
                }}
                className="mt-2 flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium"
              >
                <Shield className="h-3.5 w-3.5" />
                Super Admin
              </button>
            )}

            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground',
                    )
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={() => {
                setSidebarOpen(false)
                logout()
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t bg-card/95 py-2 backdrop-blur-md lg:hidden">
        {(mode === 'participant'
          ? [
              { to: '/participant/dashboard', label: 'Home', icon: LayoutDashboard },
              { to: '/explore', label: 'Explore', icon: Compass },
              { to: '/participant/tickets', label: 'Passes', icon: QrCode },
              { to: '/participant/schedule', label: 'Schedule', icon: Calendar },
              { to: '/participant/profile', label: 'Profile', icon: User },
            ]
          : [
              { to: '/organizer/dashboard', label: 'Home', icon: LayoutDashboard },
              { to: '/organizer/events', label: 'Events', icon: Calendar },
              { to: '/organizer/create-event', label: 'Create', icon: PlusCircle },
              { to: '/organizer/organizations', label: 'Orgs', icon: Building2 },
              { to: '/participant/dashboard', label: 'Attendee', icon: Ticket },
            ]
        ).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium',
                isActive ? 'text-primary' : 'text-muted-foreground',
              )
            }
          >
            <item.icon className="h-4 w-4" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
