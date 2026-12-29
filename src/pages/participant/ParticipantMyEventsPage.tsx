import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Edit3,
  Bookmark,
  ExternalLink,
  Image,
  MapPin,
  MessageSquare,
  Star,
  Ticket,
  XCircle,
} from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog, EmptyState, Modal, Skeleton } from '@/components/ui/feedback'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import {
  cancelRegistrationAndPromote,
  fetchParticipantRegistrations,
  updateParticipantRegistrationDetails,
} from '@/services/registrations'
import {
  createGrievanceTicket,
  subscribeEventCollection,
  submitEventFeedback,
} from '@/services/modules'
import { formatDateTime, safeExternalUrl, safeImageUrl } from '@/lib/utils'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type {
  GrievanceTicket,
  OpenVenueEvent,
  RegistrationRecord,
  VenueFloor,
  VenueMarker,
} from '@/types'

export function ParticipantMyEventsPage() {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [bookmarks, setBookmarks] = useState<
    Array<{ eventId: string; slug: string; title: string; startAt: string; city?: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [cancelTarget, setCancelTarget] = useState<{ eventId: string; regId: string; title: string } | null>(null)
  const [cancelling, setCancelling] = useState(false)

  // Event workspace modal (map, grievance, feedback, resources/gallery)
  const [activeEvent, setActiveEvent] = useState<OpenVenueEvent | null>(null)
  const [activeTab, setActiveTab] = useState<'map' | 'grievance' | 'feedback' | 'resources'>('map')
  const [floors, setFloors] = useState<VenueFloor[]>([])
  const [markers, setMarkers] = useState<VenueMarker[]>([])
  const [tickets, setTickets] = useState<GrievanceTicket[]>([])
  const [gallery, setGallery] = useState<Array<{ id: string; url: string; caption?: string }>>([])

  const [grvForm, setGrvForm] = useState({
    category: 'General',
    subject: '',
    description: '',
    priority: 'Medium' as 'Low' | 'Medium' | 'High' | 'Critical',
  })
  const [fbForm, setFbForm] = useState({ rating: 5, comments: '' })
  const [editTarget, setEditTarget] = useState<{ eventId: string; title: string } | null>(null)
  const [editForm, setEditForm] = useState({
    mobile: '',
    college: '',
    department: '',
    year: '',
    enrollmentNo: '',
  })

  const loadData = async () => {
    if (!user) return
    const regs = await fetchParticipantRegistrations(user.uid)
    setItems(regs)
    setLoading(false)
  }

  useEffect(() => {
    if (!user) return
    loadData().catch(() => setLoading(false))
    const unsubBm = onSnapshot(collection(db, 'users', user.uid, 'bookmarks'), (snap) => {
      setBookmarks(snap.docs.map((d) => d.data() as (typeof bookmarks)[number]))
    })
    return () => unsubBm()
  }, [user])

  useEffect(() => {
    if (!activeEvent || !user) return
    const u1 = subscribeEventCollection<VenueFloor>(activeEvent.id, 'floors', setFloors)
    const u2 = subscribeEventCollection<VenueMarker>(activeEvent.id, 'markers', setMarkers)
    const u3 = onSnapshot(
      query(
        collection(db, 'events', activeEvent.id, 'grievances'),
        where('scope', '==', 'participant'),
        where('createdByUid', '==', user.uid),
      ),
      (snap) => {
        setTickets(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GrievanceTicket, 'id'>) })),
        )
      },
    )
    const u4 = onSnapshot(
      query(
        collection(db, 'events', activeEvent.id, 'gallery'),
        where('visibility', '==', 'public'),
        where('moderated', '==', true),
      ),
      (snap) => {
        setGallery(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as { url: string; caption?: string }),
          })),
        )
      },
    )
    return () => {
      u1()
      u2()
      u3()
      u4()
    }
  }, [activeEvent, user])

  const handleCancel = async () => {
    if (!cancelTarget || !user) return
    setCancelling(true)
    try {
      await cancelRegistrationAndPromote(cancelTarget.eventId, cancelTarget.regId, user.uid)
      toast.success('Registration cancelled.')
      setCancelTarget(null)
      await loadData()
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setCancelling(false)
    }
  }

  const submitGrievance = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeEvent || !user) return
    try {
      await createGrievanceTicket({
        eventId: activeEvent.id,
        scope: 'participant',
        ...grvForm,
        createdByUid: user.uid,
        createdByName: profile?.fullName || user.displayName || user.email || 'Participant',
      })
      toast.success('Grievance ticket submitted privately to event helpdesk.')
      setGrvForm({ category: 'General', subject: '', description: '', priority: 'Medium' })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeEvent || !user) return
    try {
      await submitEventFeedback({
        eventId: activeEvent.id,
        uid: user.uid,
        rating: fbForm.rating,
        comments: fbForm.comments,
      })
      toast.success('Thank you for your feedback!')
      setFbForm({ rating: 5, comments: '' })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">My Events & Saved Bookmarks</h1>
            <p className="text-sm text-muted-foreground">
              View registration history, venue maps, resources, grievances, and feedback.
            </p>
          </div>
          <Link to="/explore">
            <Button variant="outline">Find More Events</Button>
          </Link>
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="No registrations found"
            description="Once you register for an event, it will appear here with maps, tickets, and resources."
            action={
              <Link to="/explore">
                <Button>Explore Events</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4">
            {items.map(({ event, reg }) => (
              <Card key={event.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          reg.status === 'approved'
                            ? 'success'
                            : reg.status === 'cancelled' || reg.status === 'rejected'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {reg.status}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        {reg.registrationId}
                      </span>
                      {reg.checkedIn && <Badge variant="success">Checked In</Badge>}
                      {reg.slotName && <Badge variant="outline">Slot: {reg.slotName}</Badge>}
                    </div>
                    <h3 className="text-lg font-semibold">{event.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(event.startAt)} · {event.venueName || event.city || 'Online'}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActiveEvent(event)
                        setActiveTab('map')
                      }}
                    >
                      <MapPin className="h-4 w-4" />
                      Venue & Helpdesk
                    </Button>
                    <Link to="/participant/tickets">
                      <Button size="sm" variant="outline">
                        Pass & QR
                      </Button>
                    </Link>
                    {reg.status !== 'cancelled' && reg.status !== 'rejected' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditTarget({ eventId: event.id, title: event.title })
                            setEditForm({
                              mobile: reg.mobile || '',
                              college: reg.college || '',
                              department: reg.department || '',
                              year: reg.year || '',
                              enrollmentNo: reg.enrollmentNo || '',
                            })
                          }}
                        >
                          <Edit3 className="h-4 w-4" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() =>
                            setCancelTarget({ eventId: event.id, regId: reg.id, title: event.title })
                          }
                        >
                          <XCircle className="h-4 w-4" />
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {bookmarks.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bookmark className="h-4 w-4 text-primary" />
                Saved Events
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bookmarks.map((b) => (
                <Link
                  key={b.eventId}
                  to={`/events/${b.slug}`}
                  className="rounded-lg border p-3 hover:border-primary/40"
                >
                  <p className="font-semibold">{b.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDateTime(b.startAt)} {b.city ? `· ${b.city}` : ''}
                  </p>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        loading={cancelling}
        destructive
        title="Cancel Registration?"
        description={`Are you sure you want to cancel your registration for "${cancelTarget?.title}"? Your seat may be automatically offered to the waitlist.`}
        confirmLabel="Yes, Cancel Registration"
      />

      <Modal
        open={Boolean(activeEvent)}
        onClose={() => setActiveEvent(null)}
        title={activeEvent?.title || 'Event Companion'}
        maxWidth="max-w-3xl"
      >
        {activeEvent && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 border-b pb-3">
              {(
                [
                  ['map', 'Venue Map', MapPin],
                  ['grievance', 'Helpdesk / Grievances', MessageSquare],
                  ['feedback', 'Submit Feedback', Star],
                  ['resources', 'Resources & Photos', Image],
                ] as const
              ).map(([key, label, Icon]) => (
                <Button
                  key={key}
                  size="sm"
                  variant={activeTab === key ? 'default' : 'outline'}
                  onClick={() => setActiveTab(key)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </Button>
              ))}
            </div>

            {activeTab === 'map' && (
              <div className="space-y-3">
                {floors.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No floor plans uploaded yet. Venue: {activeEvent.venueName || 'TBA'}.
                  </p>
                ) : (
                  floors.map((floor) => {
                    const floorMarkers = markers.filter((m) => m.floorId === floor.id)
                    return (
                      <div key={floor.id} className="space-y-2 rounded-xl border p-3">
                        <p className="text-sm font-semibold">
                          {floor.campus} · {floor.building} · {floor.name}
                        </p>
                        <div className="relative overflow-hidden rounded-lg border bg-muted">
                          {safeImageUrl(floor.imageUrl) && (
                            <img src={safeImageUrl(floor.imageUrl)} alt={floor.name} className="w-full object-contain" />
                          )}
                          {floorMarkers.map((m) => (
                            <div
                              key={m.id}
                              style={{ left: `${m.x}%`, top: `${m.y}%` }}
                              title={`${m.name} (${m.roomNumber || m.category})`}
                              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary px-2 py-0.5 text-[10px] font-bold text-white shadow"
                            >
                              {m.name}
                            </div>
                          ))}
                        </div>
                        {floorMarkers.length > 0 && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {floorMarkers.map((m) => (
                              <div key={m.id} className="rounded-lg bg-muted/50 p-2 text-xs">
                                <p className="font-semibold">{m.name}</p>
                                <p className="text-muted-foreground">
                                  {m.roomNumber ? `Room ${m.roomNumber} · ` : ''}
                                  {m.instructions || m.description || m.category.replace('_', ' ')}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {activeTab === 'grievance' && (
              <div className="space-y-4">
                <form onSubmit={submitGrievance} className="space-y-3 rounded-xl border p-4">
                  <h4 className="text-sm font-semibold">Raise a Private Helpdesk Ticket</h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Category</Label>
                      <Select
                        value={grvForm.category}
                        onChange={(e) => setGrvForm({ ...grvForm, category: e.target.value })}
                      >
                        <option value="General">General</option>
                        <option value="Registration">Registration / Pass</option>
                        <option value="Slot">Slot Allocation</option>
                        <option value="Venue">Venue / Facilities</option>
                        <option value="Technical">Technical / Hardware</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Priority</Label>
                      <Select
                        value={grvForm.priority}
                        onChange={(e) =>
                          setGrvForm({
                            ...grvForm,
                            priority: e.target.value as typeof grvForm.priority,
                          })
                        }
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Subject *</Label>
                    <Input
                      required
                      value={grvForm.subject}
                      onChange={(e) => setGrvForm({ ...grvForm, subject: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Description *</Label>
                    <Textarea
                      required
                      value={grvForm.description}
                      onChange={(e) => setGrvForm({ ...grvForm, description: e.target.value })}
                    />
                  </div>
                  <Button type="submit" size="sm">
                    Submit Ticket
                  </Button>
                </form>

                <div className="space-y-2">
                  <h4 className="text-sm font-semibold">Your Tickets ({tickets.length})</h4>
                  {tickets.map((t) => (
                    <div key={t.id} className="rounded-lg border p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{t.ticketNumber}</span>
                        <Badge variant="outline">{t.status}</Badge>
                      </div>
                      <p className="mt-1 font-medium">{t.subject}</p>
                      <p className="text-muted-foreground">{t.description}</p>
                      {t.resolutionNotes && (
                        <p className="mt-1 text-emerald-600">Resolution: {t.resolutionNotes}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'feedback' && (
              <form onSubmit={submitFeedback} className="space-y-3 rounded-xl border p-4">
                <div className="space-y-1">
                  <Label>Overall Rating (1–5)</Label>
                  <Select
                    value={String(fbForm.rating)}
                    onChange={(e) => setFbForm({ ...fbForm, rating: Number(e.target.value) })}
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Star{r > 1 ? 's' : ''}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Comments *</Label>
                  <Textarea
                    required
                    value={fbForm.comments}
                    onChange={(e) => setFbForm({ ...fbForm, comments: e.target.value })}
                    placeholder="Share what worked well and what can be improved..."
                  />
                </div>
                <Button type="submit">Submit Feedback</Button>
              </form>
            )}

            {activeTab === 'resources' && (
              <div className="space-y-4">
                {activeEvent.workshop?.resources?.length ? (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">Learning Materials</h4>
                    {activeEvent.workshop.resources.map((r) => {
                      const href = safeExternalUrl(r.url)
                      return href ? (
                        <a
                          key={r.id}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-lg border p-3 text-sm hover:bg-muted/50"
                        >
                          <span>{r.title}</span>
                          <ExternalLink className="h-4 w-4 text-primary" />
                        </a>
                      ) : null
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No workshop resources published yet.</p>
                )}

                {gallery.length > 0 && (
                  <div>
                    <h4 className="mb-2 text-sm font-semibold">Event Photos</h4>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {gallery.map((g) => {
                        const imgSrc = safeImageUrl(g.url)
                        return imgSrc ? (
                          <div key={g.id} className="overflow-hidden rounded-lg border">
                            <img src={imgSrc} alt={g.caption || 'Event photo'} className="h-28 w-full object-cover" />
                            {g.caption && <p className="p-2 text-xs">{g.caption}</p>}
                          </div>
                        ) : null
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Registration: ${editTarget?.title || ''}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!editTarget || !user) return
            try {
              await updateParticipantRegistrationDetails(editTarget.eventId, user.uid, editForm)
              toast.success('Registration details updated')
              setEditTarget(null)
              await loadData()
            } catch (err) {
              toast.error((err as Error).message)
            }
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <div className="space-y-1">
            <Label>Mobile</Label>
            <Input
              value={editForm.mobile}
              onChange={(e) => setEditForm({ ...editForm, mobile: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>College / Organization</Label>
            <Input
              value={editForm.college}
              onChange={(e) => setEditForm({ ...editForm, college: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Department</Label>
            <Input
              value={editForm.department}
              onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Year of Study</Label>
            <Input
              value={editForm.year}
              onChange={(e) => setEditForm({ ...editForm, year: e.target.value })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label>Enrollment / Reference No</Label>
            <Input
              value={editForm.enrollmentNo}
              onChange={(e) => setEditForm({ ...editForm, enrollmentNo: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Updates</Button>
          </div>
        </form>
      </Modal>
    </WorkspaceLayout>
  )
}
