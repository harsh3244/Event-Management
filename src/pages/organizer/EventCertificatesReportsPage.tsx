import React, { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Award, BarChart3, Download, Printer, ShieldX } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/feedback'
import { Input, Label, Select } from '@/components/ui/input'
import { updateEventFields } from '@/services/events'
import { subscribeEventRegistrations } from '@/services/registrations'
import {
  issueCertificate,
  revokeCertificate,
  subscribeEventCollection,
} from '@/services/modules'
import { downloadCertificatePdf, downloadSummaryReportPdf } from '@/lib/pdf'
import { exportRowsToCsv, exportRowsToExcel } from '@/lib/csv'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { CertificateRecord, EventSlot, GrievanceTicket, RegistrationRecord } from '@/types'

export function EventCertificatesPage() {
  const { eventId, event, member, loading, reload } = useOrganizerEventContext()
  const [regs, setRegs] = useState<RegistrationRecord[]>([])
  const [certs, setCerts] = useState<CertificateRecord[]>([])
  const [certType, setCertType] = useState<CertificateRecord['type']>('Participation')
  const [issuing, setIssuing] = useState(false)
  const [revokeTarget, setRevokeTarget] = useState<CertificateRecord | null>(null)
  const [revokeReason, setRevokeReason] = useState('')

  const [tpl, setTpl] = useState({
    title: event?.certificateTemplate?.title || 'Certificate of Participation',
    subtitle: event?.certificateTemplate?.subtitle || 'This certificate is proudly presented to',
    signerName: event?.certificateTemplate?.signerName || '',
    signerTitle: event?.certificateTemplate?.signerTitle || 'Event Organizer',
    primaryColor: event?.certificateTemplate?.primaryColor || '#2563eb',
    requireAttendance: event?.certificateTemplate?.requireAttendance ?? true,
  })

  useEffect(() => {
    if (event?.certificateTemplate) {
      setTpl({
        title: event.certificateTemplate.title || 'Certificate of Participation',
        subtitle:
          event.certificateTemplate.subtitle || 'This certificate is proudly presented to',
        signerName: event.certificateTemplate.signerName || '',
        signerTitle: event.certificateTemplate.signerTitle || 'Event Organizer',
        primaryColor: event.certificateTemplate.primaryColor || '#2563eb',
        requireAttendance: event.certificateTemplate.requireAttendance ?? true,
      })
    }
  }, [event?.certificateTemplate])

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventRegistrations(eventId, setRegs)
    const u2 = subscribeEventCollection<CertificateRecord>(eventId, 'certificates', setCerts)
    return () => {
      u1()
      u2()
    }
  }, [eventId])

  const saveTemplate = async (e: React.FormEvent) => {
    e.preventDefault()
    await updateEventFields(eventId, { certificateTemplate: tpl })
    toast.success('Certificate template saved!')
    reload()
  }

  const eligibleRegs = regs.filter(
    (r) => r.status === 'approved' && (!tpl.requireAttendance || r.checkedIn),
  )

  const handleBulkIssue = async () => {
    if (!event) return
    const issuedRegIds = new Set(certs.filter((c) => !c.revoked).map((c) => c.regId))
    const pending = eligibleRegs.filter((r) => !issuedRegIds.has(r.id))
    if (!pending.length) {
      toast.info('All eligible participants already have active certificates.')
      return
    }
    setIssuing(true)
    let count = 0
    for (const r of pending) {
      await issueCertificate({
        eventId: event.id,
        eventTitle: event.title,
        regId: r.id,
        uid: r.uid,
        recipientName: r.name,
        type: certType,
      })
      count++
    }
    setIssuing(false)
    toast.success(`Issued ${count} certificate(s)!`)
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Certificate Designer</CardTitle>
            <CardDescription>Customize template & eligibility rules.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveTemplate} className="space-y-3">
              <div className="space-y-1">
                <Label>Header Title</Label>
                <Input
                  value={tpl.title}
                  onChange={(e) => setTpl({ ...tpl, title: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Subtitle</Label>
                <Input
                  value={tpl.subtitle}
                  onChange={(e) => setTpl({ ...tpl, subtitle: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Authorized Signatory Name</Label>
                <Input
                  value={tpl.signerName}
                  onChange={(e) => setTpl({ ...tpl, signerName: e.target.value })}
                  placeholder="Dr. A. K. Verma"
                />
              </div>
              <div className="space-y-1">
                <Label>Signatory Designation</Label>
                <Input
                  value={tpl.signerTitle}
                  onChange={(e) => setTpl({ ...tpl, signerTitle: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Accent Color</Label>
                <Input
                  type="color"
                  value={tpl.primaryColor}
                  onChange={(e) => setTpl({ ...tpl, primaryColor: e.target.value })}
                  className="h-10 w-24 p-1"
                />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={tpl.requireAttendance}
                  onChange={(e) => setTpl({ ...tpl, requireAttendance: e.target.checked })}
                />
                Require checked-in attendance for bulk issuance
              </label>
              <Button type="submit" variant="outline" className="w-full">
                Save Template
              </Button>
            </form>

            <div className="mt-5 space-y-2 border-t pt-4">
              <Label>Bulk Issuance Type</Label>
              <Select
                value={certType}
                onChange={(e) => setCertType(e.target.value as CertificateRecord['type'])}
              >
                {[
                  'Participation',
                  'Completion',
                  'Winner',
                  'Runner-up',
                  'Volunteer',
                  'Organizer',
                  'Speaker',
                  'Judge',
                ].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
              <Button className="w-full" onClick={handleBulkIssue} disabled={issuing}>
                <Award className="h-4 w-4" />
                {issuing ? 'Issuing...' : `Issue to ${eligibleRegs.length} Eligible`}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Issued Certificates ({certs.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-[540px] overflow-y-auto">
            {certs.map((c) => (
              <div
                key={c.certificateId}
                className="flex flex-col justify-between gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{c.recipientName}</span>
                    <Badge variant={c.revoked ? 'destructive' : 'success'}>
                      {c.revoked ? 'Revoked' : c.type}
                    </Badge>
                  </div>
                  <code className="text-xs text-muted-foreground">{c.certificateId}</code>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadCertificatePdf(c, tpl)}
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </Button>
                  {!c.revoked && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => {
                        setRevokeTarget(c)
                        setRevokeReason('')
                      }}
                    >
                      <ShieldX className="h-3.5 w-3.5" />
                      Revoke
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Modal
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        title={`Revoke Certificate ${revokeTarget?.certificateId || ''}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!revokeTarget) return
            await revokeCertificate(
              eventId,
              revokeTarget.certificateId,
              revokeReason || 'Revoked by organizer',
            )
            toast.success('Certificate revoked')
            setRevokeTarget(null)
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>Revocation Reason</Label>
            <Input
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g. Issued in error or eligibility unmet"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRevokeTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive">
              Revoke Certificate
            </Button>
          </div>
        </form>
      </Modal>
    </EventAdminLayout>
  )
}

const PIE_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

export function EventReportsPage() {
  const { eventId, event, member, loading } = useOrganizerEventContext()
  const [regs, setRegs] = useState<RegistrationRecord[]>([])
  const [slots, setSlots] = useState<EventSlot[]>([])
  const [grievances, setGrievances] = useState<GrievanceTicket[]>([])
  const [feedback, setFeedback] = useState<Array<{ rating: number; comments: string }>>([])

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventRegistrations(eventId, setRegs)
    const u2 = subscribeEventCollection<EventSlot>(eventId, 'slots', setSlots)
    const u3 = subscribeEventCollection<GrievanceTicket>(eventId, 'grievances', setGrievances)
    const u4 = subscribeEventCollection<{ rating: number; comments: string }>(
      eventId,
      'feedback',
      setFeedback,
    )
    return () => {
      u1()
      u2()
      u3()
      u4()
    }
  }, [eventId])

  const deptStats = useMemo(() => {
    const map = new Map<string, number>()
    regs.forEach((r) => {
      const k = r.department || 'Unspecified'
      map.set(k, (map.get(k) || 0) + 1)
    })
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
  }, [regs])

  const avgRating = useMemo(() => {
    if (!feedback.length) return 'N/A'
    return (feedback.reduce((s, f) => s + Number(f.rating || 0), 0) / feedback.length).toFixed(1)
  }, [feedback])

  const exportAll = (fmt: 'xlsx' | 'csv' | 'pdf') => {
    const rows = regs.map((r) => ({
      RegID: r.registrationId,
      Name: r.name,
      Email: r.email,
      College: r.college || '',
      Dept: r.department || '',
      Slot: r.slotName || '',
      Status: r.status,
      Present: r.checkedIn ? 'Yes' : 'No',
    }))
    if (fmt === 'xlsx') exportRowsToExcel(rows, `${event?.slug || 'event'}-report`)
    else if (fmt === 'csv') exportRowsToCsv(rows, `${event?.slug || 'event'}-report`)
    else {
      downloadSummaryReportPdf(
        `${event?.title || 'Event'} — Attendance & Registration Report`,
        ['Reg ID', 'Name', 'Dept', 'Slot', 'Status', 'Present'],
        regs.map((r) => [
          r.registrationId,
          r.name,
          r.department || '-',
          r.slotName || '-',
          r.status,
          r.checkedIn ? 'Yes' : 'No',
        ]),
        `${event?.slug || 'event'}-report`,
      )
    }
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Analytics & Exportable Reports</h2>
            <p className="text-xs text-muted-foreground">
              Computed strictly from live Firestore records.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => exportAll('xlsx')}>
              <Download className="h-4 w-4" />
              Excel
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportAll('csv')}>
              CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportAll('pdf')}>
              PDF Report
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Registrants</p>
              <p className="mt-1 text-2xl font-bold">{regs.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Checked In</p>
              <p className="mt-1 text-2xl font-bold">{regs.filter((r) => r.checkedIn).length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Grievances</p>
              <p className="mt-1 text-2xl font-bold">{grievances.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Average Feedback</p>
              <p className="mt-1 text-2xl font-bold">
                {avgRating} {feedback.length > 0 ? `/ 5 (${feedback.length})` : ''}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-primary" />
                Department-Wise Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={deptStats} dataKey="value" nameKey="name" outerRadius={85} label>
                    {deptStats.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Slot-Wise Utilization</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={slots}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="assignedCount" name="Assigned" fill="#2563eb" />
                  <Bar dataKey="capacity" name="Capacity" fill="#cbd5e1" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      </div>
    </EventAdminLayout>
  )
}
