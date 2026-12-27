import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Calendar, Clock, Download, MapPin } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { assignParticipantToSlot, fetchParticipantRegistrations } from '@/services/registrations'
import { subscribeEventCollection } from '@/services/modules'
import { downloadTextFile, formatDateTime, generateIcsContent } from '@/lib/utils'
import type { EventSession, EventSlot, OpenVenueEvent, RegistrationRecord } from '@/types'

export function ParticipantSchedulePage() {
  const { user } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [sessionsByEvent, setSessionsByEvent] = useState<Record<string, EventSession[]>>({})
  const [slotsByEvent, setSlotsByEvent] = useState<Record<string, EventSlot[]>>({})
  const [loading, setLoading] = useState(true)

  const reload = async () => {
    if (!user) return
    const regs = await fetchParticipantRegistrations(user.uid)
    setItems(regs)
    setLoading(false)
  }

  useEffect(() => {
    if (!user) return
    reload().catch(() => setLoading(false))
  }, [user])

  useEffect(() => {
    const unsubs: Array<() => void> = []
    for (const { event } of items) {
      unsubs.push(
        subscribeEventCollection<EventSession>(event.id, 'sessions', (s) =>
          setSessionsByEvent((prev) => ({ ...prev, [event.id]: s })),
        ),
      )
      unsubs.push(
        subscribeEventCollection<EventSlot>(event.id, 'slots', (s) =>
          setSlotsByEvent((prev) => ({ ...prev, [event.id]: s })),
        ),
      )
    }
    return () => unsubs.forEach((u) => u())
  }, [items])

  const handleSelectSlot = async (eventId: string, regId: string, slot: EventSlot) => {
    if (!user) return
    try {
      await assignParticipantToSlot(eventId, regId, slot, user.uid)
      toast.success(`Selected ${slot.name}`)
      await reload()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">My Schedule & Allotted Slots</h1>
          <p className="text-sm text-muted-foreground">
            Check your allotted workshop/event slots, room locations, and session timelines.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No scheduled events"
            description="Register for an event to view your personalized timetable and workshop slots."
          />
        ) : (
          items.map(({ event, reg }) => {
            const slots = slotsByEvent[event.id] || []
            const sessions = sessionsByEvent[event.id] || []
            const mySlot = slots.find((s) => s.id === reg.slotId)
            return (
              <Card key={event.id}>
                <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <CardTitle>{event.title}</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(event.startAt)} – {formatDateTime(event.endAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadTextFile(
                        `${event.slug}.ics`,
                        generateIcsContent({
                          uid: event.id,
                          title: event.title,
                          description: event.description,
                          location: mySlot?.room || event.venueName || 'Online',
                          startAt: mySlot?.startAt || event.startAt,
                          endAt: mySlot?.endAt || event.endAt,
                        }),
                        'text/calendar;charset=utf-8',
                      )
                    }
                  >
                    <Download className="h-4 w-4" />
                    Download .ICS
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl border bg-primary/5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                          Allotted Slot
                        </p>
                        <p className="mt-0.5 text-base font-bold">
                          {mySlot?.name || reg.slotName || 'Not yet allotted'}
                        </p>
                        {mySlot && (
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(mySlot.startAt)} · Room: {mySlot.room}
                            {mySlot.trainerName ? ` · Trainer: ${mySlot.trainerName}` : ''}
                          </p>
                        )}
                      </div>
                      <Badge variant={reg.slotName ? 'success' : 'secondary'}>
                        {reg.slotName ? 'Assigned' : 'Pending'}
                      </Badge>
                    </div>

                    {reg.status === 'approved' && slots.some((s) => s.allowSelfSelect) && (
                      <div className="mt-3 border-t pt-3">
                        <p className="mb-2 text-xs font-medium">Available Self-Select Slots:</p>
                        <div className="flex flex-wrap gap-2">
                          {slots
                            .filter((s) => s.allowSelfSelect)
                            .map((s) => (
                              <Button
                                key={s.id}
                                size="sm"
                                variant={s.id === reg.slotId ? 'default' : 'outline'}
                                disabled={s.capacity > 0 && s.assignedCount >= s.capacity && s.id !== reg.slotId}
                                onClick={() => handleSelectSlot(event.id, reg.id, s)}
                              >
                                {s.name} ({s.assignedCount}/{s.capacity || '∞'})
                              </Button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {sessions.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold">Sessions</h4>
                      {sessions.map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-col justify-between gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="font-medium">{s.title}</p>
                            <p className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                {s.day} · {formatDateTime(s.startAt)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {s.room}
                              </span>
                            </p>
                          </div>
                          <Badge variant="outline" className="w-fit capitalize">
                            {s.type}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })
        )}
      </div>
    </WorkspaceLayout>
  )
}
