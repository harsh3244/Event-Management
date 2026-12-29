import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  arrayUnion,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { formatCertificateId, generateSecureToken } from '@/lib/utils'
import { createUserNotification } from './notifications'
import type {
  CertificateRecord,
  GrievanceStatus,
  GrievanceTicket,
  HackathonTeam,
  JudgeEvaluation,
  ProjectSubmission,
  VenueFloor,
  VenueMarker,
} from '@/types'

// Venue Map Services
export async function saveVenueFloor(
  eventId: string,
  floor: Omit<VenueFloor, 'id'> & { id?: string },
): Promise<string> {
  const ref = floor.id
    ? doc(db, 'events', eventId, 'floors', floor.id)
    : doc(collection(db, 'events', eventId, 'floors'))
  await setDoc(ref, { ...floor, id: ref.id, updatedAt: serverTimestamp() }, { merge: true })
  return ref.id
}

export async function saveVenueMarker(
  eventId: string,
  marker: Omit<VenueMarker, 'id'> & { id?: string },
): Promise<string> {
  const ref = marker.id
    ? doc(db, 'events', eventId, 'markers', marker.id)
    : doc(collection(db, 'events', eventId, 'markers'))
  await setDoc(ref, { ...marker, id: ref.id, updatedAt: serverTimestamp() }, { merge: true })
  return ref.id
}

export async function deleteVenueMarker(eventId: string, markerId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId, 'markers', markerId))
}

// Hackathon Team, Submission & Judging Services
export async function createHackathonTeam(params: {
  eventId: string
  name: string
  leaderUid: string
  leaderName: string
  leaderEmail: string
  track?: string
  lookingForTeammates?: boolean
}): Promise<HackathonTeam> {
  const teamRef = doc(collection(db, 'events', params.eventId, 'teams'))
  const inviteCode = generateSecureToken(8).toUpperCase()
  const team: HackathonTeam = {
    id: teamRef.id,
    name: params.name.trim(),
    leaderUid: params.leaderUid,
    inviteCode,
    lookingForTeammates: Boolean(params.lookingForTeammates),
    memberUids: [params.leaderUid],
    members: [{ uid: params.leaderUid, name: params.leaderName, email: params.leaderEmail, role: 'Leader' }],
    track: params.track || '',
  }
  const batch = writeBatch(db)
  batch.set(teamRef, { ...team, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  batch.set(doc(db, 'events', params.eventId, 'teamCodes', inviteCode), { teamId: team.id, name: team.name })
  if (team.lookingForTeammates) {
    batch.set(doc(db, 'events', params.eventId, 'teamDirectory', team.id), {
      name: team.name, track: team.track || '',
    })
  }
  batch.update(doc(db, 'events', params.eventId, 'registrations', params.leaderUid), {
    teamId: team.id, teamName: team.name,
  })
  await batch.commit()
  return team
}

export function subscribeMyTeams(eventId: string, uid: string, callback: (teams: HackathonTeam[]) => void) {
  const mine = query(collection(db, 'events', eventId, 'teams'), where('memberUids', 'array-contains', uid))
  return onSnapshot(mine, (snap) => {
    callback(snap.docs.map((d) => ({ ...d.data(), id: d.id } as HackathonTeam)))
  }, () => callback([]))
}

export async function joinTeamByCode(params: {
  eventId: string
  inviteCode: string
  uid: string
  name: string
  email: string
}): Promise<void> {
  const code = params.inviteCode.trim().toUpperCase()
  if (!/^[A-Z0-9]{8}$/.test(code)) throw new Error('Enter an eight-character team code.')
  const lookup = await getDoc(doc(db, 'events', params.eventId, 'teamCodes', code))
  if (!lookup.exists()) throw new Error('No team found with that invite code.')
  const { teamId, name } = lookup.data()
  // Append only the caller. Non-members never need to fetch the private roster.
  const batch = writeBatch(db)
  batch.update(doc(db, 'events', params.eventId, 'teams', teamId), {
    memberUids: arrayUnion(params.uid),
    members: arrayUnion({ uid: params.uid, name: params.name, email: params.email, role: 'Member' }),
    updatedAt: serverTimestamp(),
  })
  batch.update(doc(db, 'events', params.eventId, 'registrations', params.uid), {
    teamId, teamName: name, teamCode: code,
  })
  await batch.commit()
}

export async function saveProjectSubmission(
  eventId: string,
  submission: ProjectSubmission,
  actorName: string,
): Promise<void> {
  const ref = doc(db, 'events', eventId, 'submissions', submission.teamId)
  const existing = await getDoc(ref)
  if (existing.exists() && existing.data().locked) {
    throw new Error('Submissions are locked for judging.')
  }
  const history = existing.exists() ? (existing.data().history || []) : []
  await setDoc(
    ref,
    {
      ...submission,
      id: submission.teamId,
      history: [
        ...history.slice(-10),
        { at: new Date().toISOString(), by: actorName, note: 'Updated submission' },
      ],
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function submitJudgeEvaluation(params: {
  eventId: string
  judgeUid: string
  judgeName: string
  submission: ProjectSubmission
  round: string
  scores: Record<string, number>
  criteria: Array<{ id: string; weight: number }>
  privateComment?: string
}): Promise<void> {
  const evalId = `${params.judgeUid}_${params.submission.id}_${params.round}`
  const weightedTotal = params.criteria.reduce((sum, c) => {
    const score = Number(params.scores[c.id] || 0)
    return sum + score * (c.weight || 1)
  }, 0)

  const record: JudgeEvaluation = {
    id: evalId,
    judgeUid: params.judgeUid,
    judgeName: params.judgeName,
    subId: params.submission.id,
    teamId: params.submission.teamId,
    round: params.round,
    scores: params.scores,
    weightedTotal: Number(weightedTotal.toFixed(2)),
    privateComment: params.privateComment || '',
    submittedAt: new Date().toISOString(),
  }

  await setDoc(doc(db, 'events', params.eventId, 'evaluations', evalId), {
    ...record,
    updatedAt: serverTimestamp(),
  })
}

export async function publishHackathonLeaderboard(
  eventId: string,
  submissions: ProjectSubmission[],
  evaluations: JudgeEvaluation[],
): Promise<void> {
  const grouped = new Map<string, JudgeEvaluation[]>()
  for (const ev of evaluations) {
    const arr = grouped.get(ev.subId) || []
    arr.push(ev)
    grouped.set(ev.subId, arr)
  }

  const ranked = submissions
    .map((sub) => {
      const evals = grouped.get(sub.id) || []
      const avgScore =
        evals.length > 0
          ? Number((evals.reduce((s, e) => s + e.weightedTotal, 0) / evals.length).toFixed(2))
          : 0
      return {
        subId: sub.id,
        teamId: sub.teamId,
        teamName: sub.teamName,
        projectName: sub.projectName,
        track: sub.track || '',
        judgeCount: evals.length,
        avgScore,
      }
    })
    .sort((a, b) => b.avgScore - a.avgScore || b.judgeCount - a.judgeCount)

  const batch = writeBatch(db)
  let currentRank = 1
  ranked.forEach((entry, idx) => {
    if (idx > 0 && entry.avgScore < ranked[idx - 1].avgScore) {
      currentRank = idx + 1
    }
    batch.set(doc(db, 'events', eventId, 'leaderboard', entry.subId), {
      ...entry,
      rank: currentRank,
      updatedAt: serverTimestamp(),
    })
  })

  batch.update(doc(db, 'events', eventId), {
    'hackathon.resultsPublished': true,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

// Grievances Services
export async function createGrievanceTicket(params: {
  eventId: string
  scope: 'participant' | 'internal'
  category: string
  subject: string
  description: string
  priority: 'Low' | 'Medium' | 'High' | 'Critical'
  createdByUid: string
  createdByName: string
  assignedDepartment?: string
  attachmentUrl?: string
}): Promise<string> {
  const ref = doc(collection(db, 'events', params.eventId, 'grievances'))
  const ticketNumber = `GRV-${generateSecureToken(6).toUpperCase()}`
  const ticket: GrievanceTicket = {
    id: ref.id,
    ticketNumber,
    scope: params.scope,
    category: params.category,
    subject: params.subject.trim(),
    description: params.description.trim(),
    priority: params.priority,
    status: 'Open',
    createdByUid: params.createdByUid,
    createdByName: params.createdByName,
    assignedDepartment: params.assignedDepartment || '',
    attachmentUrl: params.attachmentUrl || '',
    messages: [],
  }
  await setDoc(ref, { ...ticket, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
  return ref.id
}

export async function updateGrievanceTicket(
  eventId: string,
  ticketId: string,
  patch: Partial<GrievanceTicket> & { status?: GrievanceStatus },
): Promise<void> {
  await updateDoc(doc(db, 'events', eventId, 'grievances', ticketId), {
    ...patch,
    updatedAt: serverTimestamp(),
  })
}

// Announcements & Feedback
export async function postAnnouncement(params: {
  eventId: string
  title: string
  body: string
  audience: 'all' | 'participants' | 'staff'
  pinned?: boolean
  createdBy: string
}): Promise<void> {
  await addDoc(collection(db, 'events', params.eventId, 'announcements'), {
    ...params,
    createdAt: serverTimestamp(),
  })
}

export async function submitEventFeedback(params: {
  eventId: string
  uid: string
  rating: number
  comments: string
  workshopBatchId?: string
}): Promise<void> {
  await setDoc(
    doc(db, 'events', params.eventId, 'feedback', params.uid),
    {
      ...params,
      submittedAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

// Certificate Issuance & Verification
export async function issueCertificate(params: {
  eventId: string
  eventTitle: string
  regId: string
  uid: string
  recipientName: string
  type: CertificateRecord['type']
}): Promise<CertificateRecord> {
  const shortCode = generateSecureToken(6).toUpperCase()
  const certificateId = formatCertificateId(shortCode)
  const record: CertificateRecord = {
    id: certificateId,
    certificateId,
    eventId: params.eventId,
    eventTitle: params.eventTitle,
    regId: params.regId,
    uid: params.uid,
    recipientName: params.recipientName,
    type: params.type,
    issuedAt: new Date().toISOString(),
    revoked: false,
  }

  const batch = writeBatch(db)
  batch.set(doc(db, 'events', params.eventId, 'certificates', certificateId), {
    ...record,
    createdAt: serverTimestamp(),
  })
  batch.set(doc(db, 'certificateVerification', certificateId), {
    ...record,
    createdAt: serverTimestamp(),
  })
  await batch.commit()

  if (params.uid) {
    await createUserNotification(params.uid, {
      title: `Certificate Issued: ${params.eventTitle}`,
      body: `Your ${params.type} certificate (${certificateId}) is ready to download.`,
      type: 'certificate',
      eventId: params.eventId,
      deepLink: '/participant/certificates',
    }).catch(() => undefined)
  }

  return record
}

export async function revokeCertificate(
  eventId: string,
  certificateId: string,
  reason: string,
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'events', eventId, 'certificates', certificateId), {
    revoked: true,
    revokedReason: reason,
    updatedAt: serverTimestamp(),
  })
  batch.update(doc(db, 'certificateVerification', certificateId), {
    revoked: true,
    revokedReason: reason,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function verifyCertificateById(certificateId: string): Promise<CertificateRecord | null> {
  const snap = await getDoc(doc(db, 'certificateVerification', certificateId.trim().toUpperCase()))
  if (!snap.exists()) return null
  return snap.data() as CertificateRecord
}

export function subscribeEventCollection<T>(
  eventId: string,
  subcollection: string,
  callback: (items: T[]) => void,
  orderField?: string,
) {
  const colRef = collection(db, 'events', eventId, subcollection)
  const q = orderField ? query(colRef, orderBy(orderField, 'desc')) : colRef
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T))
  })
}
