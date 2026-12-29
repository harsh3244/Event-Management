import { useQueryClient } from '@tanstack/react-query'
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  deleteUser,
  reauthenticateWithPopup,
  linkWithPopup,
  updateProfile,
  type AuthProvider as FirebaseAuthProvider,
  type User,
} from 'firebase/auth'
import { doc, getDoc, onSnapshot, setDoc, serverTimestamp, deleteDoc } from 'firebase/firestore'
import {
  auth,
  db,
  googleProvider,
  githubProvider,
  configureAuthPersistence,
} from '@/lib/firebase'
import { useAppStore } from '@/store/useAppStore'
import type { UserProfile } from '@/types'

export type OAuthProviderKey = 'google' | 'github'

export type ProviderAuthResult =
  | { status: 'authenticated'; isNewProfile: boolean }
  | { status: 'no-account'; provider: OAuthProviderKey; email: string }
  | { status: 'redirecting' }

interface AuthContextValue {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  isSuperAdmin: boolean
  isSuspended: boolean
  loginWithProvider: (
    provider: OAuthProviderKey,
    rememberMe?: boolean,
    redirectAfter?: string,
  ) => Promise<ProviderAuthResult>
  createAccountWithProvider: (
    provider: OAuthProviderKey,
    rememberMe?: boolean,
    redirectAfter?: string,
  ) => Promise<ProviderAuthResult>
  linkAuthProvider: (provider: OAuthProviderKey) => Promise<void>
  saveUserProfile: (patch: Partial<UserProfile>) => Promise<void>
  deleteAccount: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const REDIRECT_FLOW_KEY = 'ov_oauth_flow'

function getProviderInstance(key: OAuthProviderKey): FirebaseAuthProvider {
  return key === 'github' ? githubProvider : googleProvider
}

export function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || ''
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not enabled yet. Please contact the administrator or try another sign-in method.'
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email under another provider. Sign in with your original provider and link the second one in Profile.'
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.'
    case 'auth/credential-already-in-use':
      return 'That provider account is already linked to another OpenVenue user.'
    case 'auth/requires-recent-login':
      return 'For security, please reauthenticate with your provider before completing this action.'
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.'
    default:
      return (err as Error)?.message || 'Authentication error occurred.'
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  const handleOAuthUser = useCallback(
    async (
      firebaseUser: User,
      intent: 'login' | 'signup',
      providerKey: OAuthProviderKey,
    ): Promise<ProviderAuthResult> => {
      const userRef = doc(db, 'users', firebaseUser.uid)
      const existingSnap = await getDoc(userRef)

      if (intent === 'login') {
        if (!existingSnap.exists()) {
          const email = firebaseUser.email || ''
          // Clean up unconfirmed auth session so user is ported to Create Account cleanly
          await signOut(auth).catch(() => undefined)
          return { status: 'no-account', provider: providerKey, email }
        }
        await setDoc(userRef, { lastLoginAt: serverTimestamp() }, { merge: true }).catch(
          () => undefined,
        )
        return {
          status: 'authenticated',
          isNewProfile: existingSnap.data()?.onboardingCompleted !== true,
        }
      }

      // intent === 'signup'
      if (!existingSnap.exists()) {
        const initial: Omit<UserProfile, 'uid'> = {
          email: (firebaseUser.email || '').toLowerCase(),
          fullName:
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'OpenVenue User',
          photoURL: firebaseUser.photoURL || '',
          onboardingCompleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
        await setDoc(userRef, initial, { merge: true })
        return { status: 'authenticated', isNewProfile: true }
      }

      return {
        status: 'authenticated',
        isNewProfile: existingSnap.data()?.onboardingCompleted !== true,
      }
    },
    [],
  )

  // Handle OAuth redirect fallback result on mount
  useEffect(() => {
    getRedirectResult(auth)
      .then(async (result) => {
        if (!result?.user) return
        const raw = sessionStorage.getItem(REDIRECT_FLOW_KEY)
        sessionStorage.removeItem(REDIRECT_FLOW_KEY)
        const flow = raw
          ? (JSON.parse(raw) as {
              intent: 'login' | 'signup'
              provider: OAuthProviderKey
              redirect: string
            })
          : { intent: 'signup' as const, provider: 'google' as const, redirect: '/participant/dashboard' }

        const outcome = await handleOAuthUser(result.user, flow.intent, flow.provider)
        if (outcome.status === 'no-account') {
          window.location.replace(
            `${import.meta.env.BASE_URL}signup?reason=no-account&provider=${outcome.provider}&redirect=${encodeURIComponent(flow.redirect)}`,
          )
        }
      })
      .catch(() => {
        sessionStorage.removeItem(REDIRECT_FLOW_KEY)
      })
  }, [handleOAuthUser])

  useEffect(() => {
    let generation = 0
    let unsubProfile: (() => void) | null = null
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      const current = ++generation
      if (unsubProfile) {
        unsubProfile()
        unsubProfile = null
      }
      queryClient.clear()
      setProfile(null)
      setIsSuperAdmin(false)
      setLoading(true)
      setUser(firebaseUser)
      if (!firebaseUser) {
        setLoading(false)
        return
      }

      try {
        const tokenResult = await firebaseUser.getIdTokenResult()
        if (current !== generation) return
        setIsSuperAdmin(tokenResult.claims.superAdmin === true)
      } catch {
        if (current !== generation) return
        setIsSuperAdmin(false)
      }

      const userRef = doc(db, 'users', firebaseUser.uid)
      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (current !== generation) return
          if (snap.exists()) {
            setProfile({ ...(snap.data() as Omit<UserProfile, 'uid'>), uid: firebaseUser.uid })
          } else {
            // Do not auto-create account doc here; signup flow creates users/{uid}
            setProfile(null)
          }
          setLoading(false)
        },
        () => {
          if (current !== generation) return
          setProfile(null)
          setLoading(false)
        },
      )
    })

    return () => {
      ++generation
      unsubAuth()
      if (unsubProfile) unsubProfile()
    }
  }, [queryClient])

  const runProviderFlow = useCallback(
    async (
      providerKey: OAuthProviderKey,
      intent: 'login' | 'signup',
      rememberMe = true,
      redirectAfter = '/participant/dashboard',
    ): Promise<ProviderAuthResult> => {
      await configureAuthPersistence(rememberMe)
      const provider = getProviderInstance(providerKey)
      try {
        const result = await signInWithPopup(auth, provider)
        return await handleOAuthUser(result.user, intent, providerKey)
      } catch (err) {
        const code = (err as { code?: string })?.code
        if (
          code === 'auth/popup-blocked' ||
          code === 'auth/operation-not-supported-in-this-environment'
        ) {
          sessionStorage.setItem(
            REDIRECT_FLOW_KEY,
            JSON.stringify({ intent, provider: providerKey, redirect: redirectAfter }),
          )
          await signInWithRedirect(auth, provider)
          return { status: 'redirecting' }
        }
        throw new Error(mapAuthError(err))
      }
    },
    [handleOAuthUser],
  )

  const loginWithProvider = useCallback(
    (provider: OAuthProviderKey, rememberMe = true, redirectAfter = '/participant/dashboard') =>
      runProviderFlow(provider, 'login', rememberMe, redirectAfter),
    [runProviderFlow],
  )

  const createAccountWithProvider = useCallback(
    (provider: OAuthProviderKey, rememberMe = true, redirectAfter = '/participant/dashboard') =>
      runProviderFlow(provider, 'signup', rememberMe, redirectAfter),
    [runProviderFlow],
  )

  const linkAuthProvider = useCallback(async (providerKey: OAuthProviderKey) => {
    if (!auth.currentUser) throw new Error('Sign in required.')
    try {
      await linkWithPopup(auth.currentUser, getProviderInstance(providerKey))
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

  const deleteAccount = useCallback(async () => {
    const current = auth.currentUser
    if (!current) throw new Error('Sign in required.')
    try {
      const hasGithub = current.providerData.some((p) => p.providerId === 'github.com')
      const reauthProvider = hasGithub && !current.providerData.some((p) => p.providerId === 'google.com')
        ? githubProvider
        : googleProvider
      await reauthenticateWithPopup(current, reauthProvider)
      await deleteDoc(doc(db, 'users', current.uid)).catch(() => undefined)
      await deleteUser(current)
      sessionStorage.removeItem(REDIRECT_FLOW_KEY)
      useAppStore.getState().clearAttendanceQueue()
    } catch (err) {
      throw new Error(mapAuthError(err))
    }
  }, [])

  const logout = useCallback(async () => {
    sessionStorage.removeItem(REDIRECT_FLOW_KEY)
    useAppStore.getState().clearAttendanceQueue()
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
        loginWithProvider,
        createAccountWithProvider,
        linkAuthProvider,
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
