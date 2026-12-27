import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Loader2, Mail, ShieldCheck, ArrowRight, CheckCircle2 } from 'lucide-react'
import { OpenVenueLogo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { acceptStaffInvite } from '@/services/teamTasks'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

export function LoginPage() {
  const { signInWithGoogle, signInEmail, user } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (user) navigate(redirect, { replace: true })
  }, [user, navigate, redirect])

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      await signInEmail(email, password, rememberMe)
      toast.success('Signed in successfully')
      navigate(redirect, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogle = async () => {
    setSubmitting(true)
    try {
      await signInWithGoogle(rememberMe)
      toast.success('Signed in with Google')
      navigate(redirect, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-muted/30 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <Link to="/">
          <OpenVenueLogo showTagline className="[&_span]:text-white [&_span.text-muted-foreground]:text-slate-300" />
        </Link>
        <div className="space-y-4">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            One platform. Every event.
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Trusted registration passes, schedules, and verified certificates.
          </h2>
          <p className="text-sm text-slate-300">
            Sign in once to participate in hackathons and workshops or switch into your Organizer
            Workspace to run events end-to-end.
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
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>Sign in to manage registrations, passes, or events.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogle}
            disabled={submitting}
          >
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
            Continue with Google
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t" />
            <span className="mx-3 text-xs uppercase text-muted-foreground">or email</span>
            <div className="flex-grow border-t" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email</Label>
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-input"
              />
              Keep me signed in on this device
            </label>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </Button>
          </form>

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
  const { signInWithGoogle, signUpEmail, user } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (user) navigate(`/onboarding?redirect=${encodeURIComponent(redirect)}`, { replace: true })
  }, [user, navigate, redirect])

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters.')
      return
    }
    setSubmitting(true)
    try {
      await signUpEmail(fullName, email, password)
      toast.success('Account created! Verification email sent.')
      navigate(`/onboarding?redirect=${encodeURIComponent(redirect)}`, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-muted/30 lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-slate-900 p-10 text-white lg:flex">
        <Link to="/">
          <OpenVenueLogo showTagline className="[&_span]:text-white [&_span.text-muted-foreground]:text-slate-300" />
        </Link>
        <div className="space-y-4">
          <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
            One platform. Every event.
          </span>
          <h2 className="text-3xl font-bold leading-tight">
            Trusted registration passes, schedules, and verified certificates.
          </h2>
          <p className="text-sm text-slate-300">
            Sign in once to participate in hackathons and workshops or switch into your Organizer
            Workspace to run events end-to-end.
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
            Participate in events, claim passes, or organize your own campus festival.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={async () => {
              setSubmitting(true)
              try {
                await signInWithGoogle(true)
              } catch (err) {
                toast.error((err as Error).message)
              } finally {
                setSubmitting(false)
              }
            }}
            disabled={submitting}
          >
            Continue with Google
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t" />
            <span className="mx-3 text-xs uppercase text-muted-foreground">or email</span>
            <div className="flex-grow border-t" />
          </div>

          <form onSubmit={handleSignup} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="signup-name">Full Name</Label>
              <Input
                id="signup-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signup-email">Email</Label>
              <Input
                id="signup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@college.edu"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="signup-password">Password</Label>
              <Input
                id="signup-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </form>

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

export function ForgotPasswordPage() {
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      await sendPasswordReset(email)
      setSent(true)
      toast.success('Password reset link sent!')
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 p-4">
      <Link to="/" className="mb-6">
        <OpenVenueLogo />
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Reset your password</CardTitle>
          <CardDescription>
            Enter your account email and we will send a Firebase password reset link.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-4 text-center">
              <Mail className="mx-auto h-10 w-10 text-primary" />
              <p className="text-sm text-muted-foreground">
                Check your inbox at <strong>{email}</strong> for password reset instructions.
              </p>
              <Link to="/login">
                <Button className="w-full">Back to Sign In</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Email Address</Label>
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@college.edu"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
              <Link to="/login" className="block text-center text-xs text-primary hover:underline">
                Return to Sign In
              </Link>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function OnboardingPage() {
  const { user, profile, saveUserProfile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = searchParams.get('redirect') || '/participant/dashboard'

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
    interests: (profile?.interests || []).join(', '),
    linkedinUrl: profile?.linkedinUrl || '',
    githubUrl: profile?.githubUrl || '',
    portfolioUrl: profile?.portfolioUrl || '',
  })
  const [saving, setSaving] = useState(false)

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
    }
  }, [profile])

  const submitOnboarding = async (skipOptional: boolean) => {
    if (!form.fullName.trim()) {
      toast.error('Full name is required.')
      return
    }
    setSaving(true)
    try {
      await saveUserProfile({
        fullName: form.fullName.trim(),
        email: user?.email || '',
        photoURL: form.photoURL.trim(),
        ...(skipOptional
          ? {}
          : {
              mobile: form.mobile.trim(),
              organization: form.organization.trim(),
              department: form.department.trim(),
              yearOfStudy: form.yearOfStudy.trim(),
              city: form.city.trim(),
              state: form.state.trim(),
              country: form.country.trim(),
              skills: form.skills
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              interests: form.interests
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              linkedinUrl: form.linkedinUrl.trim(),
              githubUrl: form.githubUrl.trim(),
              portfolioUrl: form.portfolioUrl.trim(),
            }),
        onboardingCompleted: true,
      })
      toast.success('Profile saved!')
      navigate(redirect, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <OpenVenueLogo />
        <Button variant="ghost" size="sm" onClick={() => submitOnboarding(true)} disabled={saving}>
          Skip optional fields
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Complete your OpenVenue profile</CardTitle>
          <CardDescription>
            This saves time when registering for hackathons, workshops, and college events.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitOnboarding(false)
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input disabled value={user?.email || ''} />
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
              <Label>Profile Photo URL</Label>
              <Input
                value={form.photoURL}
                onChange={(e) => setForm({ ...form, photoURL: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>College / Organization</Label>
              <Input
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                placeholder="Government Polytechnic Mumbai"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="CO / IT / AIML / Robotics"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Year of Study</Label>
              <Input
                value={form.yearOfStudy}
                onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                placeholder="Second Year / Final Year / Working"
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
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Skills (comma-separated)</Label>
              <Input
                value={form.skills}
                onChange={(e) => setForm({ ...form, skills: e.target.value })}
                placeholder="React, TypeScript, Robotics, ROS2, Embedded C"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Interests (comma-separated)</Label>
              <Input
                value={form.interests}
                onChange={(e) => setForm({ ...form, interests: e.target.value })}
                placeholder="Hackathons, AI, Hardware, Design"
              />
            </div>
            <div className="space-y-1.5">
              <Label>LinkedIn URL</Label>
              <Input
                value={form.linkedinUrl}
                onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                placeholder="https://linkedin.com/in/..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>GitHub URL</Label>
              <Input
                value={form.githubUrl}
                onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                placeholder="https://github.com/..."
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Portfolio URL</Label>
              <Input
                value={form.portfolioUrl}
                onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => submitOnboarding(true)}>
                Skip for now
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save & Continue'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </form>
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
          <Button className="w-full" onClick={handleAccept} disabled={accepting || !inviteInfo || Boolean(error)}>
            <CheckCircle2 className="h-4 w-4" />
            {accepting ? 'Accepting...' : 'Accept Invitation'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
