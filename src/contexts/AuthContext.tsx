import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  updatePassword,
  updateProfile,
  signOut,
  deleteUser,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  EmailAuthProvider,
  linkWithPopup,
  type User,
} from 'firebase/auth'
import { doc, onSnapshot, setDoc, serverTimestamp, deleteDoc } from 'firebase/firestore'
import { auth, db, googleProvider, configureAuthPersistence } from '@/lib/firebase'
import type { UserProfile } from '@/types'

interface AuthContextValue {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  isSuperAdmin: boolean
  isSuspended: boolean
  signInWithGoogle: (rememberMe?: boolean) => Promise<void>
  signInEmail: (email: string, password: string, rememberMe?: boolean) => Promise<void>
  signUpEmail: (fullName: string, email: string, password: string) => Promise<void>
  resendVerification: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<void>
  linkGoogleAccount: () => Promise<void>
  saveUserProfile: (patch: Partial<UserProfile>) => Promise<void>
  deleteAccount: (currentPassword?: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.'
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.'
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.'
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.'
    case 'auth/requires-recent-login':
      return 'For security, please reauthenticate before completing this action.'
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.'
    default:
      return (err as Error)?.message || 'Authentication error occurred.'
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  useEffect(() => {
    getRedirectResult(auth).catch(() => undefined)
  }, [])

  useEffect(() => {
    let unsubProfile: (() => void) | null = null
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile()
        unsubProfile = null
      }
      setUser(firebaseUser)
      if (!firebaseUser) {
        setProfile(null)
        setIsSuperAdmin(false)
        setLoading(false)
        return
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult()
        setIsSuperAdmin(Boolean(tokenResult.claims.superAdmin))
      } catch {
        setIsSuperAdmin(false)
      }

      const userRef = doc(db, 'users', firebaseUser.uid)
      unsubProfile = onSnapshot(
        userRef,
        async (snap) => {
          if (snap.exists()) {
            setProfile({ uid: firebaseUser.uid, ...(snap.data() as Omit<UserProfile, 'uid'>) })
            setLoading(false)
          } else {
            const initial: Omit<UserProfile, 'uid'> = {
              email: firebaseUser.email || '',
              fullName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'OpenVenue User',
              photoURL: firebaseUser.photoURL || '',
              onboardingCompleted: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }
            await setDoc(userRef, initial, { merge: true }).catch(() => undefined)
            setProfile({ uid: firebaseUser.uid, ...initial })
            setLoading(false)
          }
        },
        () => {
          setLoading(false)
        },
      )
    })

    return () => {
      unsubAuth()
      if (unsubProfile) unsubProfile()
    }
  }, [])

  const signInWithGoogle = useCallback(async (rememberMe = true) => {
    await configureAuthPersistence(rememberMe)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (err) {
      const code = (err as { code?: string })?.code
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider)
        return
      }
      throw new Error(mapAuthError(err))
    }
  }, [])

  const signInEmail = useCallback(async (email: string, password: string, rememberMe = true) => {
    await configureAuthPersistence(rememberMe)
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const signUpEmail = useCallback(async (fullName: string, email: string, password: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
      await updateProfile(cred.user, { displayName: fullName.trim() })
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          email: email.trim().toLowerCase(),
          fullName: fullName.trim(),
          onboardingCompleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      )
      await sendEmailVerification(cred.user).catch(() => undefined)
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const resendVerification = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Sign in required.')
    await sendEmailVerification(auth.currentUser)
  }, [])

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim())
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const changeUserPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser
    if (!current || !current.email) throw new Error('Email account required.')
    try {
      const credential = EmailAuthProvider.credential(current.email, currentPassword)
      await reauthenticateWithCredential(current, credential)
      await updatePassword(current, newPassword)
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const linkGoogleAccount = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Sign in required.')
    try {
      await linkWithPopup(auth.currentUser, googleProvider)
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const saveUserProfile = useCallback(async (patch: Partial<UserProfile>) => {
    if (!auth.currentUser) throw new Error('Sign in required.')
    const sanitized = { ...patch }
    delete (sanitized as Record<string, unknown>).superAdmin
    delete (sanitized as Record<string, unknown>).suspended
    delete (sanitized as Record<string, unknown>).role

    await setDoc(
      doc(db, 'users', auth.currentUser.uid),
      {
        ...sanitized,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )

    if (patch.fullName && patch.fullName !== auth.currentUser.displayName) {
      await updateProfile(auth.currentUser, {
        displayName: patch.fullName,
        photoURL: patch.photoURL || auth.currentUser.photoURL || undefined,
      }).catch(() => undefined)
    }
  }, [])

  const deleteAccount = useCallback(async (currentPassword?: string) => {
    const current = auth.currentUser
    if (!current) throw new Error('Sign in required.')
    try {
      const hasPasswordProvider = current.providerData.some((p) => p.providerId === 'password')
      if (hasPasswordProvider && current.email && currentPassword) {
        await reauthenticateWithCredential(
          current,
          EmailAuthProvider.credential(current.email, currentPassword),
        )
      } else {
        await reauthenticateWithPopup(current, googleProvider)
      }
      await deleteDoc(doc(db, 'users', current.uid)).catch(() => undefined)
      await deleteUser(current)
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const logout = useCallback(async () => {
    await signOut(auth)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isSuperAdmin,
        isSuspended: Boolean(profile?.suspended),
        signInWithGoogle,
        signInEmail,
        signUpEmail,
        resendVerification,
        sendPasswordReset,
        changeUserPassword,
        linkGoogleAccount,
        saveUserProfile,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
