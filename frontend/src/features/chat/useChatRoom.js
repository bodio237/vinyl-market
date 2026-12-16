import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'
import { normalizeMessage } from './chat.api'

/** Dedicated socket exists only while a conversation is open. */
export function useChatRoom({ accountId, token, chatId, onMessage, onSync }) {
  const [state, setState] = useState(null)

  useEffect(() => {
    if (!accountId || !token || !chatId) return
    let active = true
    let connection = 0
    let received = false
    const socket = io({ path: '/socket.io', auth: { token }, autoConnect: false })
    const update = status => {
      if (active) setState({ accountId, token, chatId, status })
    }

    socket.on('connect', () => {
      const current = ++connection
      received = false
      update('joining')
      // Re-read persisted history on every connection to recover missed events.
      onSync()
      socket.timeout(7000).emit('join_room', chatId, (error, ack) => {
        if (!active || current !== connection || !socket.connected) return
        if (received || (!error && (ack === true || ack?.ok === true))) update('live')
        else update('unconfirmed')
        onSync()
      })
    })
    socket.on('new_message', payload => {
      if (!active) return
      try {
        const message = normalizeMessage(payload, chatId, true)
        received = true
        update('live')
        onMessage(message)
      } catch {
        // Ignore invalid or unrelated room events.
      }
    })
    socket.on('disconnect', () => {
      connection += 1
      update('offline')
    })
    socket.on('connect_error', () => update('offline'))
    socket.connect()

    return () => {
      active = false
      if (socket.connected) socket.emit('leave_room', chatId)
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [accountId, token, chatId, onMessage, onSync])

  if (!chatId || !token) return 'offline'
  return state?.accountId === accountId && state.token === token && state.chatId === chatId
    ? state.status : 'joining'
}
