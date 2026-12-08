// 적응형 학습 엔진 — 다음 학습 결정, 난이도 조절, 간격 복습(1·3·7·14·30일)
import { addDays } from '../lib/date'
import { ANSWERED, CARDS, CARD_MAP, CONCEPT_MAP, CURRICULUM, FRESH_GPT, QUESTION_MAP, type Question } from './content'
import type { AttemptMode, Block, BlockKind, SessionState, Step, StudyMode, StudyProgress } from './types'

export const INTERVALS = [0, 1, 3, 7, 14, 30] // review_stage → 다음 복습까지 일수
const LEVEL_UP_STREAK: Record<number, number> = { 1: 2, 2: 2, 3: 3 }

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

/** 숙련도(0~100): 레벨 35% + 최근 정답률 45% + 며칠 후 기억률 20% */
export function skillScore(p: StudyProgress | undefined): number {
  if (!p || p.status === 'new') return 0
  const retention = p.retention_checks ? p.retention_correct / p.retention_checks : p.mastery
  return Math.round(100 * (0.35 * ((p.level - 1) / 3) + 0.45 * Number(p.mastery) + 0.2 * retention))
}

export const basicRate = (p?: StudyProgress) => (p && p.basic_attempts ? p.basic_correct / p.basic_attempts : null)
export const examRate = (p?: StudyProgress) => (p && p.exam_attempts ? p.exam_correct / p.exam_attempts : null)

export interface AnswerInput {
  correct: boolean
  usedHint: boolean
  mode: AttemptMode
  firstReviewToday: boolean
}

export interface AnswerEffect {
  next: StudyProgress
  levelUp: boolean
  levelDown: boolean
  needRecap: boolean
  scheduledFirstReview: boolean
}

/** 한 문제 결과를 학습 상태에 반영 */
export function applyAnswer(prev: StudyProgress, a: AnswerInput, today: string, nowIso: string): AnswerEffect {
  const p: StudyProgress = { ...prev }
  const score = a.correct ? (a.usedHint ? 0.5 : 1) : 0
  p.mastery = +(Number(p.mastery) * 0.7 + score * 0.3).toFixed(4)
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

  if (a.correct && !a.usedHint) {
    p.streak += 1
    p.wrong_streak = 0
  } else if (a.correct) {
    p.wrong_streak = 0 // 힌트 사용: 정답이지만 레벨업 근거로는 세지 않음
  } else {
    p.wrong_streak += 1
    p.streak = 0
  }

  // 레벨 조절 (기초·복습·약점 학습에서만; 실전 문제는 측정용)
  if (!exam && p.kind === 'skill') {
    const need = LEVEL_UP_STREAK[p.level]
    if (need && p.streak >= need) {
      p.level += 1
      p.streak = 0
      levelUp = true
    }
    if (p.wrong_streak >= 2) {
      needRecap = true
      if (p.level > 1) {
        p.level -= 1
        levelDown = true
      }
      p.wrong_streak = 0
    }
  }

  // 간격 복습: 복습 날 첫 확인 결과로 다음 복습일 결정
  if ((a.mode === 'review' || a.mode === 'card') && a.firstReviewToday && prev.review_stage > 0) {
    p.retention_checks += 1
    if (a.correct && !a.usedHint) {
      p.retention_correct += 1
      p.review_stage = Math.min(5, Math.max(1, p.review_stage) + 1)
    } else {
      p.review_stage = 1
      p.weak = true
    }
    p.next_review_on = addDays(today, INTERVALS[p.review_stage])
    if (p.status !== 'mastered') p.status = 'reviewing'
  } else if (a.mode === 'card' && !a.firstReviewToday && !a.correct) {
    p.next_review_on = addDays(today, 1)
  }

  // 처음 익힌 유형 → 다음 날 첫 복습 예약
  if (p.kind === 'skill' && p.review_stage === 0 && p.level >= 2 && p.basic_correct >= 3) {
    p.review_stage = 1
    p.next_review_on = addDays(today, 1)
    p.status = 'reviewing'
    scheduledFirstReview = true
  }
  if (p.kind === 'card' && p.review_stage === 0) {
    p.review_stage = 1
    p.next_review_on = addDays(today, 1)
    p.status = 'reviewing'
  }

  // 취약 / 숙달 판정
  const attempts = p.basic_attempts + p.exam_attempts
  if (attempts >= 4 && Number(p.mastery) < 0.5) p.weak = true
  if (Number(p.mastery) >= 0.75 && p.wrong_streak === 0 && a.correct && !a.usedHint && attempts >= 5) p.weak = false
  if (p.review_stage >= 4 && (p.kind === 'card' || p.level >= 3) && Number(p.mastery) >= 0.8) {
    p.status = 'mastered'
    p.weak = false
  } else if (p.status === 'mastered' && Number(p.mastery) < 0.6) {
    p.status = 'reviewing'
  }

  return { next: p, levelUp, levelDown, needRecap, scheduledFirstReview }
}

/* ------------------------------------------------------------------ */
/* 오늘의 학습 계획                                                     */
/* ------------------------------------------------------------------ */

export interface PlanSummary {
  dueCards: string[]
  dueSkills: string[]
  learnSkill: string | null
  weakSkills: string[]
  practiceUnlocked: boolean
  mockUnlocked: boolean
}

export function analyze(progress: ProgressMap, today: string): PlanSummary {
  const skills = CURRICULUM.map((c) => ({ c, p: progress.get(skillKey(c.key)) }))
  const introduced = skills.filter((s) => s.p && s.p.status !== 'new')
  const dueSkills = introduced
    .filter((s) => s.p!.next_review_on && s.p!.next_review_on <= today)
    .sort((a, b) => Number(b.p!.weak) - Number(a.p!.weak) || a.p!.next_review_on!.localeCompare(b.p!.next_review_on!))
    .map((s) => s.c.key)
  const dueCards = [...progress.values()]
    .filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= today && CARD_MAP.has(p.key.slice(5)))
    .sort((a, b) => Number(b.weak) - Number(a.weak) || a.next_review_on!.localeCompare(b.next_review_on!))
    .map((p) => p.key.slice(5))
  // 새로 배울/계속 쌓을 유형: 학습 중이면서 아직 레벨 3 미만 → 없으면 커리큘럼 순서상 첫 새 유형
  const building = skills.find((s) => s.p && s.p.status === 'learning' && s.p.level < 3)
  const fresh = skills.find((s) => !s.p || s.p.status === 'new')
  const learnSkill = (building ?? fresh)?.c.key ?? null
  const weakSkills = introduced
    .filter((s) => s.p!.status !== 'mastered' || s.p!.weak)
    .sort((a, b) => Number(b.p!.weak) - Number(a.p!.weak) || skillScore(a.p) - skillScore(b.p))
    .map((s) => s.c.key)
  const strong = introduced.filter((s) => s.p!.level >= 3)
  const avgMastery = introduced.length ? introduced.reduce((a, s) => a + Number(s.p!.mastery), 0) / introduced.length : 0
  return {
    dueCards,
    dueSkills,
    learnSkill,
    weakSkills,
    practiceUnlocked: strong.length >= 2,
    mockUnlocked: introduced.length >= 4 && avgMastery >= 0.6,
  }
}

const block = (kind: BlockKind, n: number, skills: string[] = [], cards: string[] = []): Block => ({ kind, skills, cards, remaining: n, total: n })

/** 학습 시간·모드에 맞춰 블록 구성 */
export function buildPlan(mode: StudyMode, minutes: number, progress: ProgressMap, today: string, retrySkill?: string): Block[] {
  const a = analyze(progress, today)
  const learnedSkills = CURRICULUM.filter((c) => {
    const p = progress.get(skillKey(c.key))
    return p && p.status !== 'new'
  }).map((c) => c.key)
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
  const practice = (n: number) => a.practiceUnlocked && add(block('practice', n, learnedSkills))

  const m = mode === 'daily' ? (minutes <= 5 ? 'm5d' : minutes <= 12 ? 'm10d' : minutes <= 25 ? 'm20d' : minutes <= 45 ? 'm30' : 'm60') : mode
  switch (m) {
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
      break
    case 'm20d':
      cards(6)
      review(3)
      learn(7)
      weak(3)
      break
    case 'm30':
      cards(6)
      review(4)
      learn(8)
      weak(4)
      practice(4)
      break
    case 'm60':
      cards(10)
      review(6)
      learn(10)
      weak(6)
      practice(6)
      if (a.mockUnlocked) add(block('mock', 10, learnedSkills))
      else if (!a.practiceUnlocked) {
        const w = blocks.find((b) => b.kind === 'weak') ?? blocks.find((b) => b.kind === 'learn')
        if (w) {
          w.remaining += 6
          w.total += 6
        }
      }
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

export function newSessionState(blocks: Block[], progress: ProgressMap): SessionState {
  const before: SessionState['before'] = {}
  for (const c of CURRICULUM) {
    const p = progress.get(skillKey(c.key))
    if (p) before[c.key] = { level: p.level, score: skillScore(p) }
  }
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

export function pickQuestion(skill: string, level: number, shown: string[], preferCard?: string): Question | null {
  const c = CONCEPT_MAP.get(skill)
  if (!c) return null
  const order = [level, level - 1, level + 1, level - 2, level + 2].filter((l) => l >= 1 && l <= 4)
  for (const l of order) {
    const pool = c.questions.filter((q) => q.level === l && !shown.includes(q.id))
    if (pool.length) {
      const pref = preferCard ? pool.filter((q) => q.card === preferCard) : []
      const fresh = pool.filter((q) => FRESH_GPT.includes(q.id))
      const unseen = pool.filter((q) => !ANSWERED.has(q.id))
      // 우선순위: 연결 카드 > 안 푼 ChatGPT 문제 > 안 푼 문제 > 이미 푼 문제
      return shuffle(pref.length ? pref : fresh.length ? fresh : unseen.length ? unseen : pool)[0]
    }
  }
  // 모두 봤으면 최근 3개를 제외하고 다시
  const recent = shown.slice(-3)
  const pool = c.questions.filter((q) => q.level === level && !recent.includes(q.id))
  return pool.length ? shuffle(pool)[0] : shuffle(c.questions)[0]
}

const qStep = (skill: string, q: Question, mode: AttemptMode): Step => ({
  t: 'q',
  skill,
  qid: q.id,
  mode,
  order: shuffle(q.choices),
  hintAllowed: mode !== 'practice' && mode !== 'mock',
})

/** 다음 단계 결정 (state 를 직접 갱신) */
export function advance(state: SessionState, progress: ProgressMap): Step | null {
  state.answeredStep = null
  // 1) 재설명 → 2) 낮춘 난이도로 재도전
  const recap = state.recapQueue.shift()
  if (recap) return (state.current = { t: 'recap', skill: recap })
  const retry = state.retries.shift()
  if (retry) {
    const q = pickQuestion(retry.skill, retry.level, state.shown, retry.card)
    if (q) return (state.current = qStep(retry.skill, q, retry.mode))
  }
  // 3) 블록 순서대로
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
      const needsConcept = !state.conceptShown.includes(skill) && (b.concept || p.status === 'new' || p.basic_attempts < 6 || p.level <= 1)
      if (needsConcept) {
        state.conceptShown.push(skill)
        return (state.current = { t: 'concept', skill })
      }
      if (!state.conceptShown.includes(skill)) {
        state.conceptShown.push(skill)
        state.doneSteps += 1 // 개념 단계 생략분
      }
      b.remaining -= 1
      const q = pickQuestion(skill, p.level, state.shown)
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
      return (state.current = qStep(q.skill, q, q.level === 4 ? 'practice' : p.status === 'new' ? 'learn' : 'weak'))
    }
    b.remaining -= 1
    const skill = b.kind === 'review' ? b.skills[idx] : b.skills[idx % b.skills.length]
    if (!skill) continue
    const p = getP(progress, skillKey(skill), 'skill')
    if (b.kind === 'review') {
      const q = pickQuestion(skill, p.level, state.shown)
      if (q) return (state.current = qStep(skill, q, 'review'))
    } else if (b.kind === 'weak') {
      const lvl = p.wrong_streak > 0 ? Math.max(1, p.level - 1) : p.level
      const q = pickQuestion(skill, lvl, state.shown)
      if (q) return (state.current = qStep(skill, q, 'weak'))
    } else {
      // 실전 혼합·모의고사: 실전형(레벨 4), 무작위 유형
      const s2 = shuffle(b.skills)[0]
      const q = pickQuestion(s2, 4, state.shown)
      if (q) return (state.current = qStep(s2, q, b.kind === 'mock' ? 'mock' : 'practice'))
    }
  }
  state.current = null
  state.finished = true
  return null
}

/** 답을 고른 뒤 세션 상태 갱신 (재설명·재도전 예약) */
export function recordInSession(state: SessionState, step: Extract<Step, { t: 'q' } | { t: 'card' }>, correct: boolean, effect: AnswerEffect | null) {
  const id = step.t === 'q' ? step.qid : `card:${step.card}`
  const skill = step.t === 'q' ? step.skill : CARD_MAP.get(step.card)?.skill ?? ''
  const mode: AttemptMode = step.t === 'q' ? step.mode : 'card'
  state.shown.push(id)
  state.doneSteps += 1
  state.log.push({ id, skill, correct, mode })
  if (step.t === 'q' && (mode === 'review') && !state.reviewed.includes(skill)) state.reviewed.push(skill)
  if (step.t === 'card' && !state.reviewed.includes(id)) state.reviewed.push(id)
  if (!correct && step.t === 'q' && mode !== 'mock' && mode !== 'practice') {
    const n = state.retryCount[skill] ?? 0
    if (n < 3) {
      const q = QUESTION_MAP.get(step.qid)
      state.retryCount[skill] = n + 1
      if (effect?.needRecap) state.recapQueue.push(skill)
      state.retries.push({ skill, level: Math.max(1, (q?.level ?? 1) - 1), card: q?.card, mode: mode === 'learn' ? 'learn' : 'weak' })
      state.totalSteps += 1 + (effect?.needRecap ? 1 : 0)
    }
  }
}

export function describePlan(blocks: Block[]): string[] {
  const lines: string[] = []
  for (const b of blocks) {
    if (b.kind === 'cards') lines.push(`암기 카드 복습 ${b.total}개`)
    if (b.kind === 'review') lines.push(`간격 복습: ${b.skills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ')}`)
    if (b.kind === 'learn') lines.push(`개념 학습: ${CONCEPT_MAP.get(b.skills[0])?.title} (${b.total}문제)`)
    if (b.kind === 'weak') lines.push(`약점 보강: ${b.skills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ')} (${b.total}문제)`)
    if (b.kind === 'practice') lines.push(`실전 유형 혼합 ${b.total}문제`)
    if (b.kind === 'mock') lines.push(`미니 모의고사 ${b.total}문제`)
    if (b.kind === 'fresh') lines.push(`ChatGPT가 만든 새 문제 ${b.total}개`)
  }
  return lines
}

export const MODE_INFO: Record<StudyMode, { label: string; minutes: number; desc: string }> = {
  daily: { label: '오늘의 공부', minutes: 20, desc: '복습 → 새 개념 → 약점 순서로 자동 구성' },
  m3: { label: '3분', minutes: 3, desc: '핵심 암기 · 복습' },
  m5: { label: '5분', minutes: 5, desc: '취약 유형 문제' },
  m10: { label: '10분', minutes: 10, desc: '개념 학습' },
  m30: { label: '30분', minutes: 30, desc: '집중 학습' },
  m60: { label: '60분', minutes: 60, desc: '종합 학습' },
  retry: { label: '다시 풀기', minutes: 5, desc: '틀린 유형 집중' },
  gpt: { label: 'ChatGPT 문제', minutes: 10, desc: 'ChatGPT가 만든 새 문제' },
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

/** 유형별 문제 수 · 아직 안 푼 문제 수 (기본 문제은행 + ChatGPT 문제) */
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
