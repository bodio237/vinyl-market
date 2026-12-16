export class ApiError extends Error {
  constructor(status, message, data) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

// Pass the access token explicitly. Account/session management is owned by Part B.
export async function apiRequest(url, { method = 'GET', body, token, signal, headers: extraHeaders } = {}) {
  if (typeof url !== 'string' || !/^\/(?:api(?:\/|$)|health$)/.test(url)) throw new TypeError('Expected a local API path')
  const headers = new Headers(extraHeaders)
  if (token) headers.set('Authorization', 'Bearer ' + token)
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !multipart) headers.set('Content-Type', 'application/json')
  const response = await fetch(url, { method, headers, signal, body: body === undefined ? undefined : multipart ? body : JSON.stringify(body) })
  const type = response.headers.get('content-type') || ''
  const data = response.status === 204 ? null : type.includes('application/json') ? await response.json() : await response.text()
  if (!response.ok) throw new ApiError(response.status, data?.error || 'Erreur HTTP ' + response.status, data)
  return { data, headers: response.headers, status: response.status }
}
