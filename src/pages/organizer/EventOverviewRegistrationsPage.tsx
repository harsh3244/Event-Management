import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Search,
  UserPlus,
  Users,
  XCircle,
  Clock,
  QrCode,
  PlayCircle,
  PauseCircle,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/feedback'
import { Input, Label, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { updateEventStatus } from '@/services/events'
import {
  createManualOrWalkinRegistration,
  subscribeEventRegistrations,
  updateRegistrationStatus,
} from '@/services/registrations'
import { subscribeEventCollection } from '@/services/modules'
import { subscribeEventTasks } from '@/services/teamTasks'
import {
  exportRowsToCsv,
  exportRowsToExcel,
  parsePastedRegistrationRows,
  parseSpreadsheetFile,
  type ImportedRegistrationRow,
} from '@/lib/csv'
import { hasEventPermission } from '@/lib/roles'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { EventMember, EventTask, GrievanceTicket, RegistrationRecord, RegistrationStatus } from '@/types'

export function EventOverviewPage() {
  const { eventId, event, member, isSuperAdmin, loading, reload } = useOrganizerEventContext()
  const { user } = useAuth()
  const [regs, setRegs] = useState<RegistrationRecord[]>([])
  const [tasks, setTasks] = useState<EventTask[]>([])
  const [members, setMembers] = useState<EventMember[]>([])
  const [grievances, setGrievances] = useState<GrievanceTicket[]>([])

  const canViewRoster = isSuperAdmin || hasEventPermission(member, 'manage') || hasEventPermission(member, 'approve')
  useEffect(() => {
    if (!eventId) return
    const u1 = canViewRoster ? subscribeEventRegistrations(eventId, setRegs) : undefined
    const u2 = subscribeEventTasks(eventId, setTasks)
    const u3 = subscribeEventCollection<EventMember>(eventId, 'members', setMembers)
    const u4 = subscribeEventCollection<GrievanceTicket>(eventId, 'grievances', setGrievances)
    return () => {
      u1?.()
      u2()
      u3()
      u4()
    }
  }, [eventId, canViewRoster])

  const stats = useMemo(() => {
    const approved = regs.filter((r) => r.status === 'approved').length
    const pending = regs.filter((r) => r.status === 'pending').length
    const waitlisted = regs.filter((r) => r.status === 'waitlisted').length
    const checkedIn = regs.filter((r) => r.checkedIn).length
    const attendancePct = approved > 0 ? Math.round((checkedIn / approved) * 100) : 0
    const pendingTasks = tasks.filter((t) => t.status !== 'done').length
    const openGrievances = grievances.filter(
      (g) => g.status !== 'Resolved' && g.status !== 'Closed',
    ).length
    return { approved, pending, waitlisted, checkedIn, attendancePct, pendingTasks, openGrievances }
  }, [regs, tasks, grievances])

  const deptChart = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of regs) {
      const key = r.department || 'Unspecified'
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }))
  }, [regs])

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      {event && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Approved Registrations</p>
                <p className="mt-1 text-2xl font-bold">
                  {stats.approved}
                  {event.capacity > 0 ? ` / ${event.capacity}` : ''}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.pending} pending · {stats.waitlisted} waitlisted
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Checked-In Attendance</p>
                <p className="mt-1 text-2xl font-bold">
                  {stats.checkedIn} ({stats.attendancePct}%)
                </p>
                <Link
                  to={`/organizer/events/${eventId}/attendance`}
                  className="mt-1 inline-block text-xs text-primary hover:underline"
                >
                  Open QR Scanner →
                </Link>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Internal Team & Tasks</p>
                <p className="mt-1 text-2xl font-bold">{members.length} Staff</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {stats.pendingTasks} open tasks
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Open Grievances</p>
                <p className="mt-1 text-2xl font-bold">{stats.openGrievances}</p>
                <Link
                  to={`/organizer/events/${eventId}/grievances`}
                  className="mt-1 inline-block text-xs text-primary hover:underline"
                >
                  View Helpdesk →
                </Link>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Registrations by Department</CardTitle>
                <CardDescription>Live breakdown from Firestore registrations</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {deptChart.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No registrations yet.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={deptChart}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="name" fontSize={12} />
                      <YAxis fontSize={12} />
                      <Tooltip />
                      <Area type="monotone" dataKey="count" stroke="#2563eb" fill="#3b82f6" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Lifecycle Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {user && (
                  <>
                    <Button
                      className="w-full justify-start"
                      variant="outline"
                      disabled={event.status === 'published'}
                      onClick={async () => {
                        await updateEventStatus(eventId, 'published', user.uid)
                        toast.success('Event published')
                        reload()
                      }}
                    >
                      <PlayCircle className="h-4 w-4 text-emerald-500" />
                      Publish / Reopen Registrations
                    </Button>
                    <Button
                      className="w-full justify-start"
                      variant="outline"
                      disabled={event.status === 'paused'}
                      onClick={async () => {
                        await updateEventStatus(eventId, 'paused', user.uid)
                        toast.success('Registrations paused')
                        reload()
                      }}
                    >
                      <PauseCircle className="h-4 w-4 text-amber-500" />
                      Pause Registrations
                    </Button>
                    <Button
                      className="w-full justify-start"
                      variant="outline"
                      disabled={event.status === 'completed'}
                      onClick={async () => {
                        await updateEventStatus(eventId, 'completed', user.uid)
                        toast.success('Marked as completed')
                        reload()
                      }}
                    >
                      <Clock className="h-4 w-4 text-primary" />
                      Mark Completed
                    </Button>
                  </>
                )}
                <Link to={`/organizer/events/${eventId}/attendance`} className="block pt-2">
                  <Button className="w-full">
                    <QrCode className="h-4 w-4" />
                    Launch Check-In Scanner
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </EventAdminLayout>
  )
}

export function EventRegistrationsPage() {
  const { eventId, event, member, isSuperAdmin, loading } = useOrganizerEventContext()
  const { user } = useAuth()
  const [regs, setRegs] = useState<RegistrationRecord[]>([])
  const [statusTab, setStatusTab] = useState<'all' | RegistrationStatus | 'checkedIn'>('all')
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [page, setPage] = useState(1)

  const [walkinOpen, setWalkinOpen] = useState(false)
  const [walkin, setWalkin] = useState({
    name: '',
    email: '',
    mobile: '',
    college: '',
    department: '',
    year: '',
    enrollmentNo: '',
    teamName: '',
    slotName: '',
  })

  const [importOpen, setImportOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [importRows, setImportRows] = useState<ImportedRegistrationRow[]>([])
  const [importing, setImporting] = useState(false)
  const [rejectTarget, setRejectTarget] = useState<{ regId: string; name: string } | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const canApprove = isSuperAdmin || hasEventPermission(member, 'approve') || hasEventPermission(member, 'manage')
  useEffect(() => {
    setRegs([])
    if (!eventId || !canApprove) return
    return subscribeEventRegistrations(eventId, setRegs)
  }, [eventId, canApprove])

  const canCreate = canApprove && (isSuperAdmin || hasEventPermission(member, 'create'))
  const canExport = isSuperAdmin || hasEventPermission(member, 'export')

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return regs.filter((r) => {
      if (statusTab === 'checkedIn' && !r.checkedIn) return false
      if (statusTab !== 'all' && statusTab !== 'checkedIn' && r.status !== statusTab) return false
      if (q) {
        const hay = [r.name, r.email, r.registrationId, r.college, r.department, r.enrollmentNo]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [regs, statusTab, search])

  const pageSize = 20
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)

  const handleStatusChange = async (regId: string, status: RegistrationStatus, reason = '') => {
    if (!user) return
    try {
      await updateRegistrationStatus({ eventId, regId, status, reason, actorUid: user.uid })
      toast.success(`Registration marked ${status}`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleBulkAction = async (status: RegistrationStatus) => {
    if (!user || !selectedIds.length) return
    let ok = 0
    for (const id of selectedIds) {
      try {
        await updateRegistrationStatus({ eventId, regId: id, status, actorUid: user.uid })
        ok++
      } catch (err) {
        toast.error((err as Error).message)
        break
      }
    }
    toast.success(`Updated ${ok} registration(s)`)
    setSelectedIds([])
  }

  const handleWalkinSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!event) return
    try {
      const created = await createManualOrWalkinRegistration({
        event,
        ...walkin,
        source: 'walkin',
      })
      toast.success(`Added ${created.name} (${created.registrationId})`)
      setWalkinOpen(false)
      setWalkin({
        name: '',
        email: '',
        mobile: '',
        college: '',
        department: '',
        year: '',
        enrollmentNo: '',
        teamName: '',
        slotName: '',
      })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const runImport = async () => {
    if (!event) return
    const existingEmails = new Set(regs.map((r) => r.email.toLowerCase()))
    const validRows = importRows.filter((r) => r.errors.length === 0 && !existingEmails.has(r.email))
    if (!validRows.length) {
      toast.error('No valid, non-duplicate rows to import.')
      return
    }
    setImporting(true)
    let count = 0
    for (const row of validRows) {
      try {
        await createManualOrWalkinRegistration({
          event,
          name: row.name,
          email: row.email,
          mobile: row.mobile,
          enrollmentNo: row.enrollmentNo,
          college: row.college,
          department: row.department,
          year: row.year,
          teamName: row.teamName,
          slotName: row.slotName,
          source: 'import',
        })
        count++
      } catch {
        // Continue remaining valid rows
      }
    }
    setImporting(false)
    setImportOpen(false)
    setImportRows([])
    toast.success(`Imported ${count} participant(s)`)
  }

  const exportData = regs.map((r) => ({
    RegistrationID: r.registrationId,
    Name: r.name,
    Email: r.email,
    Mobile: r.mobile || '',
    College: r.college || '',
    Department: r.department || '',
    Year: r.year || '',
    EnrollmentNo: r.enrollmentNo || '',
    Team: r.teamName || '',
    Slot: r.slotName || '',
    Status: r.status,
    CheckedIn: r.checkedIn ? 'Yes' : 'No',
  }))

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', `All (${regs.length})`],
                ['pending', `Pending (${regs.filter((r) => r.status === 'pending').length})`],
                ['approved', `Approved (${regs.filter((r) => r.status === 'approved').length})`],
                ['waitlisted', `Waitlist (${regs.filter((r) => r.status === 'waitlisted').length})`],
                ['rejected', 'Rejected'],
                ['cancelled', 'Cancelled'],
                ['checkedIn', `Checked In (${regs.filter((r) => r.checkedIn).length})`],
              ] as const
            ).map(([k, label]) => (
              <Button
                key={k}
                size="sm"
                variant={statusTab === k ? 'default' : 'outline'}
                onClick={() => {
                  setStatusTab(k)
                  setPage(1)
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {canCreate && (
              <>
                <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Import CSV/Excel
                </Button>
                <Button size="sm" onClick={() => setWalkinOpen(true)}>
                  <UserPlus className="h-4 w-4" />
                  Walk-in / Add
                </Button>
              </>
            )}
            {canExport && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => exportRowsToExcel(exportData, `${event?.slug || 'event'}-registrations`)}
                >
                  <Download className="h-4 w-4" />
                  Excel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => exportRowsToCsv(exportData, `${event?.slug || 'event'}-registrations`)}
                >
                  CSV
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, OV ID, enrollment, department..."
              className="pl-9"
            />
          </div>
          {canApprove && selectedIds.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium">{selectedIds.length} selected</span>
              <Button size="sm" onClick={() => handleBulkAction('approved')}>
                Bulk Approve
              </Button>
              <Button size="sm" variant="destructive" onClick={() => handleBulkAction('rejected')}>
                Bulk Reject
              </Button>
            </div>
          )}
        </div>

        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={paged.length > 0 && paged.every((r) => selectedIds.includes(r.id))}
                      onChange={(e) =>
                        setSelectedIds(e.target.checked ? paged.map((r) => r.id) : [])
                      }
                    />
                  </th>
                  <th className="p-3">Pass ID</th>
                  <th className="p-3">Participant</th>
                  <th className="p-3">Academic / Org</th>
                  <th className="p-3">Slot</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {paged.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      <Users className="mx-auto mb-2 h-6 w-6 opacity-50" />
                      No matching registrations.
                    </td>
                  </tr>
                ) : (
                  paged.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(r.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, r.id] : prev.filter((i) => i !== r.id),
                            )
                          }
                        />
                      </td>
                      <td className="p-3 font-mono text-xs font-semibold text-primary">
                        {r.registrationId}
                      </td>
                      <td className="p-3">
                        <p className="font-medium">{r.name}</p>
                        <p className="text-xs text-muted-foreground">{r.email}</p>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {r.department || '—'} {r.enrollmentNo ? `· ${r.enrollmentNo}` : ''}
                        {r.college && <div className="truncate max-w-[180px]">{r.college}</div>}
                      </td>
                      <td className="p-3 text-xs">{r.slotName || 'Unassigned'}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={
                              r.status === 'approved'
                                ? 'success'
                                : r.status === 'waitlisted'
                                  ? 'warning'
                                  : r.status === 'rejected' || r.status === 'cancelled'
                                    ? 'destructive'
                                    : 'secondary'
                            }
                          >
                            {r.status}
                          </Badge>
                          {r.checkedIn && <Badge variant="outline">Present</Badge>}
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        {canApprove && (
                          <div className="inline-flex gap-1">
                            {r.status !== 'approved' && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Approve"
                                onClick={() => handleStatusChange(r.id, 'approved')}
                              >
                                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              </Button>
                            )}
                            {r.status !== 'rejected' && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Reject"
                                onClick={() => {
                                  setRejectTarget({ regId: r.id, name: r.name })
                                  setRejectReason('')
                                }}
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {filtered.length > pageSize && (
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page * pageSize >= filtered.length}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      <Modal open={walkinOpen} onClose={() => setWalkinOpen(false)} title="Manual / Walk-in Registration">
        <form onSubmit={handleWalkinSubmit} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Name *</Label>
            <Input required value={walkin.name} onChange={(e) => setWalkin({ ...walkin, name: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Email *</Label>
            <Input
              required
              type="email"
              value={walkin.email}
              onChange={(e) => setWalkin({ ...walkin, email: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>Mobile</Label>
            <Input value={walkin.mobile} onChange={(e) => setWalkin({ ...walkin, mobile: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Enrollment No</Label>
            <Input
              value={walkin.enrollmentNo}
              onChange={(e) => setWalkin({ ...walkin, enrollmentNo: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label>College</Label>
            <Input value={walkin.college} onChange={(e) => setWalkin({ ...walkin, college: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label>Department</Label>
            <Input
              value={walkin.department}
              onChange={(e) => setWalkin({ ...walkin, department: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setWalkinOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Participant</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Registrations (CSV / Excel)"
        description="Supports standard Excel/CSV files or pasted rows: Name | Email | Mobile | Enrollment No | College | Department | Year | Team Name | Slot"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <Input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const parsed = await parseSpreadsheetFile(file)
              setImportRows(parsed)
            }}
          />
          <Textarea
            rows={4}
            placeholder="Or paste rows here (comma, tab, or pipe separated)..."
            value={pasteText}
            onChange={(e) => {
              setPasteText(e.target.value)
              setImportRows(parsePastedRegistrationRows(e.target.value))
            }}
          />
          {importRows.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-lg border text-xs">
              <table className="w-full text-left">
                <thead className="border-b bg-muted">
                  <tr>
                    <th className="p-2">Row</th>
                    <th className="p-2">Name</th>
                    <th className="p-2">Email</th>
                    <th className="p-2">Dept</th>
                    <th className="p-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {importRows.map((row) => {
                    const isDup = regs.some((r) => r.email.toLowerCase() === row.email)
                    return (
                      <tr key={row.rowNumber}>
                        <td className="p-2">{row.rowNumber}</td>
                        <td className="p-2">{row.name}</td>
                        <td className="p-2">{row.email}</td>
                        <td className="p-2">{row.department}</td>
                        <td className="p-2">
                          {row.errors.length ? (
                            <span className="text-destructive">{row.errors.join(', ')}</span>
                          ) : isDup ? (
                            <span className="text-amber-600">Duplicate email (skipped)</span>
                          ) : (
                            <span className="text-emerald-600">Ready</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Cancel
            </Button>
            <Button onClick={runImport} disabled={importing || importRows.length === 0}>
              {importing ? 'Importing...' : `Import Valid Rows`}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject Registration: ${rejectTarget?.name || ''}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!rejectTarget) return
            await handleStatusChange(rejectTarget.regId, 'rejected', rejectReason)
            setRejectTarget(null)
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Rejection Reason (optional)</Label>
            <Textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain why this registration could not be approved..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive">
              Confirm Reject
            </Button>
          </div>
        </form>
      </Modal>
    </EventAdminLayout>
  )
}
