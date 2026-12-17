import { useEffect, useSyncExternalStore } from 'react'
import { AuthContext } from './AuthContext'

import {
  subscribe,
  getSnapshot,
  authenticate,
  refreshSession,
  restoreSession,
  authenticatedRequest,
  expiresAt,
  logout,
  updateUser
} from './auth.session'

export function AuthProvider({ children }) {
  const { session, ready } = useSyncExternalStore(
    subscribe, getSnapshot
  )

  useEffect(() => {
    restoreSession()
  }, [])

  useEffect(() => {
    if (!session || !ready) return

    const delay = Math.max(
      1000,
      expiresAt(session.token) - Date.now() - 30000
    )

    const timer = setTimeout(() => {
      refreshSession().catch(() => {})
    }, Math.min(delay, 2147483647))

    return () => clearTimeout(timer)
  }, [session, ready])

  const value = {
    user: session?.user ?? null,
    token: session?.token ?? null,
    isAuthenticated: Boolean(session),
    isAdmin: session?.user?.role === 'admin',
    loading: !ready,
    login: credentials => authenticate('login', credentials),
    register: credentials => authenticate('register', credentials),
    logout,
    refresh: refreshSession,
    updateUser,
    request: authenticatedRequest
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
