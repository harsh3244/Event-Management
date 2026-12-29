import { safeAppPath } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Github,
  Globe,
  Info,
  Loader2,
  ShieldCheck,
} from 'lucide-react'
import { OpenVenueLogo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/button'
import { Input, Label, Select } from '@/components/ui/input'
import { useAuth, type OAuthProviderKey } from '@/contexts/AuthContext'
import { acceptStaffInvite } from '@/services/teamTasks'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '@/lib/firebase'

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

function AuthBrandShowcase({
  heading,
  subtitle,
}: {
  heading: string
  subtitle: string
}) {
  return (
    <div className="relative hidden overflow-hidden bg-[#081226] text-white lg:flex lg:w-[56%] lg:flex-col lg:justify-center lg:px-16 xl:px-24">
      {/* Animated Geometric Shapes matching reference */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-72 select-none">
        {/* Pink rounded pill */}
        <motion.div
          animate={{ y: [0, -10, 0], rotate: [0, 6, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-36 top-20 h-14 w-14 rounded-l-full bg-[#ff007a]"
        />
        {/* Royal blue dot */}
        <motion.div
          animate={{ y: [0, 8, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute left-24 top-32 h-7 w-7 rounded-full bg-[#1a66ff]"
        />
        {/* Rotating scalloped gradient ring */}
        <motion.svg
          viewBox="0 0 320 320"
          className="absolute -left-28 top-1/2 h-[370px] w-[370px] -translate-y-1/2"
          animate={{ rotate: 360 }}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ovRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0077ff" />
              <stop offset="55%" stopColor="#00c4ff" />
              <stop offset="82%" stopColor="#ff1e7a" />
              <stop offset="100%" stopColor="#ff6b3d" />
            </linearGradient>
          </defs>
          <path
            d="M160 22 C178 22 186 38 202 42 C218 46 232 35 246 46 C260 57 256 75 268 88 C280 101 297 100 302 117 C307 134 293 146 294 163 C295 180 309 192 302 209 C295 226 277 226 266 240 C255 254 260 271 244 281 C228 291 215 279 199 284 C183 289 177 305 159 305 C141 305 135 289 119 284 C103 279 90 291 74 281 C58 271 63 254 52 240 C41 226 23 226 16 209 C9 192 23 180 24 163 C25 146 11 134 16 117 C21 100 38 101 50 88 C62 75 58 57 72 46 C86 35 100 46 116 42 C132 38 142 22 160 22 Z"
            stroke="url(#ovRingGrad)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.svg>

        {/* Cyan droplet */}
        <motion.div
          animate={{ y: [0, -8, 0], x: [0, 4, 0] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-28 left-16 h-6 w-6 rounded-tl-xl rounded-tr-sm rounded-bl-sm rounded-br-xl bg-[#00c4ff]"
        />
        {/* Amber scalloped badge */}
        <motion.svg
          viewBox="0 0 64 64"
          className="absolute bottom-8 left-4 h-16 w-16"
          animate={{ rotate: -360 }}
          transition={{ duration: 36, repeat: Infinity, ease: 'linear' }}
          aria-hidden="true"
        >
          <path
            d="M32 4 L39 10 L48 9 L51 17 L59 22 L57 31 L61 39 L54 45 L53 54 L44 55 L38 61 L30 57 L21 60 L16 53 L8 50 L9 41 L4 33 L10 26 L9 17 L18 14 L23 6 L32 4 Z"
            fill="#f59e0b"
          />
        </motion.svg>
      </div>

      {/* Left Column Content */}
      <motion.div
        initial={{ opacity: 0, x: -18 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-10 ml-16 max-w-md space-y-5 xl:ml-24"
      >
        <div className="space-y-0.5 text-sm font-semibold leading-snug text-white/90">
          <p>OpenVenue</p>
          <p className="text-blue-300">Event Platform</p>
        </div>

        <h1 className="text-4xl font-light tracking-tight text-white xl:text-[44px] xl:leading-[1.15]">
          {heading}
        </h1>

        <p className="text-sm leading-relaxed text-slate-300">{subtitle}</p>
      </motion.div>
    </div>
  )
}

function AuthRightHeader() {
  return (
    <div className="flex items-center justify-between">
      <Link
        to="/"
        className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted transition-transform hover:-translate-x-0.5">
          <ArrowLeft className="h-4 w-4 text-foreground" />
        </span>
        <span>Go back</span>
      </Link>
      <div className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <Globe className="h-3.5 w-3.5" />
        <span>English</span>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { loginWithProvider, user, profile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = safeAppPath(searchParams.get('redirect'))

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
        toast.info('No account found yet — continue to create your account.')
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
    <div className="flex min-h-screen bg-background">
      <AuthBrandShowcase
        heading="One Platform. Every Event."
        subtitle="Access your event passes, team schedules, interactive venue maps, and verified certificates in one workspace."
      />

      <div className="flex flex-1 flex-col justify-between px-6 py-6 sm:px-12 lg:px-14">
        <AuthRightHeader />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="mx-auto my-auto w-full max-w-md py-10"
        >
          <div className="mb-6 lg:hidden">
            <OpenVenueLogo showTagline />
          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-foreground">Sign In</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Welcome back. Choose a provider to continue.
          </p>

          <div className="mt-7 space-y-3">
            <p className="text-xs font-semibold text-foreground">Sign in with</p>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleLogin('google')}
              disabled={busyProvider !== null}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-input bg-card px-5 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/50 hover:bg-accent/50 disabled:opacity-60"
            >
              {busyProvider === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              <span>Google</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleLogin('github')}
              disabled={busyProvider !== null}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-input bg-card px-5 text-sm font-medium text-foreground shadow-sm transition-colors hover:border-primary/50 hover:bg-accent/50 disabled:opacity-60"
            >
              {busyProvider === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Github className="h-4 w-4" />
              )}
              <span>GitHub</span>
            </motion.button>
          </div>

          <label className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-input"
            />
            Keep me signed in on this device
          </label>

          <div className="mt-8 border-t pt-5 text-sm text-muted-foreground">
            New to OpenVenue?{' '}
            <Link
              to={`/signup?redirect=${encodeURIComponent(redirect)}`}
              className="font-semibold text-primary hover:underline"
            >
              Create Account
            </Link>
          </div>
        </motion.div>

        <div className="text-xs text-muted-foreground">
          Built with love by Harshvardhan Hajgude · Open Source | Free to Use
        </div>
      </div>
    </div>
  )
}

export function SignupPage() {
  const { createAccountWithProvider, user, profile } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const redirect = safeAppPath(searchParams.get('redirect'))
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
        toast.success('Account created!')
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
    <div className="flex min-h-screen bg-background">
      <AuthBrandShowcase
        heading="Create Your Event Pass."
        subtitle="Join hackathons, technical workshops, and campus festivals—or launch your own event in minutes."
      />

      <div className="flex flex-1 flex-col justify-between px-6 py-6 sm:px-12 lg:px-14">
        <AuthRightHeader />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="mx-auto my-auto w-full max-w-md py-10"
        >
          <div className="mb-6 lg:hidden">
            <OpenVenueLogo showTagline />
          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-foreground">Sign Up</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            You&apos;ll be ready to join or host events as soon as you sign up.
          </p>

          {reason === 'no-account' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50/90 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                No account exists yet{attemptedEmail ? ` for ${attemptedEmail}` : ''}. Continue with{' '}
                <strong className="capitalize">{suggestedProvider || 'Google or GitHub'}</strong> to
                create your account.
              </span>
            </motion.div>
          )}

          <div className="mt-7 space-y-3">
            <p className="text-xs font-semibold text-foreground">Sign up with</p>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleSignup('google')}
              disabled={busyProvider !== null}
              className={`flex h-11 w-full items-center justify-center gap-2.5 rounded-full border px-5 text-sm font-medium shadow-sm transition-colors disabled:opacity-60 ${
                suggestedProvider === 'google'
                  ? 'border-primary bg-primary/10 text-primary hover:bg-primary/15'
                  : 'border-input bg-card text-foreground hover:border-primary/50 hover:bg-accent/50'
              }`}
            >
              {busyProvider === 'google' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              <span>Google</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleSignup('github')}
              disabled={busyProvider !== null}
              className={`flex h-11 w-full items-center justify-center gap-2.5 rounded-full border px-5 text-sm font-medium shadow-sm transition-colors disabled:opacity-60 ${
                suggestedProvider === 'github'
                  ? 'border-primary bg-primary/10 text-primary hover:bg-primary/15'
                  : 'border-input bg-card text-foreground hover:border-primary/50 hover:bg-accent/50'
              }`}
            >
              {busyProvider === 'github' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Github className="h-4 w-4" />
              )}
              <span>GitHub</span>
            </motion.button>
          </div>

          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Privacy Assurance:</strong> Your account data is protected by Firebase rules and
              is never shared outside events you join.
            </span>
          </div>

          <div className="mt-8 border-t pt-5 text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link
              to={`/login?redirect=${encodeURIComponent(redirect)}`}
              className="font-semibold text-primary hover:underline"
            >
              Sign in
            </Link>
          </div>
        </motion.div>

        <div className="text-xs text-muted-foreground">
          Built with love by Harshvardhan Hajgude · Open Source | Free to Use
        </div>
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
  const redirect = safeAppPath(searchParams.get('redirect'))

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
      toast.success('Profile completed!')
      navigate(redirect, { replace: true })
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      <AuthBrandShowcase
        heading="Personalize Your Profile."
        subtitle="Answer a few quick questions so event passes, workshop slots, and certificates are ready for you."
      />

      <div className="flex flex-1 flex-col justify-between px-6 py-6 sm:px-12 lg:px-14">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted-foreground">
            Step {step + 1} of 3
          </span>
          <Button variant="ghost" size="sm" onClick={() => submitOnboarding(true)} disabled={saving}>
            Skip optional
          </Button>
        </div>

        <div className="mx-auto my-auto w-full max-w-lg py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.22 }}
              className="space-y-5"
            >
              <div>
                <h2 className="text-2xl font-semibold tracking-tight">
                  {step === 0
                    ? 'Tell us about yourself'
                    : step === 1
                      ? 'Campus & location'
                      : 'Interests & links'}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {step === 0
                    ? 'Your name appears on passes and certificates.'
                    : step === 1
                      ? 'Optional details for workshop slots and local events.'
                      : 'Helps tailor event recommendations.'}
                </p>
              </div>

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
                      <Label>College / Organization</Label>
                      <Input
                        value={form.organization}
                        onChange={(e) => setForm({ ...form, organization: e.target.value })}
                        placeholder="e.g. Government Polytechnic Mumbai"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>What best describes you?</Label>
                    <Select value={roleTag} onChange={(e) => setRoleTag(e.target.value)}>
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>
              )}

              {step === 1 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Country</Label>
                    <Input
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                      placeholder="India"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>State / Province</Label>
                    <Input
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      placeholder="Maharashtra"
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
                    <Label>Department</Label>
                    <Input
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      placeholder="AIML / CO / IT"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Year of Study</Label>
                    <Input
                      value={form.yearOfStudy}
                      onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                      placeholder="Second Year"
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
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label>Event interests</Label>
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
                      placeholder="React, Robotics, Python"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={form.githubUrl}
                      onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                      placeholder="GitHub URL"
                    />
                    <Input
                      value={form.linkedinUrl}
                      onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                      placeholder="LinkedIn URL"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  <strong>Privacy Assurance:</strong> This data is strictly protected and used only
                  for events you register for.
                </span>
              </div>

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
                    {saving ? 'Saving...' : 'Finish Setup'}
                    <CheckCircle2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="text-xs text-muted-foreground">
          Built with love by Harshvardhan Hajgude · Open Source | Free to Use
        </div>
      </div>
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
    setInviteInfo(null)
    setError('')
    getDoc(doc(db, 'invites', inviteId))
      .then((snap) => {
        if (!snap.exists()) {
          setError('Invitation not found.')
        } else {
          setInviteInfo(snap.data() as typeof inviteInfo)
        }
      })
      .catch(() => setError('Invite unavailable. Check the link and sign in with the verified email it was sent to.'))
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
      <div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-md space-y-4">
        <ShieldCheck className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-xl font-bold">Event Team Invitation</h1>
          <p className="text-sm text-muted-foreground">
            Accept your invitation to access the organizer workspace.
          </p>
        </div>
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
      </div>
    </div>
  )
}
