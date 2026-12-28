// 심화 실전 모의고사 — 채점 · 분석 · 실전 예상 점수 · 응시 시기 안내
// 학습용 문제(kh_questions)와 완전히 분리된 문제(kh_mock_questions)만 사용
import { addDays, diffDays } from '../lib/date'
import { newId } from '../lib/outbox'
import { STEP_MAP } from './curriculum'
import { LEARN_END } from './plan'
import type { MockRoundView } from './useHistory'
import type { KhMockAttempt, KhMockItem, KhMockQuestion, KhMockResult, KhMockRound } from './types'

export const EXAM_MIN = 80
export const EXAM_Q = 50
/** 실제 시험의 배점 구성: 1점 10 · 2점 30 · 3점 10문항 */
export const POINT_MIX = '1점 10문항, 2점 30문항, 3점 10문항'

export const gradeName = (score: number) => (score >= 80 ? '1급' : score >= 70 ? '2급' : score >= 60 ? '3급' : '불합격')

export function gradeMock(qs: KhMockQuestion[], a: Pick<KhMockAttempt, 'answers' | 'guessed' | 'times'>): KhMockResult {
  const guessed = new Set(a.guessed)
  const items: KhMockItem[] = [...qs]
    .sort((x, y) => x.question_no - y.question_no)
    .map((q) => {
      const selected = a.answers[String(q.question_no)] ?? null
      return { no: q.question_no, points: q.points, step: q.step, unit_key: q.unit_key, concept_key: q.concept_key, category: q.category, answer: q.answer, selected, correct: selected === q.answer, guessed: guessed.has(q.question_no), ms: a.times[String(q.question_no)] ?? null }
    })
  const max = items.reduce((s, i) => s + i.points, 0)
  const scored = max > 0
  const score = scored ? items.filter((i) => i.correct).reduce((s, i) => s + i.points, 0) : null
  return { correct: items.filter((i) => i.correct).length, total: items.length, score, max, grade: score != null && max === 100 ? gradeName(score) : null, items }
}

export interface AreaStat {
  key: string
  label: string
  n: number
  correct: number
  lost: number // 잃은 점수
  avgSec: number | null
}
const stat = (key: string, label: string, xs: KhMockItem[]): AreaStat => {
  const t = xs.filter((i) => i.ms != null && i.ms > 0)
  return { key, label, n: xs.length, correct: xs.filter((i) => i.correct).length, lost: xs.filter((i) => !i.correct).reduce((s, i) => s + i.points, 0), avgSec: t.length ? Math.round(t.reduce((s, i) => s + i.ms!, 0) / t.length / 1000) : null }
}
export function byEra(items: KhMockItem[]): AreaStat[] {
  const steps = [...new Set(items.map((i) => i.step).filter((s): s is number => s != null))].sort((a, b) => a - b)
  return steps.map((s) => stat(String(s), STEP_MAP.get(s)?.short ?? `${s}단계`, items.filter((i) => i.step === s)))
}
export function byCategory(items: KhMockItem[]): AreaStat[] {
  const cs = [...new Set(items.map((i) => i.category).filter((c): c is string => !!c))]
  return cs.map((c) => stat(c, c, items.filter((i) => i.category === c))).sort((a, b) => a.correct / a.n - b.correct / b.n)
}

/** 채점이 끝난 응시 (오래된 순) */
export const submitted = (xs: KhMockAttempt[]) => xs.filter((a) => a.status === 'submitted' && a.result).sort((a, b) => a.started_at.localeCompare(b.started_at))

/** 실전 예상 점수를 보여 주기 위해 필요한 50문항 시험 횟수 */
export const EST_ROUNDS = 2
/** 예상 점수에 쓸 수 있는 시험: 50문항·80분을 끝까지 본 회차별 첫 응시 (최근 60일) */
export function countedMocks(xs: KhMockAttempt[], today: string): KhMockAttempt[] {
  const seen = new Set<string>()
  const ok: KhMockAttempt[] = []
  for (const a of submitted(xs)) {
    const first = !seen.has(a.round_key)
    seen.add(a.round_key)
    if (!first || a.result!.score == null || a.result!.total !== EXAM_Q || a.result!.max !== 100 || diffDays(today, a.study_date) > 60) continue
    ok.push(a)
  }
  return ok
}
/**
 * 실전 예상 점수 = 50문항 시험(기출·모의고사, 회차별 첫 응시)의 최근 3회 평균. 2회보다 적으면 null(측정 전)
 * 찍어서 맞힌 점수는 다음 시험에서 다시 나온다고 볼 수 없으므로 '찍은 문항을 뺀 점수'도 함께 돌려줌
 * 학습용 기초 문제의 정답률은 여기에 전혀 쓰지 않음
 */
export function examEstimate(xs: KhMockAttempt[], today: string): { score: number; n: number; min: number; max: number; sure: number } | null {
  const last = countedMocks(xs, today).slice(-3)
  if (last.length < EST_ROUNDS) return null
  const avg = (f: (a: KhMockAttempt) => number) => Math.round(last.reduce((a, b) => a + f(b), 0) / last.length)
  const scores = last.map((a) => a.result!.score!)
  return { score: avg((a) => a.result!.score!), n: last.length, min: Math.min(...scores), max: Math.max(...scores), sure: avg((a) => a.result!.items.filter((i) => i.correct && !i.guessed).reduce((s, i) => s + i.points, 0)) }
}

export const remainingSec = (a: Pick<KhMockAttempt, 'started_at' | 'duration_sec'>, now = Date.now()) => Math.max(0, Math.round((Date.parse(a.started_at) + a.duration_sec * 1000 - now) / 1000))
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, sec) % 60).padStart(2, '0')}`

export function newAttempt(r: Pick<KhMockRound, 'round_key' | 'title' | 'kind' | 'duration_min'>, today: string, sessionId: string | null): KhMockAttempt {
  return { id: newId(), round_key: r.round_key, round_title: r.title, kind: r.kind, status: 'in_progress', started_at: new Date().toISOString(), duration_sec: r.duration_min * 60, submitted_at: null, auto_submitted: false, used_seconds: null, answers: {}, guessed: [], flagged: [], times: {}, current_no: 1, correct: null, total: null, score: null, result: null, study_date: today, session_id: sessionId }
}

/** 언제 볼지: 1회독이 끝나는 시험 19일 전부터(또는 전체의 90%를 배웠으면). 80분을 낼 수 있는 날마다 한 번씩, 시험 전날은 쉼 */
export function mockAdvice(o: { rounds: MockRoundView[]; attempts: KhMockAttempt[]; today: string; daysLeft: number | null; learned: number; total: number }): { due: boolean; round: MockRoundView | null; startOn: string | null } {
  const round = o.rounds.find((r) => r.kind === 'original' && r.complete && !r.attempts.length) ?? null
  if (o.daysLeft == null || o.daysLeft <= 1) return { due: false, round, startOn: null }
  const open = o.daysLeft < LEARN_END || o.learned >= o.total * 0.9
  if (!open) return { due: false, round, startOn: addDays(o.today, o.daysLeft - LEARN_END + 1) }
  const last = submitted(o.attempts).at(-1)
  if (last && last.study_date === o.today) return { due: false, round, startOn: addDays(o.today, 1) }
  return { due: true, round, startOn: null }
}
