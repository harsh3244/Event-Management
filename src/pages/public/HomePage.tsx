import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Cpu,
  Globe,
  HelpCircle,
  Lock,
  MapPin,
  QrCode,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react'
import { AppFooter, PublicHeader } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton, EmptyState } from '@/components/ui/feedback'
import { subscribePublicEvents } from '@/services/events'
import { EVENT_TYPE_LABELS } from '@/lib/roles'
import { formatDateShort, safeImageUrl } from '@/lib/utils'
import type { PublicEventProjection } from '@/types'

function getUrgencyLabel(event: PublicEventProjection): string | null {
  const target = event.registrationCloseAt || event.startAt
  if (!target) return null
  const diffDays = Math.ceil((new Date(target).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  if (Number.isNaN(diffDays)) return null
  if (diffDays < 0) return null
  if (diffDays === 0) return 'Starts today'
  if (diffDays <= 14) return `${diffDays} day${diffDays === 1 ? '' : 's'} left`
  return null
}

export function EventCard({ event }: { event: PublicEventProjection }) {
  const urgency = getUrgencyLabel(event)
  const orgInitial = (event.orgName || 'O').trim().charAt(0).toUpperCase()
  const fillPct =
    event.capacity > 0
      ? Math.min(100, Math.round(((event.registeredCount || 0) / event.capacity) * 100))
      : null

  const safeBanner = safeImageUrl(event.bannerUrl)
  const safeLogo = safeImageUrl(event.logoUrl)

  return (
    <Link to={`/events/${event.slug}`} className="group block h-full">
      <Card className="flex h-full flex-col overflow-hidden border-border/80 transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-lg">
        <div className="relative h-36 w-full overflow-hidden border-b bg-slate-900">
          {safeBanner ? (
            <img
              src={safeBanner}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 p-4 text-white">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
                  {EVENT_TYPE_LABELS[event.type] || event.type}
                </span>
                {urgency && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                    <Clock className="h-3 w-3" />
                    {urgency}
                  </span>
                )}
              </div>
              <p className="line-clamp-1 text-xs font-medium text-blue-200/90">
                {event.category}
              </p>
            </div>
          )}

          <div className="absolute right-3 top-3 flex gap-1.5">
            {event.featured && <Badge variant="warning">Featured</Badge>}
            <Badge variant={event.isFree ? 'success' : 'secondary'}>
              {event.isFree ? 'Free' : `${event.currency} ${event.feeAmount}`}
            </Badge>
          </div>
        </div>

        <CardContent className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex items-center gap-2.5">
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt={event.orgName}
                  className="h-8 w-8 rounded-lg border object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-primary/10 text-xs font-bold text-primary">
                  {orgInitial}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-muted-foreground">
                  {event.orgName}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="capitalize font-semibold text-foreground">{event.mode}</span>
                  <span>•</span>
                  <span className="capitalize">{event.participationType}</span>
                </div>
              </div>
            </div>

            <h3 className="mt-3 line-clamp-2 text-base font-semibold leading-snug text-foreground group-hover:text-primary">
              {event.title}
            </h3>

            {event.eligibility && (
              <p className="mt-1.5 line-clamp-1 text-xs text-muted-foreground">
                {event.eligibility}
              </p>
            )}
          </div>

          <div className="mt-4 space-y-2.5 border-t pt-3 text-xs text-muted-foreground">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 truncate">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
                {formatDateShort(event.startAt)}
              </span>
              <span className="inline-flex items-center gap-1 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                {event.mode === 'online'
                  ? 'Online'
                  : event.city || event.venueName || 'Campus TBA'}
              </span>
            </div>

            {fillPct !== null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            )}

            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-foreground">
                {event.registeredCount || 0}
                {event.capacity > 0 ? ` / ${event.capacity}` : ''} registered
              </span>
              <span className="font-semibold text-primary group-hover:underline">
                View & Register →
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

const WORKFLOW_STAGES = [
  {
    id: 'register',
    label: '01 · Register',
    title: 'Transactional Seat & Waitlist Lock',
    desc: 'Custom form questions, eligibility checks, and atomic seat reservations prevent overbooking.',
    badge: 'OV-YYYY-NNNNNN',
    icon: Ticket,
  },
  {
    id: 'pass',
    label: '02 · QR Pass',
    title: 'Private Tokenized Event Pass',
    desc: 'Every approved attendee gets an offline-ready pass, allotted workshop slot, and venue floor pin.',
    badge: 'Tokenized QR',
    icon: QrCode,
  },
  {
    id: 'checkin',
    label: '03 · Gate Scan',
    title: 'Live Camera Check-In & Sync',
    desc: 'Coordinators scan passes at the gate with duplicate prevention and offline queue resilience.',
    badge: 'Live Check-In',
    icon: ScanLine,
  },
  {
    id: 'verify',
    label: '04 · Certify',
    title: 'QR-Verifiable PDF Certificates',
    desc: 'Organizers issue tamper-evident certificates backed by a public verification registry.',
    badge: 'Verified Registry',
    icon: Award,
  },
] as const

function AnimatedLifecyclePreview() {
  const [activeIdx, setActiveIdx] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % WORKFLOW_STAGES.length)
    }, 3600)
    return () => clearInterval(timer)
  }, [])

  const stage = WORKFLOW_STAGES[activeIdx]

  return (
    <div className="rounded-2xl border bg-card/95 p-5 shadow-lg backdrop-blur-md">
      <div className="flex flex-wrap gap-1.5">
        {WORKFLOW_STAGES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
              idx === activeIdx
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mt-4 min-h-[175px] rounded-xl border bg-slate-950 p-5 text-white relative overflow-hidden">
        {/* Ambient scan line on Gate Scan stage */}
        {stage.id === 'checkin' && (
          <motion.div
            initial={{ top: '10%' }}
            animate={{ top: ['10%', '88%', '10%'] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute inset-x-4 h-0.5 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22d3ee]"
          />
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={stage.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="flex h-full flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 text-cyan-300">
                <stage.icon className="h-5 w-5" />
              </div>
              <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-cyan-200">
                {stage.badge}
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-white">{stage.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{stage.desc}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export function HomePage() {
  const [events, setEvents] = useState<PublicEventProjection[]>([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState('')
  const [feedTab, setFeedTab] = useState<'all' | 'hackathon' | 'workshop' | 'techfest' | 'seminar'>('all')
  const navigate = useNavigate()

  useEffect(() => {
    const unsub = subscribePublicEvents(
      (list) => {
        setEvents(list)
        setLoading(false)
      },
      () => setLoading(false),
    )
    return () => unsub()
  }, [])

  const tabbedEvents = useMemo(() => {
    if (feedTab === 'all') return events.slice(0, 6)
    return events.filter((e) => e.type === feedTab).slice(0, 6)
  }, [events, feedTab])

  const featuredEvents = useMemo(() => events.filter((e) => e.featured).slice(0, 3), [events])

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(searchText.trim())}`)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />

      {/* Split Hero with Ambient Motion & Interactive Lifecycle Preview */}
      <section className="hero-grid-bg relative overflow-hidden border-b bg-gradient-to-b from-blue-50/70 via-background to-background py-14 dark:from-slate-900/60 sm:py-20">
        {/* Ambient animated gradient orbs */}
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl"
        />
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, -24, 0], y: [0, 22, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -right-24 bottom-4 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium shadow-sm">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Open Source · Role-Secured · Free to Use</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:leading-[1.12]">
              Discover, host, and manage{' '}
              <span className="bg-gradient-to-r from-blue-600 via-primary to-cyan-500 bg-clip-text text-transparent">
                every campus &amp; tech event
              </span>{' '}
              in one place.
            </h1>

            <p className="mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              OpenVenue unifies public event discovery, transactional registration passes, QR gate
              check-in, interactive venue floor maps, hackathon judging, and verified certificates.
            </p>

            <form
              onSubmit={handleHeroSearch}
              className="mt-7 flex max-w-xl flex-col gap-2 rounded-2xl border bg-card p-2 shadow-sm sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search hackathons, workshops, colleges, or cities..."
                  className="border-0 pl-9 shadow-none focus-visible:ring-0"
                />
              </div>
              <Button type="submit" className="rounded-xl px-5">
                Search Events
              </Button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/explore">
                <Button size="lg" className="rounded-xl">
                  <Compass className="h-4 w-4" />
                  Explore Opportunities
                </Button>
              </Link>
              <Link to="/organizer/create-event">
                <Button variant="outline" size="lg" className="rounded-xl bg-card">
                  Host an Event Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Unique OV QR Passes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-600" />
                Server-Enforced Access Rules
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-emerald-600" />
                Public Certificate Verification
              </span>
            </div>
          </motion.div>

          {/* Right Column: Interactive Workflow Preview + 2x2 Discovery Grid */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="space-y-3.5 lg:col-span-5"
          >
            <AnimatedLifecyclePreview />

            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  title: 'Hackathons',
                  subtitle: 'Teams & judging',
                  to: '/explore?type=hackathon',
                  icon: Trophy,
                  accent: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
                },
                {
                  title: 'Workshops',
                  subtitle: 'Slots & labs',
                  to: '/explore?type=workshop',
                  icon: Cpu,
                  accent: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                },
                {
                  title: 'Campus Maps',
                  subtitle: 'Interactive pins',
                  to: '/explore?mode=offline',
                  icon: MapPin,
                  accent: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
                },
                {
                  title: 'Verify Cert',
                  subtitle: 'Authenticity check',
                  to: '/verify',
                  icon: ShieldCheck,
                  accent: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
                },
              ].map((tile) => (
                <Link
                  key={tile.title}
                  to={tile.to}
                  className="group flex items-center gap-3 rounded-xl border bg-card p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div
                    className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile.accent}`}
                  >
                    <tile.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-foreground group-hover:text-primary">
                      {tile.title}
                    </h3>
                    <p className="truncate text-[11px] text-muted-foreground">{tile.subtitle}</p>
                  </div>
                </Link>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Discovery Feed with Category Tabs */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Live Events &amp; Opportunities</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Live directory of genuine, organizer-published events.
            </p>
          </div>
          <Link to="/explore" className="text-sm font-semibold text-primary hover:underline">
            Explore all events →
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              ['all', 'All Upcoming'],
              ['hackathon', 'Hackathons'],
              ['workshop', 'Workshops'],
              ['techfest', 'Tech Fests'],
              ['seminar', 'Seminars'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFeedTab(key)}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors ${
                feedTab === key
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-80 rounded-xl" />
              <Skeleton className="h-80 rounded-xl" />
              <Skeleton className="h-80 rounded-xl" />
            </div>
          ) : tabbedEvents.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title={
                feedTab === 'all'
                  ? 'No public events published yet'
                  : `No published ${feedTab} events right now`
              }
              description="OpenVenue displays only genuine published events. Launch your first event in the Organizer Studio to appear here immediately."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link to="/organizer/create-event">
                    <Button>Create &amp; Publish Event</Button>
                  </Link>
                  {feedTab !== 'all' && (
                    <Button variant="outline" onClick={() => setFeedTab('all')}>
                      Show All Categories
                    </Button>
                  )}
                </div>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {tabbedEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          )}
        </div>
      </section>

      {featuredEvents.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6">
          <h2 className="text-xl font-bold">Featured Flagship Events</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {/* How It Works */}
      <section className="border-y bg-muted/30 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold">Built for End-to-End Event Credibility</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Every participant, volunteer, judge, and organizer works inside role-isolated portals.
            </p>
          </div>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Configure & Publish',
                desc: 'Use the 8-step wizard to set up custom registration forms, schedules, slots, floor maps, and team roles.',
              },
              {
                step: '02',
                title: 'Register & Check In',
                desc: 'Attendees receive a unique OV registration ID, private QR pass, and interactive campus room directions.',
              },
              {
                step: '03',
                title: 'Judge, Report & Certify',
                desc: 'Conduct blind multi-judge scoring, export live Excel/PDF reports, and issue QR-verifiable certificates.',
              },
            ].map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
              >
                <Card className="h-full bg-card">
                  <CardContent className="p-6">
                    <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 font-mono text-xs font-bold text-primary">
                      STEP {item.step}
                    </span>
                    <h3 className="mt-3 text-lg font-semibold">{item.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{item.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold">Complete Operational Suite</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: QrCode,
              title: 'QR Attendance & Gate Control',
              desc: 'Camera scanner with duplicate detection, check-in reversal, and offline queue resilience.',
            },
            {
              icon: MapPin,
              title: 'Interactive Venue Floor Maps',
              desc: 'Upload multi-floor maps, pin 18 facility categories, zoom, and guide attendees.',
            },
            {
              icon: Users,
              title: 'Granular Team RBAC & Kanban',
              desc: '17 default staff roles, single-use invite links, shift assignments, and Trello-style task boards.',
            },
            {
              icon: Trophy,
              title: 'Hackathon Teams & Judging',
              desc: 'Team formation codes, locked project submissions, private judge scoring, and tie-safe leaderboards.',
            },
            {
              icon: ShieldCheck,
              title: 'Verified PDF Certificates',
              desc: 'Bulk certificate issuance with unique verification IDs and instant public QR verification.',
            },
            {
              icon: Sparkles,
              title: 'Modular Per-Event Toolkit',
              desc: 'Enable slots, grievances, budgets, sponsors, equipment inventory, and meal coupons as needed.',
            },
          ].map((feat, idx) => (
            <motion.div
              key={feat.title}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.3, delay: idx * 0.05 }}
              className="rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <feat.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold">{feat.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{feat.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* FAQ & Open Source */}
      <section className="border-t bg-muted/20 py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <HelpCircle className="h-5 w-5 text-primary" />
              Frequently Asked Questions
            </h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-xl border bg-card p-4">
                <p className="font-semibold">Can one account both organize and attend events?</p>
                <p className="mt-1 text-muted-foreground">
                  Yes. Every account can switch seamlessly between Participant and Organizer
                  workspaces, with permissions enforced independently per event.
                </p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="font-semibold">How does certificate verification prevent forgery?</p>
                <p className="mt-1 text-muted-foreground">
                  Every issued certificate writes an immutable verification ID into the public registry so
                  anyone scanning the certificate QR can verify authenticity and revocation status.
                </p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="font-semibold">Is OpenVenue free and self-hostable?</p>
                <p className="mt-1 text-muted-foreground">
                  Yes. OpenVenue is MIT-licensed and runs on free-tier infrastructure with no
                  compulsory paid plans or subscriptions required.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm">
            <div>
              <div className="flex items-center gap-2 text-primary">
                <Code2 className="h-5 w-5" />
                <span className="text-sm font-semibold">About OpenVenue &amp; Open Source</span>
              </div>
              <h3 className="mt-2 text-xl font-bold">Origin &amp; Community Contributions</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Born out of managing the Techfest IIT Bombay Robotics Workshop at Government
                Polytechnic Mumbai, OpenVenue empowers student clubs, colleges, and tech communities
                worldwide with transparent, production-grade event software.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  MIT Licensed open-source codebase
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Contributions welcome via GitHub pull requests
                </li>
                <li className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-emerald-500" />
                  Installable PWA with offline attendance queue
                </li>
              </ul>
            </div>
            <a
              href="https://github.com/harsh3244/Event-Management"
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-block"
            >
              <Button variant="outline">View Repository on GitHub</Button>
            </a>
          </div>
        </div>
      </section>

      <AppFooter />
    </div>
  )
}
