import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { getRoleDefinition } from '@/lib/roles'
import { generateSecureToken } from '@/lib/utils'
import type { EventMember, EventTask, PermissionMap, TaskStatus } from '@/types'

export interface StaffInvite {
  id: string
  eventId: string
  eventTitle: string
  roleId: string
  roleName: string
  permissions: PermissionMap
  department?: string
  email?: string
  expiresAt: string
  usedBy: string | null
  usedAt?: string
  revoked: boolean
  createdBy: string
}

export async function createStaffInvite(params: {
  eventId: string
  eventTitle: string
  roleId: string
  customRoleName?: string
  customPermissions?: PermissionMap
  department?: string
  email?: string
  createdBy: string
}): Promise<StaffInvite> {
  const roleDef = getRoleDefinition(params.roleId)
  const inviteId = generateSecureToken(20)
  const expiresAt = new Date(Date.now() + 72 * 3600 * 1000).toISOString()

  const invite: StaffInvite = {
    id: inviteId,
    eventId: params.eventId,
    eventTitle: params.eventTitle,
    roleId: params.roleId,
    roleName: params.customRoleName || roleDef.name,
    permissions: params.customPermissions || roleDef.permissions,
    department: params.department || '',
    email: params.email?.trim().toLowerCase() || '',
    expiresAt,
    usedBy: null,
    revoked: false,
    createdBy: params.createdBy,
  }

  await setDoc(doc(db, 'invites', inviteId), {
    ...invite,
    createdAt: serverTimestamp(),
  })

  return invite
}

export async function acceptStaffInvite(params: {
  inviteId: string
  uid: string
  email: string
  displayName: string
}): Promise<{ eventId: string; roleName: string }> {
  const inviteRef = doc(db, 'invites', params.inviteId)

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(inviteRef)
    if (!snap.exists()) throw new Error('Invitation link is invalid.')
    const invite = snap.data() as StaffInvite

    if (invite.revoked) throw new Error('This invitation has been revoked.')
    if (invite.usedBy) throw new Error('This invitation has already been claimed.')
    if (new Date(invite.expiresAt).getTime() < Date.now()) {
      throw new Error('This invitation link has expired.')
    }
    if (invite.email && invite.email.toLowerCase() !== params.email.toLowerCase()) {
      throw new Error(`This invitation is restricted to ${invite.email}.`)
    }

    const memberRef = doc(db, 'events', invite.eventId, 'members', params.uid)
    tx.set(
      memberRef,
      {
        uid: params.uid,
        email: params.email.toLowerCase(),
        displayName: params.displayName,
        roleId: invite.roleId,
        roleName: invite.roleName,
        permissions: invite.permissions,
        department: invite.department || '',
        active: true,
        inviteId: params.inviteId,
        addedAt: serverTimestamp(),
      } satisfies EventMember,
      { merge: true },
    )

    tx.set(
      doc(db, 'users', params.uid, 'staffEvents', invite.eventId),
      {
        eventId: invite.eventId,
        roleId: invite.roleId,
        roleName: invite.roleName,
        addedAt: serverTimestamp(),
      },
      { merge: true },
    )

    tx.update(inviteRef, {
      usedBy: params.uid,
      usedAt: new Date().toISOString(),
    })

    return { eventId: invite.eventId, roleName: invite.roleName }
  })
}

export interface CustomRoleDefinition {
  id: string
  name: string
  description: string
  permissions: PermissionMap
}

export async function saveCustomRole(
  eventId: string,
  role: Omit<CustomRoleDefinition, 'id'> & { id?: string },
): Promise<string> {
  const ref = role.id
    ? doc(db, 'events', eventId, 'customRoles', role.id)
    : doc(collection(db, 'events', eventId, 'customRoles'))
  await setDoc(ref, { ...role, id: ref.id, updatedAt: serverTimestamp() }, { merge: true })
  return ref.id
}

export function subscribeCustomRoles(
  eventId: string,
  callback: (roles: CustomRoleDefinition[]) => void,
) {
  return onSnapshot(collection(db, 'events', eventId, 'customRoles'), (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomRoleDefinition, 'id'>) })))
  })
}

export async function revokeStaffInvite(inviteId: string): Promise<void> {
  await updateDoc(doc(db, 'invites', inviteId), { revoked: true })
}

export function subscribeEventMembers(eventId: string, callback: (members: EventMember[]) => void) {
  return onSnapshot(collection(db, 'events', eventId, 'members'), (snap) => {
    callback(snap.docs.map((d) => d.data() as EventMember))
  })
}

export async function updateMemberRoleAndAssignment(
  eventId: string,
  uid: string,
  patch: Partial<EventMember>,
): Promise<void> {
  await updateDoc(doc(db, 'events', eventId, 'members', uid), patch)
}

export async function removeEventMember(eventId: string, uid: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId, 'members', uid))
}

export function subscribeEventTasks(eventId: string, callback: (tasks: EventTask[]) => void) {
  const q = query(collection(db, 'events', eventId, 'tasks'), orderBy('order', 'asc'))
  return onSnapshot(q, (snap) => {
    callback(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EventTask, 'id'>) })))
  })
}

export async function saveEventTask(
  eventId: string,
  task: Omit<EventTask, 'id'> & { id?: string },
): Promise<string> {
  const ref = task.id
    ? doc(db, 'events', eventId, 'tasks', task.id)
    : doc(collection(db, 'events', eventId, 'tasks'))
  await setDoc(ref, { ...task, id: ref.id, updatedAt: serverTimestamp() }, { merge: true })
  return ref.id
}

export async function updateTaskStatus(
  eventId: string,
  taskId: string,
  status: TaskStatus,
): Promise<void> {
  await updateDoc(doc(db, 'events', eventId, 'tasks', taskId), {
    status,
    updatedAt: serverTimestamp(),
  })
}

export async function deleteEventTask(eventId: string, taskId: string): Promise<void> {
  await deleteDoc(doc(db, 'events', eventId, 'tasks', taskId))
}

export const DEFAULT_CHECKLIST_TEMPLATES: Record<string, { title: string; items: string[] }> = {
  pre_event: {
    title: 'Pre-event Checklist',
    items: [
      'Confirm venue booking and room allocations',
      'Publish event registration page and schedule',
      'Invite core organizers, volunteers, and coordinators',
      'Prepare printed signage and QR scanner devices',
    ],
  },
  registration_desk: {
    title: 'Registration Desk Setup',
    items: [
      'Set up check-in tables and Wi-Fi connectivity',
      'Verify QR scanner camera permissions on coordinator phones',
      'Keep offline backup roster and walk-in registration sheet ready',
      'Arrange ID badge / welcome kit distribution',
    ],
  },
  venue_prep: {
    title: 'Venue Preparation',
    items: [
      'Upload floor maps and verify emergency exit markers',
      'Check seating capacity per hall and lab',
      'Place drinking water and helpdesk signboards',
    ],
  },
  equipment: {
    title: 'Equipment Testing',
    items: [
      'Test projectors, microphones, and extension boards',
      'Check lab computers and required software installations',
      'Verify backup power and network redundancy',
    ],
  },
  event_day: {
    title: 'Event-Day Checklist',
    items: [
      'Open gate check-in 45 minutes prior to kickoff',
      'Broadcast welcome announcement and schedule reminders',
      'Monitor active grievances and helpdesk queue',
    ],
  },
  food: {
    title: 'Food Distribution',
    items: [
      'Verify meal coupon QR scanner at catering counter',
      'Confirm vegetarian/allergen labeling and water supply',
      'Reconcile redeemed coupons against headcount',
    ],
  },
  post_event: {
    title: 'Post-event Checklist',
    items: [
      'Export final attendance and feedback reports',
      'Issue verified participation & winner certificates',
      'Collect borrowed inventory and close budget receipts',
    ],
  },
}

export async function seedChecklistTemplate(eventId: string, templateKey: string): Promise<void> {
  const tpl = DEFAULT_CHECKLIST_TEMPLATES[templateKey]
  if (!tpl) return
  const ref = doc(db, 'events', eventId, 'checklists', templateKey)
  const existing = await getDoc(ref)
  if (existing.exists()) return
  await setDoc(ref, {
    id: templateKey,
    title: tpl.title,
    templateType: templateKey,
    items: tpl.items.map((text, idx) => ({
      id: `${templateKey}_${idx}`,
      text,
      done: false,
    })),
    updatedAt: serverTimestamp(),
  })
}

export async function seedAllDefaultChecklists(eventId: string): Promise<void> {
  const batch = writeBatch(db)
  for (const [key, tpl] of Object.entries(DEFAULT_CHECKLIST_TEMPLATES)) {
    batch.set(
      doc(db, 'events', eventId, 'checklists', key),
      {
        id: key,
        title: tpl.title,
        templateType: key,
        items: tpl.items.map((text, idx) => ({ id: `${key}_${idx}`, text, done: false })),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )
  }
  await batch.commit()
}
