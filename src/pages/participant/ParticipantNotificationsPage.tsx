import { safeAppPath } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/feedback'
import { Select } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeUserNotifications,
  type UserNotification,
} from '@/services/notifications'

export function ParticipantNotificationsPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<UserNotification[]>([])
  const [typeFilter, setTypeFilter] = useState('all')

  useEffect(() => {
    if (!user) return
    return subscribeUserNotifications(user.uid, setItems)
  }, [user])

  const filtered = items.filter((i) => typeFilter === 'all' || i.type === typeFilter)
  const unreadIds = items.filter((i) => !i.read).map((i) => i.id)

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Notifications</h1>
            <p className="text-sm text-muted-foreground">
              Real-time registration, slot, schedule, team, and certificate alerts.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-44"
            >
              <option value="all">All Types</option>
              <option value="registration">Registrations</option>
              <option value="slot">Slots</option>
              <option value="announcement">Announcements</option>
              <option value="certificate">Certificates</option>
            </Select>
            <Button
              variant="outline"
              size="sm"
              disabled={!unreadIds.length || !user}
              onClick={() => user && markAllNotificationsRead(user.uid, unreadIds)}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="Notifications about your registrations, slots, and certificates appear here."
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((n) => (
              <Card
                key={n.id}
                className={n.read ? 'opacity-75' : 'border-primary/40 bg-primary/[0.02]'}
              >
                <CardContent className="flex items-start justify-between gap-4 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.read && <span className="h-2 w-2 rounded-full bg-primary" />}
                      <Badge variant="outline" className="capitalize">
                        {n.type}
                      </Badge>
                      <span className="text-sm font-semibold">{n.title}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                    {n.deepLink && (
                      <Link
                        to={safeAppPath(n.deepLink)}
                        onClick={() => user && !n.read && markNotificationRead(user.uid, n.id)}
                        className="inline-block text-xs font-medium text-primary hover:underline"
                      >
                        Open →
                      </Link>
                    )}
                  </div>
                  {!n.read && user && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markNotificationRead(user.uid, n.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  )
}
