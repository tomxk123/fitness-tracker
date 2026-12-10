import { Outlet } from 'react-router-dom'
import { AiProvider } from './useAi'

// AI 공부 탭에서만 ai_* 데이터를 불러옴 (운동·지텔프 화면에는 영향 없음)
export default function AiRoot() {
  return (
    <AiProvider>
      <Outlet />
    </AiProvider>
  )
}
