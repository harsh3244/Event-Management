import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Download, ExternalLink } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { fetchParticipantRegistrations } from '@/services/registrations'
import { downloadCertificatePdf } from '@/lib/pdf'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import type { CertificateRecord, OpenVenueEvent } from '@/types'

export function ParticipantCertificatesPage() {
  const { user } = useAuth()
  const [certs, setCerts] = useState<Array<{ cert: CertificateRecord; event: OpenVenueEvent }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    fetchParticipantRegistrations(user.uid)
      .then(async (regs) => {
        const list: Array<{ cert: CertificateRecord; event: OpenVenueEvent }> = []
        await Promise.all(
          regs.map(async ({ event }) => {
            try {
              const q = query(
                collection(db, 'events', event.id, 'certificates'),
                where('uid', '==', user.uid),
              )
              const snap = await getDocs(q)
              snap.docs.forEach((d) => {
                list.push({ cert: d.data() as CertificateRecord, event })
              })
            } catch {
              // Ignore inaccessible
            }
          }),
        )
        setCerts(list)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [user])

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">My Certificates</h1>
          <p className="text-sm text-muted-foreground">
            Download verified PDF certificates and share public verification links.
          </p>
        </div>

        {loading ? (
          <Skeleton className="h-56" />
        ) : certs.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No certificates issued yet"
            description="Certificates issued by event organizers after attendance or competition completion will appear here."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {certs.map(({ cert, event }) => (
              <Card key={cert.certificateId}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between">
                    <Badge variant={cert.revoked ? 'destructive' : 'success'}>
                      {cert.revoked ? 'Revoked' : cert.type}
                    </Badge>
                    <code className="text-xs text-muted-foreground">{cert.certificateId}</code>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold">{cert.eventTitle}</h3>
                    <p className="text-xs text-muted-foreground">
                      Recipient: {cert.recipientName} · Issued{' '}
                      {new Date(cert.issuedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Button
                      size="sm"
                      disabled={cert.revoked}
                      onClick={() => downloadCertificatePdf(cert, event.certificateTemplate)}
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </Button>
                    <Link to={`/verify/${cert.certificateId}`}>
                      <Button size="sm" variant="outline">
                        <ExternalLink className="h-4 w-4" />
                        Verify Link
                      </Button>
                    </Link>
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
