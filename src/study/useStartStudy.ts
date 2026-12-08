import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { todayKST } from '../lib/date'
import { MODE_INFO, buildPlan, newSessionState } from './engine'
import { studyApi, useStudy } from './useStudy'
import type { SessionState, StudyMode, StudySessionRow } from './types'

/** 진행 중(미완료)인 최근 세션 — 이어하기용 */
export function useActiveSession(): StudySessionRow | null {
  const { sessions } = useStudy()
  const s = sessions.find((x) => x.status === 'active')
  if (!s) return null
  const st = s.state as SessionState
  if (!st || st.v !== 1 || st.finished) return null
  return s
}

export function useStartStudy() {
  const st = useStudy()
  const nav = useNavigate()
  const active = useActiveSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function start(mode: StudyMode, retrySkill?: string) {
    setBusy(true)
    setErr(null)
    try {
      const today = todayKST()
      // 이전에 열어 둔 세션은 정리 (푼 문제가 있으면 완료, 없으면 중단)
      if (active) {
        const row = { ...active, status: (active.answered > 0 ? 'completed' : 'abandoned') as StudySessionRow['status'], ended_at: new Date().toISOString() }
        st.setLocalSession(row)
        await studyApi.updateSession(active.id, { status: row.status, ended_at: row.ended_at })
      }
      const minutes = mode === 'daily' ? st.profile.daily_goal_minutes : MODE_INFO[mode].minutes
      const blocks = buildPlan(mode, minutes, st.progress, today, retrySkill)
      if (!blocks.length) throw new Error('지금 추천할 학습이 없습니다.')
      const state = newSessionState(blocks, st.progress)
      const row = await studyApi.createSession({
        study_date: today,
        mode,
        planned_minutes: minutes,
        active_seconds: 0,
        status: 'active',
        state,
        answered: 0,
        correct: 0,
      })
      st.setLocalSession(row)
      nav(`/study/session/${row.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return { start, busy, err, active, resume: () => active && nav(`/study/session/${active.id}`) }
}
