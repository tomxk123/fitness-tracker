// 한국사 학습 엔진 — 콘텐츠 목록 · 적응형 난이도 · 간격 반복 · 오늘의 계획 · 준비도 · 진도 페이스
import { nextReview, reviewGrade, type Confidence } from '../learn/core'
import { addDays, diffDays } from '../lib/date'
import { KH_STEPS, MINUTE_MODES, STEP_MAP, TOTAL_WEIGHT } from './curriculum'
import type { KhAttempt, KhConcept, KhMode, KhProgress, KhQuestion, KhSettings, KhUnit, KhUnitProgress, PlanItem } from './types'

// ───────────────── 콘텐츠 목록 (기본 탑재 + DB, 같은 키는 DB 우선) ─────────────────
export interface Catalog {
  units: KhUnit[]
  unitMap: Map<string, KhUnit>
  concepts: KhConcept[]
  conceptMap: Map<string, KhConcept>
  questions: KhQuestion[]
  qmap: Map<string, KhQuestion>
  byConcept: Map<string, KhQuestion[]>
  conceptsOfUnit: Map<string, KhConcept[]>
  invalid: { key: string; reason: string }[]
}

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const CHOICES_BY_LEVEL: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 5 }

export function normUnit(r: Record<string, unknown>): KhUnit {
  return { ...(r as unknown as KhUnit), keywords: arr(r.keywords), relations: arr(r.relations), timeline: arr(r.timeline), images: arr(r.images), summary: arr(r.summary), active: r.active !== false }
}
export function normConcept(r: Record<string, unknown>): KhConcept {
  return { ...(r as unknown as KhConcept), keywords: arr(r.keywords), related: arr(r.related), image: (r.image as KhConcept['image']) ?? null, importance: Number(r.importance ?? 2), active: r.active !== false }
}
export function normQuestion(r: Record<string, unknown>): KhQuestion {
  return {
    ...(r as unknown as KhQuestion),
    level: Number(r.level) as KhQuestion['level'],
    importance: Number(r.importance ?? 2),
    related_concepts: arr(r.related_concepts),
    choices: arr<string>(r.choices).map(String),
    choice_notes: arr<string>(r.choice_notes).map((x) => String(x ?? '')),
    source_text: (r.source_text as string | null) ?? null,
    image_url: (r.image_url as string | null) ?? null,
    image_alt: (r.image_alt as string | null) ?? null,
    image_credit: (r.image_credit as string | null) ?? null,
    image_license: (r.image_license as string | null) ?? null,
    image_source_url: (r.image_source_url as string | null) ?? null,
    active: r.active !== false,
  }
}

/** 화면에서 한 번 더 확인 (DB 제약을 거치지 않은 기본 탑재 자료 포함) */
export function questionProblem(q: KhQuestion, concepts: Map<string, KhConcept>): string | null {
  if (!concepts.has(q.concept_key)) return '없는 개념'
  if (q.choices.length !== CHOICES_BY_LEVEL[q.level]) return `Level ${q.level} 선택지 수`
  if (new Set(q.choices.map((c) => c.trim())).size !== q.choices.length) return '선택지 중복'
  if (!q.choices.includes(q.answer)) return '정답이 선택지에 없음'
  if (q.choice_notes.length !== q.choices.length) return '선택지별 해설 개수'
  return null
}

export function buildCatalog(builtin: { units: KhUnit[]; concepts: KhConcept[]; questions: KhQuestion[] }, db: { units: KhUnit[]; concepts: KhConcept[]; questions: KhQuestion[] }): Catalog {
  const merge = <T,>(a: T[], b: T[], key: (x: T) => string) => {
    const m = new Map<string, T>()
    for (const x of a) m.set(key(x), x)
    for (const x of b) m.set(key(x), x)
    return [...m.values()]
  }
  const units = merge(builtin.units, db.units, (u) => u.unit_key)
    .filter((u) => u.active)
    .sort((a, b) => a.step - b.step || a.seq - b.seq)
  const unitMap = new Map(units.map((u) => [u.unit_key, u]))
  const concepts = merge(builtin.concepts, db.concepts, (c) => c.concept_key).filter((c) => c.active && unitMap.has(c.unit_key))
  const conceptMap = new Map(concepts.map((c) => [c.concept_key, c]))
  const invalid: Catalog['invalid'] = []
  const questions = merge(builtin.questions, db.questions, (q) => q.question_key).filter((q) => {
    if (!q.active) return false
    const p = questionProblem(q, conceptMap)
    if (p) invalid.push({ key: q.question_key, reason: p })
    return !p
  })
  const qmap = new Map(questions.map((q) => [q.question_key, q]))
  const byConcept = new Map<string, KhQuestion[]>()
  for (const q of questions) byConcept.set(q.concept_key, [...(byConcept.get(q.concept_key) ?? []), q])
  const conceptsOfUnit = new Map<string, KhConcept[]>()
  for (const c of concepts) conceptsOfUnit.set(c.unit_key, [...(conceptsOfUnit.get(c.unit_key) ?? []), c])
  return { units, unitMap, concepts, conceptMap, questions, qmap, byConcept, conceptsOfUnit, invalid }
}

// ───────────────── 간격 반복 · 난이도 ─────────────────
/** 복습 단계별 간격(일): 1단계 1일 → 2단계 3일 → 3단계 7일 → 4단계 14일 → 5단계(장기) 30일 */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30]
/** 문제 1개 예상 시간(초) */
export const Q_SECONDS: Record<number, number> = { 1: 30, 2: 40, 3: 75, 4: 100 }

export function emptyProgress(concept_key: string): KhProgress {
  return { concept_key, level: 1, verified_level: 0, level_correct: [], mastery: 0, box: 0, next_review_on: null, attempts: 0, correct: 0, hints: 0, wrong_streak: 0, correct_streak: 0, weak: false, last_question_key: null, last_seen_at: null, last_wrong_at: null, first_learned_on: null }
}

export function seenMap(attempts: KhAttempt[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of attempts) m.set(a.question_key, (m.get(a.question_key) ?? 0) + 1)
  return m
}

export function recentAccuracy(attempts: KhAttempt[], concept: string, n = 5): number | null {
  const xs = attempts.filter((a) => a.concept_key === concept).slice(-n)
  if (!xs.length) return null
  return xs.reduce((s, a) => s + (a.correct ? (a.used_hint ? 0.5 : 1) : 0), 0) / xs.length
}

export const levelPool = (cat: Catalog, concept: string, level: number) => (cat.byConcept.get(concept) ?? []).filter((q) => q.level === level)
/** 레벨을 올리려면 이 레벨에서 '처음 보는' 서로 다른 문제를 힌트 없이 맞혀야 하는 개수 (문제가 부족하면 있는 만큼) */
export const needAt = (cat: Catalog, concept: string, level: number) => Math.min(2, levelPool(cat, concept, level).length)

/** 개념·레벨에 맞는 문제 고르기: 안 본 변형 → 적게 본 문제 순, 직전에 푼 문제는 피함. 그 레벨에 없으면 가까운 레벨 */
export function pickQuestion(cat: Catalog, concept: string, level: number, seen: Map<string, number>, exclude: Set<string>, avoid?: string | null, exact = false): KhQuestion | undefined {
  const order = exact ? [level] : [level, level - 1, level + 1, level - 2, level + 2, level - 3, level + 3].filter((l) => l >= 1 && l <= 4)
  for (const l of order) {
    const xs = levelPool(cat, concept, l).filter((q) => !exclude.has(q.question_key))
    if (!xs.length) continue
    return [...xs].sort((a, b) => {
      const sa = seen.get(a.question_key) ?? 0
      const sb = seen.get(b.question_key) ?? 0
      if (sa !== sb) return sa - sb
      if (a.question_key === avoid) return 1
      if (b.question_key === avoid) return -1
      return a.question_key.localeCompare(b.question_key)
    })[0]
  }
  return undefined
}

export function computeMastery(p: KhProgress, recent: number | null): number {
  if (!p.attempts) return 0
  const m = 0.6 * (p.verified_level / 4) + 0.25 * (recent ?? 0) + 0.15 * (Math.min(p.box, 4) / 4)
  return Math.round(Math.max(0, Math.min(1, p.weak ? m * 0.8 : m)) * 1000) / 1000
}

export interface AnswerInput {
  correct: boolean
  hint: boolean
  confidence?: Confidence | null // 확실함·헷갈림·찍음 (찍어서·헷갈려서 맞힌 것은 레벨 근거로 세지 않음)
  examDate?: string | null // 시험이 가까우면 복습 간격을 줄임
  mode: KhMode
  today: string
  firstTime: boolean // 이 문제를 처음 본 경우 (새 변형 문제)
  recent: number | null // 이번 답을 포함한 최근 정답률
  cat: Catalog
  now?: string
}

/**
 * 한 문제를 푼 뒤 개념 진도 갱신
 * - 레벨 상승: 현재 레벨(또는 그 위 레벨)에서 '처음 보는' 서로 다른 문제를 힌트 없이 2개(그 레벨 문제가 1개뿐이면 1개) 맞히면 한 단계 위로 (외워서 맞힌 건 인정하지 않음)
 * - 레벨 하락: 현재 레벨에서 2번 연속 틀리거나, 더 낮은 레벨 문제를 틀리면 그 레벨로
 * - 간격 반복: 처음 배우면 1단계(내일) · 복습에서 힌트 없이 맞히면 다음 단계(1→3→7→14→30일) · 틀리면 1단계로
 */
export function applyAnswer(prev: KhProgress | undefined, q: KhQuestion, a: AnswerInput): KhProgress {
  const now = a.now ?? new Date().toISOString()
  const p: KhProgress = { ...(prev ?? emptyProgress(q.concept_key)), level_correct: [...(prev?.level_correct ?? [])] }
  p.attempts += 1
  if (a.correct) p.correct += 1
  if (a.hint) p.hints += 1
  p.last_question_key = q.question_key
  p.last_seen_at = now
  if (a.correct) {
    p.correct_streak += 1
    p.wrong_streak = 0
  } else {
    p.wrong_streak += 1
    p.correct_streak = 0
    p.last_wrong_at = now
  }

  // 난이도 — 힌트·찍기로 맞힌 것은 실력 근거가 아님, 레벨을 올리는 근거는 '확실하게' 맞힌 새 문제만
  const clean = a.correct && !a.hint && a.confidence !== 'guess'
  const solid = clean && a.confidence !== 'unsure'
  if (q.level >= p.level) {
    // 현재 레벨 이상의 새 문제를 힌트 없이 맞히면 현재 레벨 통과 근거 1개 (한 번에 한 단계씩만 올라감)
    if (solid && a.firstTime) {
      if (!p.level_correct.includes(q.question_key)) p.level_correct.push(q.question_key)
      const need = needAt(a.cat, q.concept_key, p.level)
      if (p.level_correct.length >= Math.max(1, need)) {
        p.verified_level = Math.max(p.verified_level, p.level)
        p.level = Math.min(4, p.level + 1)
        p.level_correct = []
        // 다음 레벨 문제가 없으면 그 위로 (있는 레벨까지)
        while (p.level < 4 && levelPool(a.cat, q.concept_key, p.level).length === 0) p.level += 1
      }
    } else if (!a.correct) {
      p.level_correct = []
      if (p.wrong_streak >= 2) {
        p.level = Math.max(1, p.level - 1)
        p.verified_level = Math.min(p.verified_level, p.level - 1)
        p.wrong_streak = 0
      }
    }
  } else if (!a.correct) {
    // 더 낮은 레벨 문제를 틀리면 그 레벨로 내려가 다시 확인
    p.level = q.level
    p.verified_level = Math.min(p.verified_level, q.level - 1)
    p.level_correct = []
  }
  if (!a.correct && q.level <= p.level) p.weak = true

  // 간격 반복
  if (p.box === 0) {
    p.box = 1
    p.next_review_on = addDays(a.today, BOX_DAYS[1])
    p.first_learned_on ??= a.today
    if (!a.correct) p.weak = true
  } else if (a.mode === 'review') {
    // 복습 결과 등급: 틀림 → 처음부터, 찍기·힌트 → 한 단계 뒤로, 헷갈림 → 같은 간격, 확실 → 다음 단계 (시험이 가까우면 간격 단축)
    const nx = nextReview(p.box, reviewGrade({ correct: a.correct, hint: a.hint, confidence: a.confidence ?? null }), a.today, { weak: p.weak, examDate: a.examDate })
    p.box = nx.stage
    p.next_review_on = nx.due
  } else if (!a.correct) {
    p.box = 1
    p.next_review_on = addDays(a.today, 1)
  }

  // 약점 해제: 새 변형 문제를 힌트 없이 확실하게 맞히거나 연속 2번 정답
  if (solid && (a.firstTime || p.correct_streak >= 2)) p.weak = false
  p.mastery = computeMastery(p, a.recent)
  return p
}

export type ConceptStatus = 'new' | 'weak' | 'learning' | 'review' | 'mastered'
export function statusOf(p: KhProgress | undefined): ConceptStatus {
  if (!p || !p.attempts) return 'new'
  if (p.weak) return 'weak'
  if (p.verified_level >= 3 && p.box >= 3) return 'mastered'
  return p.box <= 2 ? 'learning' : 'review'
}
export const STATUS_LABEL: Record<ConceptStatus, string> = { new: '아직 안 배움', weak: '취약', learning: '익히는 중', review: '복습 단계', mastered: '숙달' }
export const isDue = (p: KhProgress, today: string) => p.box > 0 && !!p.next_review_on && p.next_review_on <= today

// ───────────────── 단원 진도 ─────────────────
export function currentUnit(cat: Catalog, unitProg: Map<string, KhUnitProgress>, skip: Set<string> = new Set()): KhUnit | null {
  return cat.units.find((u) => (unitProg.get(u.unit_key)?.stage ?? 0) < 4 && !skip.has(u.unit_key) && (cat.conceptsOfUnit.get(u.unit_key)?.length ?? 0) > 0) ?? null
}

// ───────────────── 오늘의 계획 ─────────────────
export interface PlanCtx {
  cat: Catalog
  progress: Map<string, KhProgress>
  unitProg: Map<string, KhUnitProgress>
  attempts: KhAttempt[]
  minutes: number
  today: string
  daysLeft: number | null
  behind: boolean
}

const UNIT_PARTS: { kind: 'story' | 'keywords' | 'relations'; share: number }[] = [
  { kind: 'story', share: 0.5 },
  { kind: 'keywords', share: 0.25 },
  { kind: 'relations', share: 0.25 },
]

/**
 * 오늘 할 일 (순서대로)
 * 1) 복습: 복습일이 된 개념 — 취약 → 오래 밀린 것 → 중요한 것 순, 개념마다 지금 레벨의 '새 변형 문제'
 * 2) 새 단원: 이야기 → 핵심 키워드 → 관계·타임라인 → 확인 문제(Level 1·2)
 * 3) 섞어 풀기: 오늘 배운 개념 + 지난 개념 (Level 2~3)
 * 4) 심화 실전: Level 2 이상 검증된 개념의 한능검 수준(Level 4) 문제
 * 시험이 14일 이내면 복습·실전 비중을 높이고, 진도가 늦으면 새 단원 비중을 높여요.
 */
export function buildPlan(c: PlanCtx): PlanItem[] {
  const budget = c.minutes * 60
  let used = 0
  const items: PlanItem[] = []
  const seen = seenMap(c.attempts)
  const usedQ = new Set<string>()
  const examSoon = c.daysLeft != null && c.daysLeft <= 14
  const reviewShare = examSoon ? 0.6 : c.behind ? 0.3 : 0.4
  const pushQuiz = (mode: KhMode, title: string, qs: KhQuestion[], unit_key?: string) => {
    if (!qs.length) return
    const sec = qs.reduce((s, q) => s + Q_SECONDS[q.level], 0)
    items.push({ kind: 'quiz', mode, title, questions: qs.map((q) => q.question_key), minutes: Math.max(1, Math.round(sec / 60)), ...(unit_key ? { unit_key } : {}) })
    used += sec
  }

  // 1) 복습
  const due = [...c.progress.values()]
    .filter((p) => isDue(p, c.today) && c.cat.conceptMap.has(p.concept_key))
    .sort((a, b) => Number(b.weak) - Number(a.weak) || (a.next_review_on ?? '').localeCompare(b.next_review_on ?? '') || (c.cat.conceptMap.get(b.concept_key)!.importance - c.cat.conceptMap.get(a.concept_key)!.importance))
  const rq: KhQuestion[] = []
  let rs = 0
  for (const p of due) {
    const q = pickQuestion(c.cat, p.concept_key, p.level, seen, usedQ, p.last_question_key)
    if (!q) continue
    if (rs + Q_SECONDS[q.level] > budget * reviewShare && rq.length >= 3) break
    rq.push(q)
    usedQ.add(q.question_key)
    rs += Q_SECONDS[q.level]
  }
  pushQuiz('review', `오늘의 복습 · ${rq.length}개념`, rq)

  // 2) 새 단원 (시험 7일 이내면 새 단원 대신 복습·실전)
  const today: string[] = [] // 오늘 확인 문제를 푸는 단원의 개념
  const planned = new Set<string>()
  if (!(c.daysLeft != null && c.daysLeft <= 7)) {
    let unit = currentUnit(c.cat, c.unitProg)
    let first = true
    while (unit && budget - used > 90) {
      const stage = first ? (c.unitProg.get(unit.unit_key)?.stage ?? 0) : 0
      const learnedSomething = items.some((it) => it.kind !== 'quiz')
      let stopped = false
      for (let i = stage; i < 3; i++) {
        const sec = Math.round(unit.est_minutes * 60 * UNIT_PARTS[i].share)
        if (used + sec > budget * 1.1 && (learnedSomething || i > stage)) {
          stopped = true
          break
        }
        items.push({ kind: UNIT_PARTS[i].kind, unit_key: unit.unit_key, minutes: Math.max(1, Math.round(sec / 60)) })
        used += sec
      }
      if (stopped) break
      // 확인 문제: 개념마다 Level 1 → Level 2 (처음 보는 문제)
      const concepts = c.cat.conceptsOfUnit.get(unit.unit_key) ?? []
      const cq: KhQuestion[] = []
      for (const lv of [1, 2]) {
        for (const k of concepts) {
          const q = pickQuestion(c.cat, k.concept_key, lv, seen, usedQ, null, true)
          if (q) {
            cq.push(q)
            usedQ.add(q.question_key)
          }
        }
      }
      const csec = cq.reduce((s, q) => s + Q_SECONDS[q.level], 0)
      const onlyCheckLeft = stage >= 3
      if (cq.length && (onlyCheckLeft || used + csec <= budget * 1.2)) {
        pushQuiz('check', `확인 문제 · ${unit.title}`, cq, unit.unit_key)
        today.push(...concepts.map((k) => k.concept_key))
        planned.add(unit.unit_key)
      } else break
      first = false
      // 다음 단원은 남은 시간이 그 단원 이야기를 읽을 만큼일 때만
      const next = currentUnit(c.cat, c.unitProg, planned)
      if (!next || budget - used < next.est_minutes * 60 * 0.5) break
      unit = next
    }
  }

  // 3) 섞어 풀기: 오늘 배운 개념 + 지난 개념
  let remain = budget - used
  if (remain >= 60) {
    const old = [...c.progress.values()]
      .filter((p) => p.attempts > 0 && c.cat.conceptMap.has(p.concept_key) && !today.includes(p.concept_key))
      .sort((a, b) => Number(b.weak) - Number(a.weak) || a.mastery - b.mastery)
      .map((p) => p.concept_key)
    const mixedPool: string[] = []
    for (let i = 0; i < Math.max(old.length, today.length); i++) {
      if (today[i]) mixedPool.push(today[i])
      if (old[i]) mixedPool.push(old[i])
    }
    const mq: KhQuestion[] = []
    let ms = 0
    const cap = remain * (c.minutes >= 30 ? 0.55 : 0.7)
    for (const k of mixedPool) {
      const p = c.progress.get(k)
      const lv = today.includes(k) ? 3 : Math.max(2, Math.min(3, p?.level ?? 2))
      const q = pickQuestion(c.cat, k, lv, seen, usedQ, p?.last_question_key)
      if (!q || q.level === 4) continue
      if (ms + Q_SECONDS[q.level] > cap) break
      mq.push(q)
      usedQ.add(q.question_key)
      ms += Q_SECONDS[q.level]
    }
    pushQuiz('mixed', '섞어 풀기 · 새 개념 + 지난 개념', mq)
  }

  // 4) 심화 실전 (Level 4): Level 2 이상 검증된 개념 — 처음엔 확인 문제를 푼 개념도 1~2개 맛보기
  remain = budget - used
  if (remain >= 90) {
    const cand = c.cat.concepts
      .filter((k) => (c.progress.get(k.concept_key)?.verified_level ?? 0) >= 2 || (today.includes(k.concept_key) && c.minutes >= 30))
      .sort((a, b) => Number(c.progress.get(b.concept_key)?.weak ?? false) - Number(c.progress.get(a.concept_key)?.weak ?? false) || b.importance - a.importance)
    const rq4: KhQuestion[] = []
    let s4 = 0
    for (const k of cand) {
      const q = pickQuestion(c.cat, k.concept_key, 4, seen, usedQ, c.progress.get(k.concept_key)?.last_question_key, true)
      if (!q) continue
      if (s4 + Q_SECONDS[4] > remain) break
      rq4.push(q)
      usedQ.add(q.question_key)
      s4 += Q_SECONDS[4]
    }
    pushQuiz('real', '심화 실전 · 한능검 수준', rq4)
  }
  return items
}

export function planSummary(plan: PlanItem[], cat: Catalog): string[] {
  const out: string[] = []
  const units = [...new Set(plan.filter((p) => p.kind !== 'quiz').map((p) => (p as { unit_key: string }).unit_key))]
  for (const p of plan) if (p.kind === 'quiz' && p.mode === 'review') out.push(`복습 ${p.questions.length}문제`)
  for (const u of units) {
    const parts = plan.filter((p) => p.kind !== 'quiz' && (p as { unit_key: string }).unit_key === u).map((p) => ({ story: '이야기', keywords: '키워드', relations: '관계·타임라인' })[p.kind as 'story'])
    out.push(`새 단원 '${cat.unitMap.get(u)?.title ?? u}' ${parts.join('·')}`)
  }
  for (const p of plan) {
    if (p.kind !== 'quiz' || p.mode === 'review') continue
    out.push(`${p.mode === 'check' ? '확인 문제' : p.mode === 'mixed' ? '섞어 풀기' : p.mode === 'real' ? '심화 실전' : '연습'} ${p.questions.length}문제`)
  }
  return out
}
export const planMinutes = (plan: PlanItem[]) => plan.reduce((s, p) => s + p.minutes, 0)

// ───────────────── 준비도 · 페이스 ─────────────────
export interface Readiness {
  pct: number // 합격 준비 진행률 (0~100)
  steps: { step: number; pct: number; concepts: number; learned: number; mastered: number }[]
  learned: number
  mastered: number
  weak: number
  due: number
}
/**
 * 합격 준비 진행률 = Σ(단계 출제 비중 × 단계 준비도) / Σ비중
 * 단계 준비도 = Σ(개념 숙달도 × 중요도) ÷ max(이 단계 개념들의 중요도 합, 예상 개념 수 × 2)
 * → 아직 자료가 없는 단계는 0%로 계산돼요. 실전 점수 예측이 아니에요.
 */
export function readiness(cat: Catalog, progress: Map<string, KhProgress>, today: string): Readiness {
  let learned = 0
  let mastered = 0
  let weak = 0
  let due = 0
  for (const p of progress.values()) {
    if (!cat.conceptMap.has(p.concept_key)) continue
    if (p.attempts > 0) learned += 1
    if (statusOf(p) === 'mastered') mastered += 1
    if (p.weak) weak += 1
    if (isDue(p, today)) due += 1
  }
  const steps = KH_STEPS.map((s) => {
    const cs = cat.concepts.filter((c) => c.step === s.step)
    const impSum = cs.reduce((a, c) => a + c.importance, 0)
    const denom = Math.max(impSum, s.concepts * 2)
    const got = cs.reduce((a, c) => a + (progress.get(c.concept_key)?.mastery ?? 0) * c.importance, 0)
    return {
      step: s.step,
      pct: denom ? Math.round((got / denom) * 100) : 0,
      concepts: cs.length,
      learned: cs.filter((c) => (progress.get(c.concept_key)?.attempts ?? 0) > 0).length,
      mastered: cs.filter((c) => statusOf(progress.get(c.concept_key)) === 'mastered').length,
    }
  })
  const pct = Math.round(steps.reduce((a, s) => a + (STEP_MAP.get(s.step)!.weight * s.pct) / 100, 0) / TOTAL_WEIGHT * 100)
  return { pct, steps, learned, mastered, weak, due }
}

export interface Pace {
  daysLeft: number | null
  doneUnits: number
  totalUnits: number
  needPerDay: number | null
  recommend: number | null
  behind: boolean
}
/** 시험일까지 남은 단원을 마치려면 하루 몇 분이 필요한지 (단원당 약 25분 = 학습 12분 + 문제·복습) · 마지막 7일은 총복습 */
export function pace(settings: KhSettings | null, cat: Catalog, unitProg: Map<string, KhUnitProgress>, today: string, minutes: number): Pace {
  const daysLeft = settings?.exam_date ? diffDays(settings.exam_date, today) : null
  const totalUnits = KH_STEPS.reduce((a, s) => a + Math.max(s.units, cat.units.filter((u) => u.step === s.step).length), 0)
  const doneUnits = cat.units.filter((u) => (unitProg.get(u.unit_key)?.stage ?? 0) >= 4).length
  const remaining = Math.max(0, totalUnits - doneUnits)
  const studyDays = daysLeft != null ? daysLeft - 7 : null
  const needPerDay = studyDays != null ? (studyDays > 0 ? Math.ceil((remaining * 25) / studyDays) : remaining > 0 ? 999 : 0) : null
  const recommend = needPerDay != null ? (MINUTE_MODES.find((m) => m >= needPerDay) ?? 60) : null
  return { daysLeft, doneUnits, totalUnits, needPerDay, recommend, behind: needPerDay != null && needPerDay > minutes }
}

/** 최근 Level 4(심화 실전) 정답률 — 10문제 미만이면 미측정 */
export function realAccuracy(attempts: KhAttempt[]): { acc: number; n: number } | null {
  const xs = attempts.filter((a) => a.level === 4).slice(-40)
  if (xs.length < 10) return null
  return { acc: Math.round((xs.filter((a) => a.correct && !a.used_hint).length / xs.length) * 100), n: xs.length }
}

export function stepOfUnit(u: KhUnit) {
  return STEP_MAP.get(u.step)
}
