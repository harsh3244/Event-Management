import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type WorkspaceMode = 'participant' | 'organizer' | 'admin'
export type ThemeMode = 'light' | 'dark'

export interface OfflineAttendanceItem {
  id: string
  eventId: string
  qrToken: string
  action: 'checkin' | 'checkout'
  staffUid: string
  queuedAt: string
}

interface AppState {
  theme: ThemeMode
  workspace: WorkspaceMode
  isOnline: boolean
  pendingAttendance: OfflineAttendanceItem[]
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  setWorkspace: (workspace: WorkspaceMode) => void
  setOnline: (online: boolean) => void
  queueAttendance: (item: OfflineAttendanceItem) => void
  removeQueuedAttendance: (id: string) => void
  clearAttendanceQueue: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'light',
      workspace: 'participant',
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
      pendingAttendance: [],
      setTheme: (theme) => {
        document.documentElement.classList.toggle('dark', theme === 'dark')
        set({ theme })
      },
      toggleTheme: () =>
        set((state) => {
          const next: ThemeMode = state.theme === 'dark' ? 'light' : 'dark'
          document.documentElement.classList.toggle('dark', next === 'dark')
          return { theme: next }
        }),
      setWorkspace: (workspace) => set({ workspace }),
      setOnline: (isOnline) => set({ isOnline }),
      queueAttendance: (item) =>
        set((state) => ({
          pendingAttendance: [
            ...state.pendingAttendance.filter(
              (existing) => !(existing.eventId === item.eventId && existing.qrToken === item.qrToken),
            ),
            item,
          ],
        })),
      removeQueuedAttendance: (id) =>
        set((state) => ({
          pendingAttendance: state.pendingAttendance.filter((i) => i.id !== id),
        })),
      clearAttendanceQueue: () => set({ pendingAttendance: [] }),
    }),
    {
      name: 'openvenue-ui-state',
      partialize: (state) => ({
        theme: state.theme,
        workspace: state.workspace,
        pendingAttendance: state.pendingAttendance,
      }),
    },
  ),
)
