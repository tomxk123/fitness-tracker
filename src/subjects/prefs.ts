// 과목별 우선순위 · 하루 목표 시간 · 일일 계획 자동 포함 (study_subject_prefs)
// 테이블이 아직 없으면 기본값(지텔프 1순위 · 한국사 2순위 15분 · AI 수동)을 써요.
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type SubjectKey = 'gtelp' | 'korean_history' | 'ai'
export interface SubjectPref {
  subject_key: SubjectKey
  priority: number
  daily_minutes: number
  auto_plan: boolean
}

export const SUBJECT_META: Record<SubjectKey, { label: string; short: string; home: string; start: string; color: string }> = {
  gtelp: { label: '영어 (G-TELP)', short: '지텔프', home: '/study', start: '/study/today?auto=1', color: '#2563eb' },
  korean_history: { label: '한국사능력검정', short: '한국사', home: '/history', start: '/history/today', color: '#a16207' },
  ai: { label: 'AI 개발 공부', short: 'AI', home: '/ai', start: '/ai', color: '#7c3aed' },
}

export const DEFAULT_PREFS: SubjectPref[] = [
  { subject_key: 'gtelp', priority: 1, daily_minutes: 60, auto_plan: true },
  { subject_key: 'korean_history', priority: 2, daily_minutes: 15, auto_plan: true },
  { subject_key: 'ai', priority: 3, daily_minutes: 20, auto_plan: false },
]

// 앱 전체에서 한 번만 불러와 공유
let cache: { ready: boolean; prefs: SubjectPref[] } | null = null
let inflight: Promise<void> | null = null
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

function merge(rows: SubjectPref[]): SubjectPref[] {
  const m = new Map(DEFAULT_PREFS.map((p) => [p.subject_key, p]))
  for (const r of rows) if (m.has(r.subject_key)) m.set(r.subject_key, { subject_key: r.subject_key, priority: r.priority, daily_minutes: r.daily_minutes, auto_plan: r.auto_plan })
  return [...m.values()].sort((a, b) => a.priority - b.priority)
}

async function load() {
  const r = await supabase.from('study_subject_prefs').select('subject_key,priority,daily_minutes,auto_plan')
  cache = r.error ? { ready: false, prefs: merge([]) } : { ready: true, prefs: merge(r.data as SubjectPref[]) }
  emit()
}

export function useSubjectPrefs() {
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force((n) => n + 1)
    subs.add(f)
    if (!cache && !inflight) inflight = load().finally(() => (inflight = null))
    return () => {
      subs.delete(f)
    }
  }, [])
  const prefs = cache?.prefs ?? merge([])
  return {
    loaded: !!cache,
    ready: cache?.ready ?? false, // study_subject_prefs 테이블 존재 여부 (12 SQL)
    prefs,
    pref: (k: SubjectKey) => prefs.find((p) => p.subject_key === k)!,
    aiManual: !(prefs.find((p) => p.subject_key === 'ai')?.auto_plan ?? false),
    async save(next: SubjectPref[]) {
      const rows = next.map((p, i) => ({ ...p, priority: i + 1 }))
      const r = await supabase.from('study_subject_prefs').upsert(rows, { onConflict: 'user_id,subject_key' })
      if (r.error) throw new Error(r.error.message)
      cache = { ready: true, prefs: merge(rows) }
      emit()
    },
    reload: load,
  }
}

/** 한국사 하루 목표(분) 변경을 과목 설정에도 반영 */
export async function syncHistoryMinutes(minutes: number) {
  if (!cache?.ready) return
  const next = cache.prefs.map((p) => (p.subject_key === 'korean_history' ? { ...p, daily_minutes: minutes } : p))
  const r = await supabase.from('study_subject_prefs').upsert(next, { onConflict: 'user_id,subject_key' })
  if (!r.error) {
    cache = { ready: true, prefs: merge(next) }
    emit()
  }
}
