import { Link } from 'react-router-dom'
import { GraduationCap, Play, ChevronRight } from 'lucide-react'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { buildPlan, describePlan } from './engine'
import { todayKST } from '../lib/date'
import { gtelpDates } from '../subjects/studyDays'
import { StudiedToday } from '../subjects/StudyCheck'
import type { SessionState } from './types'

/** 메인 대시보드 상단: 버튼 한 번으로 오늘의 공부 시작 */
export default function StudyQuickCard() {
  const st = useStudy()
  const { start, busy, active, resume } = useStartStudy()
  if (!st.ready || st.loading) return null
  const today = todayKST()
  const plan = describePlan(buildPlan('daily', st.profile.daily_goal_minutes, st.model, st.progress, today))
  const studied = gtelpDates(st.sessions, st.attempts, st.mockAttempts).has(today)
  const as = active?.state as SessionState | undefined
  return (
    <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <GraduationCap className="mt-0.5 shrink-0 text-blue-600" size={22} />
        <div className="min-w-0">
          <div className="text-sm font-semibold">
            오늘의 공부 <span className="font-normal">· <StudiedToday done={studied} /></span>
          </div>
          <div className="truncate text-xs text-zinc-500">{plan.join(' · ')}</div>
        </div>
      </div>
      <div className="flex gap-2">
        <Link to="/study" className="btn-ghost px-2 text-xs">
          학습 현황 <ChevronRight size={14} />
        </Link>
        {active ? (
          <button className="btn-primary flex-1 sm:flex-none" onClick={resume}>
            <Play size={16} /> 이어서 하기 ({as?.doneSteps}/{as?.totalSteps})
          </button>
        ) : (
          <button className="btn-primary flex-1 sm:flex-none" disabled={busy} onClick={() => start('daily')}>
            <Play size={16} /> 공부 시작
          </button>
        )}
      </div>
    </section>
  )
}
