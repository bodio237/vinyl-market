import { useState, useEffect, useCallback, useRef } from 'react'
import { accountError } from './services/account.api'

export function useAccountCollection(path, owner, request, parse) {
  const [state, setState] = useState({
    owner: null,
    rows: [],
    loading: true,
    error: ''
  })

  const sequence = useRef(0)
  const pending = useRef(null)

  const cancelPending = useCallback(() => {
    sequence.current++
    pending.current?.abort()
    pending.current = null
  }, [])

  const reload = useCallback(async () => {
    if (!owner) return

    cancelPending()

    const version = sequence.current
    const controller = new AbortController()

    pending.current = controller

    setState(old => ({
      owner,
      rows: old.owner === owner ? old.rows : [],
      loading: true,
      error: ''
    }))

    try {
      const { data } = await request(path, {
        signal: controller.signal
      })

      const rows = await parse(
        data, request, controller.signal
      )

      if (
        version === sequence.current &&
        !controller.signal.aborted
      ) {
        setState({
          owner,
          rows,
          loading: false,
          error: ''
        })
      }
    } catch (error) {
      if (
        version === sequence.current &&
        !controller.signal.aborted
      ) {
        setState(old => ({
          ...old,
          loading: false,
          error: accountError(error)
        }))
      }
    }
  }, [path, owner, request, parse, cancelPending])

  useEffect(() => {
    let cancelled = false

    queueMicrotask(() => {
      if (!cancelled) reload()
    })

    return () => {
      cancelled = true
      cancelPending()
    }
  }, [reload, cancelPending])

  const current = state.owner === owner

  return {
    rows: current ? state.rows : [],
    loading: Boolean(owner) && (!current || state.loading),
    error: current ? state.error : '',
    reload
  }
}
