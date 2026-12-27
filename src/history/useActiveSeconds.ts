import { useCallback, useEffect, useRef } from 'react'

/** 실제로 공부한 시간(초): 화면이 보이고 3분 안에 조작이 있을 때만 세고, 30초마다·화면을 떠날 때 알려 줌 */
export function useActiveSeconds(onFlush: (sec: number) => void): () => void {
  const acc = useRef(0)
  const last = useRef(0)
  const flushRef = useRef(onFlush)
  flushRef.current = onFlush
  const flush = useCallback(() => {
    if (acc.current < 3) return
    const s = acc.current
    acc.current = 0
    flushRef.current(s)
  }, [])
  useEffect(() => {
    last.current = Date.now()
    const bump = () => (last.current = Date.now())
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - last.current < 180000) acc.current += 1
    }, 1000)
    const periodic = setInterval(flush, 30000)
    const onVis = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', flush)
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump))
      clearInterval(tick)
      clearInterval(periodic)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])
  return flush
}
