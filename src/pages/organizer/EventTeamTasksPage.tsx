import { appOrigin } from '@/lib/utils'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  CheckSquare,
  Copy,
  Plus,
  Trash2,
  UserPlus,
  Shield,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Select } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { DEFAULT_EVENT_ROLES, hasEventPermission } from '@/lib/roles'
import {
  createStaffInvite,
  deleteEventTask,
  removeEventMember,
  revokeStaffInvite,
  saveCustomRole,
  saveEventTask,
  seedAllDefaultChecklists,
  subscribeCustomRoles,
  subscribeEventMembers,
  subscribeEventTasks,
  updateMemberRoleAndAssignment,
  updateTaskStatus,
  type CustomRoleDefinition,
  type StaffInvite,
} from '@/services/teamTasks'
import { Modal } from '@/components/ui/feedback'
import { subscribeEventCollection } from '@/services/modules'
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { EventMember, EventTask, PermissionKey, PermissionMap, TaskStatus } from '@/types'

export function EventTeamPage() {
  const { eventId, event, member, isSuperAdmin, loading } = useOrganizerEventContext()
  const { user } = useAuth()
  const [members, setMembers] = useState<EventMember[]>([])
  const [invites, setInvites] = useState<StaffInvite[]>([])
  const [customRoles, setCustomRoles] = useState<CustomRoleDefinition[]>([])
  const [customRoleOpen, setCustomRoleOpen] = useState(false)
  const [customRoleForm, setCustomRoleForm] = useState<{
    name: string
    description: string
    permissions: PermissionMap
  }>({
    name: '',
    description: '',
    permissions: {
      view: true,
      create: true,
      edit: false,
      delete: false,
      approve: false,
      export: false,
      manage: false,
    },
  })
  const [inviteForm, setInviteForm] = useState({
    roleId: 'attendance_coordinator',
    department: '',
    email: '',
  })

  const canManageTeam = isSuperAdmin || hasEventPermission(member, 'manage')
  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventMembers(eventId, setMembers)
    const u3 = subscribeCustomRoles(eventId, setCustomRoles)
    const q = query(collection(db, 'invites'), where('eventId', '==', eventId))
    const u2 = canManageTeam ? onSnapshot(q, (snap) => {
      setInvites(snap.docs.map((d) => d.data() as StaffInvite))
    }) : undefined
    return () => {
      u1()
      u2?.()
      u3()
    }
  }, [eventId, canManageTeam])


  const allAvailableRoles = [
    ...DEFAULT_EVENT_ROLES.filter((r) => r.id !== 'owner'),
    ...customRoles,
  ]

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !event) return
    const selectedCustom = customRoles.find((r) => r.id === inviteForm.roleId)
    try {
      const inv = await createStaffInvite({
        eventId: event.id,
        eventTitle: event.title,
        roleId: inviteForm.roleId,
        customRoleName: selectedCustom?.name,
        customPermissions: selectedCustom?.permissions,
        department: inviteForm.department,
        email: inviteForm.email,
        createdBy: user.uid,
      })
      const link = `${appOrigin()}/invite/${inv.id}`
      await navigator.clipboard?.writeText(link).catch(() => undefined)
      toast.success('Single-use invite link created & copied to clipboard!')
      setInviteForm({ roleId: 'attendance_coordinator', department: '', email: '' })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-primary" />
              Invite Staff Member
            </CardTitle>
            <CardDescription>
              Generate a single-use 72-hour invite link with role-based permissions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleInvite} className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label>Role</Label>
                  {canManageTeam && (
                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline"
                      onClick={() => setCustomRoleOpen(true)}
                    >
                      + Custom Role
                    </button>
                  )}
                </div>
                <Select
                  value={inviteForm.roleId}
                  onChange={(e) => setInviteForm({ ...inviteForm, roleId: e.target.value })}
                >
                  {allAvailableRoles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Department (optional)</Label>
                <Input
                  value={inviteForm.department}
                  onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })}
                  placeholder="Logistics / Registration / Media"
                />
              </div>
              <div className="space-y-1">
                <Label>Restrict to Email (optional)</Label>
                <Input
                  type="email"
                  value={inviteForm.email}
                  onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                  placeholder="coordinator@college.edu"
                />
              </div>
              <Button type="submit" className="w-full" disabled={!canManageTeam}>
                Generate Invite Link
              </Button>
            </form>

            {canManageTeam && invites.length > 0 && (
              <div className="mt-5 space-y-2 border-t pt-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Generated Invites ({invites.length})
                </p>
                {invites.map((inv) => {
                  const url = `${appOrigin()}/invite/${inv.id}`
                  return (
                    <div key={inv.id} className="rounded-lg border p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{inv.roleName}</span>
                        <Badge
                          variant={
                            inv.revoked ? 'destructive' : inv.usedBy ? 'success' : 'warning'
                          }
                        >
                          {inv.revoked ? 'Revoked' : inv.usedBy ? 'Claimed' : 'Pending'}
                        </Badge>
                      </div>
                      {!inv.revoked && !inv.usedBy && (
                        <div className="mt-2 flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => {
                              navigator.clipboard?.writeText(url)
                              toast.success('Invite URL copied')
                            }}
                          >
                            <Copy className="h-3 w-3" />
                            Copy Link
                          </Button>
                          {canManageTeam && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-destructive"
                              onClick={() => revokeStaffInvite(inv.id)}
                            >
                              Revoke
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-primary" />
              Active Event Team ({members.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {members.map((m) => (
              <div
                key={m.uid}
                className="flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{m.displayName}</span>
                    <Badge>{m.roleName}</Badge>
                    {m.staffCheckedIn && <Badge variant="success">On Duty</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {m.email} {m.department ? `· ${m.department}` : ''}{' '}
                    {m.shift ? `· Shift: ${m.shift}` : ''}
                  </p>
                </div>

                {canManageTeam && m.roleId !== 'owner' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      value={m.roleId}
                      className="h-8 w-44 text-xs"
                      onChange={async (e) => {
                        const def = allAvailableRoles.find((r) => r.id === e.target.value)
                        if (!def) return
                        await updateMemberRoleAndAssignment(eventId, m.uid, {
                          roleId: def.id,
                          roleName: def.name,
                          permissions: def.permissions,
                        })
                        toast.success(`Role updated to ${def.name}`)
                      }}
                    >
                      {allAvailableRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </Select>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateMemberRoleAndAssignment(eventId, m.uid, {
                          staffCheckedIn: !m.staffCheckedIn,
                        })
                      }
                    >
                      {m.staffCheckedIn ? 'Clock Out' : 'Staff Check-In'}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await removeEventMember(eventId, m.uid)
                        toast.success('Member removed')
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Modal
        open={customRoleOpen}
        onClose={() => setCustomRoleOpen(false)}
        title="Create Custom Event Role"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const id = await saveCustomRole(eventId, customRoleForm)
            setInviteForm((prev) => ({ ...prev, roleId: id }))
            setCustomRoleOpen(false)
            setCustomRoleForm({
              name: '',
              description: '',
              permissions: {
                view: true,
                create: true,
                edit: false,
                delete: false,
                approve: false,
                export: false,
                manage: false,
              },
            })
            toast.success('Custom role created')
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <Label>Role Name *</Label>
            <Input
              required
              value={customRoleForm.name}
              onChange={(e) => setCustomRoleForm({ ...customRoleForm, name: e.target.value })}
              placeholder="e.g. Gate Lead"
            />
          </div>
          <div className="space-y-1">
            <Label>Permissions</Label>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {(Object.keys(customRoleForm.permissions) as PermissionKey[]).map((pk) => (
                <label key={pk} className="flex items-center gap-2 rounded-lg border p-2 text-xs capitalize">
                  <input
                    type="checkbox"
                    checked={customRoleForm.permissions[pk]}
                    onChange={(e) =>
                      setCustomRoleForm({
                        ...customRoleForm,
                        permissions: { ...customRoleForm.permissions, [pk]: e.target.checked },
                      })
                    }
                  />
                  {pk}
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCustomRoleOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Role</Button>
          </div>
        </form>
      </Modal>
    </EventAdminLayout>
  )
}

const COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Under Review' },
  { id: 'done', label: 'Completed' },
  { id: 'blocked', label: 'Blocked' },
]

export function EventTasksPage() {
  const { eventId, event, member, loading } = useOrganizerEventContext()
  const [tasks, setTasks] = useState<EventTask[]>([])
  const [checklists, setChecklists] = useState<
    Array<{ id: string; title: string; items: Array<{ id: string; text: string; done: boolean }> }>
  >([])
  const [members, setMembers] = useState<EventMember[]>([])

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium' as EventTask['priority'],
    assignedUid: '',
    department: '',
    deadline: '',
  })

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventTasks(eventId, setTasks)
    const u2 = subscribeEventMembers(eventId, setMembers)
    const u3 = subscribeEventCollection<{
      id: string
      title: string
      items: Array<{ id: string; text: string; done: boolean }>
    }>(eventId, 'checklists', setChecklists)
    return () => {
      u1()
      u2?.()
      u3()
    }
  }, [eventId])

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTask.title.trim()) return
    const assignee = members.find((m) => m.uid === newTask.assignedUid)
    await saveEventTask(eventId, {
      title: newTask.title.trim(),
      description: newTask.description.trim(),
      status: 'todo',
      priority: newTask.priority,
      assignedUid: assignee?.uid || '',
      assignedName: assignee?.displayName || '',
      department: newTask.department,
      deadline: newTask.deadline,
      order: tasks.length,
    })
    setNewTask({
      title: '',
      description: '',
      priority: 'medium',
      assignedUid: '',
      department: '',
      deadline: '',
    })
    toast.success('Task added')
  }

  const toggleChecklistItem = async (
    checklistId: string,
    items: Array<{ id: string; text: string; done: boolean }>,
    itemId: string,
  ) => {
    const next = items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i))
    await updateDoc(doc(db, 'events', eventId, 'checklists', checklistId), { items: next })
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Add Event Task</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddTask} className="grid gap-3 sm:grid-cols-6">
              <Input
                required
                placeholder="Task title"
                value={newTask.title}
                onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                className="sm:col-span-2"
              />
              <Select
                value={newTask.assignedUid}
                onChange={(e) => setNewTask({ ...newTask, assignedUid: e.target.value })}
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </Select>
              <Select
                value={newTask.priority}
                onChange={(e) =>
                  setNewTask({ ...newTask, priority: e.target.value as EventTask['priority'] })
                }
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
              <Input
                type="date"
                value={newTask.deadline}
                onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
              />
              <Button type="submit">
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Trello-style Kanban Board */}
        <div className="grid gap-4 md:grid-cols-5">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.id)
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={async (e) => {
                  const taskId = e.dataTransfer.getData('text/plain')
                  if (taskId) await updateTaskStatus(eventId, taskId, col.id)
                }}
                className="flex min-h-[260px] flex-col rounded-xl border bg-muted/30 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">{col.label}</span>
                  <Badge variant="secondary">{colTasks.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colTasks.map((t) => {
                    const isOverdue =
                      t.deadline && t.status !== 'done' && new Date(t.deadline).getTime() < Date.now()
                    return (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                        className="cursor-grab rounded-lg border bg-card p-3 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-sm font-medium">{t.title}</p>
                          <button
                            type="button"
                            onClick={() => deleteEventTask(eventId, t.id)}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={
                              t.priority === 'critical' || t.priority === 'high'
                                ? 'destructive'
                                : 'outline'
                            }
                          >
                            {t.priority}
                          </Badge>
                          {t.assignedName && (
                            <span className="text-[11px] text-muted-foreground">{t.assignedName}</span>
                          )}
                          {isOverdue && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-destructive">
                              <AlertTriangle className="h-3 w-3" />
                              Overdue
                            </span>
                          )}
                        </div>
                        <Select
                          value={t.status}
                          onChange={(e) =>
                            updateTaskStatus(eventId, t.id, e.target.value as TaskStatus)
                          }
                          className="mt-2 h-7 text-[11px]"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.id} value={c.id}>
                              Move to {c.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>

        {/* Standard Operational Checklists */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckSquare className="h-4 w-4 text-primary" />
                Operational Checklists
              </CardTitle>
              <CardDescription>Pre-event, desk setup, equipment, food, and post-event templates.</CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await seedAllDefaultChecklists(eventId)
                toast.success('Default checklists loaded')
              }}
            >
              Load Default Templates
            </Button>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {checklists.map((cl) => (
              <div key={cl.id} className="rounded-xl border p-4">
                <h4 className="font-semibold">{cl.title}</h4>
                <div className="mt-2 space-y-1.5">
                  {cl.items.map((item) => (
                    <label key={item.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => toggleChecklistItem(cl.id, cl.items, item.id)}
                      />
                      <span className={item.done ? 'line-through text-muted-foreground' : ''}>
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </EventAdminLayout>
  )
}
