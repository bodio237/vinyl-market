import { useCallback } from 'react'
import { useAuth } from '../account/AuthContext'
import { getSnapshot } from '../account/auth.session'
import { ApiError } from '../../lib/api'

function userId(user) {
  return user?._id || user?.id || null
}

// Single session owned by Part B. Guard multi-step operations against account changes.
export function useMarketplaceAuth() {
  const auth = useAuth()
  const accountId = auth.loading ? null : userId(auth.user)
  const sharedRequest = auth.request
  const request = useCallback(async (url, options = {}) => {
    const check = () => {
      const current = getSnapshot()
      if (!accountId || !current.ready || userId(current.session?.user) !== accountId) {
        throw new ApiError(401, 'Session modifiée. Reconnectez-vous si nécessaire.')
      }
      options.signal?.throwIfAborted()
    }
    check()
    const response = await sharedRequest(url, options)
    check()
    return response
  }, [accountId, sharedRequest])
  return { ...auth, accountId, token: accountId ? auth.token : null, request }
}
