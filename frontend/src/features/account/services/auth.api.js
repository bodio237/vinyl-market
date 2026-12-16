import { apiRequest } from '../../../lib/api'

export const authApi = {
  async register(body) {
    return (await apiRequest('/api/auth/register', {
      method: 'POST', body
    })).data
  },

  async login(body) {
    return (await apiRequest('/api/auth/login', {
      method: 'POST', body
    })).data
  },

  async me(token) {
    return (await apiRequest('/api/auth/me', { token })).data
  },

  async refresh(refreshToken) {
    return (await apiRequest('/api/auth/refresh', {
      method: 'POST',
      body: { refreshToken }
    })).data
  },

  async logout(refreshToken) {
    return apiRequest('/api/auth/logout', {
      method: 'POST',
      body: { refreshToken }
    })
  }
}
