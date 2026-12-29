import { safeExternalUrl } from '@/lib/utils'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BookOpen, Lock, Plus, Trophy, Unlock, Award } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Textarea } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { updateEventFields } from '@/services/events'
import {
  publishHackathonLeaderboard,
  submitJudgeEvaluation,
  subscribeEventCollection,
} from '@/services/modules'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { EventAdminLayout, useOrganizerEventContext } from './EventAdminLayout'
import type { HackathonTeam, JudgeEvaluation, ProjectSubmission } from '@/types'

export function EventHackathonWorkshopPage() {
  const { eventId, event, member, isSuperAdmin, loading, reload } = useOrganizerEventContext()
  const { user, profile } = useAuth()
  const [teams, setTeams] = useState<HackathonTeam[]>([])
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>([])
  const [evaluations, setEvaluations] = useState<JudgeEvaluation[]>([])
  const [activeSub, setActiveSub] = useState<ProjectSubmission | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [privateComment, setPrivateComment] = useState('')

  const [resourceForm, setResourceForm] = useState({ title: '', url: '', type: 'Slides' })
  const [prereqInput, setPrereqInput] = useState('')

  const isManager =
    isSuperAdmin ||
    member?.roleId === 'owner' ||
    member?.roleId === 'co_organizer' ||
    member?.roleId === 'event_manager'

  useEffect(() => {
    if (!eventId || !user) return
    const u1 = subscribeEventCollection<HackathonTeam>(eventId, 'teams', setTeams)
    const u2 = subscribeEventCollection<ProjectSubmission>(eventId, 'submissions', setSubmissions)
    const evalQuery = isManager
      ? collection(db, 'events', eventId, 'evaluations')
      : query(collection(db, 'events', eventId, 'evaluations'), where('judgeUid', '==', user.uid))
    const u3 = onSnapshot(evalQuery, (snap) => {
      setEvaluations(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<JudgeEvaluation, 'id'>) })))
    })
    return () => {
      u1()
      u2()
      u3()
    }
  }, [eventId, user, isManager])

  const criteria = event?.hackathon?.criteria || [
    { id: 'impact', name: 'Impact', maxScore: 10, weight: 1 },
    { id: 'execution', name: 'Execution', maxScore: 10, weight: 1 },
    { id: 'originality', name: 'Originality', maxScore: 10, weight: 1 },
  ]

  const toggleLockSubmissions = async () => {
    if (!event) return
    const next = !event.hackathon?.submissionsLocked
    await updateEventFields(eventId, {
      hackathon: {
        tracks: event.hackathon?.tracks || [],
        problemStatements: event.hackathon?.problemStatements || [],
        rules: event.hackathon?.rules || '',
        prizes: event.hackathon?.prizes || [],
        rounds: event.hackathon?.rounds || [],
        criteria,
        submissionsLocked: next,
        resultsPublished: Boolean(event.hackathon?.resultsPublished),
      },
    })
    toast.success(next ? 'Submissions locked for judging' : 'Submissions unlocked')
    reload()
  }

  const handleScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !activeSub) return
    try {
      await submitJudgeEvaluation({
        eventId,
        judgeUid: user.uid,
        judgeName: profile?.fullName || user.displayName || 'Judge',
        submission: activeSub,
        round: 'r1',
        scores,
        criteria,
        privateComment,
      })
      toast.success(`Evaluation saved for ${activeSub.projectName}`)
      setActiveSub(null)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const handlePublishResults = async () => {
    try {
      await publishHackathonLeaderboard(eventId, submissions, evaluations)
      toast.success('Hackathon results and leaderboard published!')
      reload()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  const addWorkshopResource = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!event) return
    const existing = event.workshop?.resources || []
    await updateEventFields(eventId, {
      workshop: {
        prerequisites: event.workshop?.prerequisites || [],
        requiredSoftware: event.workshop?.requiredSoftware || [],
        equipmentChecklist: event.workshop?.equipmentChecklist || [],
        assignments: event.workshop?.assignments || [],
        resources: [...existing, { id: `res_${Date.now()}`, ...resourceForm }],
      },
    })
    setResourceForm({ title: '', url: '', type: 'Slides' })
    toast.success('Learning resource added')
    reload()
  }

  const addPrereq = async () => {
    if (!event || !prereqInput.trim()) return
    await updateEventFields(eventId, {
      workshop: {
        prerequisites: [...(event.workshop?.prerequisites || []), prereqInput.trim()],
        requiredSoftware: event.workshop?.requiredSoftware || [],
        equipmentChecklist: event.workshop?.equipmentChecklist || [],
        resources: event.workshop?.resources || [],
        assignments: event.workshop?.assignments || [],
      },
    })
    setPrereqInput('')
    reload()
  }

  return (
    <EventAdminLayout event={event} member={member} loading={loading}>
      <div className="space-y-6">
        {/* Hackathon Judging & Teams */}
        <Card>
          <CardHeader className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-amber-500" />
                Hackathon Teams, Submissions & Judging
              </CardTitle>
              <CardDescription>
                {teams.length} teams · {submissions.length} submissions · Judges only see and edit
                their own scores.
              </CardDescription>
            </div>
            {isManager && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={toggleLockSubmissions}>
                  {event?.hackathon?.submissionsLocked ? (
                    <>
                      <Unlock className="h-4 w-4" />
                      Unlock Submissions
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Lock Submissions
                    </>
                  )}
                </Button>
                <Button size="sm" onClick={handlePublishResults}>
                  <Award className="h-4 w-4" />
                  Publish Leaderboard
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {submissions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No project submissions yet.</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {submissions.map((sub) => {
                  const myEval = evaluations.find(
                    (ev) => ev.subId === sub.id && ev.judgeUid === user?.uid,
                  )
                  return (
                    <div key={sub.id} className="space-y-2 rounded-xl border p-4 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-semibold">{sub.projectName}</h4>
                          <p className="text-xs text-muted-foreground">
                            Team: {sub.teamName} {sub.track ? `· ${sub.track}` : ''}
                          </p>
                        </div>
                        {myEval && <Badge variant="success">Scored: {myEval.weightedTotal}</Badge>}
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{sub.description}</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {safeExternalUrl(sub.githubUrl) && (
                          <a
                            href={safeExternalUrl(sub.githubUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary underline"
                          >
                            GitHub
                          </a>
                        )}
                        {safeExternalUrl(sub.liveUrl) && (
                          <a
                            href={safeExternalUrl(sub.liveUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary underline"
                          >
                            Live Demo
                          </a>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveSub(sub)
                          setScores(myEval?.scores || {})
                          setPrivateComment(myEval?.privateComment || '')
                        }}
                      >
                        {myEval ? 'Update My Score' : 'Evaluate Project'}
                      </Button>
                    </div>
                  )
                })}
              </div>
            )}

            {activeSub && (
              <form
                onSubmit={handleScoreSubmit}
                className="space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4"
              >
                <h4 className="font-semibold">Evaluating: {activeSub.projectName}</h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  {criteria.map((c) => (
                    <div key={c.id} className="space-y-1">
                      <Label>
                        {c.name} (0–{c.maxScore}, wt {c.weight}x)
                      </Label>
                      <Input
                        type="number"
                        min={0}
                        max={c.maxScore}
                        step="0.5"
                        required
                        value={scores[c.id] ?? 0}
                        onChange={(e) =>
                          setScores({ ...scores, [c.id]: Number(e.target.value) })
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="space-y-1">
                  <Label>Private Judge Notes</Label>
                  <Textarea
                    value={privateComment}
                    onChange={(e) => setPrivateComment(e.target.value)}
                    placeholder="Private notes visible only to you and event managers..."
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="sm">
                    Save Evaluation
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setActiveSub(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Workshop Resources & Prerequisites */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Workshop Materials & Prerequisites
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <form onSubmit={addWorkshopResource} className="space-y-2">
                <Label>Add Learning Resource</Label>
                <Input
                  required
                  placeholder="Resource title (e.g. ROS2 Setup Guide)"
                  value={resourceForm.title}
                  onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
                />
                <Input
                  required
                  type="url"
                  placeholder="https://..."
                  value={resourceForm.url}
                  onChange={(e) => setResourceForm({ ...resourceForm, url: e.target.value })}
                />
                <Button type="submit" size="sm">
                  <Plus className="h-4 w-4" />
                  Add Resource
                </Button>
              </form>

              <div className="space-y-2">
                {(event?.workshop?.resources || []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                    <span>{r.title}</span>
                    {safeExternalUrl(r.url) && (
                      <a href={safeExternalUrl(r.url)} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline">
                        Open
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <Label>Prerequisites & Required Software</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Laptop with Node 20+ or Arduino IDE"
                  value={prereqInput}
                  onChange={(e) => setPrereqInput(e.target.value)}
                />
                <Button type="button" size="sm" onClick={addPrereq}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(event?.workshop?.prerequisites || []).map((p, idx) => (
                  <Badge key={idx} variant="secondary">
                    {p}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </EventAdminLayout>
  )
}
