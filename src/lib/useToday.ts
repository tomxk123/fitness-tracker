import { useEffect, useState } from 'react'
import { todayKST } from './date'

/** 한국 날짜 — 화면을 켜 둔 채 자정이 지나거나 앱으로 돌아오면 자동으로 바뀜 */
export function useToday(): string {
  const [d, setD] = useState(todayKST())
  useEffect(() => {
    const f = () => setD(todayKST())
    const t = setInterval(f, 20000)
    document.addEventListener('visibilitychange', f)
    window.addEventListener('focus', f)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', f)
      window.removeEventListener('focus', f)
    }
  }, [])
  return d
}
