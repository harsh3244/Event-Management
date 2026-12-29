import { initializeApp, getApps, getApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  connectAuthEmulator,
  browserLocalPersistence,
  browserSessionPersistence,
  setPersistence,
} from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getStorage, connectStorageEmulator, type FirebaseStorage } from 'firebase/storage'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyB_FsUHOgcjypZzifrqiMwffzTd3CuCTkc',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'event-management-211a0.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'event-management-211a0',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'event-management-211a0.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1069146170650',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1069146170650:web:909acd42f917a8648878a3',
}

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig)
export const auth = getAuth(firebaseApp)
export const db = getFirestore(firebaseApp)
export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export const githubProvider = new GithubAuthProvider()
githubProvider.addScope('read:user')
githubProvider.addScope('user:email')

export const isStorageEnabled = import.meta.env.VITE_FIREBASE_STORAGE_ENABLED === 'true'
export const storage: FirebaseStorage | null = isStorageEnabled ? getStorage(firebaseApp) : null

let emulatorsConnected = false
if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true' && !emulatorsConnected) {
  emulatorsConnected = true
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  if (storage) {
    connectStorageEmulator(storage, '127.0.0.1', 9199)
  }
}

export async function configureAuthPersistence(rememberMe: boolean): Promise<void> {
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence)
}
