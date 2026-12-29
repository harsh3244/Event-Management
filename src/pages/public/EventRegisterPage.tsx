import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'
import { PublicHeader, AppFooter } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/feedback'
import { useAuth } from '@/contexts/AuthContext'
import { fetchEventBySlugOrId, getRegistrationFormFields } from '@/services/events'
import { registerForEvent } from '@/services/registrations'
import { uploadEventAsset } from '@/lib/storage'
import type { CustomField, OpenVenueEvent } from '@/types'

export function EventRegisterPage() {
  const { slug } = useParams<{ slug: string }>()
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [event, setEvent] = useState<OpenVenueEvent | null>(null)
  const [fields, setFields] = useState<CustomField[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [baseForm, setBaseForm] = useState({
    name: profile?.fullName || user?.displayName || '',
    email: user?.email || '',
    mobile: profile?.mobile || '',
    college: profile?.organization || '',
    department: profile?.department || '',
    year: profile?.yearOfStudy || '',
    enrollmentNo: '',
  })
  const [answers, setAnswers] = useState<Record<string, unknown>>({})

  useEffect(() => {
    if (profile) {
      setBaseForm((prev) => ({
        ...prev,
        name: prev.name || profile.fullName || '',
        email: prev.email || profile.email || user?.email || '',
        mobile: prev.mobile || profile.mobile || '',
        college: prev.college || profile.organization || '',
        department: prev.department || profile.department || '',
        year: prev.year || profile.yearOfStudy || '',
      }))
    }
  }, [profile, user])

  useEffect(() => {
    if (!slug) return
    let active = true
    setLoading(true)
    setEvent(null)
    setFields([])
    setAnswers({})
    fetchEventBySlugOrId(slug)
      .then(async (ev) => {
        if (!active) return
        setEvent(ev)
        if (ev) {
          const formFields = await getRegistrationFormFields(ev.id)
          if (!active) return
          setFields(formFields)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setEvent(null)
        setLoading(false)
      })
    return () => { active = false }
  }, [slug])

  const shouldRenderField = (field: CustomField): boolean => {
    if (!field.conditionalOn?.fieldId) return true
    return String(answers[field.conditionalOn.fieldId] || '') === field.conditionalOn.value
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !event) return

    if (
      event.allowedDepartments?.length &&
      baseForm.department &&
      !event.allowedDepartments.some(
        (d) => d.toLowerCase() === baseForm.department.trim().toLowerCase(),
      )
    ) {
      toast.error(`This event is restricted to departments: ${event.allowedDepartments.join(', ')}`)
      return
    }

    for (const field of fields) {
      if (!shouldRenderField(field)) continue
      const val = answers[field.id]
      if (field.required && (val === undefined || val === '' || val === false)) {
        toast.error(`Please fill in required field: ${field.label}`)
        return
      }
      if (field.validationRegex && val) {
        try {
          const rx = new RegExp(field.validationRegex)
          if (!rx.test(String(val))) {
            toast.error(`Invalid format for "${field.label}".`)
            return
          }
        } catch {
          // Ignore malformed regex from custom form
        }
      }
    }

    setSubmitting(true)
    try {
      const reg = await registerForEvent({
        event,
        uid: user.uid,
        name: baseForm.name,
        email: baseForm.email,
        mobile: baseForm.mobile,
        college: baseForm.college,
        department: baseForm.department,
        year: baseForm.year,
        enrollmentNo: baseForm.enrollmentNo,
        answers,
      })
      toast.success(`Registered! Your ID is ${reg.registrationId} (${reg.status}).`)
      navigate('/participant/tickets')
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col">
        <PublicHeader />
        <div className="mx-auto w-full max-w-2xl p-6">
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    )
  }

  if (!event) {
    return (
      <div className="flex min-h-screen flex-col">
        <PublicHeader />
        <div className="mx-auto max-w-xl p-12 text-center">
          <h1 className="text-xl font-bold">Event not found</h1>
          <Link to="/explore" className="mt-4 inline-block">
            <Button>Back to Explore</Button>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8">
        <Link
          to={`/events/${event.slug}`}
          className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {event.title}
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Register for {event.title}</CardTitle>
            <CardDescription>
              {event.approvalMode === 'manual'
                ? 'Organizer approval required after submission.'
                : 'Instant confirmation upon registration.'}{' '}
              {event.waitlistEnabled ? 'Waitlist enabled if full.' : ''}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input
                    required
                    value={baseForm.name}
                    onChange={(e) => setBaseForm({ ...baseForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email *</Label>
                  <Input
                    required
                    type="email"
                    value={baseForm.email}
                    onChange={(e) => setBaseForm({ ...baseForm, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Mobile Number</Label>
                  <Input
                    value={baseForm.mobile}
                    onChange={(e) => setBaseForm({ ...baseForm, mobile: e.target.value })}
                    placeholder="+91 ..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>College / Organization</Label>
                  <Input
                    value={baseForm.college}
                    onChange={(e) => setBaseForm({ ...baseForm, college: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Department</Label>
                  <Input
                    value={baseForm.department}
                    onChange={(e) => setBaseForm({ ...baseForm, department: e.target.value })}
                    placeholder="AIML / CO / IT"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Year of Study</Label>
                  <Input
                    value={baseForm.year}
                    onChange={(e) => setBaseForm({ ...baseForm, year: e.target.value })}
                    placeholder="SY / TY / Final Year"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Enrollment / Reference Number</Label>
                  <Input
                    value={baseForm.enrollmentNo}
                    onChange={(e) => setBaseForm({ ...baseForm, enrollmentNo: e.target.value })}
                  />
                </div>
              </div>

              {fields.length > 0 && (
                <div className="space-y-4 border-t pt-4">
                  <h3 className="text-sm font-semibold">Additional Registration Questions</h3>
                  {fields.map((field) => {
                    if (!shouldRenderField(field)) return null
                    const val = answers[field.id] ?? ''
                    return (
                      <div key={field.id} className="space-y-1.5">
                        <Label>
                          {field.label} {field.required && '*'}
                        </Label>
                        {field.type === 'long_text' ? (
                          <Textarea
                            required={field.required}
                            placeholder={field.placeholder}
                            value={String(val)}
                            onChange={(e) => setAnswers({ ...answers, [field.id]: e.target.value })}
                          />
                        ) : field.type === 'dropdown' ? (
                          <Select
                            required={field.required}
                            value={String(val)}
                            onChange={(e) => setAnswers({ ...answers, [field.id]: e.target.value })}
                          >
                            <option value="">Select an option</option>
                            {(field.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </Select>
                        ) : field.type === 'radio' ? (
                          <div className="flex flex-wrap gap-3 pt-1">
                            {(field.options || []).map((opt) => (
                              <label key={opt} className="flex items-center gap-2 text-sm">
                                <input
                                  type="radio"
                                  name={field.id}
                                  required={field.required}
                                  checked={val === opt}
                                  onChange={() => setAnswers({ ...answers, [field.id]: opt })}
                                />
                                {opt}
                              </label>
                            ))}
                          </div>
                        ) : field.type === 'checkbox' ? (
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) =>
                                setAnswers({ ...answers, [field.id]: e.target.checked })
                              }
                            />
                            {field.placeholder || 'Yes, I confirm'}
                          </label>
                        ) : field.type === 'file' ? (
                          <Input
                            type="file"
                            onChange={async (e) => {
                              const file = e.target.files?.[0]
                              if (!file || !user) return
                              try {
                                const res = await uploadEventAsset(
                                  file,
                                  `events/${event.id}/uploads/${user.uid}/${crypto.randomUUID()}`,
                                  true,
                                )
                                setAnswers({ ...answers, [field.id]: res.url })
                                toast.success('File attached')
                              } catch (err) {
                                toast.error((err as Error).message)
                              }
                            }}
                          />
                        ) : (
                          <Input
                            type={
                              field.type === 'email'
                                ? 'email'
                                : field.type === 'number'
                                  ? 'number'
                                  : field.type === 'date'
                                    ? 'date'
                                    : field.type === 'url'
                                      ? 'url'
                                      : 'text'
                            }
                            required={field.required}
                            placeholder={field.placeholder}
                            value={String(val)}
                            onChange={(e) => setAnswers({ ...answers, [field.id]: e.target.value })}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing Registration...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Complete Registration
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
      <AppFooter />
    </div>
  )
}
