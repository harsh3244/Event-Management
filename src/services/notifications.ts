import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  limit,
} from 'firebase/firestore'
import { db } from '@/lib/firebase'

export interface UserNotification {
  id: string
  title: string
  body: string
  type:
    | 'announcement'
    | 'registration'
    | 'slot'
    | 'schedule'
    | 'venue'
    | 'team'
    | 'task'
    | 'result'
    | 'certificate'
  eventId?: string
  deepLink?: string
  read: boolean
  createdAt?: unknown
}

export async function createUserNotification(
  uid: string,
  payload: Omit<UserNotification, 'id' | 'read' | 'createdAt'>,
): Promise<void> {
  await addDoc(collection(db, 'users', uid, 'notifications'), {
    ...payload,
    read: false,
    createdAt: serverTimestamp(),
  })
}

export function subscribeUserNotifications(
  uid: string,
  callback: (items: UserNotification[]) => void,
) {
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(60),
  )
  return onSnapshot(q, (snap) => {
    callback(
      snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<UserNotification, 'id'>),
      })),
    )
  })
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
    read: true,
    readAt: serverTimestamp(),
  })
}

export async function markAllNotificationsRead(uid: string, ids: string[]): Promise<void> {
  if (!ids.length) return
  const batch = writeBatch(db)
  for (const id of ids) {
    batch.update(doc(db, 'users', uid, 'notifications', id), {
      read: true,
      readAt: serverTimestamp(),
    })
  }
  await batch.commit()
}
