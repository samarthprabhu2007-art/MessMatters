import { create } from 'zustand'
import { persist } from 'zustand/middleware'
export const useUI = create(
  persist<{
    theme: 'light' | 'dark'
    read: string[]
    setTheme: (theme: 'light' | 'dark') => void
    markRead: (id: string) => void
  }>(
    (set) => ({
      theme: 'light',
      read: [],
      setTheme: (theme) => set({ theme }),
      markRead: (id) => set((s) => ({ read: s.read.includes(id) ? s.read : [...s.read, id] })),
    }),
    { name: 'mess-ui-v1' },
  ),
)
export const useNotice = create<{
  message: string
  show: (message: string) => void
  clear: () => void
}>((set) => ({
  message: '',
  show: (message) => set({ message }),
  clear: () => set({ message: '' }),
}))
