import { ApiError } from '../../lib/api.js'

export const MAX_MESSAGE_LENGTH = 2000

export function objectId(value) {
  const raw = value && typeof value === 'object' ? value._id ?? value.id : value
  return typeof raw === 'string' && /^[a-f\d]{24}$/i.test(raw) ? raw.toLowerCase() : ''
}

function requireId(value) {
  const id = objectId(value)
  if (!id) throw new Error('Identifiant de messagerie invalide.')
  return id
}

function textOr(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value : fallback
}

function unwrap(value, key) {
  return value?.[key] ?? value
}

function rowsOf(value, key) {
  const rows = Array.isArray(value) ? value : value?.[key] ?? value?.items
  if (!Array.isArray(rows)) throw new Error('Réponse de messagerie inattendue.')
  return rows
}

export function normalizeChat(value, accountId) {
  const raw = unwrap(value, 'chat')
  const buyer = raw?.buyer ?? raw?.buyerId
  const seller = raw?.seller ?? raw?.sellerId
  const buyerId = objectId(buyer)
  const sellerId = objectId(seller)
  const owner = objectId(accountId)

  if (!owner || (buyerId && sellerId && owner !== buyerId && owner !== sellerId)) {
    throw new ApiError(403, 'Conversation inaccessible.')
  }

  const other = owner === buyerId ? seller : owner === sellerId ? buyer : null
  const peer = raw?.peer ?? raw?.otherUser ?? other
  const record = raw?.record ?? raw?.recordId
  return {
    id: requireId(raw),
    recordId: objectId(record) || objectId(raw?.recordId),
    recordTitle: textOr(raw?.recordTitle, textOr(record?.title, 'Vinyle')),
    recordArtist: textOr(raw?.recordArtist, textOr(record?.artist)),
    peerName: textOr(peer?.username, textOr(raw?.peerName, 'Interlocuteur')),
    lastMessage: typeof raw?.lastMessage?.text === 'string' ? raw.lastMessage.text : '',
    updatedAt: raw?.updatedAt || raw?.lastMessage?.createdAt || raw?.createdAt,
    canSend: raw?.canSend !== false
  }
}

export function normalizeMessage(value, chatId, requireRoom = false) {
  const raw = unwrap(value, 'message')
  const expected = requireId(chatId)
  const room = objectId(raw?.chatId ?? raw?.chat)
  const timestamp = Date.parse(raw?.createdAt)
  const from = objectId(raw?.from ?? raw?.senderId ?? raw?.sender)
  if ((requireRoom && !room) || (room && room !== expected) ||
      !from || !Number.isFinite(timestamp) || typeof raw?.text !== 'string') {
    throw new Error('Message de conversation inattendu.')
  }
  return {
    id: requireId(raw),
    chatId: room || expected,
    from,
    text: raw.text,
    createdAt: new Date(timestamp).toISOString()
  }
}

export function mergeMessages(current, incoming) {
  const byId = new Map(current.map(message => [message.id, message]))
  for (const message of incoming) byId.set(message.id, message)
  return [...byId.values()].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
  )
}

export async function listChats(request, accountId, signal) {
  const { data } = await request('/api/chats', { signal })
  return rowsOf(data, 'chats').map(chat => normalizeChat(chat, accountId))
}

export async function openChat(request, accountId, recordId) {
  const { data } = await request('/api/chats', {
    method: 'POST', body: { recordId: requireId(recordId) }
  })
  return normalizeChat(data, accountId)
}

export async function getChat(request, accountId, chatId, signal) {
  const id = requireId(chatId)
  const { data } = await request('/api/chats/' + id, { signal })
  const chat = normalizeChat(data, accountId)
  if (chat.id !== id) throw new Error('Conversation inattendue.')
  return chat
}

export async function getMessages(request, chatId, signal) {
  const id = requireId(chatId)
  const { data } = await request('/api/chats/' + id + '/messages', { signal })
  return rowsOf(data, 'messages').map(message => normalizeMessage(message, id))
}

export async function sendMessage(request, chatId, text) {
  const id = requireId(chatId)
  const value = typeof text === 'string' ? text.trim() : ''
  if (!value || value.length > MAX_MESSAGE_LENGTH) {
    throw new Error('Le message doit contenir entre 1 et 2 000 caractères.')
  }
  const { data } = await request('/api/chats/' + id + '/messages', {
    method: 'POST', body: { text: value }
  })
  return normalizeMessage(data, id)
}

export function chatError(error, operation = 'chat') {
  if (error?.status === 401) return 'Votre session a expiré. Reconnectez-vous.'
  if (error?.status === 403) return 'Vous ne pouvez pas accéder à cette conversation.'
  if (error?.status === 404) {
    return operation === 'list' || operation === 'create'
      ? 'La messagerie est indisponible ou cette annonce est introuvable. Vérifiez le service de messagerie.'
      : 'Cette conversation est indisponible.'
  }
  if (error?.status === 409) return 'Cette conversation ne peut pas être ouverte ou modifiée.'
  if (error?.status === 429) return 'Trop de requêtes. Réessayez dans quelques instants.'
  return error?.message || 'Une erreur est survenue. Réessayez.'
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short'
})

export function chatDate(value) {
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? dateFormat.format(timestamp) : ''
}
