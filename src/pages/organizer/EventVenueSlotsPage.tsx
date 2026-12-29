import React, { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  Maximize2,
  MapPin,
  Plus,
  Trash2,
  Wand2,
  ZoomIn,
  ZoomOut,
  Clock,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Select } from '@/components/ui/input'
import {
  assignParticipantToSlot,
  autoAllocateSlots,
  saveEventSlot,
  subscribeEventRegistrations,
} from '@/services/registrations'
import {
  deleteVenueMarker,
  saveVenueFloor,
  saveVenueMarker,
  subscribeEventCollection,
} from '@/services/modules'
import { uploadEventAsset } from '@/lib/storage'
import { formatDateTime, safeImageUrl } from '@/lib/utils'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type {
  EventSession,
  EventSlot,
  MarkerCategory,
  RegistrationRecord,
  VenueFloor,
  VenueMarker,
} from '@/types'
import { doc, setDoc, serverTimestamp, collection } from 'firebase/firestore'
import { db } from '@/lib/firebase'

const MARKER_CATEGORIES: Array<{ id: MarkerCategory; label: string; color: string }> = [
  { id: 'main_entrance', label: 'Main Entrance', color: '#2563eb' },
  { id: 'registration_desk', label: 'Registration Desk', color: '#059669' },
  { id: 'auditorium', label: 'Auditorium', color: '#7c3aed' },
  { id: 'classroom', label: 'Classroom', color: '#0284c7' },
  { id: 'workshop_hall', label: 'Workshop Hall', color: '#4f46e5' },
  { id: 'hackathon_hall', label: 'Hackathon Hall', color: '#db2777' },
  { id: 'computer_lab', label: 'Computer Lab', color: '#0891b2' },
  { id: 'food_court', label: 'Food Court', color: '#ea580c' },
  { id: 'drinking_water', label: 'Drinking Water', color: '#06b6d4' },
  { id: 'washroom', label: 'Washroom', color: '#64748b' },
  { id: 'medical_room', label: 'Medical Room', color: '#dc2626' },
  { id: 'help_desk', label: 'Help Desk', color: '#d97706' },
  { id: 'parking', label: 'Parking', color: '#475569' },
  { id: 'emergency_exit', label: 'Emergency Exit', color: '#b91c1c' },
  { id: 'charging_point', label: 'Charging Point', color: '#16a34a' },
  { id: 'sponsor_stall', label: 'Sponsor Stall', color: '#9333ea' },
  { id: 'rest_area', label: 'Rest Area', color: '#65a30d' },
  { id: 'organizer_room', label: 'Organizer Room', color: '#0f172a' },
]

export function EventVenueSlotsPage() {
  const { eventId, event, member, loading } = useOrganizerEventContext()
  const [floors, setFloors] = useState<VenueFloor[]>([])
  const [markers, setMarkers] = useState<VenueMarker[]>([])
  const [slots, setSlots] = useState<EventSlot[]>([])
  const [sessions, setSessions] = useState<EventSession[]>([])
  const [regs, setRegs] = useState<RegistrationRecord[]>([])

  const [selectedFloorId, setSelectedFloorId] = useState('')
  const [zoom, setZoom] = useState(1)
  const [markerSearch, setMarkerSearch] = useState('')
  const [floorForm, setFloorForm] = useState({
    campus: 'Main Campus',
    building: 'Academic Block',
    name: 'Ground Floor',
    imageUrl: '',
  })
  const [markerDraft, setMarkerDraft] = useState<{
    category: MarkerCategory
    name: string
    roomNumber: string
    assignedActivity: string
    instructions: string
    size: number
  }>({
    category: 'workshop_hall',
    name: '',
    roomNumber: '',
    assignedActivity: '',
    instructions: '',
    size: 28,
  })
  const [selectedMarker, setSelectedMarker] = useState<VenueMarker | null>(null)
  const mapRef = useRef<HTMLDivElement | null>(null)

  const [slotForm, setSlotForm] = useState({
    name: '',
    room: '',
    trainerName: '',
    capacity: 40,
    startAt: '',
    endAt: '',
    departments: '',
    allowSelfSelect: false,
  })

  const [sessionForm, setSessionForm] = useState({
    title: '',
    day: 'Day 1',
    room: '',
    startAt: '',
    endAt: '',
    type: 'session' as EventSession['type'],
  })

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventCollection<VenueFloor>(eventId, 'floors', (list) => {
      setFloors(list)
      if (!selectedFloorId && list.length > 0) setSelectedFloorId(list[0].id)
    })
    const u2 = subscribeEventCollection<VenueMarker>(eventId, 'markers', setMarkers)
    const u3 = subscribeEventCollection<EventSlot>(eventId, 'slots', setSlots)
    const u4 = subscribeEventCollection<EventSession>(eventId, 'sessions', setSessions)
    const u5 = subscribeEventRegistrations(eventId, setRegs)
    return () => {
      u1()
      u2()
      u3()
      u4()
      u5()
    }
  }, [eventId])

  const activeFloor = floors.find((f) => f.id === selectedFloorId) || floors[0]
  const floorMarkers = markers.filter(
    (m) =>
      m.floorId === activeFloor?.id &&
      (!markerSearch || m.name.toLowerCase().includes(markerSearch.toLowerCase())),
  )

  const handleAddFloor = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!floorForm.imageUrl.trim()) {
      toast.error('Please upload a floor plan or paste an image URL.')
      return
    }
    const id = await saveVenueFloor(eventId, {
      venueId: 'default',
      ...floorForm,
      order: floors.length,
    })
    setSelectedFloorId(id)
    toast.success('Floor plan saved!')
  }

  const handleMapClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeFloor || !markerDraft.name.trim()) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(2))
    const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(2))
    const cat = MARKER_CATEGORIES.find((c) => c.id === markerDraft.category)
    await saveVenueMarker(eventId, {
      floorId: activeFloor.id,
      ...markerDraft,
      x,
      y,
      color: cat?.color || '#2563eb',
    })
    toast.success(`Pinned "${markerDraft.name}"`)
    setMarkerDraft((p) => ({ ...p, name: '', roomNumber: '' }))
  }

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveEventSlot(eventId, {
      name: slotForm.name.trim(),
      room: slotForm.room.trim(),
      trainerName: slotForm.trainerName.trim(),
      capacity: Number(slotForm.capacity) || 0,
      assignedCount: 0,
      startAt: slotForm.startAt || event?.startAt || '',
      endAt: slotForm.endAt || event?.endAt || '',
      departments: slotForm.departments
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean),
      allowSelfSelect: slotForm.allowSelfSelect,
    })
    setSlotForm({
      name: '',
      room: '',
      trainerName: '',
      capacity: 40,
      startAt: '',
      endAt: '',
      departments: '',
      allowSelfSelect: false,
    })
    toast.success('Slot created!')
  }

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault()
    const conflict = sessions.find(
      (s) => s.room && s.room === sessionForm.room && s.startAt === sessionForm.startAt,
    )
    if (conflict) {
      toast.error(`Room conflict detected with "${conflict.title}" at that time!`)
      return
    }
    const ref = doc(collection(db, 'events', eventId, 'sessions'))
    await setDoc(ref, {
      ...sessionForm,
      id: ref.id,
      startAt: sessionForm.startAt || event?.startAt || '',
      endAt: sessionForm.endAt || event?.endAt || '',
      updatedAt: serverTimestamp(),
    })
    setSessionForm({ title: '', day: 'Day 1', room: '', startAt: '', endAt: '', type: 'session' })
    toast.success('Session added!')
  }

  const approvedRegs = regs.filter((r) => r.status === 'approved')

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        {/* Interactive Venue Map Editor */}
        <Card>
          <CardHeader>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-primary" />
                  Interactive Venue Map Editor
                </CardTitle>
                <CardDescription>
                  Upload multi-floor plans, pin 18 facility categories, zoom, and guide participants.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="outline" onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}>
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="outline" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}>
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => mapRef.current?.requestFullscreen?.()}
                >
                  <Maximize2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddFloor} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-5">
              <Input
                placeholder="Campus"
                value={floorForm.campus}
                onChange={(e) => setFloorForm({ ...floorForm, campus: e.target.value })}
              />
              <Input
                placeholder="Building"
                value={floorForm.building}
                onChange={(e) => setFloorForm({ ...floorForm, building: e.target.value })}
              />
              <Input
                placeholder="Floor Name"
                value={floorForm.name}
                onChange={(e) => setFloorForm({ ...floorForm, name: e.target.value })}
              />
              <div className="space-y-1">
                <Input
                  placeholder="Floor Plan Image URL"
                  value={floorForm.imageUrl}
                  onChange={(e) => setFloorForm({ ...floorForm, imageUrl: e.target.value })}
                />
                <Input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    const res = await uploadEventAsset(f, `events/${eventId}/public/floor_${crypto.randomUUID()}`)
                    setFloorForm({ ...floorForm, imageUrl: res.url })
                  }}
                />
              </div>
              <Button type="submit">Add Floor Plan</Button>
            </form>

            {floors.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="space-y-3 rounded-xl border p-4">
                  <Label>Select Floor</Label>
                  <Select
                    value={activeFloor?.id || ''}
                    onChange={(e) => setSelectedFloorId(e.target.value)}
                  >
                    {floors.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.campus} · {f.building} · {f.name}
                      </option>
                    ))}
                  </Select>

                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Pin Marker (Fill details then click map)
                    </p>
                    <Select
                      value={markerDraft.category}
                      onChange={(e) =>
                        setMarkerDraft({
                          ...markerDraft,
                          category: e.target.value as MarkerCategory,
                        })
                      }
                    >
                      {MARKER_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                    <Input
                      placeholder="Marker name (e.g. Robotics Lab 1)"
                      value={markerDraft.name}
                      onChange={(e) => setMarkerDraft({ ...markerDraft, name: e.target.value })}
                    />
                    <Input
                      placeholder="Room number"
                      value={markerDraft.roomNumber}
                      onChange={(e) =>
                        setMarkerDraft({ ...markerDraft, roomNumber: e.target.value })
                      }
                    />
                    <Input
                      placeholder="Navigation instructions"
                      value={markerDraft.instructions}
                      onChange={(e) =>
                        setMarkerDraft({ ...markerDraft, instructions: e.target.value })
                      }
                    />
                  </div>

                  <Input
                    placeholder="Filter markers..."
                    value={markerSearch}
                    onChange={(e) => setMarkerSearch(e.target.value)}
                  />

                  {selectedMarker && (
                    <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <strong className="text-sm">{selectedMarker.name}</strong>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={async () => {
                            await deleteVenueMarker(eventId, selectedMarker.id)
                            setSelectedMarker(null)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                      <p>Room: {selectedMarker.roomNumber || 'N/A'}</p>
                      <p>{selectedMarker.instructions || selectedMarker.description}</p>
                    </div>
                  )}
                </div>

                <div
                  ref={mapRef}
                  className="lg:col-span-2 overflow-auto rounded-xl border bg-muted/30 p-2"
                >
                  {activeFloor && (
                    <div
                      onClick={handleMapClick}
                      style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}
                      className="relative inline-block w-full cursor-crosshair select-none"
                    >
                      {safeImageUrl(activeFloor.imageUrl) && (
                        <img
                          src={safeImageUrl(activeFloor.imageUrl)}
                          alt={activeFloor.name}
                          className="w-full rounded-lg object-contain"
                        />
                      )}
                      {floorMarkers.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation()
                            setSelectedMarker(m)
                          }}
                          style={{
                            left: `${m.x}%`,
                            top: `${m.y}%`,
                            backgroundColor: m.color || '#2563eb',
                          }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white px-2.5 py-0.5 text-[11px] font-bold text-white shadow-md"
                        >
                          {m.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Slot Allocation & Scheduling */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Slots & Capacity</CardTitle>
                <CardDescription>Create workshop/event slots and auto-allocate.</CardDescription>
              </div>
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    const count = await autoAllocateSlots(eventId, slots, regs)
                    toast.success(`Auto-allocated ${count} approved participant(s)!`)
                  } catch (err) {
                    toast.error((err as Error).message)
                  }
                }}
              >
                <Wand2 className="h-4 w-4" />
                Auto-Allot
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleCreateSlot} className="grid gap-2.5 sm:grid-cols-2">
                <Input
                  required
                  placeholder="Slot Name (e.g. Slot 1)"
                  value={slotForm.name}
                  onChange={(e) => setSlotForm({ ...slotForm, name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Room (e.g. Lab 102)"
                  value={slotForm.room}
                  onChange={(e) => setSlotForm({ ...slotForm, room: e.target.value })}
                />
                <Input
                  placeholder="Trainer Name"
                  value={slotForm.trainerName}
                  onChange={(e) => setSlotForm({ ...slotForm, trainerName: e.target.value })}
                />
                <Input
                  type="number"
                  placeholder="Capacity"
                  value={slotForm.capacity}
                  onChange={(e) => setSlotForm({ ...slotForm, capacity: Number(e.target.value) })}
                />
                <Input
                  placeholder="Target Departments (AIML, CO)"
                  value={slotForm.departments}
                  onChange={(e) => setSlotForm({ ...slotForm, departments: e.target.value })}
                />
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={slotForm.allowSelfSelect}
                    onChange={(e) =>
                      setSlotForm({ ...slotForm, allowSelfSelect: e.target.checked })
                    }
                  />
                  Allow participant self-selection
                </label>
                <Button type="submit" className="sm:col-span-2">
                  <Plus className="h-4 w-4" />
                  Create Slot
                </Button>
              </form>

              <div className="space-y-2">
                {slots.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Room: {s.room} {s.trainerName ? `· Trainer: ${s.trainerName}` : ''}
                      </p>
                    </div>
                    <Badge variant="outline">
                      {s.assignedCount || 0} / {s.capacity || '∞'}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Manual Participant Slot Assignment</CardTitle>
              <CardDescription>Assign or move approved participants across slots.</CardDescription>
            </CardHeader>
            <CardContent className="max-h-[380px] space-y-2 overflow-y-auto">
              {approvedRegs.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.department || '—'} · {r.registrationId}
                    </p>
                  </div>
                  <Select
                    className="h-8 w-44 text-xs"
                    value={r.slotId || ''}
                    onChange={async (e) => {
                      const slot = slots.find((s) => s.id === e.target.value)
                      if (!slot) return
                      try {
                        await assignParticipantToSlot(eventId, r.id, slot, r.uid)
                        toast.success(`Assigned ${r.name} to ${slot.name}`)
                      } catch (err) {
                        toast.error((err as Error).message)
                      }
                    }}
                  >
                    <option value="">Select slot...</option>
                    {slots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.assignedCount}/{s.capacity || '∞'})
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Multi-Day Session Scheduler */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Event Schedule & Conflict Detection
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAddSession} className="grid gap-2 sm:grid-cols-5">
              <Input
                required
                placeholder="Session Title"
                value={sessionForm.title}
                onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
              />
              <Input
                placeholder="Day"
                value={sessionForm.day}
                onChange={(e) => setSessionForm({ ...sessionForm, day: e.target.value })}
              />
              <Input
                required
                placeholder="Room"
                value={sessionForm.room}
                onChange={(e) => setSessionForm({ ...sessionForm, room: e.target.value })}
              />
              <Input
                type="datetime-local"
                value={sessionForm.startAt}
                onChange={(e) => setSessionForm({ ...sessionForm, startAt: e.target.value })}
              />
              <Button type="submit">Add Session</Button>
            </form>
            <div className="grid gap-2 sm:grid-cols-2">
              {sessions.map((s) => (
                <div key={s.id} className="rounded-lg border p-3 text-sm">
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.day} · {s.room} · {formatDateTime(s.startAt)}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </EventAdminLayout>
  )
}
