import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Ban, Building2, Calendar, CheckCircle2, EyeOff, Shield, Star, Users } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { updateEventFields } from '@/services/events'
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { Organization, PublicEventProjection, UserProfile } from '@/types'

function useAdminCollections() {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [events, setEvents] = useState<PublicEventProjection[]>([])
  const [orgs, setOrgs] = useState<Organization[]>([])
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; target: string; at: string }>>([])

  useEffect(() => {
    const u1 = onSnapshot(collection(db, 'users'), (s) =>
      setUsers(s.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserProfile, 'uid'>) }))),
    )
    const u2 = onSnapshot(collection(db, 'publicEvents'), (s) =>
      setEvents(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicEventProjection, 'id'>) }))),
    )
    const u3 = onSnapshot(collection(db, 'organizations'), (s) =>
      setOrgs(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Organization, 'id'>) }))),
    )
    const u4 = onSnapshot(collection(db, 'platformAuditLogs'), (s) =>
      setAuditLogs(s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }))),
    )
    return () => {
      u1()
      u2()
      u3()
      u4()
    }
  }, [])

  return { users, events, orgs, auditLogs }
}

export function AdminDashboardPage() {
  const { users, events, orgs } = useAdminCollections()

  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Super Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Protected by Firebase Auth custom claim <code>superAdmin: true</code>.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Registered Users</span>
                <Users className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold">{users.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Events</span>
                <Calendar className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold">{events.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Organizations</span>
                <Building2 className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-2 text-2xl font-bold">{orgs.length}</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </WorkspaceLayout>
  )
}

export function AdminUsersPage() {
  const { users } = useAdminCollections()
  const { user: adminUser } = useAuth()

  const toggleSuspend = async (u: UserProfile) => {
    const next = !u.suspended
    await updateDoc(doc(db, 'users', u.uid), { suspended: next })
    await addDoc(collection(db, 'platformAuditLogs'), {
      action: next ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
      target: u.email,
      actorUid: adminUser?.uid || '',
      at: new Date().toISOString(),
      createdAt: serverTimestamp(),
    })
    toast.success(`${u.email} ${next ? 'suspended' : 'reactivated'}`)
  }

  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold">Manage Users ({users.length})</h1>
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Organization</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="p-3 font-medium">{u.fullName}</td>
                    <td className="p-3 text-xs text-muted-foreground">{u.email}</td>
                    <td className="p-3 text-xs">{u.organization || '—'}</td>
                    <td className="p-3">
                      <Badge variant={u.suspended ? 'destructive' : 'success'}>
                        {u.suspended ? 'Suspended' : 'Active'}
                      </Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => toggleSuspend(u)}>
                        <Ban className="h-3.5 w-3.5" />
                        {u.suspended ? 'Restore' : 'Suspend'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}

export function AdminEventsPage() {
  const { events } = useAdminCollections()

  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold">Moderate & Feature Events</h1>
        <div className="grid gap-3">
          {events.map((ev) => (
            <Card key={ev.id}>
              <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{ev.title}</span>
                    {ev.featured && <Badge variant="warning">Featured</Badge>}
                    {ev.moderatedHidden && <Badge variant="destructive">Hidden</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {ev.orgName} · {ev.registeredCount || 0} registered
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await updateEventFields(ev.id, { featured: !ev.featured })
                      toast.success(ev.featured ? 'Unfeatured' : 'Marked as featured')
                    }}
                  >
                    <Star className="h-4 w-4" />
                    {ev.featured ? 'Unfeature' : 'Feature'}
                  </Button>
                  <Button
                    size="sm"
                    variant={ev.moderatedHidden ? 'default' : 'destructive'}
                    onClick={async () => {
                      await updateEventFields(ev.id, { moderatedHidden: !ev.moderatedHidden })
                      toast.success(ev.moderatedHidden ? 'Event restored' : 'Event hidden')
                    }}
                  >
                    <EyeOff className="h-4 w-4" />
                    {ev.moderatedHidden ? 'Restore' : 'Hide'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </WorkspaceLayout>
  )
}

export function AdminOrganizationsPage() {
  const { orgs } = useAdminCollections()
  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold">Organizations ({orgs.length})</h1>
        <div className="grid gap-3 md:grid-cols-2">
          {orgs.map((o) => (
            <Card key={o.id}>
              <CardContent className="flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold">{o.name}</p>
                  <p className="text-xs text-muted-foreground">{o.contactEmail}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await updateDoc(doc(db, 'organizations', o.id), { verified: !o.verified })
                    toast.success('Verification toggled')
                  }}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {o.verified ? 'Verified' : 'Verify'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </WorkspaceLayout>
  )
}

export function AdminReportsPage() {
  const { auditLogs } = useAdminCollections()
  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold">Platform Audit Logs</h1>
        <Card>
          <CardContent className="space-y-2 p-4">
            {auditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit log entries recorded yet.</p>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="flex justify-between rounded-lg border p-3 text-xs">
                  <span>
                    <Shield className="mr-1.5 inline h-3.5 w-3.5 text-primary" />
                    <strong>{l.action}</strong> — {l.target}
                  </span>
                  <span className="text-muted-foreground">{l.at}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}

export function AdminSettingsPage() {
  const [banner, setBanner] = useState('')

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    await setDoc(
      doc(db, 'platformSettings', 'general'),
      { globalBanner: banner, updatedAt: serverTimestamp() },
      { merge: true },
    )
    toast.success('Platform settings updated')
  }

  return (
    <WorkspaceLayout mode="admin">
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-2xl font-bold">Platform Configuration & Legacy Migration</h1>
        <Card>
          <CardHeader>
            <CardTitle>Global Announcement Banner</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="flex gap-2">
              <div className="flex-1 space-y-1">
                <Label className="sr-only">Global Banner</Label>
                <Input
                  value={banner}
                  onChange={(e) => setBanner(e.target.value)}
                  placeholder="Optional site-wide maintenance or announcement banner..."
                />
              </div>
              <Button type="submit">Save</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Legacy Data Migration (`event-management-211a0`)</CardTitle>
            <CardDescription>
              Safely import historical `students`, `slotAssignments`, `student_grievances`,
              `team_grievances`, `checklists`, and `photos` without deleting legacy collections.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Run the idempotent migration CLI from your local terminal with a Firebase Admin service account:</p>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs --dry-run
            </pre>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs text-foreground">
              GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs
            </pre>
          </CardContent>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}
