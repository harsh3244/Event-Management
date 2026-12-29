import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Github,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { OpenVenueLogo } from '@/components/brand/Logo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { useAuth, type OAuthProviderKey } from '@/contexts/AuthContext'
import { acceptStaffInvite } from '@/services/teamTasks'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

export function LoginPage() {
  const { loginWithProvider, user, profile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'

  const [rememberMe, setRememberMe] = useState(true)
  const [busyProvider, setBusyProvider] = useState<OAuthProviderKey | null>(null)

  useEffect(() => {
    if (user && profile) {
      navigate(
        profile.onboardingCompleted === false
          ? `/onboarding?redirect=${encodeURIComponent(redirect)}`
          : redirect,
        { replace: true },
      )
    }
  }, [user, profile, navigate, redirect])

  const handleLogin = async (provider: OAuthProviderKey) => {
    setBusyProvider(provider)
    try {
      const outcome = await loginWithProvider(provider, rememberMe, redirect)
      if (outcome.status === 'no-account') {
        toast.info(
          'No OpenVenue account found for this login. Porting you to Create Account...',
        )
        navigate(
          `/signup?reason=no-account&provider=${outcome.provider}&email=${encodeURIComponent(outcome.email)}&redirect=${encodeURIComponent(redirect)}`,
          { replace: true },
        )
        return
      }
      if (outcome.status === 'authenticated') {
        toast.success('Signed in successfully')
        navigate(
          outcome.isNewProfile
            ? `/onboarding?redirect=${encodeURIComponent(redirect)}`
            : redirect,
          { replace: true },
        )
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusyProvider(null)
    }
  }

  return (
    <div className="grid min-h-screen bg-muted/30 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <Link to="/">
          <OpenVenueLogo
            showTagline
            className="[&_span]:text-white [&_span.text-muted-foreground]:text-slate-300"
          />
        </Link>
        <div className="space-y-4">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            Verified Provider Sign-In
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Trusted registration passes, schedules, and verified certificates.
          </h2>
          <p className="text-sm text-slate-300">
            Sign in with Google or GitHub. If you don&apos;t have an OpenVenue account yet, we will
            port you directly to account creation and profile setup.
          </p>
        </div>
        <p className="text-xs text-slate-400">
          Built with love by Harshvardhan Hajgude · Open Source | Free to Use
        </p>
      </div>

      <div className="flex flex-col items-center justify-center p-4 sm:p-8">
        <Link to="/" className="mb-6 lg:hidden">
          <OpenVenueLogo showTagline />
        </Link>
        <Card className="w-full max-w-md shadow-md">
          <CardHeader>
            <CardTitle className="text-xl">Sign in to OpenVenue</CardTitle>
            <CardDescription>
              Use your existing Google or GitHub account to access your workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full justify-center"
              onClick={() => handleLogin('google')}
              disabled={busyProvider !== null}
            >
              {busyProvider === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              Continue with Google
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full justify-center"
              onClick={() => handleLogin('github')}
              disabled={busyProvider !== null}
            >
              {busyProvider === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Github className="h-4 w-4" />
              )}
              Continue with GitHub
            </Button>

            <label className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-input"
              />
              Keep me signed in on this device
            </label>

            <div className="rounded-xl border bg-muted/40 p-3 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Don&apos;t have an account yet?</p>
              <p className="mt-0.5">
                If you try logging in without an OpenVenue account, you will be routed to Create
                Account to authorize Google or GitHub and complete a quick profile setup.
              </p>
            </div>

            <p className="text-center text-sm text-muted-foreground">
              New to OpenVenue?{' '}
              <Link
                to={`/signup?redirect=${encodeURIComponent(redirect)}`}
                className="font-medium text-primary hover:underline"
              >
                Create an account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export function SignupPage() {
  const { createAccountWithProvider, user, profile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'
  const reason = searchParams.get('reason')
  const suggestedProvider = searchParams.get('provider')
  const attemptedEmail = searchParams.get('email')

  const [busyProvider, setBusyProvider] = useState<OAuthProviderKey | null>(null)

  useEffect(() => {
    if (user && profile) {
      navigate(
        profile.onboardingCompleted === false
          ? `/onboarding?redirect=${encodeURIComponent(redirect)}`
          : redirect,
        { replace: true },
      )
    }
  }, [user, profile, navigate, redirect])

  const handleSignup = async (provider: OAuthProviderKey) => {
    setBusyProvider(provider)
    try {
      const outcome = await createAccountWithProvider(provider, true, redirect)
      if (outcome.status === 'authenticated') {
        toast.success('Account ready! Let’s complete a few quick profile questions.')
        navigate(
          outcome.isNewProfile
            ? `/onboarding?redirect=${encodeURIComponent(redirect)}`
            : redirect,
          { replace: true },
        )
      }
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setBusyProvider(null)
    }
  }

  return (
    <div className="grid min-h-screen bg-muted/30 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <Link to="/">
          <OpenVenueLogo
            showTagline
            className="[&_span]:text-white [&_span.text-muted-foreground]:text-slate-300"
          />
        </Link>
        <div className="space-y-4">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            2-Step Account Setup
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Create your account with Google or GitHub, then answer a few quick questions.
          </h2>
          <p className="text-sm text-slate-300">
            One unified OpenVenue account lets you join hackathons and workshops as a participant
            or switch workspaces to host your own events.
          </p>
        </div>
        <p className="text-xs text-slate-400">
          Built with love by Harshvardhan Hajgude · Open Source | Free to Use
        </p>
      </div>

      <div className="flex flex-col items-center justify-center p-4 sm:p-8">
        <Link to="/" className="mb-6 lg:hidden">
          <OpenVenueLogo showTagline />
        </Link>
        <Card className="w-full max-w-md shadow-md">
          <CardHeader>
            <CardTitle className="text-xl">Create your OpenVenue account</CardTitle>
            <CardDescription>
              Account creation is verified exclusively via Google or GitHub.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {reason === 'no-account' && (
              <div className="flex items-start gap-2.5 rounded-xl border border-primary/30 bg-primary/10 p-3.5 text-xs">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-semibold text-foreground">
                    No OpenVenue account found{attemptedEmail ? ` for ${attemptedEmail}` : ''}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Authorize with{' '}
                    <strong className="capitalize">{suggestedProvider || 'Google or GitHub'}</strong>{' '}
                    below to create your account and answer quick profile questions.
                  </p>
                </div>
              </div>
            )}

            <Button
              type="button"
              size="lg"
              variant={suggestedProvider === 'google' ? 'default' : 'outline'}
              className="w-full justify-center"
              onClick={() => handleSignup('google')}
              disabled={busyProvider !== null}
            >
              {busyProvider === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              Create Account with Google
            </Button>

            <Button
              type="button"
              size="lg"
              variant={suggestedProvider === 'github' ? 'default' : 'outline'}
              className="w-full justify-center"
              onClick={() => handleSignup('github')}
              disabled={busyProvider !== null}
            >
              {busyProvider === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Github className="h-4 w-4" />
              )}
              Create Account with GitHub
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              Next step after authorization: quick profile questions (name, college/org,
              interests).
            </p>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link
                to={`/login?redirect=${encodeURIComponent(redirect)}`}
                className="font-medium text-primary hover:underline"
              >
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

const INTEREST_OPTIONS = [
  'Hackathons',
  'Robotics & IoT',
  'AI & Machine Learning',
  'Web & Mobile Dev',
  'Workshops',
  'Coding Contests',
  'Design & Product',
  'Cultural & Sports',
]

const ROLE_OPTIONS = [
  'College Student',
  'Developer / Builder',
  'Event Organizer',
  'Faculty / Mentor',
  'Industry Professional',
]

export function OnboardingPage() {
  const { user, profile, saveUserProfile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'

  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [selectedInterests, setSelectedInterests] = useState<string[]>(profile?.interests || [])
  const [roleTag, setRoleTag] = useState('College Student')

  const [form, setForm] = useState({
    fullName: profile?.fullName || user?.displayName || '',
    photoURL: profile?.photoURL || user?.photoURL || '',
    mobile: profile?.mobile || '',
    organization: profile?.organization || '',
    department: profile?.department || '',
    yearOfStudy: profile?.yearOfStudy || '',
    city: profile?.city || '',
    state: profile?.state || '',
    country: profile?.country || 'India',
    skills: (profile?.skills || []).join(', '),
    linkedinUrl: profile?.linkedinUrl || '',
    githubUrl: profile?.githubUrl || '',
    portfolioUrl: profile?.portfolioUrl || '',
  })

  useEffect(() => {
    if (profile) {
      setForm((prev) => ({
        ...prev,
        fullName: profile.fullName || prev.fullName,
        photoURL: profile.photoURL || prev.photoURL,
        mobile: profile.mobile || prev.mobile,
        organization: profile.organization || prev.organization,
        department: profile.department || prev.department,
        yearOfStudy: profile.yearOfStudy || prev.yearOfStudy,
        city: profile.city || prev.city,
        state: profile.state || prev.state,
        country: profile.country || prev.country,
      }))
      if (profile.interests?.length) setSelectedInterests(profile.interests)
    }
  }, [profile])

  const toggleInterest = (tag: string) => {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((i) => i !== tag) : [...prev, tag],
    )
  }

  const submitOnboarding = async (skipOptional: boolean) => {
    if (!form.fullName.trim()) {
      toast.error('Please enter your full name.')
      setStep(0)
      return
    }
    setSaving(true)
    try {
      await saveUserProfile({
        fullName: form.fullName.trim(),
        email: (user?.email || '').toLowerCase(),
        photoURL: form.photoURL.trim(),
        ...(skipOptional
          ? {}
          : {
              mobile: form.mobile.trim(),
              organization: form.organization.trim(),
              department: form.department.trim(),
              yearOfStudy: form.yearOfStudy.trim() || roleTag,
              city: form.city.trim(),
              state: form.state.trim(),
              country: form.country.trim(),
              skills: form.skills
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              interests: selectedInterests,
              linkedinUrl: form.linkedinUrl.trim(),
              githubUrl: form.githubUrl.trim(),
              portfolioUrl: form.portfolioUrl.trim(),
            }),
        onboardingCompleted: true,
      })
      toast.success('Profile completed! Welcome to OpenVenue.')
      navigate(redirect, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <OpenVenueLogo />
        <Button variant="ghost" size="sm" onClick={() => submitOnboarding(true)} disabled={saving}>
          Skip optional questions
        </Button>
      </div>

      <Card className="shadow-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <Badge variant="outline">Question {step + 1} of 3</Badge>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Quick Profile Setup
            </span>
          </div>
          <CardTitle className="mt-2">
            {step === 0
              ? 'Who are you and where are you from?'
              : step === 1
                ? 'Academic & contact details (optional)'
                : 'What events interest you most?'}
          </CardTitle>
          <CardDescription>
            {step === 0
              ? 'Tell us your name and college or organization so event passes auto-fill.'
              : step === 1
                ? 'Helps organizers allocate workshop slots and verify student eligibility.'
                : 'Pick your interests and add optional social links.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Full Name *</Label>
                  <Input
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Your full name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email (verified via provider)</Label>
                  <Input disabled value={user?.email || ''} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>What best describes you?</Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {ROLE_OPTIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleTag(r)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        roleTag === r
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'bg-background text-muted-foreground hover:border-primary/40'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>College / Organization</Label>
                <Input
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  placeholder="e.g. Government Polytechnic Mumbai"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Department / Branch</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  placeholder="AIML / CO / IT / Mechanical"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Year of Study / Role</Label>
                <Input
                  value={form.yearOfStudy}
                  onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                  placeholder="Second Year / Final Year"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mobile Number</Label>
                <Input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
              <div className="space-y-1.5">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
              <div className="space-y-1.5">
                <Label>State</Label>
                <Input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="Maharashtra"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                  placeholder="India"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Select your event interests</Label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {INTEREST_OPTIONS.map((tag) => {
                    const active = selectedInterests.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'bg-background text-muted-foreground hover:border-primary/40'
                        }`}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Skills (comma-separated)</Label>
                <Input
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                  placeholder="React, Robotics, Embedded C, Python"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label>GitHub URL</Label>
                  <Input
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                  />
                </div>
                <div className="space-y-1">
                  <Label>LinkedIn URL</Label>
                  <Input
                    value={form.linkedinUrl}
                    onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                    placeholder="https://linkedin.com/in/..."
                  />
                </div>
                <div className="space-y-1">
                  <Label>Portfolio URL</Label>
                  <Input
                    value={form.portfolioUrl}
                    onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {step < 2 ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 0 && !form.fullName.trim()) {
                    toast.error('Please enter your full name.')
                    return
                  }
                  setStep((s) => s + 1)
                }}
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button type="button" onClick={() => submitOnboarding(false)} disabled={saving}>
                {saving ? 'Saving...' : 'Complete Profile'}
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function InviteAcceptPage() {
  const { inviteId } = useParams<{ inviteId: string }>()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [inviteInfo, setInviteInfo] = useState<{
    eventId: string
    eventTitle: string
    roleName: string
    department?: string
  } | null>(null)
  const [error, setError] = useState('')
  const [accepting, setAccepting] = useState(false)

  useEffect(() => {
    if (!inviteId || !user) return
    getDoc(doc(db, 'invites', inviteId))
      .then((snap) => {
        if (!snap.exists()) {
          setError('Invitation not found.')
        } else {
          setInviteInfo(snap.data() as typeof inviteInfo)
        }
      })
      .catch((err) => setError((err as Error).message))
  }, [inviteId, user])

  const handleAccept = async () => {
    if (!inviteId || !user) return
    setAccepting(true)
    try {
      const res = await acceptStaffInvite({
        inviteId,
        uid: user.uid,
        email: user.email || '',
        displayName: profile?.fullName || user.displayName || user.email || 'Team Member',
      })
      toast.success(`Joined event team as ${res.roleName}`)
      navigate(`/organizer/events/${res.eventId}/overview`)
    } catch (err) {
      toast.error((err as Error).message)
      setError((err as Error).message)
    } finally {
      setAccepting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <ShieldCheck className="h-8 w-8 text-primary" />
          <CardTitle className="mt-2">Event Team Invitation</CardTitle>
          <CardDescription>
            Accept your single-use staff invitation to access the organizer workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? (
            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
          ) : inviteInfo ? (
            <div className="rounded-xl border bg-muted/40 p-4 text-sm">
              <p className="font-semibold">{inviteInfo.eventTitle}</p>
              <p className="mt-1 text-muted-foreground">Role: {inviteInfo.roleName}</p>
              {inviteInfo.department && (
                <p className="text-muted-foreground">Department: {inviteInfo.department}</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Loading invitation details...</p>
          )}
          <Button
            className="w-full"
            onClick={handleAccept}
            disabled={accepting || !inviteInfo || Boolean(error)}
          >
            <CheckCircle2 className="h-4 w-4" />
            {accepting ? 'Accepting...' : 'Accept Invitation'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
