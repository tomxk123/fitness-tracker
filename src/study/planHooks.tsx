import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { addDays, todayKST } from '../lib/date'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { activeExam, type PlanTask, type StudyExam } from './goals'
import { evalTask, extraSecondsByDate, readiness, skillStats, takenBatches, type DayData, type PlanData } from './planner'
import { kstHour, runRecalc, type RecalcReason } from './recalc'
import { mockApi } from './mockApi'
import { runPlanFor } from './todayFlow'
import { newMockState } from './mock'
import { isMockState } from './types'
import { studyApi } from './useStudy'
import { useData } from '../hooks/useData'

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
  const dayData: DayData = useMemo(
    () => ({ sessions: st.sessions, attempts: st.attempts, records: st.records, progress: st.progress, aiByDate, mockAttempts: st.mockAttempts, extraSec: extraSecondsByDate(st.mockAttempts, st.planTasks) }),
    [st.sessions, st.attempts, st.records, st.progress, aiByDate, st.mockAttempts, st.planTasks],
  )
  const stats = useMemo(() => skillStats(st.model), [st.model])
  const ready = useMemo(() => readiness(st.sessions, st.records, st.mockAttempts), [st.sessions, st.records, st.mockAttempts])
  const tasksOf = useCallback((planId: string) => tasks.filter((t) => t.plan_id === planId).sort((a, b) => a.seq - b.seq), [tasks])
  const todayPlan = plans.find((p) => p.plan_date === today) ?? null
  return { st, exam, settings, plans, tasks, tasksOf, today, todayPlan, dayData, stats, ready, aiByDate, evalOf: (t: PlanTask) => evalTask(t, dayData) }
}

/** 재계산 실행 (한 번에 하나만) */
let running = false
/** 운동 계획·완료가 있는 날 (휴식 제외) — 하루 공부 시간 배분에 사용 */
export function useWorkoutDates(): Set<string> {
  const fit = useData()
  return useMemo(() => {
    const s = new Set<string>()
    for (const p of fit.plans) if (p.status !== 'skipped' && p.kind !== 'rest') s.add(p.workout_date)
    for (const x of fit.sessions) if (x.status !== 'skipped' && x.kind !== 'rest') s.add(x.workout_date)
    return s
  }, [fit.plans, fit.sessions])
}

export function useRecalc() {
  const st = useStudy()
  const aiByDate = useAiMinutes()
  const workoutDates = useWorkoutDates()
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
          model: st.model,
          workoutDates,
          mockAttempts: st.mockAttempts,
          extraSec: extraSecondsByDate(st.mockAttempts, st.planTasks),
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
    [st, aiByDate, workoutDates],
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
  // 학습 세션 종료 후 (화면이 다시 그려져도 예약이 취소되지 않도록 ref 사용)
  const runRef = useRef(run)
  runRef.current = run
  const examRef = useRef(exam)
  examRef.current = exam
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!st.planReady || st.loading || !exam || !auto) return
    if (lastFinished.current == null) {
      lastFinished.current = finished
      return
    }
    if (finished > lastFinished.current) {
      lastFinished.current = finished
      if (pending.current) clearTimeout(pending.current)
      pending.current = setTimeout(() => {
        pending.current = null
        if (examRef.current) runRef.current(examRef.current, 'session')
      }, 2500)
    }
  }, [finished, st.planReady, st.loading, exam, auto])
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current)
  }, [])
  // 결과 입력·설정 변경 등 화면에서 요청
  useEffect(() => {
    if (st.recalcSignal === lastSignal.current) return
    lastSignal.current = st.recalcSignal
    if (exam && st.planReady) run(exam, 'session')
  }, [st.recalcSignal, exam, st.planReady, run])
  return null
}

// ───────── 시작 버튼: 항목 → 실제 학습 화면 (오늘의 학습과 같은 규칙 · 항목과 연결해 결과 저장) ─────────
export function useStartTask() {
  const st = useStudy()
  const nav = useNavigate()
  const { startBlocks, busy, err } = useStartStudy()
  const today = todayKST()
  const start = async (t: PlanTask) => {
    const openRound = st.mockAttempts.find((a) => a.status === 'in_progress' && a.plan_task_id === t.id)
    if (openRound) return nav(`/study/exam/${openRound.id}`)
    const rp = runPlanFor(t, { progress: st.progress, model: st.model, sessions: st.sessions, mockBatches: st.extra?.mockBatches ?? [], today, rounds: st.rounds })
    if (rp.type === 'session') {
      const open = st.sessions.find((x) => x.status === 'active' && (x.state as { planTaskId?: string; finished?: boolean })?.planTaskId === t.id && !(x.state as { finished?: boolean }).finished && !isMockState(x.state))
      if (open) return nav(`/study/session/${open.id}`)
      return startBlocks(rp.blocks, `오늘의 학습 · ${t.title}`, t.planned_minutes, t.id)
    }
    if (rp.type === 'mock') {
      const b = st.extra?.mockBatches.find((x) => x.batch === rp.batch)
      if (!b) return nav('/study/mock')
      const row = await studyApi.createSession({ study_date: today, mode: 'retry', planned_minutes: 20, active_seconds: 0, status: 'active', state: { ...newMockState(b), planTaskId: t.id }, answered: 0, correct: 0 })
      st.setLocalSession(row)
      return nav(`/study/mock/${row.id}`)
    }
    if (rp.type === 'round') {
      const open = st.mockAttempts.find((a) => a.status === 'in_progress' && a.plan_task_id === t.id)
      if (open) return nav(`/study/exam/${open.id}`)
      const round = st.mockRounds.find((x) => x.round_key === rp.roundKey)
      if (!round) return nav('/study/mock')
      const a = await mockApi.createAttempt(round, rp.mode, t.id)
      st.setLocalMockAttempt(a)
      return nav(`/study/exam/${a.id}`)
    }
    if (rp.type === 'ai') return nav('/ai')
    return nav('/study/today')
  }
  const startable = (t: PlanTask) =>
    !['listening', 'reading', 'exam', 'custom', 'full_mock'].includes(t.kind) ||
    (t.kind === 'reading' && runPlanFor(t, { progress: st.progress, model: st.model, sessions: st.sessions, mockBatches: [], today, rounds: st.rounds }).type === 'round')
  return { start, startable, busy, err }
}
