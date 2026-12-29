import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
  runTransaction,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { getRoleDefinition } from '@/lib/roles'
import { slugify } from '@/lib/utils'
import type {
  CustomField,
  EventMember,
  EventSession,
  EventStatus,
  OpenVenueEvent,
  Organization,
  PublicEventProjection,
} from '@/types'

export function buildPublicProjection(event: OpenVenueEvent): PublicEventProjection {
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    type: event.type,
    category: event.category,
    description: event.description,
    bannerUrl: event.bannerUrl || '',
    logoUrl: event.logoUrl || '',
    orgId: event.orgId || '',
    orgName: event.orgName || 'Independent Organizer',
    ownerUid: event.ownerUid,
    tags: event.tags || [],
    visibility: event.visibility,
    status: event.status,
    mode: event.mode,
    startAt: event.startAt,
    endAt: event.endAt,
    registrationOpenAt: event.registrationOpenAt || '',
    registrationCloseAt: event.registrationCloseAt || '',
    timezone: event.timezone,
    venueName: event.venueName || '',
    city: event.city || '',
    collegeName: event.collegeName || '',
    participationType: event.participationType,
    eligibility: event.eligibility || '',
    isFree: event.isFree,
    feeAmount: event.feeAmount || 0,
    currency: event.currency || 'INR',
    capacity: event.capacity,
    registeredCount: event.registeredCount || 0,
    featured: Boolean(event.featured),
    moderatedHidden: Boolean(event.moderatedHidden),
  }
}

export function subscribePublicEvents(
  callback: (events: PublicEventProjection[]) => void,
  onError?: (err: Error) => void,
) {
  const q = query(
    collection(db, 'publicEvents'),
    where('visibility', '==', 'public'),
    where('moderatedHidden', '==', false),
    where('status', 'in', ['published', 'paused', 'completed', 'cancelled']),
    orderBy('startAt', 'asc'),
    limit(100),
  )
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PublicEventProjection, 'id'>) }))
        .filter((e) => e.status !== 'draft' && e.status !== 'archived' && !e.moderatedHidden)
      callback(list)
    },
    (err) => onError?.(err),
  )
}

export async function fetchEventBySlugOrId(slugOrId: string): Promise<OpenVenueEvent | null> {
  try {
    const directSnap = await getDoc(doc(db, 'events', slugOrId))
    if (directSnap.exists()) {
      return { id: directSnap.id, ...(directSnap.data() as Omit<OpenVenueEvent, 'id'>) }
    }
  } catch {
    // Fall through to public slug query
  }

  const pubQ = query(
    collection(db, 'publicEvents'),
    where('visibility', '==', 'public'),
    where('moderatedHidden', '==', false),
    where('status', 'in', ['published', 'paused', 'completed', 'cancelled']),
    where('slug', '==', slugOrId),
    limit(1),
  )
  const pubSnap = await getDocs(pubQ)
  if (pubSnap.empty) return null
  const firstPub = pubSnap.docs[0]
  try {
    const fullSnap = await getDoc(doc(db, 'events', firstPub.id))
    if (fullSnap.exists()) {
      return { id: fullSnap.id, ...(fullSnap.data() as Omit<OpenVenueEvent, 'id'>) }
    }
  } catch {
    // The organizer may have unpublished the event after discovery.
  }
  return null
}

export async function fetchPrivateMeetingLink(eventId: string): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'events', eventId, 'privateConfig', 'access'))
    if (!snap.exists()) return null
    return (snap.data()?.meetingLink as string) || null
  } catch {
    return null
  }
}

export async function savePrivateMeetingLink(eventId: string, meetingLink: string): Promise<void> {
  await setDoc(
    doc(db, 'events', eventId, 'privateConfig', 'access'),
    {
      meetingLink: meetingLink.trim(),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}

export async function createOrSaveEventWizard(params: {
  eventId?: string
  eventData: Omit<OpenVenueEvent, 'id' | 'slug' | 'createdAt' | 'updatedAt'>
  meetingLink?: string
  customFields?: CustomField[]
  sessions?: EventSession[]
  ownerEmail: string
  ownerName: string
}): Promise<string> {
  const eventId = params.eventId || doc(collection(db, 'events')).id
  const baseSlug = slugify(params.eventData.title) || 'event'
  const slug = `${baseSlug}-${eventId.slice(0, 5)}`

  const fullEvent: OpenVenueEvent = {
    ...params.eventData,
    id: eventId,
    slug,
  }

  // The wizard omits optional modules. Firestore rejects explicit undefined values.
  if (!fullEvent.hackathon) delete fullEvent.hackathon
  const projection: Partial<PublicEventProjection> = buildPublicProjection(fullEvent)
  if (params.eventId) {
    delete projection.registeredCount
    delete projection.featured
    delete projection.moderatedHidden
  }

  const batch = writeBatch(db)
  const eventRef = doc(db, 'events', eventId)
  batch.set(
    eventRef,
    {
      ...fullEvent,
      updatedAt: serverTimestamp(),
      ...(params.eventId ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true },
  )

  batch.set(
    doc(db, 'publicEvents', eventId),
    {
      ...projection,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )

  if (!params.eventId) {
    const ownerRole = getRoleDefinition('owner')
    batch.set(
      doc(db, 'events', eventId, 'members', params.eventData.ownerUid),
      {
        uid: params.eventData.ownerUid,
        email: params.ownerEmail.toLowerCase(),
        displayName: params.ownerName,
        roleId: 'owner',
        roleName: ownerRole.name,
        permissions: ownerRole.permissions,
        active: true,
        addedAt: serverTimestamp(),
      } satisfies EventMember,
      { merge: true },
    )

    batch.set(
      doc(db, 'users', params.eventData.ownerUid, 'staffEvents', eventId),
      {
        eventId,
        roleId: 'owner',
        roleName: ownerRole.name,
        addedAt: serverTimestamp(),
      },
      { merge: true },
    )
  }

  batch.set(
    doc(db, 'events', eventId, 'counters', 'registration'),
    {
      capacity: fullEvent.capacity,
      updatedAt: serverTimestamp(),
      ...(params.eventId ? {} : { nextSeq: 0, approvedCount: 0, waitlistCount: 0, checkedInCount: 0 }),
    },
    { merge: true },
  )

  if (params.customFields) {
    batch.set(
      doc(db, 'events', eventId, 'registrationForms', 'default'),
      { fields: params.customFields, updatedAt: serverTimestamp() },
      { merge: true },
    )
  }

  if (params.meetingLink !== undefined) {
    batch.set(doc(db, 'events', eventId, 'privateConfig', 'access'), {
      meetingLink: params.meetingLink.trim(),
      updatedAt: serverTimestamp(),
    }, { merge: true })
  }

  if (params.sessions && params.sessions.length > 0) {
    for (const s of params.sessions) {
      const sRef = doc(db, 'events', eventId, 'sessions', s.id || doc(collection(db, 'events')).id)
      batch.set(sRef, { ...s, id: sRef.id, updatedAt: serverTimestamp() }, { merge: true })
    }
  }
  await batch.commit()

  return eventId
}

export async function updateEventStatus(
  eventId: string,
  status: EventStatus,
  actorUid: string,
): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'events', eventId), {
    status,
    updatedAt: serverTimestamp(),
    updatedBy: actorUid,
  })
  batch.update(doc(db, 'publicEvents', eventId), {
    status,
    updatedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function duplicateEvent(sourceId: string, ownerUid: string, ownerEmail: string, ownerName: string): Promise<string> {
  const snap = await getDoc(doc(db, 'events', sourceId))
  if (!snap.exists()) throw new Error('Source event not found.')
  const data = snap.data() as OpenVenueEvent
  return createOrSaveEventWizard({
    eventData: {
      ...data,
      title: `${data.title} (Copy)`,
      status: 'draft',
      ownerUid,
      registeredCount: 0,
      approvedCount: 0,
      waitlistCount: 0,
      checkedInCount: 0,
      featured: false,
      moderatedHidden: false,
    },
    ownerEmail,
    ownerName,
  })
}

export async function fetchUserOrganizations(uid: string): Promise<Organization[]> {
  const q = query(collection(db, 'organizations'), where('ownerUid', '==', uid))
  const snap = await getDocs(q)
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Organization, 'id'>) }))
}

export async function createOrganization(
  org: Omit<Organization, 'id' | 'slug' | 'createdAt' | 'updatedAt'>,
  ownerEmail: string,
  ownerName: string,
): Promise<string> {
  const id = doc(collection(db, 'organizations')).id
  const slug = `${slugify(org.name) || 'org'}-${id.slice(0, 4)}`
  const batch = writeBatch(db)
  batch.set(doc(db, 'organizations', id), {
    ...org,
    id,
    slug,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  batch.set(doc(db, 'organizations', id, 'members', org.ownerUid), {
    uid: org.ownerUid,
    email: ownerEmail.toLowerCase(),
    name: ownerName,
    role: 'owner',
    joinedAt: serverTimestamp(),
  })
  await batch.commit()
  return id
}

export async function toggleBookmark(uid: string, event: PublicEventProjection, save: boolean): Promise<void> {
  const ref = doc(db, 'users', uid, 'bookmarks', event.id)
  if (save) {
    await setDoc(ref, {
      eventId: event.id,
      slug: event.slug,
      title: event.title,
      startAt: event.startAt,
      mode: event.mode,
      city: event.city || '',
      savedAt: serverTimestamp(),
    })
  } else {
    await runTransaction(db, async (tx) => {
      tx.delete(ref)
    })
  }
}

export async function fetchOrganizerEvents(uid: string): Promise<OpenVenueEvent[]> {
  const [ownedSnap, staffSnap] = await Promise.all([
    getDocs(query(collection(db, 'events'), where('ownerUid', '==', uid))),
    getDocs(collection(db, 'users', uid, 'staffEvents')).catch(() => null),
  ])

  const map = new Map<string, OpenVenueEvent>()
  ownedSnap.docs.forEach((d) => {
    map.set(d.id, { id: d.id, ...(d.data() as Omit<OpenVenueEvent, 'id'>) })
  })

  if (staffSnap) {
    await Promise.all(
      staffSnap.docs
        .filter((d) => !map.has(d.id))
        .map(async (d) => {
          try {
            const evSnap = await getDoc(doc(db, 'events', d.id))
            if (evSnap.exists()) {
              map.set(evSnap.id, {
                id: evSnap.id,
                ...(evSnap.data() as Omit<OpenVenueEvent, 'id'>),
              })
            }
          } catch {
            // Skip revoked or deleted events
          }
        }),
    )
  }

  return Array.from(map.values()).sort((a, b) => (b.startAt || '').localeCompare(a.startAt || ''))
}

export async function deleteEventByOwner(eventId: string, ownerUid: string): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(doc(db, 'publicEvents', eventId))
  batch.delete(doc(db, 'events', eventId))
  batch.delete(doc(db, 'users', ownerUid, 'staffEvents', eventId))
  await batch.commit()
}

export async function fetchEventMember(eventId: string, uid: string): Promise<EventMember | null> {
  const snap = await getDoc(doc(db, 'events', eventId, 'members', uid))
  if (!snap.exists()) return null
  return snap.data() as EventMember
}

export async function updateEventFields(eventId: string, patch: Partial<OpenVenueEvent>): Promise<void> {
  const batch = writeBatch(db)
  batch.update(doc(db, 'events', eventId), { ...patch, updatedAt: serverTimestamp() })
  if (patch.capacity !== undefined) {
    batch.update(doc(db, 'events', eventId, 'counters', 'registration'), {
      capacity: patch.capacity, updatedAt: serverTimestamp(),
    })
  }
  const publicPatch: Record<string, unknown> = {}
  const keys = [
    'title',
    'category',
    'description',
    'bannerUrl',
    'logoUrl',
    'visibility',
    'status',
    'mode',
    'startAt',
    'endAt',
    'venueName',
    'city',
    'collegeName',
    'isFree',
    'feeAmount',
    'capacity',
    'featured',
    'moderatedHidden',
  ]
  for (const k of keys) {
    if (k in patch) publicPatch[k] = (patch as Record<string, unknown>)[k]
  }
  if (Object.keys(publicPatch).length > 0) {
    batch.update(doc(db, 'publicEvents', eventId), { ...publicPatch, updatedAt: serverTimestamp() })
  }
  await batch.commit()
}

export async function getRegistrationFormFields(eventId: string): Promise<CustomField[]> {
  const snap = await getDoc(doc(db, 'events', eventId, 'registrationForms', 'default'))
  if (!snap.exists()) return []
  return ((snap.data()?.fields as CustomField[]) || []).sort((a, b) => a.order - b.order)
}

export async function saveRegistrationFormFields(eventId: string, fields: CustomField[]): Promise<void> {
  await setDoc(
    doc(db, 'events', eventId, 'registrationForms', 'default'),
    { fields, updatedAt: serverTimestamp() },
    { merge: true },
  )
}
