import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Award,
  Bell,
  Calendar,
  Compass,
  QrCode,
  Ticket,
  Clock,
  Megaphone,
  ArrowRight,
} from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { fetchParticipantRegistrations } from '@/services/registrations'
import { subscribeUserNotifications, type UserNotification } from '@/services/notifications'
import { formatDateTime } from '@/lib/utils'
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { OpenVenueEvent, RegistrationRecord } from '@/types'

export function ParticipantDashboard() {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [notifications, setNotifications] = useState<UserNotification[]>([])
  const [announcements, setAnnouncements] = useState<
    Array<{ id: string; eventTitle: string; title: string; body: string }>
  >([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    const unsubNotif = subscribeUserNotifications(user.uid, setNotifications)

    fetchParticipantRegistrations(user.uid)
      .then(async (regs) => {
        setItems(regs)
        const annList: Array<{ id: string; eventTitle: string; title: string; body: string }> = []
        await Promise.all(
          regs.slice(0, 5).map(async ({ event, reg }) => {
            try {
              const snap = await getDocs(
                query(
                  collection(db, 'events', event.id, 'announcements'),
                  where('audience', 'in', reg.status === 'approved' ? ['all', 'participants'] : ['all']),
                  orderBy('createdAt', 'desc'),
                  limit(3),
                ),
              )
              snap.docs.forEach((d) => {
                const data = d.data()
                if (data.audience !== 'staff') {
                  annList.push({
                    id: d.id,
                    eventTitle: event.title,
                    title: data.title,
                    body: data.body,
                  })
                }
              })
            } catch {
              // Ignore inaccessible announcements
            }
          }),
        )
        setAnnouncements(annList)
        setLoading(false)
      })
      .catch(() => setLoading(false))

    return () => unsubNotif()
  }, [user])

  const now = Date.now()
  const upcoming = items.filter(
    ({ event, reg }) =>
      reg.status !== 'cancelled' && new Date(event.endAt || event.startAt).getTime() >= now,
  )
  const ongoing = items.filter(({ event, reg }) => {
    const start = new Date(event.startAt).getTime()
    const end = new Date(event.endAt || event.startAt).getTime()
    return reg.status === 'approved' && start <= now && end >= now
  })
  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              Welcome, {profile?.fullName || user?.displayName || 'Participant'}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your event passes, allotted slots, team submissions, and certificates.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/explore">
              <Button>
                <Compass className="h-4 w-4" />
                Explore Events
              </Button>
            </Link>
            <Link to="/participant/tickets">
              <Button variant="outline">
                <QrCode className="h-4 w-4" />
                My QR Passes
              </Button>
            </Link>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">Registered Events</span>
                <Calendar className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold">{items.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">Ongoing Now</span>
                <Clock className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{ongoing.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">Approved Passes</span>
                <Ticket className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold">
                {items.filter((i) => i.reg.status === 'approved').length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-muted-foreground">
                <span className="text-xs font-medium">Unread Alerts</span>
                <Bell className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold">{unreadCount}</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Upcoming & Active Registrations</h2>
              <Link to="/participant/my-events" className="text-sm text-primary hover:underline">
                View all →
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
              </div>
            ) : upcoming.length === 0 ? (
              <EmptyState
                icon={Ticket}
                title="No upcoming registrations yet"
                description="Discover hackathons, robotics workshops, and college events to register."
                action={
                  <Link to="/explore">
                    <Button>Browse Events</Button>
                  </Link>
                }
              />
            ) : (
              upcoming.map(({ event, reg }) => (
                <Card key={event.id}>
                  <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            reg.status === 'approved'
                              ? 'success'
                              : reg.status === 'waitlisted'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {reg.status}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {reg.registrationId}
                        </span>
                        {reg.slotName && <Badge variant="outline">Slot: {reg.slotName}</Badge>}
                      </div>
                      <Link
                        to={`/events/${event.slug}`}
                        className="block text-base font-semibold hover:text-primary"
                      >
                        {event.title}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(event.startAt)} ·{' '}
                        {event.venueName || event.city || 'Online'}
                      </p>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <Link to="/participant/tickets">
                        <Button size="sm" variant="outline">
                          <QrCode className="h-4 w-4" />
                          Pass
                        </Button>
                      </Link>
                      <Link to="/participant/my-events">
                        <Button size="sm">
                          Manage
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Megaphone className="h-4 w-4 text-primary" />
                  Event Announcements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {announcements.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No announcements yet.</p>
                ) : (
                  announcements.slice(0, 4).map((a) => (
                    <div key={a.id} className="rounded-lg border p-3 text-xs">
                      <p className="font-semibold text-primary">{a.eventTitle}</p>
                      <p className="mt-0.5 font-medium text-foreground">{a.title}</p>
                      <p className="mt-1 text-muted-foreground">{a.body}</p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="h-4 w-4 text-primary" />
                  Quick Links
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                <Link to="/participant/certificates">
                  <Button variant="outline" className="w-full justify-start" size="sm">
                    Download Certificates
                  </Button>
                </Link>
                <Link to="/participant/teams">
                  <Button variant="outline" className="w-full justify-start" size="sm">
                    Manage Hackathon Teams
                  </Button>
                </Link>
                <Link to="/participant/schedule">
                  <Button variant="outline" className="w-full justify-start" size="sm">
                    View Slots & Schedule
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  )
}
