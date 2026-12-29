import { appOrigin } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Plus,
  Rocket,
  Save,
  Trash2,
} from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { createOrSaveEventWizard, fetchUserOrganizations } from '@/services/events'
import { EVENT_CATEGORIES, EVENT_TYPE_LABELS } from '@/lib/roles'
import { generateQrDataUrl } from '@/lib/qr'
import { uploadEventAsset } from '@/lib/storage'
import type {
  CustomField,
  EventMode,
  EventModulesConfig,
  EventSession,
  EventType,
  EventVisibility,
  Organization,
} from '@/types'

const STEPS = [
  'Basic Info',
  'Date & Time',
  'Venue',
  'Registration',
  'Form Builder',
  'Schedule',
  'Modules & Team',
  'Preview & Publish',
]

export function CreateEventWizardPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [saving, setSaving] = useState(false)
  const [savedEventId, setSavedEventId] = useState<string | undefined>(undefined)
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null)
  const [previewQr, setPreviewQr] = useState('')

  const [basic, setBasic] = useState({
    title: '',
    type: 'workshop' as EventType,
    category: 'Robotics & Hardware',
    description: '',
    bannerUrl: '',
    logoUrl: '',
    orgId: '',
    orgName: profile?.organization || 'Independent Organizer',
    tags: '',
    visibility: 'public' as EventVisibility,
  })

  const [timing, setTiming] = useState({
    startAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 16),
    endAt: new Date(Date.now() + 7 * 86400 * 1000 + 4 * 3600 * 1000).toISOString().slice(0, 16),
    registrationOpenAt: new Date().toISOString().slice(0, 16),
    registrationCloseAt: new Date(Date.now() + 6 * 86400 * 1000).toISOString().slice(0, 16),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
    multiDay: false,
  })

  const [venue, setVenue] = useState({
    mode: 'offline' as EventMode,
    venueName: '',
    address: '',
    city: '',
    state: '',
    collegeName: '',
    mapsUrl: '',
    meetingLink: '',
    buildingDetails: '',
    floorDetails: '',
    roomDetails: '',
    transportInfo: '',
  })

  const [regConfig, setRegConfig] = useState({
    participationType: 'individual' as 'individual' | 'team' | 'both',
    minTeamSize: 1,
    maxTeamSize: 4,
    capacity: 100,
    waitlistEnabled: true,
    approvalMode: 'auto' as 'auto' | 'manual',
    eligibility: 'Open to all students & developers',
    allowedDepartments: '',
    isFree: true,
    feeAmount: 0,
    currency: 'INR',
  })

  const [fields, setFields] = useState<CustomField[]>([])
  const [newField, setNewField] = useState<{
    label: string
    type: CustomField['type']
    required: boolean
    options: string
  }>({
    label: '',
    type: 'short_text',
    required: false,
    options: '',
  })

  const [sessions, setSessions] = useState<EventSession[]>([])
  const [newSession, setNewSession] = useState({
    title: '',
    day: 'Day 1',
    startAt: '',
    endAt: '',
    room: '',
    type: 'session' as EventSession['type'],
    speaker: '',
  })

  const [modules, setModules] = useState<EventModulesConfig>({
    slots: true,
    venueMap: true,
    hackathon: false,
    workshop: true,
    grievances: true,
    certificates: true,
    budget: false,
    sponsors: false,
    inventory: false,
    foodCoupons: false,
    accommodation: false,
    gallery: true,
  })

  useEffect(() => {
    if (!user) return
    fetchUserOrganizations(user.uid).then(setOrgs)
  }, [user])

  useEffect(() => {
    setModules((prev) => ({
      ...prev,
      hackathon: basic.type === 'hackathon' || basic.type === 'coding',
      workshop: basic.type === 'workshop' || basic.type === 'robotics',
    }))
  }, [basic.type])

  const addCustomField = () => {
    if (!newField.label.trim()) return
    setFields((prev) => [
      ...prev,
      {
        id: `fld_${Date.now()}`,
        label: newField.label.trim(),
        type: newField.type,
        required: newField.required,
        options: newField.options
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
        order: prev.length,
      },
    ])
    setNewField({ label: '', type: 'short_text', required: false, options: '' })
  }

  const addSession = () => {
    if (!newSession.title.trim()) return
    setSessions((prev) => [
      ...prev,
      {
        id: `ses_${Date.now()}`,
        ...newSession,
        startAt: newSession.startAt || timing.startAt,
        endAt: newSession.endAt || timing.endAt,
      },
    ])
    setNewSession({
      title: '',
      day: 'Day 1',
      startAt: '',
      endAt: '',
      room: '',
      type: 'session',
      speaker: '',
    })
  }

  const persistWizard = async (targetStatus: 'draft' | 'published') => {
    if (!user) return
    if (!basic.title.trim() || !basic.description.trim()) {
      toast.error('Please enter an event name and description.')
      setStep(0)
      return
    }
    setSaving(true)
    try {
      const selectedOrg = orgs.find((o) => o.id === basic.orgId)
      const id = await createOrSaveEventWizard({
        eventId: savedEventId,
        eventData: {
          title: basic.title.trim(),
          type: basic.type,
          category: basic.category,
          description: basic.description.trim(),
          bannerUrl: basic.bannerUrl.trim(),
          logoUrl: basic.logoUrl.trim(),
          orgId: selectedOrg?.id || '',
          orgName: selectedOrg?.name || basic.orgName.trim() || 'Independent Organizer',
          ownerUid: user.uid,
          tags: basic.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          visibility: basic.visibility,
          status: targetStatus,
          mode: venue.mode,
          startAt: timing.startAt,
          endAt: timing.endAt,
          registrationOpenAt: timing.registrationOpenAt,
          registrationCloseAt: timing.registrationCloseAt,
          timezone: timing.timezone,
          multiDay: timing.multiDay,
          venueName: venue.venueName,
          address: venue.address,
          city: venue.city,
          state: venue.state,
          collegeName: venue.collegeName,
          mapsUrl: venue.mapsUrl,
          buildingDetails: venue.buildingDetails,
          floorDetails: venue.floorDetails,
          roomDetails: venue.roomDetails,
          transportInfo: venue.transportInfo,
          participationType: regConfig.participationType,
          minTeamSize: Number(regConfig.minTeamSize) || 1,
          maxTeamSize: Number(regConfig.maxTeamSize) || 4,
          capacity: Number(regConfig.capacity) || 0,
          waitlistEnabled: regConfig.waitlistEnabled,
          approvalMode: regConfig.approvalMode,
          eligibility: regConfig.eligibility,
          allowedDepartments: regConfig.allowedDepartments
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean),
          isFree: regConfig.isFree,
          feeAmount: regConfig.isFree ? 0 : Number(regConfig.feeAmount) || 0,
          currency: regConfig.currency,
          modules,
          hackathon: modules.hackathon
            ? {
                tracks: ['Open Innovation'],
                problemStatements: [],
                rules: 'Original work built during the hackathon.',
                prizes: [],
                rounds: [{ id: 'r1', name: 'Final Judging' }],
                criteria: [
                  { id: 'impact', name: 'Impact', maxScore: 10, weight: 1 },
                  { id: 'execution', name: 'Execution', maxScore: 10, weight: 1 },
                  { id: 'originality', name: 'Originality', maxScore: 10, weight: 1 },
                ],
                submissionsLocked: false,
                resultsPublished: false,
              }
            : undefined,
        },
        meetingLink: venue.meetingLink,
        customFields: fields,
        sessions,
        ownerEmail: user.email || '',
        ownerName: profile?.fullName || user.displayName || 'Event Owner',
      })

      setSavedEventId(id)
      if (targetStatus === 'published') {
        const url = `${appOrigin()}/events/${id}`
        setPublishedSlug(id)
        generateQrDataUrl(url, 180).then(setPreviewQr)
        toast.success('Event published live!')
      } else {
        toast.success('Draft saved to Firestore!')
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspaceLayout mode="organizer">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Event Creation Wizard</h1>
            <p className="text-sm text-muted-foreground">
              Step {step + 1} of {STEPS.length}: {STEPS[step]}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => persistWizard('draft')} disabled={saving}>
            <Save className="h-4 w-4" />
            Save Draft
          </Button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-lg border px-2 py-2 text-left text-[11px] font-medium transition-colors ${
                idx === step
                  ? 'border-primary bg-primary/10 text-primary'
                  : idx < step
                    ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300'
                    : 'text-muted-foreground'
              }`}
            >
              <span className="block font-mono text-[10px]">0{idx + 1}</span>
              <span className="line-clamp-1">{label}</span>
            </button>
          ))}
        </div>

        <Card>
          <CardContent className="p-6">
            {step === 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Event Name *</Label>
                  <Input
                    value={basic.title}
                    onChange={(e) => setBasic({ ...basic, title: e.target.value })}
                    placeholder="e.g. Robotics Workshop — Techfest Edition"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Event Type</Label>
                  <Select
                    value={basic.type}
                    onChange={(e) => setBasic({ ...basic, type: e.target.value as EventType })}
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={basic.category}
                    onChange={(e) => setBasic({ ...basic, category: e.target.value })}
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Event Description *</Label>
                  <Textarea
                    rows={4}
                    value={basic.description}
                    onChange={(e) => setBasic({ ...basic, description: e.target.value })}
                    placeholder="Describe objectives, agenda, prerequisites, and highlights..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Organization</Label>
                  {orgs.length > 0 ? (
                    <Select
                      value={basic.orgId}
                      onChange={(e) => setBasic({ ...basic, orgId: e.target.value })}
                    >
                      <option value="">Independent ({basic.orgName})</option>
                      {orgs.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input
                      value={basic.orgName}
                      onChange={(e) => setBasic({ ...basic, orgName: e.target.value })}
                      placeholder="Organizer / College Club"
                    />
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>Visibility</Label>
                  <Select
                    value={basic.visibility}
                    onChange={(e) =>
                      setBasic({ ...basic, visibility: e.target.value as EventVisibility })
                    }
                  >
                    <option value="public">Public (listed on Explore)</option>
                    <option value="unlisted">Unlisted (direct link only)</option>
                    <option value="private">Private (invite/staff only)</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Banner Image URL or Upload</Label>
                  <Input
                    value={basic.bannerUrl}
                    onChange={(e) => setBasic({ ...basic, bannerUrl: e.target.value })}
                    placeholder="https://..."
                  />
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f || !user) return
                      try {
                        const res = await uploadEventAsset(f, `users/${user.uid}/banners/${crypto.randomUUID()}`)
                        setBasic({ ...basic, bannerUrl: res.url })
                        toast.success('Banner ready')
                      } catch (err) {
                        toast.error((err as Error).message)
                      }
                    }}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Tags (comma-separated)</Label>
                  <Input
                    value={basic.tags}
                    onChange={(e) => setBasic({ ...basic, tags: e.target.value })}
                    placeholder="robotics, iot, beginner-friendly"
                  />
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Event Start Date & Time *</Label>
                  <Input
                    type="datetime-local"
                    value={timing.startAt}
                    onChange={(e) => setTiming({ ...timing, startAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Event End Date & Time *</Label>
                  <Input
                    type="datetime-local"
                    value={timing.endAt}
                    onChange={(e) => setTiming({ ...timing, endAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Registration Opens</Label>
                  <Input
                    type="datetime-local"
                    value={timing.registrationOpenAt}
                    onChange={(e) => setTiming({ ...timing, registrationOpenAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Registration Closes</Label>
                  <Input
                    type="datetime-local"
                    value={timing.registrationCloseAt}
                    onChange={(e) => setTiming({ ...timing, registrationCloseAt: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Time Zone</Label>
                  <Input
                    value={timing.timezone}
                    onChange={(e) => setTiming({ ...timing, timezone: e.target.value })}
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={timing.multiDay}
                      onChange={(e) => setTiming({ ...timing, multiDay: e.target.checked })}
                    />
                    Multi-day event
                  </label>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Event Mode</Label>
                  <Select
                    value={venue.mode}
                    onChange={(e) => setVenue({ ...venue, mode: e.target.value as EventMode })}
                  >
                    <option value="offline">Offline (In-Person)</option>
                    <option value="online">Online</option>
                    <option value="hybrid">Hybrid</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>College / Institution Name</Label>
                  <Input
                    value={venue.collegeName}
                    onChange={(e) => setVenue({ ...venue, collegeName: e.target.value })}
                    placeholder="Government Polytechnic Mumbai"
                  />
                </div>
                {venue.mode !== 'online' && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Venue Name</Label>
                      <Input
                        value={venue.venueName}
                        onChange={(e) => setVenue({ ...venue, venueName: e.target.value })}
                        placeholder="Main Auditorium / Robotics Lab"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>City</Label>
                      <Input
                        value={venue.city}
                        onChange={(e) => setVenue({ ...venue, city: e.target.value })}
                        placeholder="Mumbai"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Complete Address</Label>
                      <Input
                        value={venue.address}
                        onChange={(e) => setVenue({ ...venue, address: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Google Maps Link</Label>
                      <Input
                        type="url"
                        value={venue.mapsUrl}
                        onChange={(e) => setVenue({ ...venue, mapsUrl: e.target.value })}
                        placeholder="https://maps.google.com/..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Building / Floor / Room Details</Label>
                      <Input
                        value={venue.roomDetails}
                        onChange={(e) => setVenue({ ...venue, roomDetails: e.target.value })}
                        placeholder="Block A · 2nd Floor · Lab 204"
                      />
                    </div>
                  </>
                )}
                {venue.mode !== 'offline' && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Private Meeting Link (protected — visible only to approved registrants)</Label>
                    <Input
                      type="url"
                      value={venue.meetingLink}
                      onChange={(e) => setVenue({ ...venue, meetingLink: e.target.value })}
                      placeholder="https://meet.google.com/..."
                    />
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Participation Format</Label>
                  <Select
                    value={regConfig.participationType}
                    onChange={(e) =>
                      setRegConfig({
                        ...regConfig,
                        participationType: e.target.value as typeof regConfig.participationType,
                      })
                    }
                  >
                    <option value="individual">Individual</option>
                    <option value="team">Team</option>
                    <option value="both">Individual & Team</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Maximum Capacity (0 = unlimited)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={regConfig.capacity}
                    onChange={(e) =>
                      setRegConfig({ ...regConfig, capacity: Number(e.target.value) })
                    }
                  />
                </div>
                {regConfig.participationType !== 'individual' && (
                  <>
                    <div className="space-y-1.5">
                      <Label>Min Team Size</Label>
                      <Input
                        type="number"
                        min={1}
                        value={regConfig.minTeamSize}
                        onChange={(e) =>
                          setRegConfig({ ...regConfig, minTeamSize: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Team Size</Label>
                      <Input
                        type="number"
                        min={1}
                        value={regConfig.maxTeamSize}
                        onChange={(e) =>
                          setRegConfig({ ...regConfig, maxTeamSize: Number(e.target.value) })
                        }
                      />
                    </div>
                  </>
                )}
                <div className="space-y-1.5">
                  <Label>Approval Mode</Label>
                  <Select
                    value={regConfig.approvalMode}
                    onChange={(e) =>
                      setRegConfig({
                        ...regConfig,
                        approvalMode: e.target.value as 'auto' | 'manual',
                      })
                    }
                  >
                    <option value="auto">Automatic Approval</option>
                    <option value="manual">Manual Organizer Approval</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Allowed Departments (comma-separated, optional)</Label>
                  <Input
                    value={regConfig.allowedDepartments}
                    onChange={(e) =>
                      setRegConfig({ ...regConfig, allowedDepartments: e.target.value })
                    }
                    placeholder="AIML, CO, IT"
                  />
                </div>
                <div className="flex items-center gap-6 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={regConfig.waitlistEnabled}
                      onChange={(e) =>
                        setRegConfig({ ...regConfig, waitlistEnabled: e.target.checked })
                      }
                    />
                    Enable FIFO Waitlist when full
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={regConfig.isFree}
                      onChange={(e) => setRegConfig({ ...regConfig, isFree: e.target.checked })}
                    />
                    Free Registration
                  </label>
                </div>
                {!regConfig.isFree && (
                  <div className="space-y-1.5">
                    <Label>Fee Amount ({regConfig.currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={regConfig.feeAmount}
                      onChange={(e) =>
                        setRegConfig({ ...regConfig, feeAmount: Number(e.target.value) })
                      }
                    />
                  </div>
                )}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Base fields (Name, Email, Mobile, College, Department, Year, Enrollment No) are
                  included automatically. Add custom questions below.
                </p>
                <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-4">
                  <Input
                    placeholder="Question label"
                    value={newField.label}
                    onChange={(e) => setNewField({ ...newField, label: e.target.value })}
                    className="sm:col-span-2"
                  />
                  <Select
                    value={newField.type}
                    onChange={(e) =>
                      setNewField({ ...newField, type: e.target.value as CustomField['type'] })
                    }
                  >
                    <option value="short_text">Short Text</option>
                    <option value="long_text">Long Text</option>
                    <option value="email">Email</option>
                    <option value="mobile">Mobile</option>
                    <option value="dropdown">Dropdown</option>
                    <option value="radio">Radio</option>
                    <option value="checkbox">Checkbox</option>
                    <option value="date">Date</option>
                    <option value="number">Number</option>
                    <option value="url">URL</option>
                    <option value="file">File Upload</option>
                  </Select>
                  <Button type="button" onClick={addCustomField}>
                    <Plus className="h-4 w-4" />
                    Add Field
                  </Button>
                  {(newField.type === 'dropdown' || newField.type === 'radio') && (
                    <Input
                      placeholder="Options (comma-separated: Small, Medium, Large)"
                      value={newField.options}
                      onChange={(e) => setNewField({ ...newField, options: e.target.value })}
                      className="sm:col-span-3"
                    />
                  )}
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={newField.required}
                      onChange={(e) => setNewField({ ...newField, required: e.target.checked })}
                    />
                    Required
                  </label>
                </div>

                {fields.length > 0 && (
                  <div className="space-y-2">
                    {fields.map((f, idx) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm"
                      >
                        <div>
                          <span className="font-medium">{f.label}</span>{' '}
                          <Badge variant="outline" className="ml-2">
                            {f.type}
                          </Badge>
                          {f.required && (
                            <Badge variant="warning" className="ml-1">
                              Required
                            </Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setFields(fields.filter((_, i) => i !== idx))}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
                  <Input
                    placeholder="Session title"
                    value={newSession.title}
                    onChange={(e) => setNewSession({ ...newSession, title: e.target.value })}
                  />
                  <Input
                    placeholder="Day (e.g. Day 1)"
                    value={newSession.day}
                    onChange={(e) => setNewSession({ ...newSession, day: e.target.value })}
                  />
                  <Input
                    placeholder="Room / Hall"
                    value={newSession.room}
                    onChange={(e) => setNewSession({ ...newSession, room: e.target.value })}
                  />
                  <Input
                    placeholder="Speaker / Mentor"
                    value={newSession.speaker}
                    onChange={(e) => setNewSession({ ...newSession, speaker: e.target.value })}
                  />
                  <Select
                    value={newSession.type}
                    onChange={(e) =>
                      setNewSession({ ...newSession, type: e.target.value as EventSession['type'] })
                    }
                  >
                    <option value="session">Session</option>
                    <option value="workshop">Workshop</option>
                    <option value="talk">Speaker Talk</option>
                    <option value="round">Round</option>
                    <option value="break">Break</option>
                  </Select>
                  <Button type="button" onClick={addSession}>
                    <Plus className="h-4 w-4" />
                    Add Session
                  </Button>
                </div>

                {sessions.map((s, idx) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.day} · {s.room || 'TBA'} · {s.type} {s.speaker ? `· ${s.speaker}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setSessions(sessions.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {step === 6 && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Choose which management modules are active for this event. You can invite team
                  members and assign roles immediately after saving or publishing.
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(Object.keys(modules) as Array<keyof EventModulesConfig>).map((modKey) => (
                    <label
                      key={modKey}
                      className="flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm hover:bg-muted/50"
                    >
                      <span className="capitalize font-medium">{modKey}</span>
                      <input
                        type="checkbox"
                        checked={modules[modKey]}
                        onChange={(e) => setModules({ ...modules, [modKey]: e.target.checked })}
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {step === 7 && (
              <div className="space-y-5">
                {publishedSlug ? (
                  <div className="flex flex-col items-center space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
                    <CheckCircle2 className="h-10 w-10 text-emerald-600" />
                    <h3 className="text-xl font-bold">Event Published Successfully!</h3>
                    <p className="text-sm text-muted-foreground">
                      Share your public event page or manage registrations and team members.
                    </p>
                    {previewQr && (
                      <img src={previewQr} alt="Event QR" className="h-36 w-36 rounded-lg bg-white p-2" />
                    )}
                    <div className="flex flex-wrap justify-center gap-3">
                      <Button onClick={() => navigate(`/organizer/events/${publishedSlug}/overview`)}>
                        Open Event Control Center
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => navigate(`/events/${publishedSlug}`)}
                      >
                        <Eye className="h-4 w-4" />
                        View Public Page
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="rounded-xl border bg-muted/30 p-5 text-sm space-y-2">
                      <h3 className="text-base font-bold">{basic.title || 'Untitled Event'}</h3>
                      <p className="text-muted-foreground">
                        {EVENT_TYPE_LABELS[basic.type]} · {basic.category} · {venue.mode}
                      </p>
                      <p>
                        <strong>Capacity:</strong> {regConfig.capacity || 'Unlimited'} ·{' '}
                        <strong>Approval:</strong> {regConfig.approvalMode} ·{' '}
                        <strong>Sessions:</strong> {sessions.length} ·{' '}
                        <strong>Custom Fields:</strong> {fields.length}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        variant="outline"
                        onClick={() => persistWizard('draft')}
                        disabled={saving}
                      >
                        <Save className="h-4 w-4" />
                        Save as Draft
                      </Button>
                      <Button onClick={() => persistWizard('published')} disabled={saving}>
                        <Rocket className="h-4 w-4" />
                        {saving ? 'Publishing...' : 'Publish Event Live'}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="mt-8 flex justify-between border-t pt-4">
              <Button
                variant="outline"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Previous
              </Button>
              {step < STEPS.length - 1 && (
                <Button onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}
