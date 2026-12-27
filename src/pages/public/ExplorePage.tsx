import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, CalendarX2 } from 'lucide-react'
import { AppFooter, PublicHeader } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { EventCard } from './HomePage'
import { subscribePublicEvents } from '@/services/events'
import { EVENT_CATEGORIES, EVENT_TYPE_LABELS } from '@/lib/roles'
import type { PublicEventProjection } from '@/types'

const PAGE_SIZE = 9

export function ExplorePage() {
  const [searchParams] = useSearchParams()
  const [events, setEvents] = useState<PublicEventProjection[]>([])
  const [loading, setLoading] = useState(true)

  const [queryText, setQueryText] = useState(searchParams.get('q') || '')
  const [typeFilter, setTypeFilter] = useState(searchParams.get('type') || 'all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [modeFilter, setModeFilter] = useState(searchParams.get('mode') || 'all')
  const [priceFilter, setPriceFilter] = useState('all')
  const [timelineFilter, setTimelineFilter] = useState('all')
  const [participationFilter, setParticipationFilter] = useState('all')
  const [regStatusFilter, setRegStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [sortBy, setSortBy] = useState<'date_asc' | 'date_desc' | 'popular'>('date_asc')
  const [page, setPage] = useState(1)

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

  const filtered = useMemo(() => {
    const q = queryText.toLowerCase().trim()
    const now = Date.now()

    return events
      .filter((ev) => {
        if (q) {
          const hay = [ev.title, ev.orgName, ev.collegeName, ev.city, ev.venueName, ev.category]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        if (typeFilter !== 'all' && ev.type !== typeFilter) return false
        if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false
        if (modeFilter !== 'all' && ev.mode !== modeFilter) return false
        if (priceFilter === 'free' && !ev.isFree) return false
        if (priceFilter === 'paid' && ev.isFree) return false
        if (participationFilter !== 'all' && ev.participationType !== participationFilter) return false
        if (regStatusFilter === 'open' && ev.status !== 'published') return false
        if (regStatusFilter === 'paused' && ev.status !== 'paused') return false
        if (dateFilter && !(ev.startAt || '').startsWith(dateFilter)) return false

        const startMs = new Date(ev.startAt).getTime()
        const endMs = new Date(ev.endAt || ev.startAt).getTime()
        if (timelineFilter === 'upcoming' && startMs <= now) return false
        if (timelineFilter === 'ongoing' && !(startMs <= now && endMs >= now)) return false
        if (timelineFilter === 'completed' && endMs >= now && ev.status !== 'completed') return false

        return true
      })
      .sort((a, b) => {
        if (sortBy === 'popular') return (b.registeredCount || 0) - (a.registeredCount || 0)
        if (sortBy === 'date_desc') return (b.startAt || '').localeCompare(a.startAt || '')
        return (a.startAt || '').localeCompare(b.startAt || '')
      })
  }, [
    events,
    queryText,
    typeFilter,
    categoryFilter,
    modeFilter,
    priceFilter,
    timelineFilter,
    participationFilter,
    regStatusFilter,
    dateFilter,
    sortBy,
  ])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const resetFilters = () => {
    setQueryText('')
    setTypeFilter('all')
    setCategoryFilter('all')
    setModeFilter('all')
    setPriceFilter('all')
    setTimelineFilter('all')
    setParticipationFilter('all')
    setRegStatusFilter('all')
    setDateFilter('')
    setPage(1)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Explore Events</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Discover hackathons, workshops, conferences, and campus festivals.
            </p>
          </div>
          <span className="text-sm text-muted-foreground">{filtered.length} events found</span>
        </div>

        <div className="mt-6 rounded-2xl border bg-card p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                value={queryText}
                onChange={(e) => {
                  setQueryText(e.target.value)
                  setPage(1)
                }}
                placeholder="Search by event name, college, organizer, or city..."
                className="pl-9"
              />
            </div>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="all">All Event Types</option>
              {Object.entries(EVENT_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
            <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="all">All Categories</option>
              {EVENT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
              <option value="all">All Modes</option>
              <option value="offline">Offline</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </Select>
            <Select value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)}>
              <option value="all">Free & Paid</option>
              <option value="free">Free Only</option>
              <option value="paid">Paid Only</option>
            </Select>
            <Select value={timelineFilter} onChange={(e) => setTimelineFilter(e.target.value)}>
              <option value="all">All Timelines</option>
              <option value="upcoming">Upcoming</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
            </Select>
            <Select value={participationFilter} onChange={(e) => setParticipationFilter(e.target.value)}>
              <option value="all">Individual / Team</option>
              <option value="individual">Individual</option>
              <option value="team">Team</option>
              <option value="both">Both</option>
            </Select>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
            />
            <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)}>
              <option value="date_asc">Soonest First</option>
              <option value="date_desc">Latest First</option>
              <option value="popular">Most Registered</option>
            </Select>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Real-time Firestore catalog
            </span>
            <button type="button" onClick={resetFilters} className="text-primary hover:underline">
              Clear filters
            </button>
          </div>
        </div>

        <div className="mt-6">
          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
              <Skeleton className="h-72" />
            </div>
          ) : paginated.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title="No matching events"
              description="Try clearing some filters or searching with a broader term."
              action={
                <Button variant="outline" onClick={resetFilters}>
                  Reset Filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {paginated.map((ev) => (
                  <EventCard key={ev.id} event={ev} />
                ))}
              </div>
              {totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      <AppFooter />
    </div>
  )
}
