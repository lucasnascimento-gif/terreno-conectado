import { useEffect, useRef } from 'react'

import db, { type RealtimeEvent } from '@/lib/db'

/**
 * Assina as mudanças de uma tabela (Supabase Realtime).
 * A tabela precisa estar na publicação "supabase_realtime" (ver migrations).
 */
export function useRealtime<TRecord = Record<string, unknown>>(
  collectionName: string,
  callback: (data: RealtimeEvent<TRecord>) => void,
  enabled: boolean = true,
) {
  const callbackRef = useRef(callback)
  callbackRef.current = callback

  useEffect(() => {
    if (!enabled) return

    let unsubscribeFn: (() => Promise<void>) | undefined
    let cancelled = false

    db.collection<TRecord>(collectionName)
      .subscribe('*', (e) => {
        callbackRef.current(e)
      })
      .then((fn) => {
        if (cancelled) {
          fn().catch(() => {})
        } else {
          unsubscribeFn = fn
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
      if (unsubscribeFn) {
        unsubscribeFn().catch(() => {})
      }
    }
  }, [collectionName, enabled])
}

export default useRealtime
