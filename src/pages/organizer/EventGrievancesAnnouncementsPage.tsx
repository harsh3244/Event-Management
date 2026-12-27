import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Megaphone, MessageSquareWarning, Send } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import {
  createGrievanceTicket,
  postAnnouncement,
  subscribeEventCollection,
  updateGrievanceTicket,
} from '@/services/modules'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { GrievanceStatus, GrievanceTicket } from '@/types'

export function EventGrievancesAnnouncementsPage() {
  const { eventId, event, member, loading } = useOrganizerEventContext()
  const { user, profile } = useAuth()
  const [scopeTab, setScopeTab] = useState<'participant' | 'internal'>('participant')
  const [tickets, setTickets] = useState<GrievanceTicket[]>([])
  const [announcements, setAnnouncements] = useState<
    Array<{ id: string; title: string; body: string; audience: string }>
  >([])

  const [internalForm, setInternalForm] = useState({
    category: 'Logistics',
    subject: '',
    description: '',
    priority: 'High' as 'Low' | 'Medium' | 'High' | 'Critical',
    assignedDepartment: 'Operations',
  })

  const [annForm, setAnnForm] = useState({
    title: '',
    body: '',
    audience: 'all' as 'all' | 'participants' | 'staff',
  })

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventCollection<GrievanceTicket>(eventId, 'grievances', setTickets)
    const u2 = subscribeEventCollection<{
      id: string
      title: string
      body: string
      audience: string
    }>(eventId, 'announcements', setAnnouncements)
    return () => {
      u1()
      u2()
    }
  }, [eventId])

  const filteredTickets = tickets.filter((t) => t.scope === scopeTab)

  const handleInternalTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    await createGrievanceTicket({
      eventId,
      scope: 'internal',
      ...internalForm,
      createdByUid: user.uid,
      createdByName: profile?.fullName || user.displayName || 'Staff',
    })
    setInternalForm({
      category: 'Logistics',
      subject: '',
      description: '',
      priority: 'High',
      assignedDepartment: 'Operations',
    })
    toast.success('Internal issue logged')
  }

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    await postAnnouncement({
      eventId,
      ...annForm,
      createdBy: user.uid,
    })
    setAnnForm({ title: '', body: '', audience: 'all' })
    toast.success('Announcement broadcast live!')
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={scopeTab === 'participant' ? 'default' : 'outline'}
                onClick={() => setScopeTab('participant')}
              >
                Participant Grievances (
                {tickets.filter((t) => t.scope === 'participant').length})
              </Button>
              <Button
                size="sm"
                variant={scopeTab === 'internal' ? 'default' : 'outline'}
                onClick={() => setScopeTab('internal')}
              >
                Internal Team Desk ({tickets.filter((t) => t.scope === 'internal').length})
              </Button>
            </div>
          </div>

          {scopeTab === 'internal' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Log Internal Team Issue</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleInternalTicket} className="grid gap-3 sm:grid-cols-2">
                  <Input
                    required
                    placeholder="Issue subject"
                    value={internalForm.subject}
                    onChange={(e) => setInternalForm({ ...internalForm, subject: e.target.value })}
                  />
                  <Select
                    value={internalForm.priority}
                    onChange={(e) =>
                      setInternalForm({
                        ...internalForm,
                        priority: e.target.value as typeof internalForm.priority,
                      })
                    }
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </Select>
                  <Textarea
                    required
                    placeholder="Describe blocker or escalation..."
                    value={internalForm.description}
                    onChange={(e) =>
                      setInternalForm({ ...internalForm, description: e.target.value })
                    }
                    className="sm:col-span-2"
                  />
                  <Button type="submit" size="sm">
                    Create Internal Ticket
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="space-y-3">
            {filteredTickets.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  <MessageSquareWarning className="mx-auto mb-2 h-6 w-6 opacity-50" />
                  No tickets in this queue.
                </CardContent>
              </Card>
            ) : (
              filteredTickets.map((t) => (
                <Card key={t.id}>
                  <CardContent className="space-y-2 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <code className="font-mono text-xs font-bold">{t.ticketNumber}</code>
                        <Badge
                          variant={
                            t.priority === 'Critical' || t.priority === 'High'
                              ? 'destructive'
                              : 'outline'
                          }
                        >
                          {t.priority}
                        </Badge>
                        <Badge variant="secondary">{t.category}</Badge>
                      </div>
                      <Select
                        className="h-8 w-44 text-xs"
                        value={t.status}
                        onChange={(e) =>
                          updateGrievanceTicket(eventId, t.id, {
                            status: e.target.value as GrievanceStatus,
                          })
                        }
                      >
                        {[
                          'Open',
                          'Assigned',
                          'In Progress',
                          'Waiting for Response',
                          'Resolved',
                          'Closed',
                        ].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <p className="font-semibold">{t.subject}</p>
                    <p className="text-xs text-muted-foreground">{t.description}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Raised by {t.createdByName}
                    </p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>

        {/* Announcements Broadcaster */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-primary" />
              Real-Time Announcements
            </CardTitle>
            <CardDescription>Broadcast updates to participants or internal staff.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <div className="space-y-1">
                <Label>Audience</Label>
                <Select
                  value={annForm.audience}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, audience: e.target.value as typeof annForm.audience })
                  }
                >
                  <option value="all">Everyone</option>
                  <option value="participants">Participants Only</option>
                  <option value="staff">Internal Staff Only</option>
                </Select>
              </div>
              <Input
                required
                placeholder="Announcement title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
              />
              <Textarea
                required
                placeholder="Message..."
                value={annForm.body}
                onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              />
              <Button type="submit" className="w-full" size="sm">
                <Send className="h-4 w-4" />
                Publish Announcement
              </Button>
            </form>

            <div className="space-y-2 border-t pt-3">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-lg border p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{a.title}</span>
                    <Badge variant="outline">{a.audience}</Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">{a.body}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </EventAdminLayout>
  )
}
