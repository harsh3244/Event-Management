import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Github, Link2, Save, Trash2 } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/feedback'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'

export function ParticipantProfilePage() {
  const { user, profile, saveUserProfile, linkAuthProvider, deleteAccount } = useAuth()

  const [form, setForm] = useState({
    fullName: '',
    photoURL: '',
    mobile: '',
    organization: '',
    department: '',
    yearOfStudy: '',
    city: '',
    state: '',
    country: '',
    skills: '',
    interests: '',
    linkedinUrl: '',
    githubUrl: '',
    portfolioUrl: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)

  useEffect(() => {
    if (!profile) return
    setForm({
      fullName: profile.fullName || '',
      photoURL: profile.photoURL || '',
      mobile: profile.mobile || '',
      organization: profile.organization || '',
      department: profile.department || '',
      yearOfStudy: profile.yearOfStudy || '',
      city: profile.city || '',
      state: profile.state || '',
      country: profile.country || '',
      skills: (profile.skills || []).join(', '),
      interests: (profile.interests || []).join(', '),
      linkedinUrl: profile.linkedinUrl || '',
      githubUrl: profile.githubUrl || '',
      portfolioUrl: profile.portfolioUrl || '',
    })
  }, [profile])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await saveUserProfile({
        fullName: form.fullName,
        photoURL: form.photoURL,
        mobile: form.mobile,
        organization: form.organization,
        department: form.department,
        yearOfStudy: form.yearOfStudy,
        city: form.city,
        state: form.state,
        country: form.country,
        skills: form.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        interests: form.interests
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        linkedinUrl: form.linkedinUrl,
        githubUrl: form.githubUrl,
        portfolioUrl: form.portfolioUrl,
        onboardingCompleted: true,
      })
      toast.success('Profile updated!')
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const hasGoogle = Boolean(user?.providerData.some((p) => p.providerId === 'google.com'))
  const hasGithub = Boolean(user?.providerData.some((p) => p.providerId === 'github.com'))

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Profile & Connected Providers</h1>
          <p className="text-sm text-muted-foreground">
            Manage your participant details and linked Google / GitHub sign-in providers.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Personal & Academic Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Full Name</Label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input disabled value={user?.email || ''} />
              </div>
              <div className="space-y-1">
                <Label>Mobile</Label>
                <Input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>College / Organization</Label>
                <Input
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Year of Study</Label>
                <Input
                  value={form.yearOfStudy}
                  onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>City</Label>
                <Input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>State</Label>
                <Input
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Skills (comma-separated)</Label>
                <Input
                  value={form.skills}
                  onChange={(e) => setForm({ ...form, skills: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Interests (comma-separated)</Label>
                <Input
                  value={form.interests}
                  onChange={(e) => setForm({ ...form, interests: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>GitHub / LinkedIn / Portfolio</Label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    placeholder="GitHub URL"
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                  />
                  <Input
                    placeholder="LinkedIn URL"
                    value={form.linkedinUrl}
                    onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                  />
                  <Input
                    placeholder="Portfolio URL"
                    value={form.portfolioUrl}
                    onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-primary" />
              Connected Sign-In Providers
            </CardTitle>
            <CardDescription>
              OpenVenue uses Google and GitHub for secure, passwordless authentication.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {hasGoogle ? (
              <span className="inline-flex items-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Google Connected
              </span>
            ) : (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await linkAuthProvider('google')
                    toast.success('Google account linked!')
                  } catch (err) {
                    toast.error((err as Error).message)
                  }
                }}
              >
                Link Google Account
              </Button>
            )}

            {hasGithub ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                <Github className="h-3.5 w-3.5" />
                GitHub Connected
              </span>
            ) : (
              <Button
                variant="outline"
                onClick={async () => {
                  try {
                    await linkAuthProvider('github')
                    toast.success('GitHub account linked!')
                  } catch (err) {
                    toast.error((err as Error).message)
                  }
                }}
              >
                <Github className="h-4 w-4" />
                Link GitHub Account
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
            <CardDescription>
              Permanently delete your account after provider reauthentication.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" size="sm" onClick={() => setDeleteConfirmOpen(true)}>
              <Trash2 className="h-4 w-4" />
              Delete Account
            </Button>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        destructive
        title="Delete OpenVenue Account?"
        description="You will be asked to reauthenticate with Google or GitHub, then your profile will be permanently removed."
        confirmLabel="Reauthenticate & Delete"
        onConfirm={async () => {
          try {
            await deleteAccount()
            toast.success('Account deleted.')
          } catch (err) {
            toast.error((err as Error).message)
          } finally {
            setDeleteConfirmOpen(false)
          }
        }}
      />
    </WorkspaceLayout>
  )
}
