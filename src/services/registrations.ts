import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  limit,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { formatRegistrationId, generateSecureToken } from '@/lib/utils'
import { createUserNotification } from './notifications'
import type { EventSlot, OpenVenueEvent, RegistrationRecord, RegistrationStatus } from '@/types'

export async function registerForEvent(params: {
  event: OpenVenueEvent
  uid: string
  name: string
  email: string
  mobile?: string
  college?: string
  department?: string
  year?: string
  enrollmentNo?: string
  answers?: Record<string, unknown>
}): Promise<RegistrationRecord> {
  const { event, uid } = params
  const regRef = doc(db, 'events', event.id, 'registrations', uid)
  const counterRef = doc(db, 'events', event.id, 'counters', 'registration')
  const eventRef = doc(db, 'events', event.id)
  const publicRef = doc(db, 'publicEvents', event.id)
  const qrToken = generateSecureToken(28)
  const qrRef = doc(db, 'events', event.id, 'qrTokens', qrToken)

  const record = await runTransaction(db, async (tx) => {
    const existingSnap = await tx.get(regRef)
    if (existingSnap.exists()) {
      const existing = existingSnap.data() as RegistrationRecord
      if (existing.status !== 'cancelled' && existing.status !== 'rejected') {
        throw new Error('You are already registered for this event.')
      }
    }

    const counterSnap = await tx.get(counterRef)
    const eventSnap = await tx.get(eventRef)
    const currentEvent = (eventSnap.data() || event) as OpenVenueEvent
    if (currentEvent.status !== 'published') {
      throw new Error('Registrations are currently closed for this event.')
    }

    const counter = counterSnap.exists()
      ? (counterSnap.data() as {
          nextSeq: number
          approvedCount: number
          waitlistCount: number
          checkedInCount: number
          capacity: number
        })
      : {
          nextSeq: 0,
          approvedCount: 0,
          waitlistCount: 0,
          checkedInCount: 0,
          capacity: currentEvent.capacity,
        }

    const nextSeq = (counter.nextSeq || 0) + 1
    const registrationId = formatRegistrationId(nextSeq)
    const capacity = counter.capacity || currentEvent.capacity || 0
    const isFull = capacity > 0 && (counter.approvedCount || 0) >= capacity

    let status: RegistrationStatus
    if (isFull) {
      if (!currentEvent.waitlistEnabled) {
        throw new Error('This event has reached full capacity.')
      }
      status = 'waitlisted'
    } else {
      status = currentEvent.approvalMode === 'manual' ? 'pending' : 'approved'
    }

    const nextApproved = status === 'approved' ? (counter.approvedCount || 0) + 1 : counter.approvedCount || 0
    const nextWaitlist = status === 'waitlisted' ? (counter.waitlistCount || 0) + 1 : counter.waitlistCount || 0

    const newReg: RegistrationRecord = {
      id: uid,
      registrationId,
      uid,
      name: params.name.trim(),
      email: params.email.trim().toLowerCase(),
      mobile: params.mobile?.trim() || '',
      college: params.college?.trim() || '',
      department: params.department?.trim() || '',
      year: params.year?.trim() || '',
      enrollmentNo: params.enrollmentNo?.trim() || '',
      status,
      qrToken,
      checkedIn: false,
      answers: params.answers || {},
      feePaid: currentEvent.isFree,
      source: 'self',
    }

    tx.set(regRef, {
      ...newReg,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })

    tx.set(qrRef, {
      regId: uid,
      uid,
      registrationId,
      active: true,
      createdAt: serverTimestamp(),
    })

    tx.set(
      counterRef,
      {
        nextSeq,
        approvedCount: nextApproved,
        waitlistCount: nextWaitlist,
        capacity,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )

    tx.update(eventRef, {
      registeredCount: nextApproved,
      approvedCount: nextApproved,
      waitlistCount: nextWaitlist,
      updatedAt: serverTimestamp(),
    })

    tx.update(publicRef, {
      registeredCount: nextApproved,
      updatedAt: serverTimestamp(),
    })

    tx.set(
      doc(db, 'users', uid, 'myRegistrations', event.id),
      {
        eventId: event.id,
        registrationId,
        status,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )

    return newReg
  })

  await createUserNotification(uid, {
    title:
      record.status === 'approved'
        ? `Registration Confirmed: ${event.title}`
        : record.status === 'waitlisted'
          ? `Added to Waitlist: ${event.title}`
          : `Registration Pending Approval: ${event.title}`,
    body: `Your registration ID is ${record.registrationId}.`,
    type: 'registration',
    eventId: event.id,
    deepLink: '/participant/tickets',
  }).catch(() => undefined)

  return record
}

export async function cancelRegistrationAndPromote(
  eventId: string,
  regId: string,
  actorUid: string,
): Promise<string | null> {
  const regRef = doc(db, 'events', eventId, 'registrations', regId)
  const counterRef = doc(db, 'events', eventId, 'counters', 'registration')
  const eventRef = doc(db, 'events', eventId)
  const publicRef = doc(db, 'publicEvents', eventId)

  // Look up oldest waitlisted registrant before transaction if needed
  const waitlistQuery = query(
    collection(db, 'events', eventId, 'registrations'),
    where('status', '==', 'waitlisted'),
    orderBy('createdAt', 'asc'),
    limit(1),
  )
  // Participants cannot read the roster or promote another person.
  const waitlistSnap = actorUid === regId ? null : await getDocs(waitlistQuery)
  const firstWaitlistedId = waitlistSnap && !waitlistSnap.empty ? waitlistSnap.docs[0].id : null

  const promotedUid = await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef)
    if (!regSnap.exists()) throw new Error('Registration not found.')
    const reg = regSnap.data() as RegistrationRecord
    if (reg.status === 'cancelled') throw new Error('Registration is already cancelled.')

    const counterSnap = await tx.get(counterRef)
    const counter = counterSnap.exists()
      ? (counterSnap.data() as { approvedCount: number; waitlistCount: number })
      : { approvedCount: 0, waitlistCount: 0 }

    let approvedCount = counter.approvedCount || 0
    let waitlistCount = counter.waitlistCount || 0
    let promoted: string | null = null

    if (reg.status === 'approved') {
      approvedCount = Math.max(0, approvedCount - 1)
    } else if (reg.status === 'waitlisted') {
      waitlistCount = Math.max(0, waitlistCount - 1)
    }

    if (reg.status === 'approved' && firstWaitlistedId && firstWaitlistedId !== regId) {
      const promoRef = doc(db, 'events', eventId, 'registrations', firstWaitlistedId)
      const promoSnap = await tx.get(promoRef)
      if (promoSnap.exists() && promoSnap.data().status === 'waitlisted') {
        tx.update(promoRef, { status: 'approved', updatedAt: serverTimestamp() })
        approvedCount += 1
        waitlistCount = Math.max(0, waitlistCount - 1)
        promoted = promoSnap.data().uid || firstWaitlistedId
      }
    }

    tx.update(regRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
      updatedBy: actorUid,
    })

    tx.set(
      counterRef,
      { approvedCount, waitlistCount, updatedAt: serverTimestamp() },
      { merge: true },
    )
    tx.update(eventRef, {
      registeredCount: approvedCount,
      approvedCount,
      waitlistCount,
      updatedAt: serverTimestamp(),
    })
    tx.update(publicRef, { registeredCount: approvedCount, updatedAt: serverTimestamp() })

    return promoted
  })

  if (promotedUid) {
    await createUserNotification(promotedUid, {
      title: 'Promoted from Waitlist!',
      body: 'A seat opened up and your registration is now approved.',
      type: 'registration',
      eventId,
      deepLink: '/participant/tickets',
    }).catch(() => undefined)
  }

  return promotedUid
}

export async function updateRegistrationStatus(params: {
  eventId: string
  regId: string
  status: RegistrationStatus
  reason?: string
  actorUid: string
}): Promise<void> {
  const { eventId, regId, status, reason, actorUid } = params
  const regRef = doc(db, 'events', eventId, 'registrations', regId)
  const counterRef = doc(db, 'events', eventId, 'counters', 'registration')
  const eventRef = doc(db, 'events', eventId)
  const publicRef = doc(db, 'publicEvents', eventId)

  const targetUid = await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef)
    if (!regSnap.exists()) throw new Error('Registration not found.')
    const reg = regSnap.data() as RegistrationRecord
    const prevStatus = reg.status

    const counterSnap = await tx.get(counterRef)
    const counter = counterSnap.exists()
      ? (counterSnap.data() as { approvedCount: number; waitlistCount: number; capacity: number })
      : { approvedCount: 0, waitlistCount: 0, capacity: 0 }

    let approved = counter.approvedCount || 0
    let waitlist = counter.waitlistCount || 0

    if (prevStatus === 'approved' && status !== 'approved') approved = Math.max(0, approved - 1)
    if (prevStatus !== 'approved' && status === 'approved') {
      if (counter.capacity > 0 && approved >= counter.capacity) {
        throw new Error('Capacity limit reached. Increase capacity before approving more participants.')
      }
      approved += 1
    }
    if (prevStatus === 'waitlisted' && status !== 'waitlisted') waitlist = Math.max(0, waitlist - 1)
    if (prevStatus !== 'waitlisted' && status === 'waitlisted') waitlist += 1

    tx.update(regRef, {
      status,
      rejectionReason: reason || '',
      updatedAt: serverTimestamp(),
      updatedBy: actorUid,
    })
    tx.set(
      counterRef,
      { approvedCount: approved, waitlistCount: waitlist, updatedAt: serverTimestamp() },
      { merge: true },
    )
    tx.update(eventRef, {
      registeredCount: approved,
      approvedCount: approved,
      waitlistCount: waitlist,
      updatedAt: serverTimestamp(),
    })
    tx.update(publicRef, { registeredCount: approved, updatedAt: serverTimestamp() })
    return reg.uid
  })

  if (targetUid) {
    await createUserNotification(targetUid, {
      title: `Registration ${status === 'approved' ? 'Approved' : status === 'rejected' ? 'Update' : status}`,
      body:
        status === 'approved'
          ? 'Your event pass and QR code are now active.'
          : reason || `Your registration status is now ${status}.`,
      type: 'registration',
      eventId,
      deepLink: '/participant/tickets',
    }).catch(() => undefined)
  }
}

export async function createManualOrWalkinRegistration(params: {
  event: OpenVenueEvent
  name: string
  email: string
  mobile?: string
  college?: string
  department?: string
  year?: string
  enrollmentNo?: string
  teamName?: string
  slotName?: string
  source: 'walkin' | 'import'
}): Promise<RegistrationRecord> {
  const emailLower = params.email.trim().toLowerCase()
  const existingQ = query(
    collection(db, 'events', params.event.id, 'registrations'),
    where('email', '==', emailLower),
    limit(1),
  )
  const existingSnap = await getDocs(existingQ)
  if (!existingSnap.empty) {
    throw new Error(`Duplicate email: ${emailLower} is already registered.`)
  }

  const regRef = doc(collection(db, 'events', params.event.id, 'registrations'))
  const counterRef = doc(db, 'events', params.event.id, 'counters', 'registration')
  const eventRef = doc(db, 'events', params.event.id)
  const publicRef = doc(db, 'publicEvents', params.event.id)
  const qrToken = generateSecureToken(28)

  return runTransaction(db, async (tx) => {
    const counterSnap = await tx.get(counterRef)
    const counter = counterSnap.exists()
      ? (counterSnap.data() as { nextSeq: number; approvedCount: number; capacity: number; waitlistCount: number })
      : { nextSeq: 0, approvedCount: 0, capacity: params.event.capacity, waitlistCount: 0 }

    const nextSeq = (counter.nextSeq || 0) + 1
    const registrationId = formatRegistrationId(nextSeq)
    const isFull = (counter.capacity || 0) > 0 && (counter.approvedCount || 0) >= counter.capacity
    const status: RegistrationStatus = isFull && params.event.waitlistEnabled ? 'waitlisted' : 'approved'

    if (isFull && !params.event.waitlistEnabled) {
      throw new Error('Capacity full and waitlist disabled.')
    }

    const approvedCount = status === 'approved' ? (counter.approvedCount || 0) + 1 : counter.approvedCount || 0
    const waitlistCount = status === 'waitlisted' ? (counter.waitlistCount || 0) + 1 : counter.waitlistCount || 0

    const record: RegistrationRecord = {
      id: regRef.id,
      registrationId,
      uid: '',
      name: params.name.trim(),
      email: emailLower,
      mobile: params.mobile || '',
      college: params.college || '',
      department: params.department || '',
      year: params.year || '',
      enrollmentNo: params.enrollmentNo || '',
      teamName: params.teamName || '',
      slotName: params.slotName || '',
      status,
      qrToken,
      checkedIn: false,
      feePaid: true,
      source: params.source,
    }

    tx.set(regRef, { ...record, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    tx.set(doc(db, 'events', params.event.id, 'qrTokens', qrToken), {
      regId: regRef.id,
      uid: '',
      registrationId,
      active: true,
      createdAt: serverTimestamp(),
    })
    tx.set(
      counterRef,
      { nextSeq, approvedCount, waitlistCount, updatedAt: serverTimestamp() },
      { merge: true },
    )
    tx.update(eventRef, {
      registeredCount: approvedCount,
      approvedCount,
      waitlistCount,
      updatedAt: serverTimestamp(),
    })
    tx.update(publicRef, { registeredCount: approvedCount, updatedAt: serverTimestamp() })
    return record
  })
}

export async function processAttendanceScan(params: {
  eventId: string
  qrTokenOrRegId: string
  action: 'checkin' | 'checkout' | 'reverse'
  staffUid: string
  sessionId?: string
  day?: string
}): Promise<RegistrationRecord> {
  const { eventId, qrTokenOrRegId, action, staffUid, sessionId, day } = params
  let regId: string | null = null

  if (!/^[A-Za-z0-9-]{1,100}$/.test(qrTokenOrRegId)) throw new Error('Invalid pass format.')
  const tokenSnap = await getDoc(doc(db, 'events', eventId, 'qrTokens', qrTokenOrRegId))
  if (tokenSnap.exists()) {
    if (!tokenSnap.data().active) throw new Error('Pass is inactive.')
    regId = tokenSnap.data().regId as string
  } else {
    const byRegId = await getDocs(
      query(
        collection(db, 'events', eventId, 'registrations'),
        where('registrationId', '==', qrTokenOrRegId.trim().toUpperCase()),
        limit(1),
      ),
    )
    if (!byRegId.empty) regId = byRegId.docs[0].id
  }

  if (!regId) {
    throw new Error('Invalid QR code or Registration ID. No matching participant found.')
  }

  const regRef = doc(db, 'events', eventId, 'registrations', regId)
  const counterRef = doc(db, 'events', eventId, 'counters', 'registration')
  const eventRef = doc(db, 'events', eventId)
  const attRef = doc(collection(db, 'events', eventId, 'attendance'))

  return runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef)
    if (!regSnap.exists()) throw new Error('Registration record not found.')
    const reg = regSnap.data() as RegistrationRecord

    if (tokenSnap.exists() && reg.qrToken !== qrTokenOrRegId) throw new Error('Pass has been replaced.')
    if (reg.status !== 'approved') {
      throw new Error(`Cannot check in: registration status is "${reg.status}".`)
    }

    const counterSnap = await tx.get(counterRef)
    let checkedInCount = counterSnap.exists() ? counterSnap.data().checkedInCount || 0 : 0
    const nowIso = new Date().toISOString()

    if (action === 'checkin') {
      if (reg.checkedIn && !sessionId) {
        throw new Error(`Duplicate scan: ${reg.name} (${reg.registrationId}) is already checked in.`)
      }
      if (!reg.checkedIn) checkedInCount += 1
      tx.update(regRef, {
        checkedIn: true,
        checkedInAt: nowIso,
        updatedAt: serverTimestamp(),
      })
    } else if (action === 'checkout') {
      tx.update(regRef, {
        checkedOutAt: nowIso,
        updatedAt: serverTimestamp(),
      })
    } else if (action === 'reverse') {
      if (reg.checkedIn) checkedInCount = Math.max(0, checkedInCount - 1)
      tx.update(regRef, {
        checkedIn: false,
        checkedInAt: '',
        updatedAt: serverTimestamp(),
      })
    }

    tx.set(attRef, {
      regId,
      uid: reg.uid || '',
      registrationId: reg.registrationId,
      name: reg.name,
      sessionId: sessionId || '',
      day: day || 'Day 1',
      staffUid,
      action,
      timestamp: nowIso,
      createdAt: serverTimestamp(),
    })

    tx.set(counterRef, { checkedInCount, updatedAt: serverTimestamp() }, { merge: true })
    tx.update(eventRef, { checkedInCount, updatedAt: serverTimestamp() })

    return { ...reg, checkedIn: action === 'checkin' ? true : action === 'reverse' ? false : reg.checkedIn }
  })
}

export function subscribeEventRegistrations(
  eventId: string,
  callback: (regs: RegistrationRecord[]) => void,
) {
  const q = query(collection(db, 'events', eventId, 'registrations'), orderBy('createdAt', 'desc'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ ...(d.data() as Omit<RegistrationRecord, 'id'>), id: d.id })))
  }, () => callback([]))
}

export async function saveEventSlot(eventId: string, slot: Omit<EventSlot, 'id'> & { id?: string }): Promise<string> {
  const slotRef = slot.id
    ? doc(db, 'events', eventId, 'slots', slot.id)
    : doc(collection(db, 'events', eventId, 'slots'))
  await setDoc(
    slotRef,
    { ...slot, id: slotRef.id, updatedAt: serverTimestamp() },
    { merge: true },
  )
  return slotRef.id
}

export async function assignParticipantToSlot(
  eventId: string,
  regId: string,
  slot: EventSlot,
  participantUid?: string,
): Promise<void> {
  const regRef = doc(db, 'events', eventId, 'registrations', regId)
  const slotRef = doc(db, 'events', eventId, 'slots', slot.id)

  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef)
    const slotSnap = await tx.get(slotRef)
    if (!regSnap.exists() || !slotSnap.exists()) throw new Error('Registration or slot not found.')
    const reg = regSnap.data() as RegistrationRecord
    const currentSlot = slotSnap.data() as EventSlot

    if (reg.slotId === slot.id) return
    if (currentSlot.capacity > 0 && (currentSlot.assignedCount || 0) >= currentSlot.capacity) {
      throw new Error(`Slot "${currentSlot.name}" is already at full capacity.`)
    }

    if (reg.slotId) {
      const oldSlotRef = doc(db, 'events', eventId, 'slots', reg.slotId)
      const oldSlotSnap = await tx.get(oldSlotRef)
      if (oldSlotSnap.exists()) {
        const prevCount = oldSlotSnap.data().assignedCount || 0
        tx.update(oldSlotRef, { assignedCount: Math.max(0, prevCount - 1), updatedAt: serverTimestamp() })
      }
    }

    tx.update(slotRef, {
      assignedCount: (currentSlot.assignedCount || 0) + 1,
      updatedAt: serverTimestamp(),
    })
    tx.update(regRef, {
      slotId: slot.id,
      slotName: currentSlot.name,
      updatedAt: serverTimestamp(),
    })
  })

  if (participantUid) {
    await createUserNotification(participantUid, {
      title: `Slot Allotted: ${slot.name}`,
      body: `Room: ${slot.room}. Check your schedule for exact timing.`,
      type: 'slot',
      eventId,
      deepLink: '/participant/schedule',
    }).catch(() => undefined)
  }
}

export async function autoAllocateSlots(
  eventId: string,
  slots: EventSlot[],
  registrations: RegistrationRecord[],
): Promise<number> {
  if (!slots.length) throw new Error('Create at least one slot first.')
  const eligible = registrations.filter((r) => r.status === 'approved' && !r.slotId)
  if (!eligible.length) return 0

  const batch = writeBatch(db)
  const counts = new Map<string, number>(slots.map((s) => [s.id, s.assignedCount || 0]))
  let assigned = 0

  for (const reg of eligible) {
    // Prefer department-matching slot with remaining capacity, else least-loaded slot with capacity
    const deptMatch = slots.find(
      (s) =>
        s.departments?.length &&
        reg.department &&
        s.departments.some((d) => d.toLowerCase() === reg.department?.toLowerCase()) &&
        (s.capacity === 0 || (counts.get(s.id) || 0) < s.capacity),
    )
    const fallback = [...slots]
      .sort((a, b) => (counts.get(a.id) || 0) - (counts.get(b.id) || 0))
      .find((s) => s.capacity === 0 || (counts.get(s.id) || 0) < s.capacity)

    const chosen = deptMatch || fallback
    if (!chosen) break

    counts.set(chosen.id, (counts.get(chosen.id) || 0) + 1)
    batch.update(doc(db, 'events', eventId, 'registrations', reg.id), {
      slotId: chosen.id,
      slotName: chosen.name,
      updatedAt: serverTimestamp(),
    })
    assigned += 1
  }

  for (const s of slots) {
    batch.update(doc(db, 'events', eventId, 'slots', s.id), {
      assignedCount: counts.get(s.id) || 0,
      updatedAt: serverTimestamp(),
    })
  }

  await batch.commit()
  return assigned
}

export async function updateParticipantRegistrationDetails(
  eventId: string,
  uid: string,
  patch: {
    mobile?: string
    college?: string
    department?: string
    year?: string
    enrollmentNo?: string
  },
): Promise<void> {
  await updateDoc(doc(db, 'events', eventId, 'registrations', uid), {
    ...patch,
    updatedAt: serverTimestamp(),
  })
}

export async function fetchParticipantRegistrations(
  uid: string,
): Promise<Array<{ event: OpenVenueEvent; reg: RegistrationRecord }>> {
  const myRegsSnap = await getDocs(collection(db, 'users', uid, 'myRegistrations'))
  const eventIds = new Set(myRegsSnap.docs.map((d) => d.id))

  // Fallback check on published publicEvents in case of legacy/manual UID-linked docs
  if (eventIds.size === 0) {
    const pubSnap = await getDocs(
      query(collection(db, 'publicEvents'), where('visibility', '==', 'public'),
        where('moderatedHidden', '==', false),
        where('status', 'in', ['published', 'paused', 'completed', 'cancelled']), limit(50)),
    ).catch(() => null)
    pubSnap?.docs.forEach((d) => eventIds.add(d.id))
  }

  const results: Array<{ event: OpenVenueEvent; reg: RegistrationRecord }> = []
  await Promise.all(
    Array.from(eventIds).map(async (eventId) => {
      try {
        const regSnap = await getDoc(doc(db, 'events', eventId, 'registrations', uid))
        if (regSnap.exists()) {
          const fullEv = await getDoc(doc(db, 'events', eventId))
          if (fullEv.exists()) {
            results.push({
              event: { id: fullEv.id, ...(fullEv.data() as Omit<OpenVenueEvent, 'id'>) },
              reg: { id: regSnap.id, ...(regSnap.data() as Omit<RegistrationRecord, 'id'>) },
            })
          }
        }
      } catch {
        // Ignore inaccessible events
      }
    }),
  )
  return results.sort((a, b) => (a.event.startAt || '').localeCompare(b.event.startAt || ''))
}

export async function updateSlotSessionHelper(
  eventId: string,
  collectionName: 'sessions' | 'slots',
  id: string,
  patch: Record<string, unknown>,
) {
  await updateDoc(doc(db, 'events', eventId, collectionName, id), {
    ...patch,
    updatedAt: serverTimestamp(),
  })
}
