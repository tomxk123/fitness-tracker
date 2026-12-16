// 적응형 학습: 개념별 레벨·숙련도 갱신, 문제 고르기, 1·3·7·14일 간격 복습
import { addDays } from '../lib/date'
import { REVIEW_INTERVALS } from './curriculum'
import type { Catalog } from './content'
import type { AiAttempt, AiProgress, AiQuestion, AiReview } from './types'

export const ck = (concept: string) => `concept:${concept}`
export const lk = (lesson: string) => `lesson:${lesson}`
export const MAX_Q_LEVEL = 4 // 문제로 오르는 최고 레벨 (5는 실전 프로젝트)

export type ProgressMap = Map<string, AiProgress>

export function emptyProgress(key: string, kind: 'concept' | 'lesson', step: number): AiProgress {
  return {
    key,
    kind,
    step,
    level: 1,
    mastery: 0,
    attempts: 0,
    correct: 0,
    hint_count: 0,
    streak: 0,
    wrong_streak: 0,
    weak: false,
    status: 'new',
    lesson_stage: 0,
    completed_at: null,
    last_studied_at: null,
  }
}

/** 한 문제 결과로 개념 진도 갱신
 *  - 힌트 없이 현재 레벨 이상 문제를 2번 연속 맞히면 레벨 +1
 *  - 2번 연속 틀리면 레벨 -1 (쉬운 문제로 다시)
 *  - 숙련도 = 최근 결과 가중 평균 (정답 1, 힌트 사용 정답 0.6, 오답 0) */
export function applyAnswer(prev: AiProgress | undefined, q: AiQuestion, correct: boolean, usedHint: boolean, maxLevel: number): AiProgress {
  const p = prev ? { ...prev } : emptyProgress(ck(q.concept_key), 'concept', q.step)
  const w = correct ? (usedHint ? 0.6 : 1) : 0
  p.mastery = p.attempts === 0 ? w : Math.round((p.mastery * 0.7 + w * 0.3) * 1000) / 1000
  p.attempts += 1
  if (correct) p.correct += 1
  if (usedHint) p.hint_count += 1
  if (correct) {
    p.wrong_streak = 0
    if (!usedHint && q.level >= p.level) {
      p.streak += 1
      if (p.streak >= 2 && p.level < Math.min(MAX_Q_LEVEL, maxLevel)) {
        p.level += 1
        p.streak = 0
      }
    }
  } else {
    p.streak = 0
    p.wrong_streak += 1
    if (p.wrong_streak >= 2 && p.level > 1) p.level -= 1
  }
  if (p.wrong_streak >= 2 || (p.attempts >= 4 && p.mastery < 0.5)) p.weak = true
  else if (p.weak && p.mastery >= 0.75 && p.wrong_streak === 0) p.weak = false
  // 'mastered'는 14일 간격 복습까지 통과했을 때만 (AiPractice) — 여기서는 학습 중으로
  if (p.status === 'new') p.status = 'learning'
  p.last_studied_at = new Date().toISOString()
  return p
}

/** 개념에서 가장 높은 문제 레벨 */
export function conceptMaxLevel(cat: Catalog, concept: string): number {
  // 직접 작성(code) 문제는 선택 학습이라 레벨 상한 계산에서 뺌 — 객관식·단답만으로도 최고 레벨까지 오를 수 있게
  return Math.max(1, ...(cat.byConcept.get(concept) ?? []).filter((q) => q.kind !== 'code').map((q) => Math.min(q.level, MAX_Q_LEVEL)))
}

/** 많이 안 푼(또는 오래전에 푼) 문제를 우선해서 고르기 — 직접 작성 문제는 allowCode: true일 때만 */
export function pickQuestion(
  cat: Catalog,
  concept: string,
  level: number,
  opts: { exclude: Set<string>; purposes?: AiQuestion['purpose'][]; allowCode?: boolean; seen: Map<string, number>; only?: AiQuestion['purpose'] },
): AiQuestion | undefined {
  const pool = (cat.byConcept.get(concept) ?? []).filter((q) => !opts.exclude.has(q.question_key) && (opts.allowCode === true || q.kind !== 'code') && q.level <= MAX_Q_LEVEL && (!opts.only || q.purpose === opts.only))
  if (!pool.length) return undefined
  const score = (q: AiQuestion) => {
    const pIdx = opts.purposes ? opts.purposes.indexOf(q.purpose) : 0
    return Math.abs(q.level - level) * 100 + (q.level > level ? 50 : 0) + (pIdx < 0 ? 20 : pIdx * 5) + (opts.seen.get(q.question_key) ?? 0) * 3 + Math.random()
  }
  return [...pool].sort((a, b) => score(a) - score(b))[0]
}

/** 틀린 뒤 "다른 예시로 다시": 같은 개념의 한 단계 쉬운(또는 같은 레벨) 다른 문제 */
export function alternativeFor(cat: Catalog, q: AiQuestion, exclude: Set<string>, seen: Map<string, number>): AiQuestion | undefined {
  return pickQuestion(cat, q.concept_key, Math.max(1, q.level - 1), { exclude: new Set([...exclude, q.question_key]), purposes: ['practice', 'review', 'check'], allowCode: q.kind === 'code', seen })
}

export function seenCounts(attempts: AiAttempt[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of attempts) m.set(a.question_key, (m.get(a.question_key) ?? 0) + 1)
  return m
}

// ───────────── 간격 복습 ─────────────

/** 단원 완료 → 다음날 복습 등록 (이미 더 이른 복습이 있으면 유지) */
export function reviewForLesson(prev: AiReview | undefined, concept: string, lesson: string | null, today: string): AiReview | null {
  if (prev && prev.status === 'pending') return null
  return { item_key: ck(concept), concept_key: concept, lesson_key: lesson, stage: 1, due_on: addDays(today, REVIEW_INTERVALS[0]), status: 'pending', last_result: null, reason: 'lesson' }
}

/** 학습·연습 중 틀림 → 내일 다시 (복습 단계 1부터) */
export function reviewForWrong(prev: AiReview | undefined, concept: string, lesson: string | null, today: string): AiReview {
  const due = addDays(today, 1)
  return {
    item_key: ck(concept),
    concept_key: concept,
    lesson_key: prev?.lesson_key ?? lesson,
    stage: 1,
    due_on: prev && prev.status === 'pending' && prev.due_on < due ? prev.due_on : due,
    status: 'pending',
    last_result: false,
    reason: 'wrong',
  }
}

/** 복습 결과: 모두 맞히면 다음 간격(1→3→7→14일), 14일 복습까지 통과하면 완료. 틀리면 1일부터 다시 */
export function reviewAfter(prev: AiReview, passed: boolean, today: string): AiReview {
  if (!passed) return { ...prev, stage: 1, due_on: addDays(today, REVIEW_INTERVALS[0]), status: 'pending', last_result: false, reason: 'wrong' }
  if (prev.stage >= REVIEW_INTERVALS.length) return { ...prev, status: 'done', last_result: true, reason: 'spaced' }
  const stage = prev.stage + 1
  return { ...prev, stage, due_on: addDays(today, REVIEW_INTERVALS[stage - 1]), status: 'pending', last_result: true, reason: 'spaced' }
}

export const dueReviews = (reviews: AiReview[], today: string) => reviews.filter((r) => r.status === 'pending' && r.due_on <= today).sort((a, b) => a.due_on.localeCompare(b.due_on))
