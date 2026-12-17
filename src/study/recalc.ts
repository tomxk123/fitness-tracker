// 계획 재계산 → Supabase 반영 (완료한 일정·실제 기록·고정 항목은 바꾸지 않음)
import { supabase } from '../lib/supabase'
import { addDays, toKstDate } from '../lib/date'
import { closeDay, evalTask, generateDays, readiness, type DayData, type KeepInfo, type PlanData } from './planner'
import type { DailyPlan, PlanSettings, PlanTask, StudyExam } from './goals'

export type RecalcReason = 'daily' | 'session' | 'manual' | 'settings'

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

/** 한국시간 현재 시각(0~23) */
export const kstHour = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', hour: 'numeric', hourCycle: 'h23' }).format(new Date()))

export interface RecalcInput {
  exam: StudyExam
  settings: PlanSettings | null
  plans: DailyPlan[] // 이 시험의 계획
  tasks: PlanTask[] // 이 시험의 항목
  data: PlanData & DayData
}

export interface RecalcSummary {
  closed: number
  autoDone: number
  regenerated: number
  deficitMinutes: number
  from: string
}

/**
 * 1) 오늘까지의 항목 중 실제 기록으로 끝난 것은 '완료'로 저장
 * 2) 지난날 마감 (상태·실제 시간 스냅샷) — 이후로는 다시 만들지 않음
 * 3) 못 한 분량은 쌓지 않고, 남은 날의 우선순위만 최신 기록으로 다시 정함
 * 4) from(오늘 또는 내일)부터 시험일까지: 고정한 날은 그대로, 완료·직접 추가·고정 항목은 유지하고 나머지 자동 항목만 다시 생성
 */
export async function runRecalc(inp: RecalcInput, reason: RecalcReason): Promise<RecalcSummary> {
  const { exam, settings, data } = inp
  const today = data.today
  const now = new Date().toISOString()
  const plansByDate = new Map(inp.plans.map((p) => [p.plan_date, p]))
  const tasksByPlan = new Map<string, PlanTask[]>()
  for (const t of inp.tasks) tasksByPlan.set(t.plan_id, [...(tasksByPlan.get(t.plan_id) ?? []), t])

  // 1) 자동 완료 표시
  const doneRows: PlanTask[] = []
  for (const t of inp.tasks) {
    if (t.status !== 'todo' || t.plan_date > today) continue
    const e = evalTask(t, data)
    if (e.p >= 1) doneRows.push({ ...t, status: 'done', done_at: now, done_source: 'auto' })
  }
  for (const t of doneRows) {
    check(await supabase.from('study_plan_tasks').update({ status: 'done', done_at: now, done_source: 'auto', updated_at: now }).eq('id', t.id).eq('status', 'todo'))
    const list = tasksByPlan.get(t.plan_id)!
    list[list.findIndex((x) => x.id === t.id)] = t
  }

  // 2) 지난날 마감
  let closed = 0
  for (const p of inp.plans) {
    if (p.plan_date >= today || p.status !== 'planned') continue
    const c = closeDay(p, tasksByPlan.get(p.id) ?? [], data)
    check(await supabase.from('study_daily_plans').update({ ...c, updated_at: now }).eq('id', p.id).eq('status', 'planned'))
    p.status = c.status
    p.actual_seconds = c.actual_seconds
    closed++
  }

  // 3) 못 한 분량은 다음 날로 쌓지 않음 — 남은 날 계획을 최신 기록(복습 밀림·재학습 대상)으로 다시 우선순위만 정함
  //    (밀린 시간을 몰아서 늘리면 실제로 지키기 어려운 계획이 되고, 다시 밀리는 악순환이 생김)
  const deficit = 0
  // 오늘 계획은 이미 시작했거나(완료 항목·연결된 세션) 오늘 만든 것이면 그대로 두고 내일부터 다시 계산
  const todayPlan = plansByDate.get(today)
  const todayStarted =
    !!todayPlan &&
    ((tasksByPlan.get(todayPlan.id) ?? []).some((t) => t.status !== 'todo') ||
      data.sessions.some((s) => s.study_date === today && !!(s.state as { planTaskId?: string } | null)?.planTaskId))
  const todayFresh = !!todayPlan?.generated_at && toKstDate(todayPlan.generated_at) === today
  const regenToday = !todayPlan || (!todayStarted && (!todayFresh || reason === 'manual' || reason === 'settings'))
  const from = regenToday ? today : addDays(today, 1)
  const extra = new Map<string, number>()

  // 4) 다시 만들기
  const keep = new Map<string, KeepInfo>()
  const locked = new Set<string>()
  for (const p of inp.plans) {
    if (p.plan_date < from) continue
    if (p.locked) locked.add(p.plan_date)
    const kept = (tasksByPlan.get(p.id) ?? []).filter((t) => t.status !== 'todo' || t.source === 'manual' || t.locked)
    keep.set(p.plan_date, { minutes: kept.filter((t) => t.kind !== 'ai').reduce((a, t) => a + t.planned_minutes, 0), kinds: kept.map((t) => t.kind) })
  }
  const gen = generateDays(data, from, keep, locked, extra)
  let regenerated = 0
  for (const g of gen) {
    const planRow = check(
      await supabase
        .from('study_daily_plans')
        .upsert(
          { exam_id: exam.id, plan_date: g.plan_date, phase: g.phase, goal_text: g.goal_text, planned_minutes: g.planned_minutes, ai_minutes: g.ai_minutes, basis: g.basis, generated_at: now, updated_at: now, status: 'planned' },
          { onConflict: 'user_id,exam_id,plan_date' },
        )
        .select('id')
        .single(),
    ) as { id: string }
    check(await supabase.from('study_plan_tasks').delete().eq('plan_id', planRow.id).eq('status', 'todo').eq('source', 'auto').eq('locked', false))
    const kept = (tasksByPlan.get(plansByDate.get(g.plan_date)?.id ?? '') ?? []).filter((t) => t.status !== 'todo' || t.source === 'manual' || t.locked)
    const start = kept.reduce((m, t) => Math.max(m, t.seq), 0) + 1
    if (g.tasks.length) {
      check(
        await supabase.from('study_plan_tasks').upsert(
          g.tasks.map((t, i) => ({ ...t, plan_id: planRow.id, exam_id: exam.id, plan_date: g.plan_date, seq: start + i, status: 'todo', source: 'auto', locked: false })),
          { onConflict: 'user_id,plan_id,seq' },
        ),
      )
    }
    regenerated++
  }
  // 시험일이 앞당겨졌으면 시험일 이후의 (고정하지 않은) 계획 삭제
  check(await supabase.from('study_daily_plans').delete().eq('exam_id', exam.id).gt('plan_date', exam.exam_date).gte('plan_date', today).eq('locked', false))

  const r = readiness(data.sessions, data.records, data.mockAttempts)
  await supabase.from('study_plan_settings').upsert(
    {
      exam_id: exam.id,
      ...(settings ? {} : { weekday_minutes: exam.daily_min_minutes, weekend_minutes: exam.daily_max_minutes }),
      last_recalc_at: now,
      last_recalc_on: today,
      last_recalc_reason: `${reason}${deficit ? ` · 보충 ${deficit}분` : ''}${!r.listening.measured || !r.reading.measured ? ' · 청취/독해 진단 필요' : ''}`,
      updated_at: now,
    },
    { onConflict: 'user_id,exam_id' },
  )
  return { closed, autoDone: doneRows.length, regenerated, deficitMinutes: deficit, from }
}
