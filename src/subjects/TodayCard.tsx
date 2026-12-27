// 홈 화면 맨 위: 오늘 한국사에서 할 일과 시작 버튼 (가벼운 조회만 — 문제 전체를 불러오지 않음)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Play } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { diffDays, weekdayKo } from '../lib/date'
import { useToday } from '../lib/useToday'
import { EXAM_GOAL, UNIT_DEFS } from '../history/curriculum'

interface Glance {
  day: string
  exam: string | null
  minutes: number
  due: number
  done: number
  next: string | null
  open: boolean
  finished: boolean
}

export default function TodayCard() {
  const today = useToday()
  const [g, setG] = useState<Glance | null | 'none'>(null)
  useEffect(() => {
    let alive = true
    const load = async () => {
      const [st, pr, up, ss] = await Promise.all([
        supabase.from('kh_settings').select('*').limit(1),
        supabase.from('kh_progress').select('concept_key').gt('box', 0).lte('next_review_on', today),
        supabase.from('kh_unit_progress').select('unit_key,stage'),
        supabase.from('kh_sessions').select('status').eq('study_date', today),
      ])
      if (!alive) return
      if (st.error) return setG('none')
      const s = (st.data ?? [])[0] as { exam_date: string | null; daily_minutes: number; weekend_minutes?: number | null } | undefined
      const stage = new Map(((up.data ?? []) as { unit_key: string; stage: number }[]).map((x) => [x.unit_key, x.stage]))
      const rows = (ss.data ?? []) as { status: string }[]
      const weekend = ['토', '일'].includes(weekdayKo(today))
      setG({
        day: today,
        exam: s?.exam_date ?? EXAM_GOAL.exam_date,
        minutes: (s?.exam_date ?? EXAM_GOAL.exam_date) === today ? 15 : weekend ? (s?.weekend_minutes ?? 120) : (s?.daily_minutes ?? 60),
        due: (pr.data ?? []).length,
        done: UNIT_DEFS.filter((u) => (stage.get(u.unit_key) ?? 0) >= 4).length,
        next: UNIT_DEFS.find((u) => (stage.get(u.unit_key) ?? 0) < 4)?.title ?? null,
        open: rows.some((r) => r.status === 'in_progress'),
        finished: rows.some((r) => r.status === 'done'),
      })
    }
    load()
    const vis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', vis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', vis)
    }
  }, [today])
  if (g === 'none') return null
  const left = g?.exam ? diffDays(g.exam, today) : null
  if (left != null && left < 0) return null
  return (
    <section className="st-hero flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5" style={{ background: 'var(--st-navy)', color: 'var(--st-on)', minHeight: 132 }}>
      {g && (
        <>
          <Link to="/study" className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <b className="text-[24px] font-extrabold leading-none tracking-tight">{left === 0 ? '오늘 시험' : `D-${left}`}</b>
              <span className="text-[15px]" style={{ color: 'var(--st-on2)' }}>
                한국사 심화
              </span>
            </span>
            <span className="mt-1.5 block text-[15px] leading-relaxed" style={{ color: 'var(--st-on2)' }}>
              {g.finished && !g.open ? (
                <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--st-go)' }}>
                  <Check size={17} strokeWidth={3} /> 오늘 학습을 마쳤어요
                </span>
              ) : (
                <>
                  복습 {g.due}개 개념{g.next ? `, 다음 학습 ${g.next}` : ''}
                </>
              )}
              <span className="block">
                {g.done}/{UNIT_DEFS.length}단원 완료
              </span>
            </span>
          </Link>
          <Link to={g.finished && !g.open ? '/study' : g.open ? '/history/today' : `/history/today?start=1&m=${g.minutes}`} className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl px-6 text-[18px] font-extrabold sm:min-w-[220px]" style={{ background: 'var(--st-go)', color: 'var(--st-ongo)' }}>
            {!(g.finished && !g.open) && <Play size={20} fill="currentColor" />}
            {g.open ? '이어서 학습하기' : g.finished ? '공부 화면 보기' : left === 0 ? '핵심 요약 보기' : '오늘의 학습 시작'}
          </Link>
        </>
      )}
    </section>
  )
}
