// @vitest-environment node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, collection, getDocs, serverTimestamp, writeBatch, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { registerForEvent, cancelRegistrationAndPromote } from '@/services/registrations'
import { createOrSaveEventWizard, fetchEventBySlugOrId, fetchOrganizerEvents } from '@/services/events'
import { createHackathonTeam, joinTeamByCode } from '@/services/modules'
import { acceptStaffInvite } from '@/services/teamTasks'
import type { OpenVenueEvent } from '@/types'

// Run the application services against the authenticated emulator client only.
const client = vi.hoisted(() => ({ db: undefined as unknown }))
vi.mock('@/lib/firebase', () => client)

let testEnv: RulesTestEnvironment

describe('OpenVenue Firestore Security Rules & Multi-Tenant E2E Workflow', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-openvenue',
      firestore: {
        rules: readFileSync(resolve(process.cwd(), 'firebase/firestore.rules'), 'utf8'),
        host: '127.0.0.1',
        port: 8080,
      },
    })
  })

  beforeEach(async () => {
    await testEnv.clearFirestore()
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  it('blocks unauthenticated private reads while allowing public discovery & certificate verification', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'publicEvents', 'evt1'), {
        title: 'Robotics Workshop',
        visibility: 'public',
        status: 'published',
        moderatedHidden: false,
      })
      await setDoc(doc(db, 'events', 'evt1'), {
        title: 'Robotics Workshop',
        visibility: 'public',
        status: 'published',
        ownerUid: 'org1',
      })
      await setDoc(doc(db, 'events', 'evt1', 'privateConfig', 'access'), {
        meetingLink: 'https://secret.meet/room',
      })
      await setDoc(doc(db, 'certificateVerification', 'OV-CERT-2026-XYZ'), {
        certificateId: 'OV-CERT-2026-XYZ',
        eventId: 'evt1',
        recipientName: 'Aarav',
        revoked: false,
      })
    })

    const anonDb = testEnv.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(anonDb, 'publicEvents', 'evt1')))
    await assertSucceeds(getDoc(doc(anonDb, 'certificateVerification', 'OV-CERT-2026-XYZ')))
    await assertFails(getDoc(doc(anonDb, 'events', 'evt1', 'privateConfig', 'access')))
    await assertFails(getDoc(doc(anonDb, 'users', 'user1')))
  })

  it('prevents privilege escalation on user profiles and participant registrations', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore()
    await assertFails(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        email: 'alice@example.com',
        superAdmin: true,
      }),
    )

    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', 'alice'), {
        email: 'alice@example.com',
        fullName: 'Alice',
      }),
    )

    await assertFails(
      updateDoc(doc(aliceDb, 'users', 'alice'), {
        superAdmin: true,
      }),
    )
  })

  it('enforces cross-event isolation, judge scoring boundaries, private grievances, and role revocation', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'events', 'evtA'), { ownerUid: 'ownerA', status: 'published' })
      await setDoc(doc(db, 'events', 'evtA', 'members', 'ownerA'), {
        uid: 'ownerA',
        roleId: 'owner',
        permissions: { manage: true, edit: true },
        active: true,
      })
      await setDoc(doc(db, 'events', 'evtA', 'members', 'judge1'), {
        uid: 'judge1',
        roleId: 'judge',
        permissions: { create: true, edit: true },
        active: true,
      })
      await setDoc(doc(db, 'events', 'evtA', 'members', 'judge2'), {
        uid: 'judge2',
        roleId: 'judge',
        permissions: { create: true, edit: true },
        active: true,
      })
      await setDoc(doc(db, 'events', 'evtB'), { ownerUid: 'ownerB', status: 'published' })
      await setDoc(doc(db, 'events', 'evtA', 'evaluations', 'judge2_sub1_r1'), {
        judgeUid: 'judge2',
        subId: 'sub1',
        weightedTotal: 25,
      })
      await setDoc(doc(db, 'events', 'evtA', 'grievances', 't1'), {
        scope: 'participant',
        createdByUid: 'alice',
        subject: 'Private ticket',
      })
    })

    const ownerADb = testEnv.authenticatedContext('ownerA').firestore()
    const judge1Db = testEnv.authenticatedContext('judge1').firestore()
    const bobDb = testEnv.authenticatedContext('bob').firestore()

    // Cross-event isolation
    await assertFails(updateDoc(doc(ownerADb, 'events', 'evtB'), { title: 'Hijacked' }))

    // Judge scoring boundaries
    await assertFails(getDoc(doc(judge1Db, 'events', 'evtA', 'evaluations', 'judge2_sub1_r1')))
    await assertSucceeds(
      setDoc(doc(judge1Db, 'events', 'evtA', 'evaluations', 'judge1_sub1_r1'), {
        judgeUid: 'judge1',
        subId: 'sub1',
        weightedTotal: 28,
      }),
    )

    // Private grievance isolation
    await assertFails(getDoc(doc(bobDb, 'events', 'evtA', 'grievances', 't1')))

    // Role revocation
    await assertSucceeds(deleteDoc(doc(ownerADb, 'events', 'evtA', 'members', 'judge1')))
    await assertFails(
      setDoc(doc(judge1Db, 'events', 'evtA', 'evaluations', 'judge1_sub2_r1'), {
        judgeUid: 'judge1',
        subId: 'sub2',
        weightedTotal: 20,
      }),
    )
  })

  it('creates the wizard batch, resolves public slugs and protects private event data', async () => {
    const owner = testEnv.authenticatedContext('owner').firestore()
    const guest = testEnv.unauthenticatedContext().firestore()
    client.db = owner
    const id = await createOrSaveEventWizard({
      ownerEmail: 'owner@example.org', ownerName: 'Owner',
      eventData: {
        title: 'Robotics', type: 'workshop', ownerUid: 'owner', mode: 'offline',
        status: 'published', visibility: 'public', isFree: true, approvalMode: 'manual',
        description: 'Lab', category: 'STEM', timezone: 'Asia/Kolkata', capacity: 2,
        startAt: '2027-01-01', endAt: '2027-01-02', participationType: 'individual', hackathon: undefined,
      } as OpenVenueEvent,
      customFields: [], meetingLink: 'https://example.org/private',
    })
    const [event] = await fetchOrganizerEvents('owner')
    expect(event.id).toBe(id)
    await assertFails(updateDoc(doc(owner, 'events', id), { featured: true }))
    await assertFails(updateDoc(doc(owner, 'publicEvents', id), { moderatedHidden: true }))
    client.db = guest
    expect((await fetchEventBySlugOrId(event.slug))?.id).toBe(id)
    await assertFails(getDocs(collection(guest, 'publicEvents')))
    await assertFails(getDoc(doc(guest, 'events', id, 'privateConfig', 'access')))
    const student = testEnv.authenticatedContext('student').firestore()
    client.db = student
    const regRef = doc(student, 'events', id, 'registrations', 'student')
    await assertFails(setDoc(regRef, { status: 'approved', checkedIn: false, uid: 'student' }))
    await assertFails(updateDoc(doc(student, 'events', id, 'counters', 'registration'), { nextSeq: 500 }))
    const ticket = await registerForEvent({ event, uid: 'student', email: 's@example.org', name: 'S' })
    expect(ticket.status).toBe('pending')
    await assertFails(updateDoc(regRef, { status: 'approved' }))
    await assertFails(getDoc(doc(student, 'events', id, 'privateConfig', 'access')))
    await assertFails(updateDoc(doc(owner, 'events', id), { visibility: 'private' }))
    const hide = writeBatch(owner)
    hide.update(doc(owner, 'events', id), { visibility: 'private' })
    hide.update(doc(owner, 'publicEvents', id), { visibility: 'private' })
    await assertSucceeds(hide.commit())
    await assertFails(getDoc(doc(guest, 'publicEvents', id)))
    await assertFails(getDoc(doc(guest, 'events', id, 'registrationForms', 'default')))
  })

  it('rejects altered permissions, unverified recipients, expired invites and suspended accounts', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'users/banned'), { suspended: true })
      const invite = { eventId: 'e', roleId: 'judge', roleName: 'Judge', email: 'j@example.org',
        revoked: false, usedBy: null, permissions: { manage: false } }
      await setDoc(doc(db, 'invites/valid'), { ...invite, createdAt: serverTimestamp() })
      await setDoc(doc(db, 'invites/expired'), { ...invite, createdAt: new Date(0) })
    })
    const banned = testEnv.authenticatedContext('banned').firestore()
    await assertFails(deleteDoc(doc(banned, 'users/banned')))
    await assertFails(setDoc(doc(banned, 'events/e'), { ownerUid: 'banned', id: 'e' }))
    const unverified = testEnv.authenticatedContext('j', { email: 'j@example.org' }).firestore()
    await assertFails(getDoc(doc(unverified, 'invites/valid')))
    const db = testEnv.authenticatedContext('j', { email: 'j@example.org', email_verified: true }).firestore()
    function claim(inviteId: string, manage: boolean) {
      const batch = writeBatch(db)
      batch.set(doc(db, 'events/e/members/j'), { uid: 'j', email: 'j@example.org', active: true,
        roleId: 'judge', roleName: 'Judge', inviteId, permissions: { manage } })
      batch.update(doc(db, 'invites', inviteId), { usedBy: 'j', usedAt: serverTimestamp() })
      return batch.commit()
    }
    await assertFails(claim('expired', false))
    await assertFails(claim('valid', true))
    await assertSucceeds(claim('valid', false))
  })

  it('keeps hackathon rosters and codes private until the caller joins', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore()
      await setDoc(doc(db, 'events/hack'), { maxTeamSize: 2 })
      for (const uid of ['leader', 'guest', 'extra']) {
        await setDoc(doc(db, 'events/hack/registrations', uid), { uid, status: 'approved' })
      }
    })
    client.db = testEnv.authenticatedContext('leader').firestore()
    const team = await createHackathonTeam({
      eventId: 'hack', leaderUid: 'leader', leaderEmail: 'l@example.org', leaderName: 'L',
      name: 'Robots', lookingForTeammates: true,
    })
    const guest = testEnv.authenticatedContext('guest').firestore()
    const ref = doc(guest, 'events/hack/teams', team.id)
    client.db = guest
    await assertFails(getDoc(ref))
    await assertFails(getDocs(collection(guest, 'events/hack/teamCodes')))
    await assertSucceeds(getDocs(collection(guest, 'events/hack/teamDirectory')))
    const join = { eventId: 'hack', uid: 'guest', name: 'G', email: 'g@example.org', inviteCode: team.inviteCode }
    await joinTeamByCode(join)
    expect((await getDoc(ref)).data()?.memberUids).toEqual(['leader', 'guest'])
    client.db = testEnv.authenticatedContext('extra').firestore()
    await assertFails(joinTeamByCode({ ...join, uid: 'extra' }))
  })

  it('executes end-to-end Robotics Workshop lifecycle: create, invite, register, check-in, certify, verify, revoke', async () => {
    const orgDb = testEnv.authenticatedContext('organizer1').firestore()
    const coordDb = testEnv.authenticatedContext('coord1').firestore()
    const partDb = testEnv.authenticatedContext('student1').firestore()
    const anonDb = testEnv.unauthenticatedContext().firestore()

    // 1. Organizer completes profile & creates Robotics Workshop + counters + slots + venue
    await assertSucceeds(
      setDoc(doc(orgDb, 'users', 'organizer1'), {
        email: 'org@gpm.ac.in',
        fullName: 'Harshvardhan',
        onboardingCompleted: true,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'events', 'rw2026'), {
        id: 'rw2026',
        slug: 'robotics-workshop-2026',
        title: 'Robotics Workshop',
        ownerUid: 'organizer1',
        visibility: 'public',
        status: 'published',
        capacity: 1,
        isFree: true,
        approvalMode: 'auto',
        waitlistEnabled: true,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'events', 'rw2026', 'members', 'organizer1'), {
        uid: 'organizer1',
        roleId: 'owner',
        permissions: { view: true, create: true, edit: true, delete: true, approve: true, export: true, manage: true },
        active: true,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'publicEvents', 'rw2026'), {
        id: 'rw2026',
        slug: 'robotics-workshop-2026',
        title: 'Robotics Workshop',
        ownerUid: 'organizer1',
        visibility: 'public',
        status: 'published',
        moderatedHidden: false,
        capacity: 1,
        registeredCount: 0,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'events', 'rw2026', 'counters', 'registration'), {
        nextSeq: 0,
        approvedCount: 0,
        waitlistCount: 0,
        checkedInCount: 0,
        capacity: 1,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'events', 'rw2026', 'slots', 'slot1'), {
        name: 'Slot 1',
        room: 'Lab 101',
        capacity: 1,
        assignedCount: 0,
      }),
    )

    // 2. Organizer invites Attendance Coordinator & coordinator accepts
    await assertSucceeds(
      setDoc(doc(orgDb, 'invites', 'inv123'), {
        id: 'inv123',
        eventId: 'rw2026',
        roleId: 'attendance_coordinator',
        roleName: 'Attendance Coordinator',
        permissions: { view: true, create: true, edit: true, delete: false, approve: true, export: true, manage: false },
        revoked: false,
        usedBy: null,
        createdBy: 'organizer1',
        createdAt: serverTimestamp(),
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      }),
    )
    client.db = coordDb
    await acceptStaffInvite({ inviteId: 'inv123', uid: 'coord1', email: '', displayName: 'Coordinator' })

    // 3. Participant discovers publicly and registers transactionally
    const pubEv = await assertSucceeds(getDoc(doc(anonDb, 'publicEvents', 'rw2026')))
    expect(pubEv.data()?.title).toBe('Robotics Workshop')

    client.db = partDb
    const event = { id: 'rw2026', title: 'Robotics Workshop' } as OpenVenueEvent
    const participant = { event, uid: 'student1', name: 'Priya', email: 'priya@gpm.ac.in' }
    const ticket = await registerForEvent(participant)
    expect(ticket.status).toBe('approved')
    await expect(registerForEvent(participant)).rejects.toThrow('already registered')
    client.db = testEnv.authenticatedContext('another').firestore()
    expect((await registerForEvent({ ...participant, uid: 'another' })).status).toBe('waitlisted')
    await cancelRegistrationAndPromote(event.id, 'another', 'another')
    expect((await getDoc(doc(orgDb, 'events/rw2026/counters/registration'))).data()?.waitlistCount).toBe(0)

    const reg = doc(partDb, 'events/rw2026/registrations/student1')
    await assertSucceeds(updateDoc(reg, { college: 'GPM' }))
    const slot = 'events/rw2026/slots/slot1'
    await assertSucceeds(updateDoc(doc(orgDb, slot), { allowSelfSelect: true }))
    await assertFails(updateDoc(doc(partDb, slot), { assignedCount: 1 }))
    const selection = writeBatch(partDb)
    selection.update(doc(partDb, slot), { assignedCount: 1 })
    selection.update(reg, { slotId: 'slot1', slotName: 'Slot 1' })
    await assertSucceeds(selection.commit())
    await assertFails(updateDoc(reg, { feePaid: false }))
    await assertFails(setDoc(doc(partDb, 'events/rw2026/qrTokens/forged'), {
      regId: 'student1', uid: 'student1', registrationId: ticket.registrationId, active: true,
    }))

    // Participant cannot self-check-in
    await assertFails(
      updateDoc(doc(partDb, 'events', 'rw2026', 'registrations', 'student1'), {
        checkedIn: true,
      }),
    )

    // 4. Coordinator checks in participant
    await assertSucceeds(
      updateDoc(doc(coordDb, 'events', 'rw2026', 'registrations', 'student1'), {
        checkedIn: true,
        checkedInAt: new Date().toISOString(),
      }),
    )

    // 5. Organizer issues certificate & anonymous verifies & organizer revokes
    await assertSucceeds(
      setDoc(doc(orgDb, 'events', 'rw2026', 'certificates', 'OV-CERT-2026-1001'), {
        certificateId: 'OV-CERT-2026-1001',
        eventId: 'rw2026',
        uid: 'student1',
        recipientName: 'Priya',
        type: 'Completion',
        revoked: false,
      }),
    )
    await assertSucceeds(
      setDoc(doc(orgDb, 'certificateVerification', 'OV-CERT-2026-1001'), {
        certificateId: 'OV-CERT-2026-1001',
        eventId: 'rw2026',
        recipientName: 'Priya',
        type: 'Completion',
        revoked: false,
      }),
    )
    const verSnap = await assertSucceeds(
      getDoc(doc(anonDb, 'certificateVerification', 'OV-CERT-2026-1001')),
    )
    expect(verSnap.data()?.revoked).toBe(false)

    await assertSucceeds(
      updateDoc(doc(orgDb, 'certificateVerification', 'OV-CERT-2026-1001'), {
        revoked: true,
        revokedReason: 'Test revocation',
      }),
    )
    const revokedSnap = await assertSucceeds(
      getDoc(doc(anonDb, 'certificateVerification', 'OV-CERT-2026-1001')),
    )
    expect(revokedSnap.data()?.revoked).toBe(true)
  })
})
