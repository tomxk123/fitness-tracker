import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// 새 버전이 배포되면 열어 둔 화면이 찾는 옛 파일이 사라짐 → 한 번만 새로 고쳐 새 버전으로 (연결이 끊긴 경우는 제외)
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem('reload-at') ?? 0) < 20000) return
    sessionStorage.setItem('reload-at', String(Date.now()))
  } catch {
    return
  }
  e.preventDefault()
  window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
