// 과목별 우선순위 · 하루 목표 시간 · 자동 포함 여부 (study_subject_prefs)
// 저장된 값이 없으면 기본값: 한국사 1순위 · 지텔프 보관(응시 완료) · AI는 원할 때 직접
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type SubjectKey = 'gtelp' | 'korean_history' | 'ai'
export interface SubjectPref {
  subject_key: SubjectKey
  priority: number
  daily_minutes: number
  auto_plan: boolean // false면 메인 화면에서 숨기고 원할 때만 직접 시작
}

export const SUBJECT_META: Record<SubjectKey, { label: string; short: string; home: string; color: string }> = {
  korean_history: { label: '한국사능력검정', short: '한국사', home: '/study', color: '#2a7757' },
  gtelp: { label: '영어 (지텔프)', short: '지텔프', home: '/study/english', color: '#2f5fa8' },
  ai: { label: 'AI 개발 공부', short: 'AI', home: '/ai', color: '#7c3aed' },
}

export const DEFAULT_PREFS: SubjectPref[] = [
  { subject_key: 'korean_history', priority: 1, daily_minutes: 60, auto_plan: true },
  { subject_key: 'gtelp', priority: 2, daily_minutes: 60, auto_plan: false },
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
    ready: cache?.ready ?? false, // study_subject_prefs 표 존재 여부 (12 SQL)
    prefs,
    pref: (k: SubjectKey) => prefs.find((p) => p.subject_key === k)!,
    aiManual: !(prefs.find((p) => p.subject_key === 'ai')?.auto_plan ?? false),
    /** 순서대로 우선순위를 다시 매겨 저장 */
    async save(next: SubjectPref[]) {
      const rows = next.map((p, i) => ({ ...p, priority: i + 1 }))
      const r = await supabase.from('study_subject_prefs').upsert(rows, { onConflict: 'user_id,subject_key' })
      if (r.error) throw new Error(r.error.message)
      cache = { ready: true, prefs: merge(rows) }
      emit()
    },
  }
}
