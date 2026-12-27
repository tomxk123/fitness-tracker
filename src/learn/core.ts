// 공통 학습 엔진 (과목 공통)
// 핵심 원칙: 숙련도 = "처음 보는 문제를, 힌트·찍기 없이, 실전 형식에서 맞히는 능력".
//  - 같은 문제를 다시 맞힌 기록은 숙련도에 넣지 않는다 (문제를 외운 것일 수 있음)
//  - 실전 모의고사 문항은 2배로 반영하고, 실전에서 틀리면 연습 숙련도가 높아도 재학습 대상으로 올린다
//  - 근거가 적으면 점수를 만들지 않고 '미측정'으로 둔다
import { addDays, diffDays } from '../lib/date'

/* ───────────── 기록 단위 ───────────── */

export type Confidence = 'sure' | 'unsure' | 'guess'
export const CONFIDENCE_LABEL: Record<Confidence, string> = { sure: '확실함', unsure: '헷갈림', guess: '찍음' }

export type ErrorCause = 'concept' | 'confusion' | 'careless' | 'time' | 'guess_correct' | 'unsure_correct'
export const CAUSE_LABEL: Record<ErrorCause, string> = {
  concept: '개념 부족',
  confusion: '비슷한 개념과 혼동',
  careless: '실수',
  time: '시간 부족',
  guess_correct: '찍어서 맞힘',
  unsure_correct: '헷갈렸지만 맞힘',
}
/** 오답 뒤에 직접 고를 수 있는 원인 */
export const WRONG_CAUSES: ErrorCause[] = ['concept', 'confusion', 'careless', 'time']

export type EvidenceKind = 'new' | 'repeat' | 'mock' | 'mock_repeat'

/** 문제 하나를 푼 기록 (사이트 연습 · 실전 모의고사 공통) */
export interface Evidence {
  concept: string
  qid: string
  at: string // 정렬용 시각 (ISO)
  date: string // 한국 날짜
  correct: boolean
  answered: boolean // 모의고사에서 빈칸으로 낸 문항 = false
  hint: boolean
  confidence: Confidence | null // 확신도 버튼 도입 전 기록 = null (맞혔으면 '확실함'으로 봄)
  level: number // 문제 난이도 1~4 (실전 모의고사 = 4)
  /** new: 처음 보는 문제 · repeat: 전에 본 문제 · mock: 실전 모의고사 첫 응시 · mock_repeat: 같은 회차 재응시 */
  kind: EvidenceKind
  mixed: boolean // 유형을 알려 주지 않은 문제 (실전 혼합·모의고사)
  timeMs: number | null
  timeLimitMs: number | null
  cause: ErrorCause | null
  src: 'site' | 'round' | 'legacy_mock'
  ref?: string // 모의고사 응시 id · 회차 등
  selected?: string | null
}

/** 실력 근거로 인정하는 비율: 힌트·찍기·헷갈림은 맞혀도 덜(또는 전혀) 인정 */
export function credit(e: Pick<Evidence, 'correct' | 'hint' | 'confidence'>): number {
  if (!e.correct) return 0
  if (e.confidence === 'guess') return 0
  if (e.hint) return 0.25
  if (e.confidence === 'unsure') return 0.5
  return 1
}

/** 난이도별 근거 가중치: 쉬운 2지선다를 맞힌 것은 실전 실력의 약한 근거 */
export const LEVEL_WEIGHT: Record<number, number> = { 1: 0.3, 2: 0.55, 3: 0.85, 4: 1 }
export const MOCK_WEIGHT = 2 // 실전 모의고사 문항 1개 = 유형 숨긴 실전형 새 문제 2개
export const BLOCKED_FACTOR = 0.5 // 유형을 알려 주고 푼 문제는 실제 시험(유형 비공개)과 조건이 달라 절반만 근거로 씀
export const HALF_LIFE_DAYS = 30 // 30일 지난 기록은 절반만 반영 (최근 실력 우선)
export const MIN_MEASURE_WEIGHT = 4 // 이보다 근거가 적으면 '미측정'

export const ageWeight = (date: string, today: string) => Math.pow(0.5, Math.max(0, diffDays(today, date)) / HALF_LIFE_DAYS)
export const isTransfer = (e: Evidence) => e.kind === 'new' || e.kind === 'mock'
export const isExamLevel = (e: Evidence) => e.kind === 'mock' || (e.kind === 'new' && e.level >= 3)

export interface Rate {
  n: number
  correct: number
  rate: number | null // 단순 정답률
  strict: number | null // 힌트·찍기·헷갈림을 덜 인정한 정답률
}
export function rateOf(xs: Evidence[]): Rate {
  const n = xs.length
  const c = xs.filter((e) => e.correct).length
  return { n, correct: c, rate: n ? c / n : null, strict: n ? xs.reduce((a, e) => a + credit(e), 0) / n : null }
}

/* ───────────── 실전 숙련도 ───────────── */

export interface Transfer {
  score: number | null // 0~100, 근거 부족이면 null (미측정)
  weight: number // 반영된 근거량
  examWeight: number // 실전 난이도(레벨 3 이상·모의고사) 근거량
  capped: boolean // 실전 난이도 근거가 부족해 상한이 걸림
}

/**
 * 실전 숙련도 = 처음 보는 문제의 최근 가중 정답률. 가중치: 실전 모의고사 2 · 유형 숨긴 새 문제 1(난이도별) · 유형을 알고 푼 새 문제 0.5(난이도별).
 * 같은 문제를 다시 푼 기록은 넣지 않는다. 근거가 적으면 50% 쪽으로 당겨서(베이즈 보정) 2문제로 100%가 되지 않게 한다.
 * 실전 난이도 근거가 부족하면 기초 문제만 잘 푼 것이므로 점수 상한(60·80)을 둔다.
 */
export function transferScore(ev: Evidence[], today: string): Transfer {
  let w = 0
  let s = 0
  let ex = 0
  let l4 = 0
  for (const e of ev) {
    if (!isTransfer(e)) continue
    const base = e.kind === 'mock' ? MOCK_WEIGHT : (LEVEL_WEIGHT[e.level] ?? 1) * (e.mixed ? 1 : BLOCKED_FACTOR)
    const wt = base * ageWeight(e.date, today)
    w += wt
    s += wt * credit(e)
    if (isExamLevel(e)) ex += wt
    if (e.kind === 'mock' || e.level >= 4) l4 += wt
  }
  if (w < MIN_MEASURE_WEIGHT) return { score: null, weight: w, examWeight: ex, capped: false }
  let score = Math.round((100 * (s + 1)) / (w + 2))
  let capped = false
  if (ex < 2 && score > 60) {
    score = 60
    capped = true
  } else if (l4 < 2 && score > 80) {
    score = 80
    capped = true
  }
  return { score, weight: w, examWeight: ex, capped }
}

/* ───────────── 난이도(레벨) 조절 ───────────── */

export type LevelMove = 'up' | 'down' | 'keep'
export interface LevelCheck {
  move: LevelMove
  n: number
  need: number
  strict: number | null
  plain: number | null
}

/** 현재 레벨에서 처음 본 문제 최근 10개 (모의고사 제외) */
export const levelWindow = (ev: Evidence[], level: number, max = 10) => ev.filter((e) => e.kind === 'new' && e.level === level).slice(-max)

/**
 * 최근 처음 본 문제 10개 기준
 *  - 90% 이상(찍기·힌트·헷갈림 제외 기준) → 한 단계 올림. 새 문제 5개 이상 필요 (이 레벨 새 문제가 모자라면 3개)
 *  - 50% 이하 (4문제 이상) → 한 단계 내리고 개념 다시 학습
 *  - 그 사이(60~80%) → 유지
 * 다음 레벨 도전 문제를 3개 이상 80% 넘게 맞혔으면 현재 레벨 문제가 모자라도 올림
 */
export function levelCheck(win: Evidence[], o: { freshLeft: number; nextWin?: Evidence[]; maxLevel?: number; level: number }): LevelCheck {
  const r = rateOf(win)
  const need = win.length + o.freshLeft >= 5 ? 5 : 3
  const res = { n: r.n, need, strict: r.strict, plain: r.rate }
  if (o.level < (o.maxLevel ?? 4)) {
    if (r.n >= need && (r.strict ?? 0) >= 0.9) return { move: 'up', ...res }
    const nx = rateOf(o.nextWin ?? [])
    if (nx.n >= 3 && (nx.strict ?? 0) >= 0.8 && (r.strict ?? 1) >= 0.7) return { move: 'up', ...res }
  }
  if (o.level > 1 && r.n >= 4 && (r.rate ?? 1) <= 0.5) return { move: 'down', ...res }
  return { move: 'keep', ...res }
}

/** 연습 정답률 70~80%를 유지: 이번 세션 최근 4문제가 너무 쉬우면 한 단계 위, 너무 어려우면 한 단계 아래에서 출제 */
export function bandLevel(level: number, recent: boolean[], maxLevel = 4): number {
  const last = recent.slice(-4)
  if (last.length >= 3) {
    const acc = last.filter(Boolean).length / last.length
    if (acc >= 0.9 && level < maxLevel) return level + 1
    if (acc <= 0.5 && level > 1) return level - 1
  }
  return level
}

/* ───────────── 간격 복습 ───────────── */

export const LADDER = [0, 1, 3, 7, 14, 30] // 복습 단계 → 다음 복습까지 일수
export type ReviewGrade = 'again' | 'hard' | 'steady' | 'good'

/** 복습 결과 등급: 틀림 → 처음부터, 찍기·힌트 → 한 단계 뒤로, 헷갈림 → 같은 간격 한 번 더, 확실 → 다음 단계 */
export function reviewGrade(e: Pick<Evidence, 'correct' | 'hint' | 'confidence'>): ReviewGrade {
  if (!e.correct) return 'again'
  if (e.hint || e.confidence === 'guess') return 'hard'
  if (e.confidence === 'unsure') return 'steady'
  return 'good'
}

/**
 * 다음 복습일
 *  - 실전에서 틀려 재학습 중인 개념은 3일 넘게 비우지 않음
 *  - 시험이 가까우면 간격을 '남은 기간의 20%' 이내로 줄이고, 마지막 복습은 시험 전날까지 끝나게 함
 *    (Cepeda 외 2008: 최적 복습 간격은 기억해야 할 기간의 약 10~20%)
 */
export function nextReview(stage: number, grade: ReviewGrade, today: string, o: { weak?: boolean; examDate?: string | null } = {}): { stage: number; due: string; days: number } {
  let s = grade === 'again' ? 1 : grade === 'hard' ? Math.max(1, stage - 1) : grade === 'steady' ? Math.max(1, stage) : Math.min(LADDER.length - 1, Math.max(1, stage) + 1)
  if (o.weak) s = Math.min(s, 2)
  let days = LADDER[s]
  if (o.examDate) {
    const left = diffDays(o.examDate, today)
    if (left > 1) {
      days = Math.min(days, Math.max(1, Math.round(left * 0.2)))
      if (days >= left) days = left - 1
    }
  }
  return { stage: s, due: addDays(today, days), days }
}

/** 며칠(3일 이상) 지나서 처음 다시 푼 문제 = 기억 유지 확인 */
export function retentionChecks(ev: Evidence[], gapDays = 3): Evidence[] {
  const out: Evidence[] = []
  let lastDate: string | null = null
  for (const e of ev) {
    if (e.kind === 'mock' || e.kind === 'mock_repeat') {
      lastDate = e.date
      continue
    }
    if (lastDate && e.date !== lastDate && diffDays(e.date, lastDate) >= gapDays) out.push(e)
    lastDate = e.date
  }
  return out
}

/* ───────────── 오답 원인 · 보완 학습 ───────────── */

/** 원인 자동 판정 (학습자가 직접 고르면 그 값을 씀) */
export function causeOf(e: { correct: boolean; hint: boolean; confidence: Confidence | null; timeMs: number | null; timeLimitMs: number | null; confusedWith: string | null; strongConcept: boolean }): ErrorCause | null {
  if (e.correct) {
    if (e.confidence === 'guess') return 'guess_correct'
    if (e.confidence === 'unsure') return 'unsure_correct'
    return null
  }
  if (e.timeLimitMs && (e.timeMs == null || e.timeMs >= e.timeLimitMs)) return 'time'
  if (e.confusedWith) return 'confusion'
  if (e.confidence === 'sure' && e.strongConcept) return 'careless'
  return 'concept'
}

export interface Remedy {
  label: string
  recap: boolean // 쉬운 설명 다시 보기
  compare: boolean // 헷갈린 개념과 비교 설명
  items: { delta: -1 | 0; after: number; why: string }[] // 같은 개념의 '새' 문제 (난이도 변화, 몇 문제 뒤에 낼지)
  timed: boolean // 시간 제한 연습 필요
}

/** 원인별 보완 학습 — 같은 문제를 다시 내지 않고 같은 개념의 새 문제로 확인 */
export function remedyFor(cause: ErrorCause): Remedy {
  switch (cause) {
    case 'concept':
      return { label: '쉬운 설명 → 한 단계 쉬운 새 문제 → 몇 문제 뒤 같은 난이도 새 문제', recap: true, compare: false, items: [{ delta: -1, after: 0, why: '기초 확인' }, { delta: 0, after: 2, why: '다시 확인' }], timed: false }
    case 'confusion':
      return { label: '헷갈린 개념과 비교 + 변형 문제', recap: false, compare: true, items: [{ delta: 0, after: 0, why: '구별 연습' }], timed: false }
    case 'careless':
      return { label: '비슷한 함정 문제 1개', recap: false, compare: false, items: [{ delta: 0, after: 1, why: '같은 함정 확인' }], timed: false }
    case 'time':
      return { label: '시간 제한 연습', recap: false, compare: false, items: [{ delta: 0, after: 1, why: '시간 안에 풀기' }], timed: true }
    case 'guess_correct':
      return { label: '찍어서 맞힘 → 새 문제로 다시 확인', recap: false, compare: false, items: [{ delta: 0, after: 1, why: '찍기 확인' }], timed: false }
    case 'unsure_correct':
      return { label: '헷갈림 → 몇 문제 뒤 새 문제로 검증', recap: false, compare: false, items: [{ delta: 0, after: 2, why: '검증' }], timed: false }
  }
}

/* ───────────── 재학습(취약) 판정 ───────────── */

export interface WeakCheck {
  weak: boolean
  reasons: string[]
  transferGap: boolean // 연습에선 맞히는데 실전에선 틀림
  recovering: boolean // 실전 오답 이후 새 실전형 문제로 회복 중
  recovery: Rate // 마지막 실전 오답 이후 새 실전형 문제
  mock: Rate // 최근 60일 실전 모의고사 (첫 응시)
}

const pct = (x: number | null) => (x == null ? '-' : `${Math.round(x * 100)}%`)

/**
 * 재학습 대상 판정
 *  1) 실전 모의고사 정답률 70% 미만 (3문항 이상) — 연습 숙련도와 무관하게 재학습
 *  2) 마지막 모의고사에서 이 개념을 2문항 이상 틀림
 *  3) 처음 보는 문제 최근 10개 정답률 50% 이하
 *  4) 같은 문제를 2번 이상 틀리고 아직 못 맞힌 문제 2개 이상
 *  5) 며칠 뒤 다시 풀었을 때 기억률 60% 미만
 * 실전 오답 이후 새 실전형 문제(레벨 3 이상) 6개 이상을 80% 넘게 맞히고, 그중 3개 이상이 유형을 숨긴 혼합 문제여야 1)·2)가 풀림
 */
export function weakCheck(ev: Evidence[], today: string, o: { repeatWrong: number; practiceRate: number | null }): WeakCheck {
  const since = addDays(today, -59)
  const mockItems = ev.filter((e) => e.kind === 'mock' && e.date >= since)
  const mock = rateOf(mockItems)
  const reasons: string[] = []
  // 마지막 실전 오답 이후의 새 실전형 문제
  let lastWrongAt = ''
  for (const e of mockItems) if (!e.correct && e.at > lastWrongAt) lastWrongAt = e.at
  const after = lastWrongAt ? ev.filter((e) => e.at > lastWrongAt && isExamLevel(e)) : []
  const recovery = rateOf(after)
  const recovered = recovery.n >= 6 && (recovery.strict ?? 0) >= 0.8 && after.filter((e) => e.mixed).length >= 3
  // 마지막 모의고사(응시 단위)
  const lastRef = mockItems.at(-1)?.ref
  const lastMock = lastRef ? mockItems.filter((e) => e.ref === lastRef) : []
  const lastMockWrong = lastMock.filter((e) => !e.correct).length

  let mockWeak = false
  if (mock.n >= 3 && (mock.rate ?? 1) < 0.7) {
    mockWeak = true
    reasons.push(`실전 모의고사 정답률 ${pct(mock.rate)} (${mock.correct}/${mock.n}문항)`)
  } else if (lastMockWrong >= 2) {
    mockWeak = true
    reasons.push(`최근 모의고사에서 ${lastMockWrong}문항 틀림`)
  }
  const transferGap = mockWeak && o.practiceRate != null && o.practiceRate >= 0.85
  if (transferGap) reasons.push(`연습 정답률 ${pct(o.practiceRate)}인데 실전에선 틀림 — 유형을 숨긴 혼합 연습 필요`)
  const recovering = mockWeak && recovered
  if (recovering) reasons.push(`실전 오답 이후 새 실전형 ${recovery.correct}/${recovery.n} 정답 — 다음 모의고사에서 확인`)

  const fresh = rateOf(ev.filter((e) => e.kind === 'new').slice(-10))
  const freshWeak = fresh.n >= 4 && (fresh.rate ?? 1) <= 0.5
  if (freshWeak) reasons.push(`처음 보는 문제 정답률 ${pct(fresh.rate)} (최근 ${fresh.n}문제)`)
  const repeatWeak = o.repeatWrong >= 2
  if (o.repeatWrong) reasons.push(`반복 오답 ${o.repeatWrong}문제`)
  const ret = rateOf(retentionChecks(ev).slice(-6))
  const retWeak = ret.n >= 3 && (ret.strict ?? 1) < 0.6
  if (retWeak) reasons.push(`며칠 뒤 기억률 ${pct(ret.strict)}`)

  return { weak: (mockWeak && !recovered) || freshWeak || repeatWeak || retWeak, reasons, transferGap, recovering, recovery, mock }
}
