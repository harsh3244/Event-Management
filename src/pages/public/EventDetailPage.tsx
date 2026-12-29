import { safeExternalUrl } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Bookmark,
  Calendar,
  Download,
  ExternalLink,
  Globe,
  MapPin,
  Share2,
  ShieldCheck,
  Users,
  Video,
  XCircle,
  CheckCircle2,
  Search,
} from 'lucide-react'
import { AppFooter, PublicHeader } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import {
  buildPublicProjection,
  fetchEventBySlugOrId,
  fetchPrivateMeetingLink,
  toggleBookmark,
} from '@/services/events'
import { subscribeEventCollection, verifyCertificateById } from '@/services/modules'
import { EVENT_TYPE_LABELS } from '@/lib/roles'
import { downloadTextFile, formatDateTime, generateIcsContent, safeImageUrl, whatsappShareUrl } from '@/lib/utils'
import { db } from '@/lib/firebase'
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore'
import type { CertificateRecord, EventSession, OpenVenueEvent, RegistrationRecord } from '@/types'

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [event, setEvent] = useState<OpenVenueEvent | null>(null)
  const [sessions, setSessions] = useState<EventSession[]>([])
  const [myReg, setMyReg] = useState<RegistrationRecord | null>(null)
  const [meetingLink, setMeetingLink] = useState<string | null>(null)
  const [bookmarked, setBookmarked] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return
    let active = true
    setLoading(true)
    setEvent(null)
    setMyReg(null)
    setMeetingLink(null)
    setBookmarked(false)
    setSessions([])
    let unsubSessions: (() => void) | null = null
    fetchEventBySlugOrId(slug)
      .then(async (ev) => {
        if (!active) return
        setEvent(ev)
        setLoading(false)
        if (!ev) return
        unsubSessions = subscribeEventCollection<EventSession>(ev.id, 'sessions', setSessions)
        if (user) {
          const [regSnap, bmSnap] = await Promise.all([
            getDoc(doc(db, 'events', ev.id, 'registrations', user.uid)),
            getDoc(doc(db, 'users', user.uid, 'bookmarks', ev.id)),
          ])
          if (!active) return
          if (regSnap.exists()) setMyReg(regSnap.data() as RegistrationRecord)
          setBookmarked(bmSnap.exists())
          const link = await fetchPrivateMeetingLink(ev.id)
          if (active) setMeetingLink(link)
        }
      })
      .catch(() => { if (active) setLoading(false) })

    return () => {
      active = false
      if (unsubSessions) unsubSessions()
    }
  }, [slug, user])

  const handleBookmark = async () => {
    if (!user || !event) {
      navigate(`/login?redirect=/events/${slug}`)
      return
    }
    try {
      await toggleBookmark(user.uid, buildPublicProjection(event), !bookmarked)
      setBookmarked(!bookmarked)
      toast.success(bookmarked ? 'Removed from bookmarks' : 'Event saved to bookmarks')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleDownloadIcs = () => {
    if (!event) return
    const ics = generateIcsContent({
      uid: event.id,
      title: event.title,
      description: event.description,
      location: event.venueName || event.city || 'Online',
      startAt: event.startAt,
      endAt: event.endAt,
    })
    downloadTextFile(`${event.slug}.ics`, ics, 'text/calendar;charset=utf-8')
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <PublicHeader />
        <div className="mx-auto w-full max-w-5xl space-y-4 p-6">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="flex min-h-screen flex-col">
        <PublicHeader />
        <div className="mx-auto max-w-xl px-4 py-20 text-center">
          <h1 className="text-2xl font-bold">Event not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This event may be private, still in draft, or removed.
          </p>
          <Link to="/explore" className="mt-5 inline-block">
            <Button>Browse Public Events</Button>
          </Link>
        </div>
        <AppFooter />
      </div>
    )
  }

  const shareUrl = typeof window !== 'undefined' ? window.location.href : ''

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {safeImageUrl(event.bannerUrl) && (
          <img
            src={safeImageUrl(event.bannerUrl)}
            alt={event.title}
            className="mb-6 h-56 w-full rounded-2xl border object-cover sm:h-72"
          />
        )}

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{EVENT_TYPE_LABELS[event.type] || event.type}</Badge>
                <Badge variant="outline" className="capitalize">
                  {event.mode}
                </Badge>
                <Badge variant={event.status === 'published' ? 'success' : 'secondary'}>
                  {event.status}
                </Badge>
              </div>
              <h1 className="mt-3 text-2xl font-bold sm:text-4xl">{event.title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Organized by <strong className="text-foreground">{event.orgName}</strong>
                {event.collegeName ? ` · ${event.collegeName}` : ''}
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>About this Event</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {event.description}
                {user && (
                  <button
                    type="button"
                    className="w-full pt-1 text-center text-[11px] text-muted-foreground hover:text-destructive hover:underline"
                    onClick={async () => {
                      await addDoc(collection(db, 'abuseReports'), {
                        eventId: event.id,
                        eventTitle: event.title,
                        reporterUid: user.uid,
                        reason: 'Flagged from event detail page',
                        createdAt: serverTimestamp(),
                      })
                      toast.success('Report submitted to platform moderators.')
                    }}
                  >
                    Report an issue with this event
                  </button>
                )}
              </CardContent>
            </Card>

            {sessions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Event Schedule</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {sessions.map((s) => (
                    <div key={s.id} className="flex flex-col justify-between gap-2 rounded-lg border p-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-medium">{s.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {s.day} · {formatDateTime(s.startAt)} · {s.room}
                          {s.speaker ? ` · Speaker: ${s.speaker}` : ''}
                        </p>
                      </div>
                      <Badge variant="secondary" className="w-fit capitalize">
                        {s.type}
                      </Badge>
                    </div>
                  ))}
                  {user && (
                  <button
                    type="button"
                    className="w-full pt-1 text-center text-[11px] text-muted-foreground hover:text-destructive hover:underline"
                    onClick={async () => {
                      await addDoc(collection(db, 'abuseReports'), {
                        eventId: event.id,
                        eventTitle: event.title,
                        reporterUid: user.uid,
                        reason: 'Flagged from event detail page',
                        createdAt: serverTimestamp(),
                      })
                      toast.success('Report submitted to platform moderators.')
                    }}
                  >
                    Report an issue with this event
                  </button>
                )}
              </CardContent>
              </Card>
            )}

            {event.hackathon && event.modules?.hackathon && (
              <Card>
                <CardHeader>
                  <CardTitle>Hackathon Tracks & Prizes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {event.hackathon.tracks.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {event.hackathon.tracks.map((t) => (
                        <Badge key={t} variant="outline">
                          {t}
                        </Badge>
                      ))}
                    </div>
                  )}
                  {event.hackathon.prizes.map((p, idx) => (
                    <div key={idx} className="rounded-lg border p-3">
                      <p className="font-semibold">
                        {p.title} — {p.reward}
                      </p>
                      {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
                    </div>
                  ))}
                  {user && (
                  <button
                    type="button"
                    className="w-full pt-1 text-center text-[11px] text-muted-foreground hover:text-destructive hover:underline"
                    onClick={async () => {
                      await addDoc(collection(db, 'abuseReports'), {
                        eventId: event.id,
                        eventTitle: event.title,
                        reporterUid: user.uid,
                        reason: 'Flagged from event detail page',
                        createdAt: serverTimestamp(),
                      })
                      toast.success('Report submitted to platform moderators.')
                    }}
                  >
                    Report an issue with this event
                  </button>
                )}
              </CardContent>
              </Card>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-4">
            <Card className="sticky top-24">
              <CardContent className="space-y-4 p-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-2xl font-bold">
                    {event.isFree ? 'Free' : `${event.currency} ${event.feeAmount}`}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {event.registeredCount || 0}
                    {event.capacity > 0 ? ` / ${event.capacity} seats` : ' registered'}
                  </span>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Calendar className="mt-0.5 h-4 w-4 text-primary" />
                    <div>
                      <p className="font-medium">Start: {formatDateTime(event.startAt, event.timezone)}</p>
                      <p className="text-xs text-muted-foreground">
                        End: {formatDateTime(event.endAt, event.timezone)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 text-primary" />
                    <div>
                      <p className="font-medium">
                        {event.mode === 'online' ? 'Online Event' : event.venueName || 'Venue TBA'}
                      </p>
                      {event.address && (
                        <p className="text-xs text-muted-foreground">{event.address}</p>
                      )}
                      {event.mapsUrl && (
                        <a
                          href={safeExternalUrl(event.mapsUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          Open Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 text-primary" />
                    <span className="capitalize">
                      {event.participationType} participation
                      {event.participationType !== 'individual'
                        ? ` (${event.minTeamSize}–${event.maxTeamSize} members)`
                        : ''}
                    </span>
                  </div>
                  {event.eligibility && (
                    <div className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-primary" />
                      <span>Eligibility: {event.eligibility}</span>
                    </div>
                  )}
                </div>

                {meetingLink && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                      <Video className="h-3.5 w-3.5" />
                      Private Meeting Link (Unlocked)
                    </p>
                    <a
                      href={safeExternalUrl(meetingLink)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block truncate underline"
                    >
                      {meetingLink}
                    </a>
                  </div>
                )}

                {myReg ? (
                  <div className="space-y-2">
                    <div className="rounded-lg border bg-primary/5 p-3 text-xs">
                      <p className="font-semibold">
                        Status: <span className="uppercase text-primary">{myReg.status}</span>
                      </p>
                      <p className="mt-0.5 font-mono">Pass ID: {myReg.registrationId}</p>
                    </div>
                    <Link to="/participant/tickets" className="block">
                      <Button className="w-full">View QR Pass & Dashboard</Button>
                    </Link>
                  </div>
                ) : event.status === 'published' ? (
                  <Link
                    to={
                      user
                        ? `/events/${encodeURIComponent(event.id)}/register`
                        : `/login?redirect=${encodeURIComponent(`/events/${encodeURIComponent(event.id)}/register`)}`
                    }
                    className="block"
                  >
                    <Button className="w-full" size="lg">
                      Register Now
                    </Button>
                  </Link>
                ) : (
                  <Button className="w-full" disabled>
                    Registrations {event.status}
                  </Button>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <Button variant="outline" size="sm" onClick={handleBookmark}>
                    <Bookmark className={`h-4 w-4 ${bookmarked ? 'fill-primary text-primary' : ''}`} />
                    {bookmarked ? 'Saved' : 'Save'}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleDownloadIcs}>
                    <Download className="h-4 w-4" />
                    .ICS
                  </Button>
                  <a
                    href={whatsappShareUrl(`Check out ${event.title} on OpenVenue: ${shareUrl}`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm" className="w-full">
                      <Share2 className="h-4 w-4" />
                      Share
                    </Button>
                  </a>
                </div>
                {user && (
                  <button
                    type="button"
                    className="w-full pt-1 text-center text-[11px] text-muted-foreground hover:text-destructive hover:underline"
                    onClick={async () => {
                      await addDoc(collection(db, 'abuseReports'), {
                        eventId: event.id,
                        eventTitle: event.title,
                        reporterUid: user.uid,
                        reason: 'Flagged from event detail page',
                        createdAt: serverTimestamp(),
                      })
                      toast.success('Report submitted to platform moderators.')
                    }}
                  >
                    Report an issue with this event
                  </button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  )
}

export function VerifyCertificatePage() {
  const { certificateId: routeCertId } = useParams<{ certificateId?: string }>()
  const [certInput, setCertInput] = useState(routeCertId || '')
  const [result, setResult] = useState<CertificateRecord | null | undefined>(undefined)
  const [loading, setLoading] = useState(false)

  const runVerify = async (id: string) => {
    if (!id.trim()) return
    setLoading(true)
    try {
      const found = await verifyCertificateById(id)
      setResult(found)
    } catch (err) {
      toast.error((err as Error).message)
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (routeCertId) runVerify(routeCertId)
  }, [routeCertId])

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12">
        <Card>
          <CardHeader>
            <ShieldCheck className="h-8 w-8 text-primary" />
            <CardTitle className="mt-2 text-2xl">Verify OpenVenue Certificate</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                runVerify(certInput)
              }}
              className="flex gap-2"
            >
              <Input
                value={certInput}
                onChange={(e) => setCertInput(e.target.value)}
                placeholder="Enter Certificate ID (e.g., OV-CERT-2026-XXXXXX)"
              />
              <Button type="submit" disabled={loading}>
                <Search className="h-4 w-4" />
                {loading ? 'Checking...' : 'Verify'}
              </Button>
            </form>

            {result === null && (
              <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
                <XCircle className="mt-0.5 h-5 w-5 text-destructive" />
                <div>
                  <p className="font-semibold text-destructive">Certificate Not Found</p>
                  <p className="text-muted-foreground">
                    No issued certificate matches this ID in the OpenVenue registry.
                  </p>
                </div>
              </div>
            )}

            {result && result.revoked && (
              <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
                <XCircle className="mt-0.5 h-5 w-5 text-destructive" />
                <div>
                  <p className="font-semibold text-destructive">Certificate Revoked</p>
                  <p className="text-muted-foreground">
                    Certificate <strong>{result.certificateId}</strong> was revoked.{' '}
                    {result.revokedReason ? `Reason: ${result.revokedReason}` : ''}
                  </p>
                </div>
              </div>
            )}

            {result && !result.revoked && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-sm">
                <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                  Authentic Verified Certificate
                </div>
                <p>
                  <strong>Recipient:</strong> {result.recipientName}
                </p>
                <p>
                  <strong>Event:</strong> {result.eventTitle}
                </p>
                <p>
                  <strong>Type:</strong> {result.type}
                </p>
                <p>
                  <strong>Certificate ID:</strong> <code>{result.certificateId}</code>
                </p>
                <p>
                  <strong>Issued On:</strong> {new Date(result.issuedAt).toLocaleDateString()}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <AppFooter />
    </div>
  )
}
