import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { KeyRound, Link2, Save, Trash2 } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/feedback'
import { Input, Label } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'

export function ParticipantProfilePage() {
  const { user, profile, saveUserProfile, changeUserPassword, linkGoogleAccount, deleteAccount } =
    useAuth()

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
  const [pwForm, setPwForm] = useState({ current: '', next: '' })
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')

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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await changeUserPassword(pwForm.current, pwForm.next)
      toast.success('Password updated successfully!')
      setPwForm({ current: '', next: '' })
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const hasPassword = Boolean(user?.providerData.some((p) => p.providerId === 'password'))
  const hasGoogle = Boolean(user?.providerData.some((p) => p.providerId === 'google.com'))

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Profile & Account Settings</h1>
          <p className="text-sm text-muted-foreground">
            Manage your participant details, connected providers, and account security.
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

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Link2 className="h-4 w-4 text-primary" />
                Connected Providers
              </CardTitle>
              <CardDescription>Link Google sign-in to your existing account.</CardDescription>
            </CardHeader>
            <CardContent>
              {hasGoogle ? (
                <p className="text-sm text-emerald-600">Google account is linked.</p>
              ) : (
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await linkGoogleAccount()
                      toast.success('Google account linked!')
                    } catch (err) {
                      toast.error((err as Error).message)
                    }
                  }}
                >
                  Link Google Account
                </Button>
              )}
            </CardContent>
          </Card>

          {hasPassword && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <KeyRound className="h-4 w-4 text-primary" />
                  Change Password
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <Input
                    type="password"
                    required
                    placeholder="Current password"
                    value={pwForm.current}
                    onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                  />
                  <Input
                    type="password"
                    required
                    minLength={6}
                    placeholder="New password (min 6 chars)"
                    value={pwForm.next}
                    onChange={(e) => setPwForm({ ...pwForm, next: e.target.value })}
                  />
                  <Button type="submit" size="sm">
                    Update Password
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
            <CardDescription>
              Permanently delete your account after reauthentication.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {hasPassword && (
              <Input
                type="password"
                placeholder="Enter current password to confirm deletion"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="max-w-sm"
              />
            )}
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
        description="This permanently removes your Firebase Auth user and profile document."
        confirmLabel="Delete Permanently"
        onConfirm={async () => {
          try {
            await deleteAccount(deletePassword || undefined)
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
