import { doc, onSnapshot } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Code2, FolderKanban, Trophy, UserPlus, Users } from 'lucide-react'
import { WorkspaceLayout } from '@/components/layout/AppLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/feedback'
import { Input, Label, Select, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { fetchParticipantRegistrations } from '@/services/registrations'
import {
  createHackathonTeam,
  joinTeamByCode,
  subscribeMyTeams,
  saveProjectSubmission,
  subscribeEventCollection,
} from '@/services/modules'
import type {
  HackathonTeam,
  OpenVenueEvent,
  ProjectSubmission,
  RegistrationRecord,
} from '@/types'

export function ParticipantTeamsPage() {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [teams, setTeams] = useState<HackathonTeam[]>([])
  const [loading, setLoading] = useState(true)

  const [newTeamName, setNewTeamName] = useState('')
  const [newTeamTrack, setNewTeamTrack] = useState('')
  const [looking, setLooking] = useState(true)
  const [directory, setDirectory] = useState<Array<{ id: string; name: string; track: string }>>([])
  const [joinCode, setJoinCode] = useState('')

  useEffect(() => {
    if (!user) return
    fetchParticipantRegistrations(user.uid)
      .then((res) => {
        const eligible = res.filter((r) => r.reg.status === 'approved')
        setItems(eligible)
        if (eligible.length > 0) setSelectedEventId(eligible[0].event.id)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [user])

  useEffect(() => {
    if (!selectedEventId || !user) return
    setTeams([])
    setDirectory([])
    const mine = subscribeMyTeams(selectedEventId, user.uid, setTeams)
    const listing = subscribeEventCollection<{ id: string; name: string; track: string }>(
      selectedEventId, 'teamDirectory', setDirectory,
    )
    return () => {
      mine()
      listing()
    }
  }, [selectedEventId, user])

  const selectedEvent = items.find((i) => i.event.id === selectedEventId)?.event
  const myTeam = teams.find((t) => user && t.memberUids.includes(user.uid))
  const openTeams = directory

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selectedEventId) return
    try {
      await createHackathonTeam({
        eventId: selectedEventId,
        name: newTeamName,
        leaderUid: user.uid,
        leaderName: profile?.fullName || user.displayName || 'Team Leader',
        leaderEmail: user.email || '',
        track: newTeamTrack,
        lookingForTeammates: looking,
      })
      toast.success('Team created! Share your invite code with teammates.')
      setNewTeamName('')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selectedEvent) return
    try {
      await joinTeamByCode({
        eventId: selectedEvent.id,
        inviteCode: joinCode,
        uid: user.uid,
        name: profile?.fullName || user.displayName || 'Member',
        email: user.email || '',
      })
      toast.success('Joined team successfully!')
      setJoinCode('')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Teams & Teammate Finder</h1>
            <p className="text-sm text-muted-foreground">
              Create a team, join with an invite code, or connect with teams looking for members.
            </p>
          </div>
          {items.length > 0 && (
            <Select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="sm:w-72"
            >
              {items.map(({ event }) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </Select>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No approved event registrations"
            description="Once your registration is approved for an event, you can form or join teams here."
          />
        ) : myTeam ? (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{myTeam.name}</CardTitle>
                  <CardDescription>
                    Invite Code:{' '}
                    <code className="rounded bg-muted px-2 py-0.5 font-mono font-bold text-primary">
                      {myTeam.inviteCode}
                    </code>
                  </CardDescription>
                </div>
                {myTeam.track && <Badge>{myTeam.track}</Badge>}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <h4 className="text-sm font-semibold">
                Team Members ({myTeam.members.length}/{selectedEvent?.maxTeamSize || 4})
              </h4>
              <div className="grid gap-2 sm:grid-cols-2">
                {myTeam.members.map((m) => (
                  <div key={m.uid} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                    <div>
                      <p className="font-medium">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </div>
                    <Badge variant="outline">{m.role || 'Member'}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Create a Team</CardTitle>
                <CardDescription>Start a new team and invite teammates with a code.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateTeam} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Team Name *</Label>
                    <Input
                      required
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="Quantum Coders"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Track / Theme (optional)</Label>
                    <Input
                      value={newTeamTrack}
                      onChange={(e) => setNewTeamTrack(e.target.value)}
                      placeholder="Robotics / AI / Sustainability"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={looking}
                      onChange={(e) => setLooking(e.target.checked)}
                    />
                    List team as looking for teammates
                  </label>
                  <Button type="submit" className="w-full">
                    <UserPlus className="h-4 w-4" />
                    Create Team
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Join with Invite Code</CardTitle>
                <CardDescription>Enter the 8-character code shared by your team leader.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleJoinCode} className="space-y-3">
                  <div className="space-y-1">
                    <Label>Team Invite Code *</Label>
                    <Input
                      required
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="ABCD1234"
                      className="font-mono uppercase"
                    />
                  </div>
                  <Button type="submit" variant="outline" className="w-full">
                    Join Team
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        )}

        {openTeams.length > 0 && !myTeam && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Teams Looking for Members</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {openTeams.map((t) => (
                <div key={t.id} className="rounded-lg border p-3 text-sm">
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.track || 'Open track'}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </WorkspaceLayout>
  )
}

export function ParticipantSubmissionsPage() {
  const { user, profile } = useAuth()
  const [items, setItems] = useState<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>>([])
  const [selectedEventId, setSelectedEventId] = useState('')
  const [teams, setTeams] = useState<HackathonTeam[]>([])
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([])
  const [leaderboard, setLeaderboard] = useState<
    Array<{ subId: string; rank: number; teamName: string; projectName: string; avgScore: number }>
  >([])
  const [loading, setLoading] = useState(true)

  const [form, setForm] = useState({
    projectName: '',
    problemStatement: '',
    track: '',
    description: '',
    techStack: '',
    githubUrl: '',
    liveUrl: '',
    demoVideoUrl: '',
    presentationUrl: '',
  })

  useEffect(() => {
    if (!user) return
    fetchParticipantRegistrations(user.uid)
      .then((res) => {
        const eligible = res.filter((r) => r.reg.status === 'approved')
        setItems(eligible)
        if (eligible.length > 0) setSelectedEventId(eligible[0].event.id)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [user])

  const selectedEvent = items.find((i) => i.event.id === selectedEventId)?.event

  useEffect(() => {
    if (!selectedEventId) return
    if (!user) return
    setTeams([])
    const u1 = subscribeMyTeams(selectedEventId, user.uid, setTeams)
    const u3 = selectedEvent?.hackathon?.resultsPublished
      ? subscribeEventCollection<{
          subId: string
          rank: number
          teamName: string
          projectName: string
          avgScore: number
        }>(selectedEventId, 'leaderboard', (rows) =>
          setLeaderboard([...rows].sort((a, b) => a.rank - b.rank)),
        )
      : () => undefined
    return () => {
      u1()
      u3()
    }
  }, [selectedEventId, selectedEvent?.hackathon?.resultsPublished, user])

  const myTeam = teams.find((t) => user && t.memberUids.includes(user.uid))
  const myTeamId = myTeam?.id
  useEffect(() => {
    setSubmissions([])
    if (!selectedEventId || !myTeamId) return
    return onSnapshot(doc(db, 'events', selectedEventId, 'submissions', myTeamId), (snap) => {
      setSubmissions(snap.exists() ? [snap.data() as ProjectSubmission] : [])
    }, () => setSubmissions([]))
  }, [selectedEventId, myTeamId])
  const mySubmission = myTeam ? submissions.find((s) => s.teamId === myTeam.id) : undefined

  useEffect(() => {
    if (mySubmission) {
      setForm({
        projectName: mySubmission.projectName,
        problemStatement: mySubmission.problemStatement || '',
        track: mySubmission.track || '',
        description: mySubmission.description,
        techStack: (mySubmission.techStack || []).join(', '),
        githubUrl: mySubmission.githubUrl || '',
        liveUrl: mySubmission.liveUrl || '',
        demoVideoUrl: mySubmission.demoVideoUrl || '',
        presentationUrl: mySubmission.presentationUrl || '',
      })
    }
  }, [mySubmission])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedEventId || !myTeam || !user) return
    if (selectedEvent?.hackathon?.submissionsLocked) {
      toast.error('Submissions are locked by the organizer.')
      return
    }
    try {
      await saveProjectSubmission(
        selectedEventId,
        {
          id: myTeam.id,
          teamId: myTeam.id,
          teamName: myTeam.name,
          projectName: form.projectName,
          problemStatement: form.problemStatement,
          track: form.track || myTeam.track,
          description: form.description,
          techStack: form.techStack
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          githubUrl: form.githubUrl,
          liveUrl: form.liveUrl,
          demoVideoUrl: form.demoVideoUrl,
          presentationUrl: form.presentationUrl,
        },
        profile?.fullName || user.displayName || 'Team Member',
      )
      toast.success('Project submission saved!')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <WorkspaceLayout mode="participant">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Project Submissions & Results</h1>
            <p className="text-sm text-muted-foreground">
              Submit your hackathon or workshop project and view published leaderboards.
            </p>
          </div>
          {items.length > 0 && (
            <Select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="sm:w-72"
            >
              {items.map(({ event }) => (
                <option key={event.id} value={event.id}>
                  {event.title}
                </option>
              ))}
            </Select>
          )}
        </div>

        {loading ? (
          <Skeleton className="h-64" />
        ) : !myTeam ? (
          <EmptyState
            icon={FolderKanban}
            title="Create or join a team first"
            description="Project submissions are linked to your event team."
          />
        ) : (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Submission for {myTeam.name}</CardTitle>
                  <CardDescription>
                    {selectedEvent?.hackathon?.submissionsLocked || mySubmission?.locked
                      ? 'Submissions are currently locked for judging.'
                      : 'All team members can update this submission until the lock deadline.'}
                  </CardDescription>
                </div>
                {mySubmission && <Badge variant="success">Submitted</Badge>}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Project Name *</Label>
                  <Input
                    required
                    value={form.projectName}
                    onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Track / Problem Statement</Label>
                  <Input
                    value={form.problemStatement}
                    onChange={(e) => setForm({ ...form, problemStatement: e.target.value })}
                    placeholder="Track or problem code"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Project Description *</Label>
                  <Textarea
                    required
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="What problem does your project solve and how did you build it?"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Technology Stack (comma-separated)</Label>
                  <Input
                    value={form.techStack}
                    onChange={(e) => setForm({ ...form, techStack: e.target.value })}
                    placeholder="React, TypeScript, Firebase, ROS2"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>GitHub Repository URL</Label>
                  <Input
                    type="url"
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                    placeholder="https://github.com/..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Live Project URL</Label>
                  <Input
                    type="url"
                    value={form.liveUrl}
                    onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Demo Video URL</Label>
                  <Input
                    type="url"
                    value={form.demoVideoUrl}
                    onChange={(e) => setForm({ ...form, demoVideoUrl: e.target.value })}
                    placeholder="https://youtube.com/..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Presentation URL</Label>
                  <Input
                    type="url"
                    value={form.presentationUrl}
                    onChange={(e) => setForm({ ...form, presentationUrl: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div className="sm:col-span-2">
                  <Button
                    type="submit"
                    disabled={Boolean(
                      selectedEvent?.hackathon?.submissionsLocked || mySubmission?.locked,
                    )}
                  >
                    <Code2 className="h-4 w-4" />
                    Save Submission
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {selectedEvent?.hackathon?.resultsPublished && leaderboard.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                Published Leaderboard
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {leaderboard.map((row) => (
                <div
                  key={row.subId}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant={row.rank <= 3 ? 'warning' : 'secondary'}>#{row.rank}</Badge>
                    <div>
                      <p className="font-semibold">{row.projectName}</p>
                      <p className="text-xs text-muted-foreground">{row.teamName}</p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-primary">{row.avgScore} pts</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </WorkspaceLayout>
  )
}
