import { useEffect, useMemo, useRef } from 'react'

/*
typing saves after a short pause and an immediate save drops the pending one
leaving the problem flushes the pending draft so the last edit is kept
*/
export function useDraftSave(onStateChange, delay = 150) {
  const saveRef = useRef(onStateChange)
  const pendingRef = useRef(null)
  saveRef.current = onStateChange

  const draft = useMemo(() => {
    const drop = () => {
      clearTimeout(pendingRef.current?.timer)
      pendingRef.current = null
    }
    const now = (state) => {
      drop()
      saveRef.current?.(state)
    }
    const flush = () => {
      if (pendingRef.current) now(pendingRef.current.state)
    }
    const later = (state) => {
      drop()
      pendingRef.current = { state, timer: setTimeout(flush, delay) }
    }
    return { now, later, flush }
  }, [delay])

  useEffect(() => draft.flush, [draft])
  return draft
}
