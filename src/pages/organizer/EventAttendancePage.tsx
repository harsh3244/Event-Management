import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
  UserCheck,
  WifiOff,
} from 'lucide-react'
import { Html5Qrcode } from 'html5-qrcode'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { useAppStore } from '@/store/useAppStore'
import { processAttendanceScan, subscribeEventRegistrations } from '@/services/registrations'
import { subscribeEventCollection } from '@/services/modules'
import { decodeCheckInPayload } from '@/lib/qr'
import { exportRowsToCsv, exportRowsToExcel } from '@/lib/csv'
import { hasEventPermission } from '@/lib/roles'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { EventSession, RegistrationRecord } from '@/types'

export function EventAttendancePage() {
  const { eventId, event, member, isSuperAdmin, loading } = useOrganizerEventContext()
  const { user } = useAuth()
  const { isOnline, pendingAttendance, queueAttendance, removeQueuedAttendance } = useAppStore()

  const [regs, setRegs] = useState<RegistrationRecord[]>([])
  const [sessions, setSessions] = useState<EventSession[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [selectedDay, setSelectedDay] = useState('Day 1')
  const [manualInput, setManualInput] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [scanning, setScanning] = useState(false)
  const [lastScanned, setLastScanned] = useState<RegistrationRecord | null>(null)
  const scannerRef = useRef<Html5Qrcode | null>(null)

  useEffect(() => {
    if (!eventId) return
    const u1 = subscribeEventRegistrations(eventId, setRegs)
    const u2 = subscribeEventCollection<EventSession>(eventId, 'sessions', setSessions)
    return () => {
      u1()
      u2()
      scannerRef.current?.stop().catch(() => undefined)
    }
  }, [eventId])

  const canModify = isSuperAdmin || hasEventPermission(member, 'approve') || hasEventPermission(member, 'edit')

  const handleToken = async (raw: string, action: 'checkin' | 'checkout' | 'reverse' = 'checkin') => {
    if (!user || !eventId) return
    const decoded = decodeCheckInPayload(raw)
    if (decoded.eventId && decoded.eventId !== eventId) {
      toast.error('This QR pass belongs to a different event!')
      return
    }

    if (!isOnline && action === 'checkin') {
      queueAttendance({
        id: `${Date.now()}`,
        eventId,
        qrToken: decoded.qrToken,
        action: 'checkin',
        staffUid: user.uid,
        queuedAt: new Date().toISOString(),
      })
      toast.warning('Offline: Check-in queued locally and will sync when online.')
      return
    }

    try {
      const updated = await processAttendanceScan({
        eventId,
        qrTokenOrRegId: decoded.qrToken,
        action,
        staffUid: user.uid,
        sessionId: selectedSessionId || undefined,
        day: selectedDay,
      })
      setLastScanned(updated)
      toast.success(
        action === 'checkin'
          ? `Checked in: ${updated.name} (${updated.registrationId})`
          : action === 'checkout'
            ? `Checked out: ${updated.name}`
            : `Attendance reversed for ${updated.name}`,
      )
      setManualInput('')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const startScanner = async () => {
    try {
      const scanner = new Html5Qrcode('openvenue-qr-reader')
      scannerRef.current = scanner
      setScanning(true)
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          await scanner.pause(true)
          await handleToken(decodedText, 'checkin')
          setTimeout(() => {
            try {
              scanner.resume()
            } catch {
              // Ignore if stopped
            }
          }, 1500)
        },
        () => undefined,
      )
    } catch (err) {
      setScanning(false)
      toast.error(
        'Unable to access camera. Ensure HTTPS or localhost and camera permission, or use manual entry.',
      )
      console.warn(err)
    }
  }

  const stopScanner = async () => {
    try {
      await scannerRef.current?.stop()
    } catch {
      // Ignore
    }
    setScanning(false)
  }

  const syncOfflineQueue = async () => {
    if (!user) return
    const items = pendingAttendance.filter((i) => i.eventId === eventId && i.staffUid === user.uid)
    for (const item of items) {
      try {
        await processAttendanceScan({
          eventId: item.eventId,
          qrTokenOrRegId: item.qrToken,
          action: item.action,
          staffUid: item.staffUid,
        })
        removeQueuedAttendance(item.id)
      } catch (err) {
        toast.error((err as Error).message)
      }
    }
    toast.success('Offline check-ins synced!')
  }

  const approved = regs.filter((r) => r.status === 'approved')
  const checkedInCount = approved.filter((r) => r.checkedIn).length
  const pct = approved.length > 0 ? Math.round((checkedInCount / approved.length) * 100) : 0
  const eventQueue = pendingAttendance.filter((i) => i.eventId === eventId && (!user || i.staffUid === user.uid))

  const filteredList = approved.filter((r) => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return true
    return (
      r.name.toLowerCase().includes(q) ||
      r.registrationId.toLowerCase().includes(q) ||
      (r.enrollmentNo || '').toLowerCase().includes(q)
    )
  })

  const exportRows = approved.map((r) => ({
    RegistrationID: r.registrationId,
    Name: r.name,
    Department: r.department || '',
    Slot: r.slotName || '',
    CheckedIn: r.checkedIn ? 'Present' : 'Absent',
    CheckedInAt: r.checkedInAt || '',
    CheckedOutAt: r.checkedOutAt || '',
  }))

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Live Attendance</p>
              <p className="mt-1 text-2xl font-bold">
                {checkedInCount} / {approved.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Turnout Percentage</p>
              <p className="mt-1 text-2xl font-bold">{pct}%</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted-foreground">Export Report</p>
                <div className="mt-2 flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => exportRowsToExcel(exportRows, `${event?.slug || 'event'}-attendance`)}
                  >
                    <Download className="h-4 w-4" />
                    Excel
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => exportRowsToCsv(exportRows, `${event?.slug || 'event'}-attendance`)}
                  >
                    CSV
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {eventQueue.length > 0 && (
          <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <WifiOff className="h-4 w-4 text-amber-600" />
              {eventQueue.length} offline check-in(s) pending sync
            </span>
            <Button size="sm" onClick={syncOfflineQueue} disabled={!isOnline}>
              <RefreshCw className="h-4 w-4" />
              Sync Now
            </Button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>QR Scanner & Manual Check-In</CardTitle>
              <CardDescription>
                Scan participant QR passes or enter a Registration ID (e.g. OV-2026-000001).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <Select value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)}>
                  <option value="Day 1">Day 1</option>
                  <option value="Day 2">Day 2</option>
                  <option value="Day 3">Day 3</option>
                </Select>
                <Select
                  value={selectedSessionId}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                >
                  <option value="">General Event Gate</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.room})
                    </option>
                  ))}
                </Select>
              </div>

              <div
                id="openvenue-qr-reader"
                className="overflow-hidden rounded-xl border bg-muted/40 min-h-[180px]"
              />

              <div className="flex gap-2">
                {!scanning ? (
                  <Button onClick={startScanner} disabled={!canModify} className="w-full">
                    <Camera className="h-4 w-4" />
                    Start Camera Scanner
                  </Button>
                ) : (
                  <Button variant="destructive" onClick={stopScanner} className="w-full">
                    <CameraOff className="h-4 w-4" />
                    Stop Camera
                  </Button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleToken(manualInput, 'checkin')
                }}
                className="flex gap-2 border-t pt-4"
              >
                <Input
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Enter OV-2026-... or QR token"
                />
                <Button type="submit" disabled={!canModify || !manualInput.trim()}>
                  Check In
                </Button>
              </form>

              {lastScanned && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                  <div>
                    <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {lastScanned.name} ({lastScanned.registrationId})
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {lastScanned.department} {lastScanned.slotName ? `· ${lastScanned.slotName}` : ''}
                    </p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Participant Roster Check-In</CardTitle>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, OV ID, or enrollment..."
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent className="max-h-[460px] space-y-2 overflow-y-auto">
              {filteredList.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm"
                >
                  <div>
                    <p className="font-medium">{r.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {r.registrationId} {r.slotName ? `· ${r.slotName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {r.checkedIn ? (
                      <>
                        <Badge variant="success">Present</Badge>
                        {canModify && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleToken(r.qrToken, 'checkout')}
                            >
                              Out
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              title="Reverse check-in"
                              onClick={() => handleToken(r.qrToken, 'reverse')}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                      </>
                    ) : (
                      <Button
                        size="sm"
                        disabled={!canModify}
                        onClick={() => handleToken(r.qrToken, 'checkin')}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Check In
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </EventAdminLayout>
  )
}
