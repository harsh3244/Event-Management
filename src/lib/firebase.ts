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

const useEmulator = import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || (useEmulator ? 'demo-api-key' : ''),
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    (useEmulator ? 'demo-openvenue.firebaseapp.com' : ''),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || (useEmulator ? 'demo-openvenue' : ''),
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    (useEmulator ? 'demo-openvenue.firebasestorage.app' : ''),
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || (useEmulator ? '000000000000' : ''),
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    (useEmulator ? '1:000000000000:web:demoopenvenue' : ''),
}

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
)

if (!isFirebaseConfigured) {
  console.error(
    'OpenVenue configuration missing: set VITE_FIREBASE_* variables in .env.local (local dev) or GitHub Actions Secrets (deployment).',
  )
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
if (useEmulator && !emulatorsConnected) {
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
