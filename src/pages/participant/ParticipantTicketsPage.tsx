import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download, Printer, QrCode, CheckCircle2 } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { fetchParticipantRegistrations } from '@/services/registrations'
import { encodeCheckInPayload, generateQrDataUrl } from '@/lib/qr'
import { downloadEventPassPdf } from '@/lib/pdf'
import { formatDateTime } from '@/lib/utils'
import type { OpenVenueEvent, RegistrationRecord } from '@/types'

function PassQrImage({ eventId, qrToken }: { eventId: string; qrToken: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    generateQrDataUrl(encodeCheckInPayload(eventId, qrToken), 220).then(setSrc)
  }, [eventId, qrToken])
  if (!src) return <Skeleton className="h-44 w-44" />
  return <img src={src} alt="Event Check-in QR Code" className="h-44 w-44 rounded-lg border bg-white p-2" />
}

export function ParticipantTicketsPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    fetchParticipantRegistrations(user.uid)
      .then((res) => {
        setItems(res)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [user])

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">My Event Passes & QR Attendance</h1>
            <p className="text-sm text-muted-foreground">
              Present your QR code at the venue gate for instant check-in.
            </p>
          </div>
          <Button variant="outline" className="no-print" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Passes
          </Button>
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={QrCode}
            title="No event passes yet"
            description="Register for an event to generate your unique OV registration ID and QR pass."
            action={
              <Link to="/explore">
                <Button>Explore Events</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {items.map(({ event, reg }) => (
              <Card key={event.id} className="overflow-hidden">
                <div className="bg-slate-900 p-4 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-300">
                      OpenVenue Event Pass
                    </span>
                    <Badge variant={reg.status === 'approved' ? 'success' : 'warning'}>
                      {reg.status}
                    </Badge>
                  </div>
                  <h3 className="mt-1 text-lg font-bold">{event.title}</h3>
                </div>
                <CardContent className="flex flex-col items-center gap-4 p-5 sm:flex-row sm:items-start">
                  {reg.status === 'approved' ? (
                    <PassQrImage eventId={event.id} qrToken={reg.qrToken} />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                      QR activates once registration is approved
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5 text-sm">
                    <p className="font-mono text-base font-bold text-primary">
                      {reg.registrationId}
                    </p>
                    <p className="font-semibold">{reg.name}</p>
                    {reg.college && <p className="text-xs text-muted-foreground">{reg.college}</p>}
                    {reg.teamName && (
                      <p className="text-xs text-muted-foreground">Team: {reg.teamName}</p>
                    )}
                    {reg.slotName && (
                      <p className="text-xs font-medium text-emerald-600">Slot: {reg.slotName}</p>
                    )}
                    <p className="text-xs text-muted-foreground">{formatDateTime(event.startAt)}</p>
                    <p className="text-xs text-muted-foreground">
                      {event.venueName || event.city || 'Online'}
                    </p>

                    {reg.checkedIn && (
                      <div className="flex items-center gap-1 pt-1 text-xs font-semibold text-emerald-600">
                        <CheckCircle2 className="h-4 w-4" />
                        Checked in{' '}
                        {reg.checkedInAt ? `at ${new Date(reg.checkedInAt).toLocaleTimeString()}` : ''}
                      </div>
                    )}

                    {reg.status === 'approved' && (
                      <div className="pt-2 no-print">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadEventPassPdf(event, reg)}
                        >
                          <Download className="h-4 w-4" />
                          Download PDF
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  )
}
