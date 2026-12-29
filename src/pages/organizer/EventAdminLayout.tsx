import React, { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import {
  Award,
  BarChart3,
  Boxes,
  CalendarClock,
  CheckSquare,
  ExternalLink,
  MapPin,
  MessageSquareWarning,
  QrCode,
  Settings,
  ShieldAlert,
  Trophy,
  Users,
  UserCheck,
  LayoutDashboard,
} from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { fetchEventBySlugOrId, fetchEventMember } from '@/services/events'
import { cn } from '@/lib/utils'
import type { EventMember, OpenVenueEvent } from '@/types'

export function useOrganizerEventContext() {
  const { eventId } = useParams<{ eventId: string }>()
  const { user, isSuperAdmin } = useAuth()
  const [event, setEvent] = useState<OpenVenueEvent | null>(null)
  const [member, setMember] = useState<EventMember | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!eventId || !user) return
    const [ev, mem] = await Promise.all([
      fetchEventBySlugOrId(eventId),
      fetchEventMember(eventId, user.uid),
    ])
    setEvent(ev)
    setMember(mem)
    setLoading(false)
  }, [eventId, user])

  useEffect(() => {
    reload().catch(() => setLoading(false))
  }, [reload])

  return { eventId: eventId || '', event, member, isSuperAdmin, loading, reload }
}

export function EventAdminLayout({
  event,
  member,
  loading,
  children,
}: {
  event: OpenVenueEvent | null
  member: EventMember | null
  loading: boolean
  children: React.ReactNode
}) {
  const { isSuperAdmin } = useAuth()
  if (loading) {
    return (
      <WorkspaceLayout mode="organizer">
        <div className="mx-auto max-w-7xl space-y-4">
          <Skeleton className="h-16" />
          <Skeleton className="h-96" />
        </div>
      </WorkspaceLayout>
    )
  }

  if (!event) {
    return (
      <WorkspaceLayout mode="organizer">
        <div className="p-8 text-center">
          <h2 className="text-xl font-bold">Event not found</h2>
          <Link to="/organizer/events" className="mt-4 inline-block">
            <Button>Back to My Events</Button>
          </Link>
        </div>
      </WorkspaceLayout>
    )
  }

  if (!member?.active && !isSuperAdmin) {
    return (
      <WorkspaceLayout mode="organizer">
        <div className="mx-auto max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 text-lg font-bold">Organizer Access Required</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            You are not an active staff member for &ldquo;{event.title}&rdquo;.
          </p>
          <Link to="/organizer/events" className="mt-5 inline-block">
            <Button variant="outline">Back to My Events</Button>
          </Link>
        </div>
      </WorkspaceLayout>
    )
  }

  const base = `/organizer/events/${event.id}`
  const manager = isSuperAdmin || member?.roleId === 'owner' || member?.permissions.manage
  const roster = manager || member?.permissions.approve
  const tabs = [
    { to: `${base}/overview`, label: 'Overview', icon: LayoutDashboard },
    { to: `${base}/registrations`, label: 'Registrations', icon: UserCheck },
    { to: `${base}/attendance`, label: 'QR Attendance', icon: QrCode },
    { to: `${base}/venue`, label: 'Venue & Slots', icon: MapPin },
    { to: `${base}/team`, label: 'Team', icon: Users },
    { to: `${base}/tasks`, label: 'Tasks', icon: CheckSquare },
    { to: `${base}/hackathon`, label: 'Hackathon / Workshop', icon: Trophy },
    { to: `${base}/grievances`, label: 'Grievances & Alerts', icon: MessageSquareWarning },
    { to: `${base}/certificates`, label: 'Certificates', icon: Award },
    { to: `${base}/modules`, label: 'Ops Modules', icon: Boxes },
    { to: `${base}/reports`, label: 'Reports', icon: BarChart3 },
    { to: `${base}/settings`, label: 'Settings', icon: Settings },
  ].filter(({ to }) => {
    if (to.endsWith('/settings')) return manager
    if (/\/(registrations|attendance|reports|certificates)$/.test(to)) return roster
    return true
  })

  return (
    <WorkspaceLayout mode="organizer">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col justify-between gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{event.title}</h1>
              <Badge variant={event.status === 'published' ? 'success' : 'secondary'}>
                {event.status}
              </Badge>
              {member && <Badge variant="outline">{member.roleName}</Badge>}
            </div>
            <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
              <CalendarClock className="h-3.5 w-3.5" />
              {event.registeredCount || 0}/{event.capacity || '∞'} registered ·{' '}
              {event.checkedInCount || 0} checked in
            </p>
          </div>
          <Link to={`/events/${event.id}`} target="_blank">
            <Button variant="outline" size="sm">
              <ExternalLink className="h-4 w-4" />
              Public Page
            </Button>
          </Link>
        </div>

        <nav className="no-print flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card text-muted-foreground hover:text-foreground',
                )
              }
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </NavLink>
          ))}
        </nav>

        {children}
      </div>
    </WorkspaceLayout>
  )
}
