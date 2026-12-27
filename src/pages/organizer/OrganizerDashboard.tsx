import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Building2,
  Calendar,
  CheckCircle2,
  Copy,
  FileEdit,
  PlusCircle,
  Users,
  BarChart3,
  PauseCircle,
  PlayCircle,
  Archive,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { Input, Label, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import {
  createOrganization,
  duplicateEvent,
  fetchOrganizerEvents,
  fetchUserOrganizations,
  updateEventStatus,
} from '@/services/events'
import { EVENT_TYPE_LABELS } from '@/lib/roles'
import { formatDateShort } from '@/lib/utils'
import type { OpenVenueEvent, Organization } from '@/types'

export function OrganizerDashboard() {
  const { user } = useAuth()
  const [events, setEvents] = useState<OpenVenueEvent[]>([])
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    Promise.all([fetchOrganizerEvents(user.uid), fetchUserOrganizations(user.uid)])
      .then(([evList, orgList]) => {
        setEvents(evList)
        setOrgs(orgList)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [user])

  const stats = useMemo(() => {
    const total = events.length
    const active = events.filter((e) => e.status === 'published').length
    const drafts = events.filter((e) => e.status === 'draft').length
    const completed = events.filter((e) => e.status === 'completed').length
    const totalRegs = events.reduce((s, e) => s + (e.registeredCount || 0), 0)
    const totalCheckins = events.reduce((s, e) => s + (e.checkedInCount || 0), 0)
    const attendancePct = totalRegs > 0 ? Math.round((totalCheckins / totalRegs) * 100) : 0
    return { total, active, drafts, completed, totalRegs, totalCheckins, attendancePct }
  }, [events])

  const chartData = useMemo(
    () =>
      events.slice(0, 8).map((e) => ({
        name: e.title.slice(0, 14),
        Registered: e.registeredCount || 0,
        CheckedIn: e.checkedInCount || 0,
      })),
    [events],
  )

  return (
    <WorkspaceLayout mode="organizer">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Organizer Workspace</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage events, registration pipelines, staff permissions, and live attendance.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/organizer/organizations">
              <Button variant="outline">
                <Building2 className="h-4 w-4" />
                Organizations ({orgs.length})
              </Button>
            </Link>
            <Link to="/organizer/create-event">
              <Button>
                <PlusCircle className="h-4 w-4" />
                Create Event
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Total Events', val: stats.total, icon: Calendar },
            { label: 'Published', val: stats.active, icon: CheckCircle2 },
            { label: 'Drafts', val: stats.drafts, icon: FileEdit },
            { label: 'Total Registrations', val: stats.totalRegs, icon: Users },
            { label: 'Attendance Rate', val: `${stats.attendancePct}%`, icon: BarChart3 },
          ].map((m) => (
            <Card key={m.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{m.label}</span>
                  <m.icon className="h-4 w-4 text-primary" />
                </div>
                <p className="mt-2 text-2xl font-bold">{m.val}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {loading ? (
          <Skeleton className="h-72" />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="Launch your first event"
            description="Create a workshop, hackathon, or college fest using the 8-step event wizard."
            action={
              <Link to="/organizer/create-event">
                <Button>Open Event Wizard</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Registrations vs Attendance</CardTitle>
                <CardDescription>Real-time metrics across your recent events</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="Registered" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="CheckedIn" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Event Access</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {events.slice(0, 5).map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/organizer/events/${ev.id}/overview`}
                    className="flex items-center justify-between rounded-lg border p-3 hover:border-primary/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{ev.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateShort(ev.startAt)} · {ev.registeredCount || 0} reg
                      </p>
                    </div>
                    <Badge variant={ev.status === 'published' ? 'success' : 'secondary'}>
                      {ev.status}
                    </Badge>
                  </Link>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </WorkspaceLayout>
  )
}

export function OrganizerEventsPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [events, setEvents] = useState<OpenVenueEvent[]>([])
  const [loading, setLoading] = useState(true)

  const load = () => {
    if (!user) return
    fetchOrganizerEvents(user.uid)
      .then((res) => {
        setEvents(res)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [user])

  const changeStatus = async (eventId: string, status: OpenVenueEvent['status']) => {
    if (!user) return
    try {
      await updateEventStatus(eventId, status, user.uid)
      toast.success(`Event status updated to ${status}`)
      load()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleDuplicate = async (eventId: string) => {
    if (!user) return
    try {
      const newId = await duplicateEvent(
        eventId,
        user.uid,
        user.email || '',
        profile?.fullName || user.displayName || 'Organizer',
      )
      toast.success('Event duplicated as draft!')
      navigate(`/organizer/events/${newId}/overview`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="organizer">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">My Organized Events</h1>
            <p className="text-sm text-muted-foreground">
              Publish, pause, duplicate, or manage your events.
            </p>
          </div>
          <Link to="/organizer/create-event">
            <Button>
              <PlusCircle className="h-4 w-4" />
              New Event
            </Button>
          </Link>
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : events.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No events created yet"
            description="Create your first event to manage registrations, slots, maps, and attendance."
            action={
              <Link to="/organizer/create-event">
                <Button>Create Event</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4">
            {events.map((ev) => (
              <Card key={ev.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={ev.status === 'published' ? 'success' : 'secondary'}>
                        {ev.status}
                      </Badge>
                      <Badge variant="outline">{EVENT_TYPE_LABELS[ev.type] || ev.type}</Badge>
                      <span className="text-xs text-muted-foreground capitalize">{ev.mode}</span>
                    </div>
                    <h3 className="text-lg font-semibold">{ev.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {formatDateShort(ev.startAt)} · {ev.registeredCount || 0}/{ev.capacity || '∞'}{' '}
                      registered · {ev.checkedInCount || 0} checked in
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link to={`/organizer/events/${ev.id}/overview`}>
                      <Button size="sm">Manage Event</Button>
                    </Link>
                    {ev.status === 'draft' || ev.status === 'paused' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => changeStatus(ev.id, 'published')}
                      >
                        <PlayCircle className="h-4 w-4" />
                        Publish
                      </Button>
                    ) : ev.status === 'published' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => changeStatus(ev.id, 'paused')}
                      >
                        <PauseCircle className="h-4 w-4" />
                        Pause
                      </Button>
                    ) : null}
                    <Button size="sm" variant="outline" onClick={() => handleDuplicate(ev.id)}>
                      <Copy className="h-4 w-4" />
                      Duplicate
                    </Button>
                    {ev.status !== 'archived' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => changeStatus(ev.id, 'archived')}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  )
}

export function OrganizationsPage() {
  const { user, profile } = useAuth()
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [form, setForm] = useState({
    name: '',
    description: '',
    website: '',
    contactEmail: user?.email || '',
    city: '',
    logoUrl: '',
  })

  const load = () => {
    if (!user) return
    fetchUserOrganizations(user.uid).then(setOrgs)
  }

  useEffect(() => {
    load()
  }, [user])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    try {
      await createOrganization(
        {
          ...form,
          ownerUid: user.uid,
        },
        user.email || '',
        profile?.fullName || user.displayName || 'Owner',
      )
      toast.success('Organization created!')
      setForm({
        name: '',
        description: '',
        website: '',
        contactEmail: user.email || '',
        city: '',
        logoUrl: '',
      })
      load()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="organizer">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Organizations</h1>
          <p className="text-sm text-muted-foreground">
            Host multiple events under one verified club, college, or community organization.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Create Organization</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="space-y-1">
                  <Label>Organization Name *</Label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Government Polytechnic Mumbai Robotics Club"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Description *</Label>
                  <Textarea
                    required
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Contact Email *</Label>
                    <Input
                      type="email"
                      required
                      value={form.contactEmail}
                      onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>City</Label>
                    <Input
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Website URL</Label>
                  <Input
                    type="url"
                    value={form.website}
                    onChange={(e) => setForm({ ...form, website: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Logo URL</Label>
                  <Input
                    type="url"
                    value={form.logoUrl}
                    onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                  />
                </div>
                <Button type="submit">Create Organization</Button>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h2 className="text-base font-semibold">Your Organizations ({orgs.length})</h2>
            {orgs.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No organizations yet"
                description="Create an organization to group events and share branding."
              />
            ) : (
              orgs.map((o) => (
                <Card key={o.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold">{o.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{o.description}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {o.contactEmail} {o.city ? `· ${o.city}` : ''}
                        </p>
                      </div>
                      <Badge variant="outline">Owner</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  )
}
