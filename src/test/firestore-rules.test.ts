// @vitest-environment node
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, runTransaction, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

let testEnv: RulesTestEnvironment

describe('OpenVenue Firestore Security Rules & Multi-Tenant E2E Workflow', () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: 'event-management-211a0',
      firestore: {
        rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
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
      }),
    )
    await assertSucceeds(
      setDoc(doc(coordDb, 'events', 'rw2026', 'members', 'coord1'), {
        uid: 'coord1',
        roleId: 'attendance_coordinator',
        roleName: 'Attendance Coordinator',
        permissions: { view: true, create: true, edit: true, delete: false, approve: true, export: true, manage: false },
        inviteId: 'inv123',
        active: true,
      }),
    )
    await assertSucceeds(
      updateDoc(doc(coordDb, 'invites', 'inv123'), {
        usedBy: 'coord1',
        usedAt: new Date().toISOString(),
      }),
    )

    // 3. Participant discovers publicly and registers transactionally
    const pubEv = await assertSucceeds(getDoc(doc(anonDb, 'publicEvents', 'rw2026')))
    expect(pubEv.data()?.title).toBe('Robotics Workshop')

    await assertSucceeds(
      runTransaction(partDb, async (tx) => {
        const cRef = doc(partDb, 'events', 'rw2026', 'counters', 'registration')
        const cSnap = await tx.get(cRef)
        const nextSeq = (cSnap.data()?.nextSeq || 0) + 1
        tx.set(doc(partDb, 'events', 'rw2026', 'registrations', 'student1'), {
          id: 'student1',
          registrationId: 'OV-2026-000001',
          uid: 'student1',
          name: 'Priya',
          email: 'priya@gpm.ac.in',
          status: 'approved',
          qrToken: 'tok_secure_1',
          checkedIn: false,
        })
        tx.set(doc(partDb, 'events', 'rw2026', 'qrTokens', 'tok_secure_1'), {
          regId: 'student1',
          uid: 'student1',
          registrationId: 'OV-2026-000001',
          active: true,
        })
        tx.update(cRef, { nextSeq, approvedCount: 1 })
      }),
    )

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
