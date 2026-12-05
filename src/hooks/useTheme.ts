import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

/** 다크/라이트 모드 — UI 설정만 localStorage 에 저장 (운동 기록은 저장하지 않음) */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  )
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* 무시 */
    }
  }, [theme])
  return { theme, toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }
}
