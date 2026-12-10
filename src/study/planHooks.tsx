import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { addDays, todayKST } from '../lib/date'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { activeExam, type PlanTask, type StudyExam } from './goals'
import { evalTask, openWrongQids, readiness, skillStats, takenBatches, type DayData, type PlanData } from './planner'
import { kstHour, runRecalc, type RecalcReason } from './recalc'
import { CARDS, CONCEPT_MAP } from './content'
import type { Block } from './types'

// ───────── AI 공부 시간 (ai_study_logs, 없으면 빈 값) ─────────
let aiCache: { at: number; map: Map<string, number> } | null = null
export function useAiMinutes() {
  const [map, setMap] = useState<Map<string, number>>(aiCache?.map ?? new Map())
  useEffect(() => {
    if (aiCache && Date.now() - aiCache.at < 60000) return
    let alive = true
    supabase
      .from('ai_study_logs')
      .select('study_date,seconds')
      .gte('study_date', addDays(todayKST(), -60))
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

/** 선택한(기본: 가장 가까운) 시험의 계획 데이터 */
export function usePlan(examId?: string | null) {
  const st = useStudy()
  const today = todayKST()
  const aiByDate = useAiMinutes()
  const exam: StudyExam | null = (examId ? st.exams.find((g) => g.id === examId) : null) ?? activeExam(st.exams, today)
  const settings = exam ? st.planSettings.find((s) => s.exam_id === exam.id) ?? null : null
  const plans = useMemo(() => (exam ? st.dailyPlans.filter((p) => p.exam_id === exam.id) : []), [st.dailyPlans, exam])
  const tasks = useMemo(() => (exam ? st.planTasks.filter((t) => t.exam_id === exam.id) : []), [st.planTasks, exam])
  const dayData: DayData = useMemo(() => ({ sessions: st.sessions, attempts: st.attempts, records: st.records, progress: st.progress, aiByDate }), [st.sessions, st.attempts, st.records, st.progress, aiByDate])
  const stats = useMemo(() => skillStats(st.progress, st.attempts, today), [st.progress, st.attempts, today])
  const ready = useMemo(() => readiness(st.sessions, st.records), [st.sessions, st.records])
  const tasksOf = useCallback((planId: string) => tasks.filter((t) => t.plan_id === planId).sort((a, b) => a.seq - b.seq), [tasks])
  const todayPlan = plans.find((p) => p.plan_date === today) ?? null
  return { st, exam, settings, plans, tasks, tasksOf, today, todayPlan, dayData, stats, ready, aiByDate, evalOf: (t: PlanTask) => evalTask(t, dayData) }
}

/** 재계산 실행 (한 번에 하나만) */
let running = false
export function useRecalc() {
  const st = useStudy()
  const aiByDate = useAiMinutes()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const run = useCallback(
    async (exam: StudyExam, reason: RecalcReason) => {
      if (running) return
      running = true
      setBusy(true)
      try {
        const today = todayKST()
        const data: PlanData & DayData = {
          exam,
          settings: st.planSettings.find((s) => s.exam_id === exam.id) ?? null,
          today,
          nowHour: kstHour(),
          progress: st.progress,
          attempts: st.attempts,
          sessions: st.sessions,
          records: st.records,
          mockBatches: st.extra?.mockBatches ?? [],
          aiByDate,
        }
        const r = await runRecalc({ exam, settings: data.settings, plans: st.dailyPlans.filter((p) => p.exam_id === exam.id).map((p) => ({ ...p })), tasks: st.planTasks.filter((t) => t.exam_id === exam.id).map((t) => ({ ...t })), data }, reason)
        await st.reloadPlan()
        setMsg(`${r.from}부터 ${r.regenerated}일 재계산${r.autoDone ? ` · 자동 완료 ${r.autoDone}개` : ''}${r.deficitMinutes ? ` · 못 한 ${r.deficitMinutes}분 재분배` : ''}`)
      } catch (e) {
        setMsg(`재계산 실패: ${e instanceof Error ? e.message : String(e)}`)
      } finally {
        running = false
        setBusy(false)
      }
    },
    [st, aiByDate],
  )
  return { run, busy, msg }
}

/**
 * 사이트 접속 시 자동 갱신 (서버 예약 실행이 아님):
 *  - 한국시간 날짜가 바뀌었거나 오늘 아직 재계산하지 않았으면 → 'daily'
 *  - 학습 세션이 끝나거나 모의고사를 제출하면 → 'session' (내일부터 다시 계산, 오늘 항목은 완료 표시만)
 *  - 사이트를 켜 둔 채 자정이 지나면 1분 안에 'daily'
 */
export function PlanAutoRecalc() {
  const st = useStudy()
  const { run } = useRecalc()
  const [today, setToday] = useState(todayKST())
  const exam = activeExam(st.exams, today)
  const settings = exam ? st.planSettings.find((s) => s.exam_id === exam.id) : null
  const auto = settings?.auto_recalc !== false
  const finished = st.sessions.filter((s) => s.status === 'completed').length + takenBatches(st.sessions).size
  const lastFinished = useRef<number | null>(null)
  const lastSignal = useRef(st.recalcSignal)

  useEffect(() => {
    const t = setInterval(() => setToday(todayKST()), 60000)
    return () => clearInterval(t)
  }, [])
  // 매일 (한국시간 기준)
  useEffect(() => {
    if (!st.planReady || st.loading || !exam || !auto) return
    if (settings?.last_recalc_on === today && st.dailyPlans.some((p) => p.exam_id === exam.id && p.plan_date === today)) return
    run(exam, 'daily')
  }, [st.planReady, st.loading, exam, auto, settings?.last_recalc_on, today, run, st.dailyPlans])
  // 학습 세션 종료 후
  useEffect(() => {
    if (!st.planReady || st.loading || !exam || !auto) return
    if (lastFinished.current == null) {
      lastFinished.current = finished
      return
    }
    if (finished > lastFinished.current) {
      lastFinished.current = finished
      const t = setTimeout(() => run(exam, 'session'), 2500)
      return () => clearTimeout(t)
    }
  }, [finished, st.planReady, st.loading, exam, auto, run])
  // 결과 입력·설정 변경 등 화면에서 요청
  useEffect(() => {
    if (st.recalcSignal === lastSignal.current) return
    lastSignal.current = st.recalcSignal
    if (exam && st.planReady) run(exam, 'session')
  }, [st.recalcSignal, exam, st.planReady, run])
  return null
}

// ───────── 시작 버튼: 항목 → 실제 학습 화면 ─────────
const mk = (kind: Block['kind'], n: number, skills: string[] = [], cards: string[] = [], qids?: string[]): Block => ({ kind, skills, cards, remaining: n, total: n, ...(qids ? { qids } : {}) })

export function useStartTask() {
  const st = useStudy()
  const nav = useNavigate()
  const { startBlocks, startSkill, busy, err } = useStartStudy()
  const today = todayKST()
  const start = (t: PlanTask) => {
    const label = `학습 계획 · ${t.title}`
    const introduced = [...CONCEPT_MAP.keys()].filter((k) => {
      const p = st.progress.get(`skill:${k}`)
      return p && p.status !== 'new'
    })
    switch (t.kind) {
      case 'review': {
        const cards = [...st.progress.values()].filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= today).map((p) => p.key.slice(5)).slice(0, 12)
        const b = [...(cards.length ? [mk('cards', cards.length, [], cards)] : []), ...(t.skills.length ? [mk('review', t.skills.length, t.skills)] : [])]
        return b.length ? startBlocks(b, label, t.planned_minutes) : startBlocks([mk('review', introduced.length, introduced)], label, t.planned_minutes)
      }
      case 'focus':
        return startBlocks([mk('weak', Math.max(5, t.planned_count ?? 10), t.skills)], label, t.planned_minutes)
      case 'learn':
        return startSkill(t.skills[0], { concept: true, count: t.planned_count ?? 8 })
      case 'mixed_review': {
        const all = introduced.length ? introduced : [...CONCEPT_MAP.keys()]
        return startBlocks([mk('review', all.length, all)], label, t.planned_minutes)
      }
      case 'wrong': {
        const q = openWrongQids(st.attempts, Math.max(5, t.planned_count ?? 10))
        return q.length ? startBlocks([mk('fresh', q.length, [], [], q)], label, t.planned_minutes) : startBlocks([mk('weak', 8, introduced)], label, t.planned_minutes)
      }
      case 'grammar_set': {
        const batches = (st.extra?.mockBatches ?? []).filter((b) => !takenBatches(st.sessions).has(b.batch))
        if (batches.length) return nav('/study/mock')
        return startBlocks([mk('practice', t.planned_count ?? 26, [...CONCEPT_MAP.keys()])], label, t.planned_minutes)
      }
      case 'mock':
      case 'full_mock':
        return nav('/study/mock')
      case 'formula': {
        const cards = CARDS.map((c) => c.key).slice(0, t.planned_count ?? 20)
        return startBlocks([mk('cards', cards.length, [], cards)], label, t.planned_minutes)
      }
      case 'ai':
        return nav('/ai')
      default:
        return undefined
    }
  }
  const startable = (t: PlanTask) => !['listening', 'reading', 'exam', 'custom'].includes(t.kind)
  return { start, startable, busy, err }
}
