/**
 * Safe, non-destructive migration script for legacy Firebase collections
 * in project `event-management-211a0` (from commit 23fc4d6ab1576b7a9794bcf56e98e71661aff54b).
 *
 * Usage:
 *   npm install firebase-admin --no-save
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs --dry-run
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/migrate-legacy-data.mjs
 */

import { createHash, randomBytes } from 'node:crypto'

const isDryRun = process.argv.includes('--dry-run')
const LEGACY_EVENT_ID = 'techfest-iitb-gpm-2026'

async function main() {
  const { initializeApp, applicationDefault } = await import('firebase-admin/app')
  const { getFirestore, FieldValue } = await import('firebase-admin/firestore')

  initializeApp({
    credential: applicationDefault(),
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || 'event-management-211a0',
  })

  const db = getFirestore()
  const emailHash = (email) =>
    createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex')

  const [studentsSnap, slotsSnap, studentGrvSnap, generalGrvSnap, teamGrvSnap, photosSnap, checklistSnap] =
    await Promise.all([
      db.collection('students').get(),
      db.collection('slotAssignments').get(),
      db.collection('student_grievances').get(),
      db.collection('grievances').get(),
      db.collection('team_grievances').get(),
      db.collection('photos').get(),
      db.collection('checklists').doc('timeline_milestones').get(),
    ])

  console.log('Legacy collection counts:')
  console.log({
    students: studentsSnap.size,
    slotAssignments: slotsSnap.size,
    student_grievances: studentGrvSnap.size,
    grievances: generalGrvSnap.size,
    team_grievances: teamGrvSnap.size,
    photos: photosSnap.size,
    timeline_milestones: checklistSnap.exists ? 1 : 0,
  })

  if (isDryRun) {
    console.log('[DRY RUN] No writes executed. Legacy collections remain untouched.')
    return
  }

  const slotMap = new Map()
  slotsSnap.forEach((docSnap) => {
    const data = docSnap.data()
    if (data.email) slotMap.set(String(data.email).toLowerCase().trim(), data.slot)
    if (data.emailKey) slotMap.set(data.emailKey, data.slot)
  })

  // 1. Ensure container event exists (non-destructive merge)
  await db
    .collection('events')
    .doc(LEGACY_EVENT_ID)
    .set(
      {
        id: LEGACY_EVENT_ID,
        slug: LEGACY_EVENT_ID,
        title: 'Techfest IIT Bombay Robotics Workshop — GPM (Legacy Archive)',
        type: 'workshop',
        category: 'Robotics & Hardware',
        description:
          'Archived event migrated safely from the original Government Polytechnic Mumbai workshop system.',
        orgName: 'Government Polytechnic Mumbai',
        ownerUid: 'legacy-migration',
        visibility: 'unlisted',
        status: 'completed',
        mode: 'offline',
        startAt: '2026-09-07T09:00',
        endAt: '2026-09-07T17:00',
        timezone: 'Asia/Kolkata',
        capacity: Math.max(studentsSnap.size, 100),
        registeredCount: studentsSnap.size,
        migratedFromLegacy: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )

  // 2. Migrate students + slotAssignments
  const batch = db.batch()
  let seq = 0
  for (const sDoc of studentsSnap.docs) {
    seq += 1
    const s = sDoc.data()
    const email = String(s.email || '').toLowerCase().trim()
    const assignedSlot = slotMap.get(email) || slotMap.get(emailHash(email)) || ''
    const regId = `OV-2026-L${String(seq).padStart(4, '0')}`
    const token = randomBytes(16).toString('hex')

    const targetRef = db
      .collection('events')
      .doc(LEGACY_EVENT_ID)
      .collection('registrations')
      .doc(`legacy_${sDoc.id}`)

    batch.set(
      targetRef,
      {
        id: targetRef.id,
        registrationId: regId,
        uid: '',
        name: s.name || 'Student',
        email,
        department: s.department || '',
        enrollmentNo: s.enrollmentNo || '',
        slotName: assignedSlot,
        status: 'approved',
        qrToken: token,
        checkedIn: Boolean(s.present),
        source: 'legacy-migration',
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )
  }

  // 3. Migrate participant & team grievances
  for (const gDoc of [...studentGrvSnap.docs, ...generalGrvSnap.docs]) {
    const g = gDoc.data()
    const ref = db
      .collection('events')
      .doc(LEGACY_EVENT_ID)
      .collection('grievances')
      .doc(`legacy_p_${gDoc.id}`)
    batch.set(
      ref,
      {
        id: ref.id,
        ticketNumber: `LEGACY-${gDoc.id.slice(0, 6).toUpperCase()}`,
        scope: 'participant',
        category: g.category || 'General',
        subject: `Legacy Query (${g.location || 'Venue'})`,
        description: g.description || '',
        priority: 'Medium',
        status: g.status === 'Resolved' ? 'Resolved' : 'Open',
        createdByUid: 'legacy',
        createdByName: g.studentInfo || 'Student',
        messages: [],
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )
  }

  for (const tDoc of teamGrvSnap.docs) {
    const g = tDoc.data()
    const ref = db
      .collection('events')
      .doc(LEGACY_EVENT_ID)
      .collection('grievances')
      .doc(`legacy_t_${tDoc.id}`)
    batch.set(
      ref,
      {
        id: ref.id,
        ticketNumber: `TEAM-${tDoc.id.slice(0, 6).toUpperCase()}`,
        scope: 'internal',
        category: g.category || 'Internal',
        subject: g.title || 'Internal Issue',
        description: g.description || '',
        priority: g.priority || 'Medium',
        status: g.status === 'Resolved' ? 'Resolved' : 'Open',
        createdByUid: 'legacy',
        createdByName: g.assignedTo || 'Team',
        messages: [],
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    )
  }

  await batch.commit()
  console.log(`Migration complete: ${seq} student records copied safely. Legacy collections preserved.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
