import { useState } from 'react'

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  const copy = async (key: string, text: string): Promise<boolean> => {
    let ok = false
    try {
      await navigator.clipboard.writeText(text)
      ok = true
    } catch {
      // 권한이 없는 브라우저: 임시 입력 칸으로 복사
      const el = document.createElement('textarea')
      el.value = text
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      ok = document.execCommand('copy')
      el.remove()
    }
    if (ok) {
      setCopied(key)
      setTimeout(() => setCopied(null), 2500)
    }
    return ok
  }
  return { copied, copy }
}
