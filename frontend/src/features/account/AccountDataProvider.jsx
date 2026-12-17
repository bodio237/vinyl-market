import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'
import { AccountDataContext } from './account.data'
import { useAccountCollection } from './useAccountCollection'

import {
  loadFavorites,
  loadNotifications,
  recordId,
  isRead
} from './services/account.api'

export default function AccountDataProvider({ children }) {
  const { user, token, loading, request } = useAuth()
  const owner = loading ? null : user?._id

  const favorites = useAccountCollection(
    '/api/wishlist', owner, request, loadFavorites
  )

  const notifications = useAccountCollection(
    '/api/notifications', owner, request, loadNotifications
  )

  const reloadNotifications = notifications.reload
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    if (!owner || !token) return

    const socket = io({
      path: '/socket.io',
      auth: { token },
      autoConnect: false
    })

    socket.on('connect', () => setConnected(true))
    socket.on('disconnect', () => setConnected(false))
    socket.on('connect_error', () => setConnected(false))

    socket.on('session:ready', reloadNotifications)
    socket.on('notification:new', reloadNotifications)

    socket.connect()

    return () => {
      socket.removeAllListeners()
      socket.disconnect()
      setConnected(false)
    }
  }, [owner, token, reloadNotifications])

  async function toggleFavorite(id) {
    const exists = favorites.rows.some(record => recordId(record) === id)

    await request('/api/wishlist/' + encodeURIComponent(id), {
      method: exists ? 'DELETE' : 'POST'
    })

    await favorites.reload()
  }

  async function markAsRead(id) {
    await request('/api/notifications/' + encodeURIComponent(id) + '/read', {
      method: 'PATCH'
    })

    await notifications.reload()
  }

  async function markAllAsRead() {
    await request('/api/notifications/read-all', {
      method: 'PATCH'
    })

    await notifications.reload()
  }

  const value = {
    favorites,
    notifications,
    connected: Boolean(owner) && connected,
    unreadCount: notifications.rows.filter(item => !isRead(item)).length,
    toggleFavorite,
    markAsRead,
    markAllAsRead
  }

  return (
    <AccountDataContext.Provider value={value}>
      {children}
    </AccountDataContext.Provider>
  )
}
