// 공부 체크 — 공부한 시간 대신 '그날 공부했는지'만 (지텔프 · 한국사 · AI)
import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { addDays, todayKST, weekdayKo } from '../lib/date'
import { useStudy } from '../study/useStudy'
import { Card, cx } from '../components/ui'
import { SUBJECT_META, type SubjectKey } from './prefs'
import { aiDates, gtelpDates, khDates, recentWeeksGrid, streakOf } from './studyDays'

const WEEKS = 4
const DOW = ['월', '화', '수', '목', '금', '토', '일']

/** 날짜 → 그날 공부한 과목들 (규칙은 studyDays.ts 한 곳) */
export function useStudyDays(): { days: Map<string, Set<SubjectKey>>; loaded: boolean; today: string } {
  const st = useStudy()
  const today = todayKST()
  const since = addDays(today, -WEEKS * 7 - 7)
  const [other, setOther] = useState<{ kh: Set<string>; ai: Set<string>; loaded: boolean }>({ kh: new Set(), ai: new Set(), loaded: false })
  useEffect(() => {
    let alive = true
    const load = () =>
      Promise.all([
        supabase.from('kh_attempts').select('study_date').gte('study_date', since),
        supabase.from('kh_sessions').select('study_date,seconds,status').gte('study_date', since),
        supabase.from('ai_study_logs').select('study_date,seconds').gte('study_date', since),
        supabase.from('ai_attempts').select('study_date').gte('study_date', since),
      ]).then(([ka, ks, al, aa]) => {
        if (!alive) return
        const rows = <T,>(r: { error: unknown; data: unknown }) => (r.error ? [] : (r.data as T[]))
        setOther({
          kh: khDates(rows<{ study_date: string }>(ka), rows<{ study_date: string; seconds: number; status: string }>(ks)),
          ai: aiDates(rows<{ study_date: string; seconds: number }>(al), rows<{ study_date: string }>(aa)),
          loaded: true,
        })
      })
    load()
    const onVis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [since])
  const days = useMemo(() => {
    const m = new Map<string, Set<SubjectKey>>()
    const add = (d: string, k: SubjectKey) => {
      if (!m.has(d)) m.set(d, new Set())
      m.get(d)!.add(k)
    }
    for (const d of gtelpDates(st.sessions, st.attempts, st.mockAttempts ?? [])) add(d, 'gtelp')
    for (const d of other.kh) add(d, 'korean_history')
    for (const d of other.ai) add(d, 'ai')
    return m
  }, [st.sessions, st.attempts, st.mockAttempts, other])
  return { days, loaded: other.loaded, today }
}

/** 오늘 공부했는지 한 줄 */
export function StudiedToday({ done, className }: { done: boolean; className?: string }) {
  return done ? (
    <span className={cx('inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400', className)}>
      <Check size={14} strokeWidth={3} /> 오늘 공부했어요
    </span>
  ) : (
    <span className={cx('text-zinc-500', className)}>오늘은 아직이에요</span>
  )
}

/** 최근 4주 달력 (월요일 시작) — 공부한 날에 체크, 과목은 색 점 */
export function StudyCheckCard() {
  const { days, today } = useStudyDays()
  const cells = recentWeeksGrid(today, WEEKS)
  const start = cells[0]
  const streak = streakOf(new Set(days.keys()), today)
  const count = cells.filter((d) => d <= today && days.has(d)).length
  return (
    <Card title="공부 체크 (최근 4주)" sub={`${count}일 공부 · 연속 ${streak}일${days.has(today) ? ' · 오늘 완료' : ''}`}>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DOW.map((d) => (
          <div key={d} className="pb-1 text-[11px] text-zinc-500">{d}</div>
        ))}
        {cells.map((d) => {
          const s = days.get(d)
          const future = d > today
          const first = d.endsWith('-01') || d === start
          return (
            <div
              key={d}
              data-date={d}
              title={`${d} (${weekdayKo(d)})${s ? ` · ${[...s].map((k) => SUBJECT_META[k].short).join(', ')}` : ''}`}
              className={cx(
                'flex aspect-square flex-col items-center justify-center rounded-lg text-[11px]',
                future ? 'text-zinc-300 dark:text-zinc-700' : s ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-zinc-50 text-zinc-400 dark:bg-zinc-800/40',
                d === today && 'ring-2 ring-blue-500',
              )}
            >
              <span className={cx('leading-none', s && 'text-zinc-600 dark:text-zinc-300')}>{first ? `${Number(d.slice(5, 7))}/${Number(d.slice(8))}` : Number(d.slice(8))}</span>
              {s ? <Check size={16} strokeWidth={3} className="text-emerald-600" /> : <span className="h-4" />}
              <span className="flex h-1.5 gap-0.5">
                {s && [...s].map((k) => <span key={k} className="h-1.5 w-1.5 rounded-full" style={{ background: SUBJECT_META[k].color }} />)}
              </span>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-zinc-500">
        {(Object.keys(SUBJECT_META) as SubjectKey[]).map((k) => (
          <span key={k} className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ background: SUBJECT_META[k].color }} />
            {SUBJECT_META[k].short}
          </span>
        ))}
      </div>
    </Card>
  )
}
