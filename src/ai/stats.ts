// 대시보드 계산 (모두 실제 기록에서만 계산)
import { todayKST } from '../lib/date'
import { aiDates, streakOf } from '../subjects/studyDays'
import { isOptionalStep, PROJECTS, STEP_COUNT, STEPS } from './curriculum'
import type { Catalog } from './content'
import { lk, type ProgressMap } from './engine'
import type { AiAttempt, AiLesson, AiLog, AiProjectRow } from './types'

export const lessonDone = (progress: ProgressMap, l: AiLesson) => progress.get(lk(l.lesson_key))?.status === 'completed'

export function stepProgress(cat: Catalog, progress: ProgressMap) {
  return STEPS.map((s) => {
    const ls = cat.lessons.filter((l) => l.step === s.step)
    const done = ls.filter((l) => lessonDone(progress, l)).length
    return { ...s, lessons: ls, total: ls.length, done, rate: ls.length ? done / ls.length : 0 }
  })
}

/** 지금 공부할 단원: 진행 중인 단원 → 순서상 첫 미완료 단원 */
export function nextLesson(cat: Catalog, progress: ProgressMap): { lesson: AiLesson; resume: boolean } | null {
  const inProg = cat.lessons
    .filter((l) => {
      const p = progress.get(lk(l.lesson_key))
      return p && p.status !== 'completed' && p.lesson_stage > 0
    })
    .sort((a, b) => (progress.get(lk(b.lesson_key))?.last_studied_at ?? '').localeCompare(progress.get(lk(a.lesson_key))?.last_studied_at ?? ''))[0]
  if (inProg) return { lesson: inProg, resume: true }
  // 선택 단계(STEP 6)는 건너뛰고 다음 필수·에이전트 단계로 — 선택 단원은 필수 단원을 다 끝낸 뒤에만 추천
  const first = cat.lessons.find((l) => !isOptionalStep(l.step) && !lessonDone(progress, l)) ?? cat.lessons.find((l) => !lessonDone(progress, l))
  return first ? { lesson: first, resume: false } : null
}

export function currentStep(cat: Catalog, progress: ProgressMap): number {
  const n = nextLesson(cat, progress)
  if (n) return n.lesson.step
  const doneSteps = cat.lessons.filter((l) => lessonDone(progress, l)).map((l) => l.step)
  return Math.min(STEP_COUNT, (doneSteps.length ? Math.max(...doneSteps) : 0) + 1)
}

export function secondsByDate(logs: AiLog[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const l of logs) m.set(l.study_date, (m.get(l.study_date) ?? 0) + l.seconds)
  return m
}

/** 연속 학습 일수: 공부 시간 1분 이상 또는 문제를 푼 날 기준, 오늘 아직 안 했으면 어제부터 셈 */
export function streakDays(logs: AiLog[], attempts: AiAttempt[]): number {
  return streakOf(aiDates(logs, attempts), todayKST())
}

export function levelAccuracy(attempts: AiAttempt[], projects: Map<string, AiProjectRow>) {
  const out = [1, 2, 3, 4].map((lv) => {
    const xs = attempts.filter((a) => a.level === lv && a.kind !== 'code')
    return { level: lv, total: xs.length, correct: xs.filter((a) => a.correct).length }
  })
  const codeXs = attempts.filter((a) => a.kind === 'code')
  const code = { total: codeXs.length, correct: codeXs.filter((a) => a.correct).length }
  const totalM = PROJECTS.reduce((s, p) => s + p.milestones.length, 0)
  const doneM = PROJECTS.reduce((s, p) => s + p.milestones.filter((m) => projects.get(p.key)?.milestones?.[m.key]?.done).length, 0)
  return { questions: out, code, project: { done: doneM, total: totalM } }
}

export function projectRate(p: (typeof PROJECTS)[number], row: AiProjectRow | undefined) {
  const done = p.milestones.filter((m) => row?.milestones?.[m.key]?.done).length
  return { done, total: p.milestones.length, rate: done / p.milestones.length }
}
