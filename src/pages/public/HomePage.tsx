import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Code2,
  Compass,
  Cpu,
  Globe,
  HelpCircle,
  MapPin,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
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
import { formatDateShort } from '@/lib/utils'
import type { PublicEventProjection } from '@/types'

export function EventCard({ event }: { event: PublicEventProjection }) {
  return (
    <Link to={`/events/${event.slug}`} className="group block h-full">
      <Card className="flex h-full flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
        <div className="relative h-40 w-full overflow-hidden bg-slate-900">
          {event.bannerUrl ? (
            <img
              src={event.bannerUrl}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 p-4 text-white">
              <Badge className="w-fit bg-white/15 text-white hover:bg-white/20">
                {EVENT_TYPE_LABELS[event.type] || event.type}
              </Badge>
              <span className="line-clamp-2 text-base font-semibold text-white/95">
                {event.title}
              </span>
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
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="capitalize font-medium text-primary">{event.mode}</span>
              <span>•</span>
              <span className="truncate">{event.category}</span>
            </div>
            <h3 className="mt-1.5 line-clamp-2 text-base font-semibold text-foreground group-hover:text-primary">
              {event.title}
            </h3>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              Hosted by {event.orgName}
            </p>
          </div>

          <div className="mt-4 space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              <span>{formatDateShort(event.startAt)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              <span className="truncate">
                {event.mode === 'online'
                  ? 'Online'
                  : [event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA'}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px]">
              <span>
                {event.registeredCount || 0}
                {event.capacity > 0 ? ` / ${event.capacity}` : ''} registered
              </span>
              <span className="font-medium text-primary">View details →</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export function HomePage() {
  const [events, setEvents] = useState<PublicEventProjection[]>([])
  const [loading, setLoading] = useState(true)
  const [searchText, setSearchText] = useState('')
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

  const upcomingEvents = useMemo(() => events.slice(0, 6), [events])
  const featuredEvents = useMemo(() => events.filter((e) => e.featured).slice(0, 3), [events])
  const hackathons = useMemo(() => events.filter((e) => e.type === 'hackathon').slice(0, 3), [events])
  const workshops = useMemo(() => events.filter((e) => e.type === 'workshop').slice(0, 3), [events])

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault()
    navigate(`/explore?q=${encodeURIComponent(searchText.trim())}`)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b bg-gradient-to-b from-primary/5 via-background to-background py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-3xl text-center"
          >
            <Badge className="mb-4">Open Source Event Operations Platform</Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
              One platform. Every event.
            </h1>
            <p className="mt-4 text-base text-muted-foreground sm:text-lg">
              Run hackathons, robotics workshops, college tech fests, seminars, and conferences
              end-to-end—registrations, QR attendance, venue maps, team tasks, judging, and verified
              certificates.
            </p>

            <form
              onSubmit={handleHeroSearch}
              className="mx-auto mt-8 flex max-w-xl flex-col gap-2 rounded-2xl border bg-card p-2 shadow-sm sm:flex-row"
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
              <Button type="submit" size="default">
                Search Events
              </Button>
            </form>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link to="/explore">
                <Button variant="outline" size="lg">
                  <Compass className="h-4 w-4" />
                  Explore Events
                </Button>
              </Link>
              <Link to="/organizer/create-event">
                <Button size="lg">
                  Host an Event
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Popular Categories */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <h2 className="text-xl font-bold">Browse by Event Format</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Hackathons', query: 'type=hackathon', icon: Trophy },
            { label: 'Workshops', query: 'type=workshop', icon: Cpu },
            { label: 'Online Events', query: 'mode=online', icon: Globe },
            { label: 'Offline / Campus', query: 'mode=offline', icon: MapPin },
          ].map((cat) => (
            <Link
              key={cat.label}
              to={`/explore?${cat.query}`}
              className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/50"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <cat.icon className="h-5 w-5" />
              </div>
              <span className="text-sm font-semibold">{cat.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Live Firestore Events */}
      <section className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Upcoming Events</h2>
            <p className="text-sm text-muted-foreground">Live published events from OpenVenue.</p>
          </div>
          <Link to="/explore" className="text-sm font-medium text-primary hover:underline">
            View all →
          </Link>
        </div>

        <div className="mt-5">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          ) : upcomingEvents.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No public events published yet"
              description="Be the first organizer to launch an event on OpenVenue. Create a hackathon, workshop, or fest in minutes."
              action={
                <Link to="/organizer/create-event">
                  <Button>Create First Event</Button>
                </Link>
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          )}
        </div>
      </section>

      {featuredEvents.length > 0 && (
        <section className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6">
          <h2 className="text-xl font-bold">Featured Events</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        </section>
      )}

      {(hackathons.length > 0 || workshops.length > 0) && (
        <section className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-2">
          {hackathons.length > 0 && (
            <div>
              <h2 className="text-lg font-bold">Hackathons</h2>
              <div className="mt-4 grid gap-4">
                {hackathons.map((ev) => (
                  <EventCard key={ev.id} event={ev} />
                ))}
              </div>
            </div>
          )}
          {workshops.length > 0 && (
            <div>
              <h2 className="text-lg font-bold">Workshops</h2>
              <div className="mt-4 grid gap-4">
                {workshops.map((ev) => (
                  <EventCard key={ev.id} event={ev} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* How It Works */}
      <section className="border-t bg-muted/30 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-center text-2xl font-bold">How OpenVenue Works</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Configure & Publish',
                desc: 'Use the 8-step wizard to set up custom forms, schedules, slots, floor maps, and team permissions.',
              },
              {
                step: '02',
                title: 'Register & Check In',
                desc: 'Attendees receive a unique OV registration ID, private QR pass, and interactive room directions.',
              },
              {
                step: '03',
                title: 'Evaluate & Certify',
                desc: 'Run weighted hackathon judging, export live analytics, and issue QR-verifiable PDF certificates.',
              },
            ].map((item) => (
              <Card key={item.step}>
                <CardContent className="p-6">
                  <span className="font-mono text-xs font-bold text-primary">STEP {item.step}</span>
                  <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{item.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Features */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold">Built for Real Event Operations</h2>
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
              desc: 'Upload multi-floor maps, pin 18 facility categories, draw paths, and guide attendees.',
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
          ].map((feat) => (
            <div key={feat.title} className="rounded-xl border bg-card p-5">
              <feat.icon className="h-5 w-5 text-primary" />
              <h3 className="mt-3 font-semibold">{feat.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{feat.desc}</p>
            </div>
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
                <p className="font-semibold">Is OpenVenue free and self-hostable?</p>
                <p className="mt-1 text-muted-foreground">
                  Yes. OpenVenue is MIT-licensed and runs on Firebase Spark free tier with no
                  compulsory paid APIs or separate Node.js backend required.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-6">
            <div className="flex items-center gap-2 text-primary">
              <Code2 className="h-5 w-5" />
              <span className="text-sm font-semibold">About OpenVenue & Open Source</span>
            </div>
            <h3 className="mt-2 text-xl font-bold">Origin & Community Contributions</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Born out of managing the Techfest IIT Bombay Robotics Workshop at Government
              Polytechnic Mumbai, OpenVenue empowers student clubs, colleges, and tech communities
              worldwide.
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
            </ul>
            <a
              href="https://github.com/harsh3244/Event-Management"
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-block"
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
