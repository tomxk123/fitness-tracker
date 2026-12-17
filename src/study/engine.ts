// G-TELP 문법 적응형 학습 엔진 — 다음 문제 결정, 난이도 조절, 간격 복습, 오답 원인별 보완 학습
// 숙련도·재학습 판정은 study/model.ts (처음 보는 문제 + 실전 모의고사 기준), 공통 규칙은 learn/core.ts
import { addDays } from '../lib/date'
import { bandLevel, nextReview, remedyFor, reviewGrade, type Confidence, type ErrorCause, type LevelCheck } from '../learn/core'
import { ANSWERED, CARDS, CARD_MAP, CONCEPT_MAP, CURRICULUM, FRESH_GPT, QUESTION_MAP, type Question } from './content'
import type { StudyModel } from './model'
import type { AttemptMode, Block, BlockKind, SessionState, Step, StudyMode, StudyProgress } from './types'

export const INTERVALS = [0, 1, 3, 7, 14, 30] // review_stage → 다음 복습까지 일수

export const skillKey = (k: string) => `skill:${k}`
export const cardKey = (k: string) => `card:${k}`

export function blankProgress(key: string, kind: 'skill' | 'card'): StudyProgress {
  return {
    key,
    kind,
    subject: 'english',
    level: 1,
    mastery: 0,
    basic_attempts: 0,
    basic_correct: 0,
    exam_attempts: 0,
    exam_correct: 0,
    hint_count: 0,
    streak: 0,
    wrong_streak: 0,
    review_stage: 0,
    next_review_on: null,
    retention_checks: 0,
    retention_correct: 0,
    weak: false,
    status: 'new',
    introduced_at: null,
    last_seen_at: null,
  }
}

export type ProgressMap = Map<string, StudyProgress>
export const getP = (m: ProgressMap, key: string, kind: 'skill' | 'card') => m.get(key) ?? blankProgress(key, kind)

export interface AnswerInput {
  correct: boolean
  usedHint: boolean
  mode: AttemptMode
  /** 오늘 이 개념(카드)을 처음 확인하는 복습인가 (복습일이 된 개념의 첫 풀이) */
  firstReviewToday: boolean
  confidence?: Confidence | null
  fresh?: boolean // 처음 보는 문제
  check?: LevelCheck | null // 처음 보는 문제 최근 10개 기준 레벨 판정 (이 답 포함)
  effLevel?: number // 실전 결과로 조정된 레벨
  weak?: boolean // 이 답까지 반영한 재학습 여부
  score?: number | null // 이 답까지 반영한 실전 숙련도
  examDate?: string | null
}

export interface AnswerEffect {
  next: StudyProgress
  levelUp: boolean
  levelDown: boolean
  needRecap: boolean
  scheduledFirstReview: boolean
  reviewDays: number | null // 복습으로 처리됐으면 다음 복습까지 일수
}

/** 한 문제 결과를 학습 상태에 반영 */
export function applyAnswer(prev: StudyProgress, a: AnswerInput, today: string, nowIso: string): AnswerEffect {
  const p: StudyProgress = { ...prev }
  const isSkill = p.kind === 'skill'
  // 실전 모의고사 결과로 낮춘 레벨을 저장 상태에도 반영
  if (isSkill && a.effLevel && a.effLevel < p.level) p.level = a.effLevel
  // 숙련도: 개념은 실전 숙련도(처음 보는 문제·모의고사 기준), 카드는 최근 정답 가중 평균
  const credit = a.correct ? (a.usedHint || a.confidence === 'guess' ? 0.25 : a.confidence === 'unsure' ? 0.6 : 1) : 0
  if (isSkill && a.score != null) p.mastery = +(a.score / 100).toFixed(4)
  else if (!isSkill || a.score === undefined) p.mastery = +(Number(p.mastery) * 0.7 + credit * 0.3).toFixed(4)
  const exam = a.mode === 'practice' || a.mode === 'mock'
  if (exam) {
    p.exam_attempts += 1
    p.exam_correct += a.correct ? 1 : 0
  } else {
    p.basic_attempts += 1
    p.basic_correct += a.correct ? 1 : 0
  }
  if (a.usedHint) p.hint_count += 1
  if (p.status === 'new') {
    p.status = 'learning'
    p.introduced_at = nowIso
  }
  p.last_seen_at = nowIso

  let levelUp = false
  let levelDown = false
  let needRecap = false
  let scheduledFirstReview = false
  let reviewDays: number | null = null

  if (a.correct && !a.usedHint && a.confidence !== 'guess') {
    p.streak += 1
    p.wrong_streak = 0
  } else if (a.correct) {
    p.wrong_streak = 0 // 힌트·찍기: 정답이지만 실력 근거로 세지 않음
  } else {
    p.wrong_streak += 1
    p.streak = 0
  }

  // 레벨: 처음 보는 문제 최근 10개 기준으로만 조절 (같은 문제를 외워 맞힌 것으로는 오르지 않음)
  if (isSkill && a.mode !== 'mock' && a.fresh && a.check) {
    if (a.check.move === 'up' && p.level < 4) {
      p.level += 1
      p.streak = 0
      levelUp = true
    } else if (a.check.move === 'down' && p.level > 1) {
      p.level -= 1
      levelDown = true
      needRecap = true
    }
  }
  // 연속 2번 틀리면 쉬운 설명을 다시 보여 줌 (레벨은 위 규칙으로만 조절)
  if (p.wrong_streak >= 2) {
    needRecap = true
    p.wrong_streak = 0
  }

  // 간격 복습: 복습일이 된 개념의 오늘 첫 풀이 결과로 다음 복습일 결정
  if (a.firstReviewToday && prev.review_stage > 0) {
    const g = reviewGrade({ correct: a.correct, hint: a.usedHint, confidence: a.confidence ?? null })
    p.retention_checks += 1
    if (g === 'good' || g === 'steady') p.retention_correct += 1
    const nx = nextReview(prev.review_stage, g, today, { weak: isSkill ? a.weak : false, examDate: a.examDate })
    p.review_stage = nx.stage
    p.next_review_on = nx.due
    reviewDays = nx.days
    if (g === 'again') p.weak = true
    if (p.status !== 'mastered') p.status = 'reviewing'
  } else if (!isSkill && !a.firstReviewToday && !a.correct) {
    p.next_review_on = addDays(today, 1)
  }

  // 처음 익힌 유형 → 다음 날 첫 복습 예약
  if (isSkill && p.review_stage === 0 && p.level >= 2 && p.basic_correct + p.exam_correct >= 3) {
    p.review_stage = 1
    p.next_review_on = addDays(today, 1)
    p.status = 'reviewing'
    scheduledFirstReview = true
  }
  if (!isSkill && p.review_stage === 0) {
    p.review_stage = 1
    p.next_review_on = addDays(today, 1)
    p.status = 'reviewing'
  }

  // 재학습 / 숙달
  if (isSkill) {
    if (a.weak !== undefined) p.weak = a.weak || (!!p.weak && !a.correct)
    if (!p.weak && (a.score ?? 0) >= 80 && p.review_stage >= 4 && p.level >= 3) p.status = 'mastered'
    else if (p.status === 'mastered' && (p.weak || (a.score ?? 100) < 70)) p.status = 'reviewing'
  } else {
    const attempts = p.basic_attempts + p.exam_attempts
    if (attempts >= 4 && Number(p.mastery) < 0.5) p.weak = true
    if (Number(p.mastery) >= 0.75 && a.correct && attempts >= 5) p.weak = false
    if (p.review_stage >= 4 && Number(p.mastery) >= 0.8) {
      p.status = 'mastered'
      p.weak = false
    } else if (p.status === 'mastered' && Number(p.mastery) < 0.6) p.status = 'reviewing'
  }

  return { next: p, levelUp, levelDown, needRecap, scheduledFirstReview, reviewDays }
}

/* ------------------------------------------------------------------ */
/* 오늘의 학습 계획                                                     */
/* ------------------------------------------------------------------ */

export interface PlanSummary {
  dueCards: string[]
  dueSkills: string[]
  learnSkill: string | null
  weakSkills: string[]
  mixSkills: string[] // 유형 숨긴 혼합에 넣을 개념 (우선순위 높은 순)
  practiceUnlocked: boolean
  mockUnlocked: boolean
}

export function analyze(m: StudyModel, progress: ProgressMap, today: string): PlanSummary {
  const introduced = m.list.filter((s) => s.introduced)
  const dueSkills = introduced
    .filter((s) => s.dueOn && s.dueOn <= today)
    .sort((a, b) => Number(b.weak) - Number(a.weak) || a.dueOn!.localeCompare(b.dueOn!) || b.priority - a.priority)
    .map((s) => s.skill)
  const dueCards = [...progress.values()]
    .filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= today && CARD_MAP.has(p.key.slice(5)))
    .sort((a, b) => Number(b.weak) - Number(a.weak) || a.next_review_on!.localeCompare(b.next_review_on!))
    .map((p) => p.key.slice(5))
  // 계속 쌓을 유형: 아직 레벨 3 미만인 학습 중 유형 중 우선순위가 가장 높은 것 → 없으면 커리큘럼 순서상 첫 새 유형
  const building = introduced.filter((s) => s.level < 3 && s.state !== 'confirmed').sort((a, b) => b.priority - a.priority)[0]
  const fresh = m.list.filter((s) => !s.introduced).sort((a, b) => b.priority - a.priority)[0]
  const learnSkill = (building ?? fresh)?.skill ?? null
  const ranked = [...introduced].filter((s) => s.state !== 'confirmed').sort((a, b) => b.priority - a.priority)
  return {
    dueCards,
    dueSkills,
    learnSkill,
    weakSkills: ranked.map((s) => s.skill),
    mixSkills: [...introduced].sort((a, b) => b.priority - a.priority).map((s) => s.skill),
    practiceUnlocked: introduced.length >= 2,
    mockUnlocked: introduced.length >= 4,
  }
}

const block = (kind: BlockKind, n: number, skills: string[] = [], cards: string[] = []): Block => ({ kind, skills, cards, remaining: n, total: n })

/**
 * 유형을 숨긴 혼합 순서: 우선순위가 높은(실전에서 틀린·취약) 개념이 더 자주 나오되, 같은 개념이 연달아 나오지 않게 섞음.
 * (Rohrer & Taylor 2007, Rohrer 2012 — 섞어서 풀어야 '어떤 유형인지 고르는 능력'이 생겨 실전 정답률이 오름)
 */
export function mixSequence(skills: string[], n: number, weight: (s: string) => number): string[] {
  const out: string[] = []
  if (!skills.length) return out
  const used = new Map<string, number>()
  for (let i = 0; i < n; i++) {
    const prev = out[out.length - 1]
    const pool = skills.length > 1 ? skills.filter((s) => s !== prev) : skills
    const score = (s: string) => (0.2 + weight(s)) / (1 + (used.get(s) ?? 0)) + Math.random() * 0.15
    const s = pool.sort((a, b) => score(b) - score(a))[0]
    out.push(s)
    used.set(s, (used.get(s) ?? 0) + 1)
  }
  return out
}

/**
 * 한 개념 집중 보완: 실전에서 틀린 개념은 '개념 다시 보기 → 같은 개념 새 실전형 → 다른 유형과 섞어 구별' 순서,
 * 그 밖에는 개념 확인부터 현재 수준의 새 문제
 */
export function remedialBlocks(m: StudyModel, skill: string): Block[] {
  const s = m.skills.get(skill)
  const others = m.list.filter((x) => x.introduced && x.skill !== skill).map((x) => x.skill)
  if (s && (s.transferGap || s.mock.n >= 3) && others.length) {
    return [{ ...block('learn', 4, [skill]), concept: true }, block('mixed', 6, mixSequence([skill, ...others], 6, (k) => (k === skill ? 2 : 0.3)))]
  }
  return [{ ...block('learn', 8, [skill]), concept: !s?.introduced || (s?.fresh.rate ?? 1) < 0.6 || !!s?.weak }]
}

/** 실전 문법 1문항 권장 시간 (26문항을 약 20분 안에) */
export const EXAM_PACE_MS = 45_000

/**
 * Lv.5 실전 타임어택: 실전형(레벨 4) 새 문제를 유형을 숨기고 섞어, 문제당 제한 시간 안에 풀기.
 * 시간이 지나면 빈칸으로 제출되고 원인은 '시간 부족'으로 기록 → 시간 부족이 잦은 유형은 계획에 더 배정
 */
export function timedBlocks(m: StudyModel, n = 10, limitMs = EXAM_PACE_MS): Block[] {
  const skills = m.list.filter((s) => s.introduced).map((s) => s.skill)
  if (!skills.length) return []
  return [{ ...block('practice', n, mixSequence(skills, n, (k) => m.skills.get(k)?.priority ?? 0.5)), timeLimitMs: limitMs }]
}

/** 학습 시간·모드에 맞춰 블록 구성 */
export function buildPlan(mode: StudyMode, minutes: number, m: StudyModel, progress: ProgressMap, today: string, retrySkill?: string): Block[] {
  const a = analyze(m, progress, today)
  const learnedSkills = m.list.filter((s) => s.introduced).map((s) => s.skill)
  const prio = (s: string) => m.skills.get(s)?.priority ?? 0.5
  // 복습할 카드가 적으면 이미 배운 유형의 카드 중 오래 안 본 것으로 채움
  const fillCards = (n: number) => {
    const list = [...a.dueCards]
    if (list.length < n) {
      const extra = CARDS.filter((c) => learnedSkills.includes(c.skill) && !list.includes(c.key))
        .sort((x, y) => (progress.get(cardKey(x.key))?.last_seen_at ?? '').localeCompare(progress.get(cardKey(y.key))?.last_seen_at ?? ''))
        .map((c) => c.key)
      list.push(...extra.slice(0, n - list.length))
    }
    return list.slice(0, n)
  }
  const blocks: Block[] = []
  const add = (b: Block) => b.remaining > 0 && blocks.push(b)
  const learn = (n: number) => a.learnSkill && add(block('learn', n, [a.learnSkill]))
  const weak = (n: number) => {
    const sk = a.weakSkills.filter((s) => s !== a.learnSkill).slice(0, 3)
    if (sk.length) return add(block('weak', n, sk))
    // 아직 약점을 판단할 유형이 없으면 개념 학습 블록을 늘림 (같은 블록이 두 번 나오지 않게)
    const lb = blocks.find((b) => b.kind === 'learn')
    if (lb) {
      lb.remaining += n
      lb.total += n
    } else learn(n)
  }
  const review = (max: number) => add(block('review', Math.min(max, a.dueSkills.length), a.dueSkills.slice(0, max)))
  const cards = (n: number) => {
    const c = fillCards(n)
    add(block('cards', c.length, [], c))
  }
  const mixed = (n: number) => {
    if (!a.practiceUnlocked) return weak(n)
    add(block('mixed', n, mixSequence(a.mixSkills, n, prio)))
  }
  const exam = (n: number) => a.practiceUnlocked && add(block('practice', n, mixSequence(learnedSkills, n, () => 0.5)))

  const md = mode === 'daily' ? (minutes <= 5 ? 'm5d' : minutes <= 12 ? 'm10d' : minutes <= 25 ? 'm20d' : minutes <= 45 ? 'm30' : 'm60') : mode
  switch (md) {
    case 'm3':
      cards(8)
      review(1)
      if (!blocks.length) learn(3)
      break
    case 'm5':
      weak(5)
      break
    case 'm5d':
      cards(3)
      review(1)
      weak(3)
      break
    case 'm10':
      learn(6)
      break
    case 'm10d':
      cards(4)
      review(2)
      learn(5)
      mixed(3)
      break
    case 'm20d':
      cards(6)
      review(3)
      learn(7)
      mixed(5)
      break
    case 'm30':
      cards(6)
      review(4)
      learn(8)
      weak(4)
      mixed(6)
      break
    case 'm60':
      cards(10)
      review(6)
      learn(10)
      weak(6)
      mixed(8)
      if (a.mockUnlocked) exam(10)
      break
    case 'retry':
      if (retrySkill) add(block('weak', 5, [retrySkill]))
      break
    case 'gpt':
      break
  }
  if (mode === 'gpt') {
    const ids = FRESH_GPT.slice(0, 20)
    if (ids.length) blocks.push({ ...block('fresh', ids.length), qids: ids })
  } else if (mode === 'daily' && FRESH_GPT.length) {
    const ids = FRESH_GPT.slice(0, 10)
    blocks.push({ ...block('fresh', ids.length), qids: ids })
  }
  if (!blocks.length && a.learnSkill) learn(5)
  return blocks
}

export function newSessionState(blocks: Block[], m: StudyModel): SessionState {
  const before: SessionState['before'] = {}
  for (const s of m.list) if (s.introduced || s.score != null) before[s.skill] = { level: s.level, score: s.score ?? -1 }
  const conceptSteps = blocks.filter((b) => b.kind === 'learn').length
  return {
    v: 1,
    blocks,
    current: null,
    answeredStep: null,
    totalSteps: blocks.reduce((s, b) => s + b.total, 0) + conceptSteps,
    doneSteps: 0,
    shown: [],
    conceptShown: [],
    retries: [],
    retryCount: {},
    recapQueue: [],
    compareQueue: [],
    reviewed: [],
    log: [],
    before,
    finished: false,
  }
}

/* ------------------------------------------------------------------ */
/* 다음 문제 고르기                                                     */
/* ------------------------------------------------------------------ */

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * 문제 고르기: ① 처음 보는 문제 (현재 레벨 → 한 단계 위 → 아래) ② 이미 푼 문제 (현재 레벨 → 아래 → 위)
 * 같은 개념의 '새' 문제를 먼저 내야 외운 답이 아니라 실력을 확인할 수 있음
 */
export function pickQuestion(skill: string, level: number, shown: string[], preferCard?: string): Question | null {
  const c = CONCEPT_MAP.get(skill)
  if (!c) return null
  const lv = (xs: number[]) => xs.filter((l) => l >= 1 && l <= 4)
  const notShown = c.questions.filter((q) => !shown.includes(q.id))
  for (const l of lv([level, level + 1, level - 1, level + 2, level - 2])) {
    const pool = notShown.filter((q) => q.level === l && !ANSWERED.has(q.id))
    if (pool.length) {
      const pref = preferCard ? pool.filter((q) => q.card === preferCard) : []
      const gpt = pool.filter((q) => FRESH_GPT.includes(q.id))
      return shuffle(pref.length ? pref : gpt.length ? gpt : pool)[0]
    }
  }
  for (const l of lv([level, level - 1, level + 1, level - 2, level + 2])) {
    const pool = notShown.filter((q) => q.level === l)
    if (pool.length) {
      const pref = preferCard ? pool.filter((q) => q.card === preferCard) : []
      return shuffle(pref.length ? pref : pool)[0]
    }
  }
  // 모두 봤으면 최근 3개를 제외하고 다시
  const recent = shown.slice(-3)
  const pool = c.questions.filter((q) => q.level === level && !recent.includes(q.id))
  return pool.length ? shuffle(pool)[0] : c.questions.length ? shuffle(c.questions)[0] : null
}

const qStep = (skill: string, q: Question, mode: AttemptMode, o: { hideType?: boolean; exam?: boolean; why?: string; timeLimitMs?: number } = {}): Step => ({
  t: 'q',
  skill,
  qid: q.id,
  mode,
  order: shuffle(q.choices),
  hintAllowed: mode !== 'practice' && mode !== 'mock',
  ...(o.hideType ? { hideType: true } : {}),
  ...(o.exam ? { exam: true } : {}),
  ...(o.why ? { why: o.why } : {}),
  ...(o.timeLimitMs ? { timeLimitMs: o.timeLimitMs } : {}),
})

/** 이번 세션에서 이 개념을 맞혔는지 기록 (최근 순) */
const recentOf = (state: SessionState, skill: string) => state.log.filter((l) => l.skill === skill && l.id.indexOf('card:') !== 0).map((l) => l.correct)

/** 다음 단계 결정 (state 를 직접 갱신) */
export function advance(state: SessionState, progress: ProgressMap, levelOf?: (skill: string) => number): Step | null {
  state.answeredStep = null
  const baseLevel = (skill: string) => levelOf?.(skill) ?? getP(progress, skillKey(skill), 'skill').level
  // 연습 정답률 70~80% 유지: 이번 세션 최근 결과로 한 단계 위·아래 조정
  const level = (skill: string) => bandLevel(baseLevel(skill), recentOf(state, skill))
  // 1) 쉬운 재설명 → 2) 헷갈린 문법 비교 → 3) 보완 문제 (몇 문제 뒤에 낼 것은 때가 되면)
  const recap = state.recapQueue.shift()
  if (recap) return (state.current = { t: 'recap', skill: recap })
  const cmp = state.compareQueue?.shift()
  if (cmp) return (state.current = { t: 'compare', skill: cmp.skill, other: cmp.other })
  const ready = state.retries.findIndex((r) => (r.after ?? 0) <= state.doneSteps)
  const blocksLeft = state.blocks.some((b) => b.remaining > 0)
  const ri = ready >= 0 ? ready : !blocksLeft && state.retries.length ? 0 : -1
  if (ri >= 0) {
    const retry = state.retries.splice(ri, 1)[0]
    const q = pickQuestion(retry.skill, retry.level, state.shown, retry.card)
    if (q) return (state.current = qStep(retry.skill, q, retry.mode, { hideType: retry.hideType, why: retry.why }))
  }
  // 4) 블록 순서대로
  while (state.blocks.length) {
    const b = state.blocks[0]
    if (b.remaining <= 0) {
      state.blocks.shift()
      continue
    }
    const idx = b.total - b.remaining
    if (b.kind === 'cards') {
      b.remaining -= 1
      const key = b.cards[idx]
      const card = CARD_MAP.get(key)
      if (!card) continue
      return (state.current = { t: 'card', card: key, order: shuffle(card.choices) })
    }
    if (b.kind === 'learn') {
      const skill = b.skills[0]
      const p = getP(progress, skillKey(skill), 'skill')
      const needsConcept = !state.conceptShown.includes(skill) && (b.concept || p.status === 'new' || p.basic_attempts < 6 || baseLevel(skill) <= 1)
      if (needsConcept) {
        state.conceptShown.push(skill)
        return (state.current = { t: 'concept', skill })
      }
      if (!state.conceptShown.includes(skill)) {
        state.conceptShown.push(skill)
        state.doneSteps += 1 // 개념 단계 생략분
      }
      b.remaining -= 1
      const q = pickQuestion(skill, level(skill), state.shown)
      if (q) return (state.current = qStep(skill, q, 'learn'))
      continue
    }
    if (b.kind === 'fresh') {
      const q = QUESTION_MAP.get(b.qids?.[idx] ?? '')
      if (!q || state.shown.includes(q.id)) {
        b.remaining -= 1
        continue
      }
      const p = getP(progress, skillKey(q.skill), 'skill')
      if (p.status === 'new' && !state.conceptShown.includes(q.skill)) {
        state.conceptShown.push(q.skill)
        state.totalSteps += 1
        return (state.current = { t: 'concept', skill: q.skill })
      }
      b.remaining -= 1
      return (state.current = qStep(q.skill, q, q.level === 4 ? 'practice' : p.status === 'new' ? 'learn' : 'weak', q.level === 4 ? { hideType: true } : {}))
    }
    b.remaining -= 1
    const skill = b.kind === 'review' ? b.skills[idx] : b.skills[idx % b.skills.length]
    if (!skill) continue
    if (b.kind === 'review') {
      const q = pickQuestion(skill, level(skill), state.shown)
      if (q) return (state.current = qStep(skill, q, 'review'))
    } else if (b.kind === 'weak') {
      const q = pickQuestion(skill, level(skill), state.shown)
      if (q) return (state.current = qStep(skill, q, 'weak'))
    } else if (b.kind === 'mixed') {
      // 유형을 숨긴 혼합: 개념별 현재 수준에서 새 문제, 틀리면 원인별 보완
      const q = pickQuestion(skill, level(skill), state.shown)
      if (q) return (state.current = qStep(skill, q, 'practice', { hideType: true }))
    } else {
      // 실전처럼 푸는 혼합 세트(practice·mock): 실전형(레벨 4), 유형 숨김, 힌트·보완 없음
      const q = pickQuestion(skill, 4, state.shown)
      if (q) return (state.current = qStep(skill, q, 'practice', { hideType: true, exam: true, timeLimitMs: b.timeLimitMs }))
    }
  }
  state.current = null
  state.finished = true
  return null
}

/** 답을 고른 뒤 세션 기록 갱신 */
export function recordInSession(state: SessionState, step: Extract<Step, { t: 'q' } | { t: 'card' }>, correct: boolean) {
  const id = step.t === 'q' ? step.qid : `card:${step.card}`
  const skill = step.t === 'q' ? step.skill : CARD_MAP.get(step.card)?.skill ?? ''
  const mode: AttemptMode = step.t === 'q' ? step.mode : 'card'
  state.shown.push(id)
  state.doneSteps += 1
  state.log.push({ id, skill, correct, mode })
  if (step.t === 'q' && !state.reviewed.includes(skill)) state.reviewed.push(skill)
  if (step.t === 'card' && !state.reviewed.includes(id)) state.reviewed.push(id)
}

/**
 * 오답 원인별 보완 학습 예약 (다음 버튼을 누를 때 — 학습자가 원인을 고쳐 고를 수 있게)
 * 같은 문제를 다시 내지 않고 같은 개념의 새 문제로 확인. 실전처럼 푸는 세트에서는 하지 않음 (끝난 뒤 오답노트·계획에 반영)
 */
export function queueRemedy(state: SessionState, step: Extract<Step, { t: 'q' }>, cause: ErrorCause | null, o: { needRecap: boolean; confusedWith: string | null }) {
  if (step.exam || step.mode === 'mock') return null
  const skill = step.skill
  const want = cause ? remedyFor(cause) : null
  if (!want && !o.needRecap) return null
  const q = QUESTION_MAP.get(step.qid)
  const n = state.retryCount[skill] ?? 0
  let added = 0
  // 쉬운 재설명은 개념마다 세션에 한 번 (연속으로 틀리거나 레벨이 내려가면 다시)
  const recapped = state.recapped?.includes(skill)
  if ((o.needRecap || (want?.recap && !recapped)) && !state.recapQueue.includes(skill)) {
    state.recapQueue.push(skill)
    state.recapped = [...(state.recapped ?? []), skill]
    added++
  }
  if (want?.compare && CONCEPT_MAP.has(o.confusedWith ?? skill)) {
    state.compareQueue = [...(state.compareQueue ?? []), { skill, other: o.confusedWith && o.confusedWith !== skill ? o.confusedWith : null }]
    added++
  }
  if (want && n < 3) {
    const mode: AttemptMode = step.mode === 'learn' ? 'learn' : step.mode === 'practice' ? 'practice' : 'weak'
    for (const it of want.items.slice(0, 3 - n)) {
      const lvl = Math.min(4, Math.max(1, (q?.level ?? 1) + it.delta))
      state.retries.push({ skill, level: lvl, card: q?.card, mode, after: state.doneSteps + it.after, why: it.why, hideType: !!step.hideType && cause !== 'concept' })
      state.retryCount[skill] = (state.retryCount[skill] ?? 0) + 1
      added++
    }
  }
  state.totalSteps += added
  return want
}

export function describePlan(blocks: Block[]): string[] {
  const lines: string[] = []
  for (const b of blocks) {
    if (b.kind === 'cards') lines.push(`암기 카드 복습 ${b.total}개`)
    if (b.kind === 'review') lines.push(`간격 복습: ${b.skills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ')}`)
    if (b.kind === 'learn') lines.push(`개념 학습: ${CONCEPT_MAP.get(b.skills[0])?.title} (${b.total}문제)`)
    if (b.kind === 'weak') lines.push(`약점 보강: ${b.skills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ')} (${b.total}문제)`)
    if (b.kind === 'mixed') lines.push(`유형 숨긴 혼합 ${b.total}문제`)
    if (b.kind === 'practice') lines.push(`실전형 혼합 ${b.total}문제`)
    if (b.kind === 'mock') lines.push(`미니 모의고사 ${b.total}문제`)
    if (b.kind === 'fresh') lines.push(`새로 추가된 문제 ${b.total}개`)
  }
  return lines
}

export const MODE_INFO: Record<StudyMode, { label: string; minutes: number; desc: string }> = {
  daily: { label: '오늘의 공부', minutes: 20, desc: '복습 → 새 개념 → 유형 숨긴 혼합 순서로 자동 구성' },
  m3: { label: '3분', minutes: 3, desc: '핵심 암기 · 복습' },
  m5: { label: '5분', minutes: 5, desc: '재학습 유형 문제' },
  m10: { label: '10분', minutes: 10, desc: '개념 학습' },
  m30: { label: '30분', minutes: 30, desc: '집중 학습' },
  m60: { label: '60분', minutes: 60, desc: '종합 학습' },
  retry: { label: '다시 풀기', minutes: 5, desc: '틀린 유형 집중' },
  gpt: { label: '새 문제', minutes: 10, desc: 'ChatGPT·Claude가 추가한 새 문제' },
}

/* ------------------------------------------------------------------ */
/* 유형 선택 학습                                                       */
/* ------------------------------------------------------------------ */

export interface SkillPlanOptions {
  count?: number
  gptOnly?: boolean
  concept?: boolean
}

/** 사용자가 고른 한 유형만: 개념(필요 시) → 현재 레벨부터 적응형 문제 */
export function buildSkillPlan(skill: string, opts: SkillPlanOptions = {}): Block[] {
  const count = opts.count ?? 8
  if (opts.gptOnly) {
    const fresh = FRESH_GPT.filter((id) => QUESTION_MAP.get(id)?.skill === skill)
    const all = CONCEPT_MAP.get(skill)?.questions.filter((q) => q.source === 'gpt').map((q) => q.id) ?? []
    const ids = (fresh.length ? fresh : all).slice(0, Math.max(count, 10))
    return ids.length ? [{ ...block('fresh', ids.length), qids: ids }] : []
  }
  return [{ ...block('learn', count, [skill]), concept: !!opts.concept }]
}

export interface SkillInventory {
  total: number
  remainingAll: number
  byLevel: { level: number; total: number; remaining: number; gpt: number }[]
  gptTotal: number
  gptFresh: number
}

/** 유형별 문제 수 · 아직 안 푼 문제 수 (기본 문제은행 + ChatGPT·Claude 문제) */
export function skillInventory(skill: string, answered: Set<string>): SkillInventory {
  const qs = CONCEPT_MAP.get(skill)?.questions ?? []
  const byLevel = [1, 2, 3, 4].map((level) => {
    const l = qs.filter((q) => q.level === level)
    return { level, total: l.length, remaining: l.filter((q) => !answered.has(q.id)).length, gpt: l.filter((q) => q.source === 'gpt').length }
  })
  const gpt = qs.filter((q) => q.source === 'gpt')
  return {
    total: qs.length,
    remainingAll: qs.filter((q) => !answered.has(q.id)).length,
    byLevel,
    gptTotal: gpt.length,
    gptFresh: gpt.filter((q) => !answered.has(q.id)).length,
  }
}

export const curriculumKeys = () => CURRICULUM.map((c) => c.key)
