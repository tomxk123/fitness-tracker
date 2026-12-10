import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { addDays, todayKST } from '../lib/date'
import { useStudy, studyApi } from './useStudy'
import { activeGoal, type PlanDayRow, type PlanItem, type StudyGoal } from './goals'
import { buildPlanDays, dayActual, itemProgress, readiness, skillStats, type DayActual } from './planner'
import { CONCEPT_MAP } from './content'
import type { Block } from './types'

// AI 공부 시간(ai_study_logs) — 테이블이 없으면 빈 값
let aiCache: { at: number; map: Map<string, number> } | null = null
export function useAiMinutes() {
  const [map, setMap] = useState<Map<string, number>>(aiCache?.map ?? new Map())
  useEffect(() => {
    if (aiCache && Date.now() - aiCache.at < 60000) return
    let alive = true
    supabase
      .from('ai_study_logs')
      .select('study_date,seconds')
      .gte('study_date', addDays(todayKST(), -120))
      .then(({ data, error }) => {
        if (error || !alive) return
        const m = new Map<string, number>()
        for (const r of data ?? []) m.set(r.study_date, (m.get(r.study_date) ?? 0) + r.seconds)
        aiCache = { at: Date.now(), map: m }
        setMap(m)
      })
    return () => {
      alive = false
    }
  }, [])
  return map
}

const saving = new Set<string>()

/** 선택한(기본: 가장 가까운) 시험 목표의 날짜별 계획. 오늘 계획은 저장해 두고 하루 동안 고정 */
export function useGoalPlan(goalId?: string | null) {
  const st = useStudy()
  const today = todayKST()
  const aiByDate = useAiMinutes()
  const goal: StudyGoal | null = (goalId ? st.goals.find((g) => g.id === goalId) : null) ?? activeGoal(st.goals, today)

  const live = useMemo(
    () => (goal ? buildPlanDays({ goal, today, progress: st.progress, attempts: st.attempts, sessions: st.sessions, mockBatches: st.extra?.mockBatches ?? [] }) : []),
    // 오늘 이후 계획은 데이터가 바뀌면 다시 계산 (진행도에 맞춰 자동 조정)
    [goal, today, st.progress, st.attempts, st.sessions, st.extra],
  )
  const stored = goal ? st.planDays.filter((p) => p.goal_id === goal.id) : []
  const todayStored = stored.find((p) => p.plan_date === today)
  const todayPlan: PlanDayRow | null = todayStored ?? live[0] ?? null

  // 오늘 계획이 아직 저장되지 않았으면 저장 (다른 기기·ChatGPT에서도 같은 계획)
  const first = useRef(true)
  useEffect(() => {
    if (!st.goalsReady || !goal || todayStored || !live[0] || live[0].plan_date !== today) return
    const k = `${goal.id}:${today}`
    if (saving.has(k)) return
    saving.add(k)
    const row = live[0]
    st.setLocalPlanDay(row)
    st.enqueue('오늘 학습 계획', () => studyApi.upsertPlanDay(row))
    first.current = false
  }, [st, goal, todayStored, live, today])

  const regenerate = () => {
    if (!goal || !live[0]) return
    const row = { ...live[0] }
    st.setLocalPlanDay(row)
    st.enqueue('오늘 학습 계획', () => studyApi.upsertPlanDay(row))
  }

  const actualOf = (date: string): DayActual => dayActual(date, { sessions: st.sessions, attempts: st.attempts, records: st.records, aiByDate })
  const progressOf = (it: PlanItem, date: string) => itemProgress(it, actualOf(date), st.progress, date)
  const stats = useMemo(() => skillStats(st.progress, st.attempts, today), [st.progress, st.attempts, today])
  const ready = useMemo(() => readiness(st.sessions, st.records, st.progress), [st.sessions, st.records, st.progress])

  return { goal, today, todayPlan, future: live.slice(1), stored, regenerate, actualOf, progressOf, stats, ready, aiByDate }
}

const mk = (kind: Block['kind'], n: number, skills: string[] = [], cards: string[] = [], qids?: string[]): Block => ({ kind, skills, cards, remaining: n, total: n, ...(qids ? { qids } : {}) })

/** 계획 항목 → 학습 세션 블록 */
export function blocksFor(it: PlanItem): Block[] {
  switch (it.kind) {
    case 'review': {
      const b: Block[] = []
      if (it.cards?.length) b.push(mk('cards', it.cards.length, [], it.cards))
      if (it.skills?.length) b.push(mk('review', it.skills.length, it.skills))
      return b
    }
    case 'wrong':
      return it.qids?.length ? [mk('fresh', it.qids.length, [], [], it.qids)] : []
    case 'learn':
      return it.skills?.length ? [{ ...mk('learn', it.count ?? 8, it.skills), concept: true }] : []
    case 'weak':
      return it.skills?.length ? [mk('weak', Math.max(5, it.count ?? 10), it.skills)] : []
    case 'mixed':
      return [mk('practice', it.count ?? 10, Array.from(CONCEPT_MAP.keys()))]
    default:
      return []
  }
}
