// 공부 체크 — 공부한 시간 대신 '그날 공부했는지'만 (지텔프 · 한국사 · AI)
import { useEffect, useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { addDays, todayKST } from '../lib/date'
import { useStudy } from '../study/useStudy'
import { activeDates, streakDays } from '../study/stats'
import { Card, cx } from '../components/ui'
import { SUBJECT_META, type SubjectKey } from './prefs'

const WEEKS = 4
const DOW = ['월', '화', '수', '목', '금', '토', '일']

/** 날짜 → 그날 공부한 과목들 */
export function useStudyDays(): { days: Map<string, Set<SubjectKey>>; loaded: boolean } {
  const st = useStudy()
  const today = todayKST()
  const since = addDays(today, -WEEKS * 7 - 7)
  const [other, setOther] = useState<{ kh: string[]; ai: string[]; loaded: boolean }>({ kh: [], ai: [], loaded: false })
  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('kh_attempts').select('study_date').gte('study_date', since),
      supabase.from('kh_sessions').select('study_date,seconds,status').gte('study_date', since),
      supabase.from('ai_study_logs').select('study_date,seconds').gte('study_date', since),
    ]).then(([ka, ks, al]) => {
      if (!alive) return
      const kh = [
        ...((ka.error ? [] : ka.data) as { study_date: string }[]).map((r) => r.study_date),
        ...((ks.error ? [] : ks.data) as { study_date: string; seconds: number; status: string }[]).filter((r) => r.status === 'done' || r.seconds >= 60).map((r) => r.study_date),
      ]
      const ai = ((al.error ? [] : al.data) as { study_date: string; seconds: number }[]).filter((r) => r.seconds >= 60).map((r) => r.study_date)
      setOther({ kh, ai, loaded: true })
    })
    return () => {
      alive = false
    }
  }, [since])
  const days = useMemo(() => {
    const m = new Map<string, Set<SubjectKey>>()
    const add = (d: string, k: SubjectKey) => {
      if (!m.has(d)) m.set(d, new Set())
      m.get(d)!.add(k)
    }
    for (const d of activeDates(st.sessions, st.attempts)) add(d, 'gtelp')
    for (const a of st.mockAttempts ?? []) if (a.study_date) add(a.study_date, 'gtelp')
    for (const d of other.kh) add(d, 'korean_history')
    for (const d of other.ai) add(d, 'ai')
    return m
  }, [st.sessions, st.attempts, st.mockAttempts, other])
  return { days, loaded: other.loaded }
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

/** 최근 4주 달력 — 공부한 날에 체크, 과목은 색 점 */
export function StudyCheckCard() {
  const { days } = useStudyDays()
  const today = todayKST()
  // 이번 주 일요일까지, 4주
  const dow = (new Date(`${today}T00:00:00+09:00`).getUTCDay() + 6) % 7 // 월=0
  const end = addDays(today, 6 - dow)
  const start = addDays(end, -WEEKS * 7 + 1)
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i))
  const dates = new Set([...days.keys()])
  const streak = streakDays(dates, today)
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
              title={s ? `${d} · ${[...s].map((k) => SUBJECT_META[k].short).join(', ')}` : d}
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
