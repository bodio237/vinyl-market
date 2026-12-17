import { authApi } from './services/auth.api'
import { apiRequest, ApiError } from '../../lib/api'

const KEY = 'vinylmarket.session'

function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY))
    return value?.user && value?.token && value?.refreshToken
      ? value : null
  } catch {
    return null
  }
}

const initial = readSession()
let state = { session: initial, ready: !initial }
let generation = 0
let flight = null
const listeners = new Set()

function publish(session, ready = true) {
  state = { session, ready }
  try {
    if (session) {
      sessionStorage.setItem(KEY, JSON.stringify(session))
    } else {
      sessionStorage.removeItem(KEY)
    }
  } catch {
    // The session remains available in memory.
  }
  listeners.forEach(listener => listener())
}

export function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getSnapshot() {
  return state
}

export async function authenticate(kind, credentials) {
  const attempt = ++generation
  const session = await authApi[kind](credentials)

  if (attempt !== generation) {
    await authApi.logout(session.refreshToken).catch(() => {})
    throw new Error('Connexion interrompue.')
  }

  publish(session)
  return session.user
}

export function refreshSession() {
  const current = state.session
  const attempt = generation

  if (!current) {
    return Promise.reject(new ApiError(401, 'Connexion requise'))
  }

  if (flight?.generation === attempt) {
    return flight.promise
  }

  const operation = { generation: attempt }

  operation.promise = authApi.refresh(current.refreshToken)
    .then(session => {
      if (attempt !== generation) {
        authApi.logout(session.refreshToken).catch(() => {})
        throw new Error('Session interrompue.')
      }
      publish(session)
      return session.token
    })
    .catch(error => {
      if (attempt === generation && error.status === 401) {
        generation++
        publish(null)
      }
      throw error
    })
    .finally(() => {
      if (flight === operation) flight = null
    })

  flight = operation
  return operation.promise
}

export async function restoreSession() {
  if (state.ready) return

  const attempt = generation

  try {
    await refreshSession()
  } catch {
    if (attempt === generation) {
      generation++
      publish(null)
    }
  }
}

export async function logout() {
  const current = state.session
  generation++
  publish(null)

  if (current?.refreshToken) {
    await authApi.logout(current.refreshToken)
  }
}

export function expiresAt(token) {
  try {
    const payload = token.split('.')[1]
      .replace(/-/g, '+').replace(/_/g, '/')

    return JSON.parse(atob(payload)).exp * 1000
  } catch {
    return 0
  }
}

export async function authenticatedRequest(url, options = {}) {
  const attempt = generation
  let token = state.session?.token

  if (!token) {
    throw new ApiError(401, 'Connexion requise')
  }

  if (expiresAt(token) - Date.now() < 30000) {
    token = await refreshSession()
  }

  try {
    return await apiRequest(url, { ...options, token })
  } catch (error) {
    const method = (options.method || 'GET').toUpperCase()

    if (
      error.status !== 401 ||
      attempt !== generation ||
      options.signal?.aborted
    ) throw error

    const renewed = state.session?.token !== token
      ? state.session?.token
      : await refreshSession()

    if (!renewed || attempt !== generation) throw error

    if (!['GET', 'HEAD'].includes(method)) {
      throw new ApiError(
        401, 'Session renouvelée. Veuillez réessayer votre action.'
      )
    }

    return apiRequest(url, { ...options, token: renewed })
  }
}

export function updateUser(user) {
  const current = state.session

  if (current && current.user._id === user._id) {
    publish({ ...current, user })
  }
}
