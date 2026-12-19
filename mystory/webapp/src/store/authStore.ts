import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User } from '@/lib/api'

interface AuthState {
  token: string | null
  user: User | null
  isLoggedIn: boolean
  login: (token: string, user: User) => void
  logout: () => void
  setUser: (user: User) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      isLoggedIn: false,
      login: (token, user) => {
        localStorage.setItem('token', token)
        set({ token, user, isLoggedIn: true })
      },
      logout: () => {
        localStorage.removeItem('token')
        set({ token: null, user: null, isLoggedIn: false })
      },
      setUser: (user) => set({ user }),
    }),
    {
      name: 'mystory-auth',
      partialize: (s) => ({ token: s.token, user: s.user, isLoggedIn: s.isLoggedIn }),
    }
  )
)
