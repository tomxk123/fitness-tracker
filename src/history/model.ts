// 한국사 개념별 학습 상태 — 실제 풀이 기록(kh_attempts)과 실전 모의고사 결과에서 매번 다시 계산
//
//  · 단계 올리기: 서로 다른 최근 5문제 가운데 '힌트 없이 확신하고' 맞힌 문제가 4개 이상
//    찍어서 맞힘 = 0, 헷갈려서 맞힘 = 0.5(합쳐서 1개까지만), 힌트를 본 정답과 전에 본 문제의 정답은 판정에서 뺌
//  · 빠른 통과: 기초(1·2단계)에서 3문제를 연달아 빠르게 확신하고 맞히거나, 윗단계 문제를 2개 확신하고 맞히면 통과
//  · 두 번 연속 틀리면 한 단계 아래로 내려가 쉬운 설명부터 다시 (다시 올라올 때는 2문제면 됨)
//  · 문제가 모자란 개념은 있는 문제 수에 맞춰 기준을 낮춤 (진도가 막히지 않게)
//  · 외운 개념 = 2단계 통과 + 배운 날이 아닌 날에 확신하고 맞힘 + 그 뒤로 틀리거나 찍지 않음
//  · 숙달 = 3단계 통과 + 7일 이상 간격의 복습 통과 + 취약 아님
import { credit, type Confidence, type ErrorCause } from '../learn/core'
import { addDays, diffDays } from '../lib/date'
import { UNIT_DEFS, type UnitDef } from './curriculum'
import { hasMaterial, mixOf, type Catalog } from './engine'
import { TARGET, contrastOf } from './gen'
import type { KhAttempt, KhConcept, KhMockAttempt, KhMode, KhProgress, KhSession, KhUnit, KhUnitProgress } from './types'

/** 난이도별 풀이 시간 기준(ms). Level 4 = 실제 시험 80분 ÷ 50문항 = 96초 */
export const LIMIT_MS: Record<number, number> = { 1: 20_000, 2: 30_000, 3: 60_000, 4: 96_000 }
export const isSlow = (level: number, ms: number | null | undefined) => ms != null && ms > (LIMIT_MS[level] ?? 60_000) * 1.5

/** 문제 풀이 1건 (연습 · 실전 모의고사 공통) */
export interface Ev {
  q: string
  at: string
  date: string
  level: number
  correct: boolean
  hint: boolean
  conf: Confidence | null
  first: boolean // 이 문제를 처음 봄
  mode: KhMode | 'mock'
  ms: number | null
  cause: ErrorCause | null
  rest?: number // 전에 본 문제면 며칠 만에 다시 풀었는지
  blank?: boolean // 답을 고르지 않고 정답을 봄 (시간이 다 됨 · ‘모르겠어요’)
}
/** 확신하고 힌트 없이 맞힌 답. 확신도를 고르기 전의 옛 정답은 확신했는지 알 수 없어서 여기에 넣지 않음 */
export const solid = (e: Pick<Ev, 'correct' | 'hint' | 'conf'>) => e.correct && !e.hint && e.conf === 'sure'
/** 틀렸거나 찍은 답 = 아직 모르는 것 */
export const missed = (e: Pick<Ev, 'correct' | 'conf'>) => !e.correct || e.conf === 'guess'
/** 실력으로 인정하는 비율: 찍음 0 · 힌트 .25 · 헷갈림(확신도 없는 옛 기록 포함) .5 · 확실 1, 오래 걸렸으면 × .8 */
export const evCredit = (e: Ev) => credit({ correct: e.correct, hint: e.hint, confidence: e.conf ?? 'unsure' }) * (e.correct && isSlow(e.level, e.ms) ? 0.8 : 1)

export type ConceptStatus = 'new' | 'weak' | 'learning' | 'review' | 'mastered'
export const STATUS_LABEL: Record<ConceptStatus, string> = { new: '아직 안 배움', weak: '취약', learning: '익히는 중', review: '복습 단계', mastered: '숙달' }

export interface LevelStock {
  1: number
  2: number
  3: number
  4: number
}
export interface CM {
  key: string
  c: KhConcept
  ev: Ev[]
  attempts: number
  correct: number
  level: number // 다음에 낼 난이도
  verified: number // 새 문제로 확인된 가장 높은 난이도
  gate: { got: number; need: number } // 다음 단계까지: 최근 문제에서 인정된 수 / 필요한 수
  miss: number // 지금 이어지고 있는 오답·찍기 수 (2 이상이면 쉬운 설명을 다시 보여 줌)
  learned: boolean // 설명을 읽고 첫 기초 문제까지 풀었음
  memorized: boolean // 외운 개념 (다른 날에도 확신하고 맞힘)
  firstOn: string | null // 처음 배운 날
  lastOn: string | null
  fresh: { n: number; correct: number; strict: number | null } // 처음 본 문제 최근 8개
  mock: { n: number; correct: number }
  repeatWrong: string[] // 두 번 이상 틀리고 아직 못 맞힌 문제
  openWrong: string[] // 마지막 답이 틀린 문제
  verify: boolean // 찍어서·헷갈려서 맞힌 뒤 아직 새 문제로 확인하지 못함
  lastCause: ErrorCause | null // 아직 해결하지 못한 마지막 오답·애매한 정답의 원인
  causes: Partial<Record<ErrorCause, number>>
  weak: boolean
  reasons: string[]
  box: number
  due: string | null
  mastery: number // 0~1
  status: ConceptStatus
  unseen: LevelStock // 아직 안 푼 문제 수
  need: LevelStock // 새로 필요한 변형 문제 수
}

const EMPTY: LevelStock = { 1: 0, 2: 0, 3: 0, 4: 0 }

/** 풀이 기록 → 개념별 목록 (시간순, 처음 본 문제 표시) + 모의고사 문항 */
export function evidenceByConcept(attempts: KhAttempt[], mocks: KhMockAttempt[]): { byConcept: Map<string, Ev[]>; seen: Map<string, number>; lastOn: Map<string, string> } {
  const seen = new Map<string, number>()
  const lastOn = new Map<string, string>() // 문제마다 마지막으로 푼 날
  const by = new Map<string, Ev[]>()
  const push = (k: string, e: Ev) => {
    const xs = by.get(k)
    if (xs) xs.push(e)
    else by.set(k, [e])
  }
  const sorted = [...attempts].sort((a, b) => a.answered_at.localeCompare(b.answered_at))
  for (const a of sorted) {
    const n = seen.get(a.question_key) ?? 0
    seen.set(a.question_key, n + 1)
    const last = lastOn.get(a.question_key)
    lastOn.set(a.question_key, a.study_date)
    // 모의고사 오답을 다시 푼 기록(mock_…)은 이미 본 문제
    push(a.concept_key, { q: a.question_key, at: a.answered_at, date: a.study_date, level: a.level, correct: a.correct, hint: a.used_hint, conf: a.confidence ?? null, first: n === 0 && !a.question_key.startsWith('mock_'), mode: a.mode, ms: a.time_ms, cause: a.error_cause ?? null, ...(last ? { rest: diffDays(a.study_date, last) } : {}), ...(a.chosen == null && !a.correct ? { blank: true } : {}) })
  }
  // 같은 회차를 다시 본 경우 첫 응시만 '처음 보는 문제'
  const taken = new Set<string>()
  for (const m of [...mocks].filter((x) => x.status === 'submitted' && x.result).sort((a, b) => a.started_at.localeCompare(b.started_at))) {
    const first = !taken.has(m.round_key)
    taken.add(m.round_key)
    for (const it of m.result!.items) {
      if (!it.concept_key) continue
      push(it.concept_key, { q: mockQKey(m.round_key, it.no), at: m.submitted_at ?? m.started_at, date: m.study_date, level: 4, correct: it.correct, hint: false, conf: it.correct ? (it.guessed ? 'guess' : 'sure') : null, first, mode: 'mock', ms: it.ms, cause: null })
    }
  }
  for (const xs of by.values()) xs.sort((a, b) => a.at.localeCompare(b.at))
  return { byConcept: by, seen, lastOn }
}
export const mockQKey = (round: string, no: number) => `mock_${round}_${no}`

// ───────── 단계 판정 ─────────
export const PASS_WINDOW = 5
export const PASS_NEED = 4
/** 내려간 단계를 되찾을 때만: 이만큼(일) 안 본 문제를 확신하고 맞히면 새 문제처럼 인정 (새 단계는 새 문제로만 통과) */
export const OLD_DAYS = 7
export interface LevelState {
  level: number
  verified: number
  miss: number
  gate: { got: number; need: number }
}
/** 풀이 기록을 시간순으로 따라가며 지금 단계를 정함. pool(난이도) = 그 난이도에서 쓸 수 있는 문제 수 */
export function replayLevel(ev: Ev[], pool: (level: number) => number): LevelState {
  let level = 1
  let verified = 0
  let miss = 0 // 연속으로 틀리거나 찍음
  let wrongRun = 0 // 지금 단계 이하에서 연속 오답
  let peak = 0 // 지금까지 통과했던 가장 높은 단계 (내려갔다가 다시 올라올 때는 그 단계까지 2문제씩)
  let back = false // 내려갔다가 다시 올라오는 중
  let win: { lv: number; v: number; quick: boolean; old?: boolean }[] = []
  const needOf = (lv: number) => {
    const n = Math.max(1, Math.min(PASS_WINDOW, pool(lv)))
    return back || lv <= peak ? Math.min(2, n) : n >= PASS_WINDOW ? PASS_NEED : Math.ceil(n * 0.8)
  }
  const recent = () => win.filter((x) => x.lv >= level && (!x.old || level <= peak)).slice(-PASS_WINDOW)
  const scoreOf = (xs: typeof win) => xs.filter((x) => x.v === 1).length + Math.min(1, xs.filter((x) => x.v === 0.5).length * 0.5)
  const settle = () => {
    for (let guard = 0; guard < 4; guard++) {
      const cur = recent()
      const last3 = cur.slice(-3)
      const quick = level <= 2 && last3.length === 3 && last3.every((x) => x.v === 1 && x.quick)
      const above = cur.filter((x) => x.lv > level && x.v === 1).length >= 2
      if (scoreOf(cur) < needOf(level) && !quick && !above) return
      verified = Math.max(verified, level)
      peak = Math.max(peak, verified)
      back = false
      if (level === 4) return
      level += 1
      while (level < 4 && pool(level) === 0) level += 1
    }
  }
  for (const e of ev) {
    miss = missed(e) ? miss + 1 : 0
    if (!e.correct && e.level <= level) wrongRun += 1
    else if (e.correct && e.conf !== 'guess') wrongRun = 0
    if (e.first) {
      // 힌트를 보고 맞힌 문제는 판정에서 뺌
      if (!(e.correct && e.hint) && e.level >= level) {
        win.push({ lv: e.level, v: solid(e) ? 1 : e.correct && e.conf !== 'guess' ? 0.5 : 0, quick: e.ms != null && e.ms > 0 && e.ms <= (LIMIT_MS[e.level] ?? 60_000) * 0.6 })
        settle()
      }
    } else if (solid(e) && (e.rest ?? 0) >= OLD_DAYS && level <= peak && e.level >= level) {
      win.push({ lv: e.level, v: 1, quick: false, old: true })
      settle()
    } else if (!e.correct && e.mode !== 'mock' && e.level <= Math.max(verified, level)) {
      // 전에 본 문제까지 틀렸으면 그 난이도부터 다시. 한 번 막혔다고 여러 단계를 잃지는 않게 한 단계씩만 내려감
      level = Math.max(1, Math.min(level, Math.max(e.level, level - 1)))
      verified = Math.min(verified, level - 1)
      win = []
      back = true
    }
    if (wrongRun >= 2) {
      if (level > 1) {
        level -= 1
        verified = Math.min(verified, level - 1)
        back = true
      }
      win = []
      wrongRun = 0
    }
  }
  const cur = recent()
  return { level, verified: Math.max(0, verified), miss, gate: { got: Math.min(scoreOf(cur), needOf(level)), need: needOf(level) } }
}

const daysWithSolid = (xs: Ev[]) => new Set(xs.filter(solid).map((e) => e.date)).size

export function buildConceptModel(c: KhConcept, ev: Ev[], cat: Catalog, seen: Map<string, number>, p: KhProgress | undefined): CM {
  // 내장 설명이 붙은 개념은 난이도마다 문제가 넉넉하므로, 실제 문제 묶음은 필요할 때만 만듦
  const plenty = !!cat.lessonsOf.get(c.concept_key)?.length
  const stored = cat.dbCount.get(c.concept_key) ?? [0, 0, 0, 0, 0]
  const poolOf = (lv: number) => (plenty ? stored[lv] + TARGET[lv] : (cat.byConcept.get(c.concept_key) ?? []).filter((q) => q.level === lv).length)
  let stock: { total: LevelStock; unseen: LevelStock } | null = null
  const stockOf = () => {
    if (stock) return stock
    const total: LevelStock = { ...EMPTY }
    const unseen: LevelStock = { ...EMPTY }
    for (const q of cat.byConcept.get(c.concept_key) ?? []) {
      total[q.level] += 1
      if (!seen.has(q.question_key)) unseen[q.level] += 1
    }
    return (stock = { total, unseen })
  }
  const { level, verified, miss, gate } = replayLevel(ev, poolOf)
  const practice = ev.filter((e) => e.mode !== 'mock')
  const freshEv = ev.filter((e) => e.first).slice(-8)
  const strict = freshEv.length ? freshEv.reduce((a, e) => a + evCredit(e) * (e.mode === 'mock' ? 2 : 1), 0) / freshEv.reduce((a, e) => a + (e.mode === 'mock' ? 2 : 1), 0) : null
  const mockEv = ev.filter((e) => e.mode === 'mock' && e.first)

  // 문제별 마지막 결과
  const lastOf = new Map<string, Ev>()
  const wrongN = new Map<string, number>()
  for (const e of ev) {
    lastOf.set(e.q, e)
    if (!e.correct) wrongN.set(e.q, (wrongN.get(e.q) ?? 0) + 1)
  }
  const openWrong = [...lastOf.values()].filter((e) => !e.correct).map((e) => e.q)
  const repeatWrong = openWrong.filter((q) => (wrongN.get(q) ?? 0) >= 2)

  // 마지막 오답 이후 회복했는지 (새 문제를 확실히 맞히거나, 새 문제가 없으면 다른 날 두 번 맞힘)
  let lastBad = -1
  let lastShaky = -1
  ev.forEach((e, i) => {
    if (!e.correct) lastBad = i
    else if (e.conf === 'guess' || e.conf === 'unsure' || e.hint) lastShaky = i
  })
  const recovered = (from: number, mock: boolean) => {
    const after = ev.slice(from + 1)
    const fresh = after.filter((e) => e.first && solid(e)).length
    return fresh >= (mock ? 2 : 1) || daysWithSolid(after) >= 2
  }
  const badOpen = lastBad >= 0 && !recovered(lastBad, ev[lastBad].mode === 'mock')
  const shakyOpen = lastShaky > lastBad && lastShaky >= 0 && !recovered(lastShaky, false)

  const reasons: string[] = []
  if (repeatWrong.length) reasons.push(`두 번 이상 틀린 문제 ${repeatWrong.length}개`)
  const mockWrong = mockEv.filter((e) => !e.correct).length
  if (badOpen && ev[lastBad].mode === 'mock') reasons.push(`실전 모의고사에서 틀림 (${mockEv.length}문항 중 ${mockWrong}개)`)
  else if (badOpen) reasons.push('틀린 뒤 아직 새 문제로 확인하지 않음')
  const freshCorrect = freshEv.filter((e) => e.correct).length
  const guessed = freshEv.filter((e) => e.correct && e.conf === 'guess').length
  const freshWeak = freshEv.length >= 4 && (freshCorrect - guessed) / freshEv.length <= 0.5
  if (freshWeak) reasons.push(guessed ? `처음 보는 문제 ${freshEv.length}개 중 ${freshCorrect}개 정답, 그중 ${guessed}개는 찍음` : `처음 보는 문제 ${freshEv.length}개 중 ${freshCorrect}개 정답`)
  const weak = badOpen || repeatWrong.length > 0 || freshWeak
  if (!weak && shakyOpen) reasons.push(ev[lastShaky].conf === 'guess' ? '찍어서 맞힌 뒤 확인 전' : ev[lastShaky].hint ? '힌트로 맞힌 뒤 확인 전' : '헷갈려서 맞힌 뒤 확인 전')

  const causes: CM['causes'] = {}
  for (const e of practice) if (e.cause) causes[e.cause] = (causes[e.cause] ?? 0) + 1
  const lastCause = badOpen ? (ev[lastBad].cause ?? 'concept') : shakyOpen ? (ev[lastShaky].cause ?? (ev[lastShaky].conf === 'guess' ? 'guess_correct' : 'unsure_correct')) : null

  const box = p?.box ?? 0
  const m = 0.45 * (verified / 4) + 0.35 * (strict ?? 0) * Math.min(1, freshEv.length / 3) + 0.2 * (Math.min(box, 4) / 4)
  const mastery = ev.length ? Math.round(Math.max(0, Math.min(1, weak ? m * 0.8 : m)) * 1000) / 1000 : 0
  const status: ConceptStatus = !ev.length ? 'new' : weak ? 'weak' : verified >= 3 && box >= 3 && (strict ?? 0) >= 0.7 ? 'mastered' : box <= 2 ? 'learning' : 'review'

  // 외운 개념: 배운 날이 아닌 날에 확신하고 맞혔고, 그 뒤로 틀리거나 찍지 않음
  const firstOn = practice[0]?.date ?? null
  const lastMiss = ev.reduce((a, e, i) => (missed(e) ? i : a), -1)
  const memorized = verified >= 2 && !!firstOn && ev.some((e, i) => i > lastMiss && solid(e) && e.date > firstOn)
  const learned = practice.length >= 3 || (practice.length > 0 && verified >= 1)

  return {
    key: c.concept_key,
    c,
    ev,
    attempts: ev.length,
    correct: ev.filter((e) => e.correct).length,
    level,
    verified,
    gate,
    miss,
    learned,
    memorized,
    firstOn,
    lastOn: ev.at(-1)?.date ?? null,
    fresh: { n: freshEv.length, correct: freshCorrect, strict },
    mock: { n: mockEv.length, correct: mockEv.length - mockWrong },
    repeatWrong,
    openWrong,
    verify: shakyOpen,
    lastCause,
    causes,
    weak,
    reasons,
    box,
    due: p?.next_review_on ?? null,
    mastery,
    status,
    get unseen() {
      return stockOf().unseen
    },
    get need() {
      return needOfConcept({ attempts: ev.length, level, weak, total: stockOf().total, unseen: stockOf().unseen, stored })
    },
  }
}

/**
 * ChatGPT가 새로 만들어야 할 문제 수 (난이도별)
 *  - 1~3단계: 등록된 문제와 사이트가 만든 문제를 합쳐 목표(8·8·5)에 모자란 만큼
 *  - 4단계: 사료 원문·유물·사진 문제는 규칙으로 만들 수 없어서, 등록된 문제만 세어 배운 개념은 4개, 아직 안 배운 개념은 2개까지
 *  - 취약한 개념은 지금 단계의 안 푼 문제가 3개보다 적으면 채움
 */
export function needOfConcept(x: { attempts: number; level: number; weak: boolean; total: LevelStock; unseen: LevelStock; stored: number[] }): LevelStock {
  const need: LevelStock = { ...EMPTY }
  for (const lv of [1, 2, 3] as const) need[lv] = Math.max(0, TARGET[lv] - x.total[lv])
  need[4] = Math.max(0, (x.attempts ? TARGET[4] : 2) - x.stored[4])
  if (x.weak) need[x.level as 1] = Math.max(need[x.level as 1], 3 - x.unseen[x.level as 1])
  return need
}

// ───────── 단원 상태 ─────────
export type UnitStatus = 'done' | 'review' | 'learning' | 'todo' | 'preparing'
export const UNIT_STATUS_LABEL: Record<UnitStatus, string> = { done: '완료', review: '복습 필요', learning: '학습 중', todo: '미학습', preparing: '자료 준비 중' }
export interface UnitView {
  def: UnitDef
  key: string
  title: string
  unit: KhUnit | null
  status: UnitStatus
  stage: number
  learned: boolean // 모든 개념의 설명과 첫 문제를 마침
  mastered: boolean // 단원의 개념을 새 문제와 시간 간격으로 모두 확인함
  ready: boolean // 학습 자료와 문제가 등록됨
  previewed: boolean // 자료가 없을 때 내장 요약으로 예습함
  concepts: CM[]
  teachN: number // 배울 개념 수
  doneN: number // 그중 배운 개념 수
  masteredN: number
  due: number
  weak: number
  fresh: string[] // 이미 마친 단원에 새로 추가된(아직 안 배운) 개념
}

/** 내장 요약으로 예습을 마친 단원 → 마지막으로 예습한 날짜 */
export function previewedUnits(sessions: KhSession[]): Map<string, string> {
  const m = new Map<string, string>()
  for (const s of sessions) {
    s.plan.forEach((p, i) => {
      if (p.kind === 'preview' && (s.status === 'done' || i < (s.state?.idx ?? 0))) m.set(p.unit_key, s.study_date > (m.get(p.unit_key) ?? '') ? s.study_date : m.get(p.unit_key)!)
    })
  }
  return m
}

const isDueOn = (x: { box: number; due: string | null }, today: string) => x.box > 0 && !!x.due && x.due <= today
/** 이 단원에서 배운 개념 수를 셀 때: 마친 단원의 개념은 한 번이라도 풀었으면 배운 것으로 봄 */
export const conceptDone = (m: CM, unitLearned: boolean) => m.learned || (unitLearned && m.attempts > 0)

export function buildUnits(cat: Catalog, byKey: Map<string, CM>, unitProg: Map<string, KhUnitProgress>, previewed: Map<string, string>, today: string): UnitView[] {
  const known = new Set(UNIT_DEFS.map((u) => u.unit_key))
  const extra: UnitDef[] = cat.units.filter((u) => !known.has(u.unit_key)).map((u) => ({ unit_key: u.unit_key, step: u.step, seq: u.seq, title: u.title, scope: u.goal, weight: 2 }))
  return [...UNIT_DEFS, ...extra]
    .sort((a, b) => a.step - b.step || a.seq - b.seq)
    .map((def) => {
      const unit = cat.unitMap.get(def.unit_key) ?? null
      const concepts = (cat.conceptsOfUnit.get(def.unit_key) ?? []).map((c) => byKey.get(c.concept_key)!).filter(Boolean)
      const teach = concepts.filter((c) => hasMaterial(cat, c.key))
      const ready = !!unit && teach.length > 0
      const stage = unitProg.get(def.unit_key)?.stage ?? 0
      // 단원을 마쳤다고 저장됐거나, 모든 개념을 배웠으면 마친 것
      const learned = stage >= 4 || (teach.length > 0 && teach.every((c) => c.learned))
      const done = teach.filter((c) => conceptDone(c, learned)).length
      const due = concepts.filter((c) => isDueOn(c, today)).length
      const weak = concepts.filter((c) => c.weak).length
      const masteredN = concepts.filter((c) => c.status === 'mastered').length
      const studied = concepts.filter((c) => c.attempts > 0)
      // 날마다 도는 복습은 오늘의 학습이 알아서 넣어 주므로, 약한 개념이 있거나 절반 이상이 밀렸을 때만 '복습 필요'
      const status: UnitStatus = learned ? (weak > 0 || due * 2 >= Math.max(2, concepts.length) ? 'review' : 'done') : stage > 0 || done > 0 ? 'learning' : ready ? 'todo' : 'preparing'
      return {
        def,
        key: def.unit_key,
        title: unit?.title ?? def.title,
        unit,
        status,
        stage,
        learned,
        mastered: learned && concepts.length > 0 && masteredN === concepts.length,
        ready,
        previewed: previewed.has(def.unit_key),
        concepts,
        teachN: teach.length,
        doneN: done,
        masteredN,
        due,
        weak,
        fresh: learned && studied.length > 0 ? teach.filter((c) => c.attempts === 0).map((c) => c.key) : [],
      }
    })
}

// ───────── 전체 모델 ─────────
export interface Rate {
  n: number
  correct: number
  pct: number | null // 0~100 소수 첫째 자리
}
const rate = (xs: { correct: boolean }[]): Rate => {
  const c = xs.filter((x) => x.correct).length
  return { n: xs.length, correct: c, pct: xs.length ? Math.round((c / xs.length) * 1000) / 10 : null }
}
/** 최근 답 가운데 아직 모르는 것(찍음·오답·고르지 못함)의 비율 */
export const missOf = (k: Skill) => (k.n ? (k.guess + k.wrong + k.blank) / k.n : 0)
export interface HistoryModel {
  today: string
  list: CM[]
  byKey: Map<string, CM>
  seen: Map<string, number>
  lastOn: Map<string, string> // 문제마다 마지막으로 푼 날
  units: UnitView[]
  unitMap: Map<string, UnitView>
  due: CM[] // 오늘까지 복습할 개념 (우선순위 순)
  weak: CM[]
  mastered: number
  memorized: number // 외운 개념 수
  studied: number
  skill: Skill // 최근 풀이에서 확신·헷갈림·찍음·오답의 비율
  mixups: Mixup[] // 아직 해결하지 못한 헷갈린 짝 (많이·최근에 헷갈린 순)
  learnedUnits: number
  masteredUnits: number
  readyUnits: UnitView[] // 자료가 있고 아직 못 마친 단원 (순서대로)
  nextUnit: UnitView | null // 다음에 배울 단원 (자료 유무와 관계없이 순서대로)
  basic: Rate // 기초 학습 정답률 (Level 1·2)
  deep: Rate // 심화 수준 학습 문제 (Level 4) — 실전 점수가 아님
  previewed: Map<string, string>
  flowFrom: string | null // 개념 하나씩 배우는 방식으로 처음 공부한 날 (최근 속도를 잴 때 그 전의 기록은 빼려고)
  taught: Set<string> // 쉬운 이야기 설명으로 배운 개념 (예전 방식으로 문제부터 푼 개념은 여기에 없음)
}

/** 쉬운 설명을 읽은 개념 */
export function taughtConcepts(sessions: KhSession[]): Set<string> {
  const r = new Set<string>()
  for (const s of sessions) s.plan.forEach((p, i) => p.kind === 'learn' && (s.status === 'done' || i < (s.state?.idx ?? 0)) && r.add(p.concept_key))
  return r
}

/** 복습 우선순위: 취약 → 찍기·헷갈림 확인 → 막 배워서 잊기 쉬운 것(간격이 짧은 것) → 오래 밀린 것 → 중요한 것 */
export function dueOrder(a: CM, b: CM): number {
  return Number(b.weak) - Number(a.weak) || Number(b.verify) - Number(a.verify) || Math.min(a.box, 3) - Math.min(b.box, 3) || (a.due ?? '').localeCompare(b.due ?? '') || b.c.importance - a.c.importance || a.key.localeCompare(b.key)
}

// ───────── 정답률과 실제 실력의 차이 ─────────
export interface Skill {
  n: number // 확신도를 고른 최근 문제 수 (최대 100)
  sure: number // 힌트 없이 확신하고 맞힘
  unsure: number // 헷갈렸거나 힌트를 보고 맞힘
  guess: number // 찍어서 맞힘
  wrong: number // 골랐지만 틀림
  blank: number // 답을 고르지 않음 (시간이 다 됨 · ‘모르겠어요’)
}
export const SKILL_SPAN = 100
export function skillOf(attempts: KhAttempt[]): Skill {
  const xs = attempts.filter((a) => a.confidence && !a.question_key.startsWith('mock_')).slice(-SKILL_SPAN)
  const r: Skill = { n: xs.length, sure: 0, unsure: 0, guess: 0, wrong: 0, blank: 0 }
  for (const a of xs) {
    if (!a.correct) r[a.chosen == null ? 'blank' : 'wrong'] += 1
    else if (a.confidence === 'guess') r.guess += 1
    else if (a.confidence === 'unsure' || a.used_hint) r.unsure += 1
    else r.sure += 1
  }
  return r
}

// ───────── 헷갈린 짝 ─────────
export interface Mixup {
  a: string // 물어본 대상
  b: string // 대신 고른 대상
  fa?: string | null // 물어본 사실
  fb?: string | null // 대신 고른 사실
  concept: string // 물어본 문제의 개념
  n: number
  last: string // 마지막으로 헷갈린 날
}
/** 틀린 답에서 '무엇을 무엇과 헷갈렸는지' 모음. 뒤에 같은 둘을 가르는 문제를 확신하고 2번 맞히면 해결된 것으로 봄 */
export function mixupsOf(attempts: KhAttempt[], cat: Catalog, today: string): Mixup[] {
  if (!cat.ix) return []
  const since = addDays(today, -21)
  const by = new Map<string, Mixup & { fixed: number }>()
  for (const x of attempts) {
    if (x.study_date < since || !x.chosen) continue
    const sureOk = x.correct && x.confidence === 'sure' && !x.used_hint
    if (x.correct && !sureOk) continue
    if (sureOk && !by.size) continue
    const q = cat.qmap.get(x.question_key)
    if (!q || q.form === 'bogi' || q.form === 'order' || q.form === 'between' || q.form === 'first') continue
    if (!x.correct) {
      if (x.confidence === 'guess') continue // 찍은 답은 헷갈린 것이 아니라 몰랐던 것
      const mix = mixOf(q, x.chosen, cat)
      if (!mix) continue
      const id = [mix.a, mix.b].sort().join('|')
      by.set(id, { ...mix, concept: q.concept_key, n: (by.get(id)?.n ?? 0) + 1, last: x.study_date, fixed: 0 })
    } else if (q.subject && q.owners) {
      for (const o of q.owners) {
        const m = o && o !== q.subject ? by.get([q.subject, o].sort().join('|')) : undefined
        if (m) m.fixed += 1
      }
    }
  }
  // 한 번 잘못 고른 것까지 모두 '헷갈린 짝'으로 보지는 않음: 두 번 이상 바꿔 골랐거나, 원래 자주 헷갈리는 짝(비교 설명이 있는 짝)만
  const known = (m: Mixup) => !!contrastOf(cat.ix!, m, 2)?.text
  return [...by.values()]
    .filter((m) => m.fixed < 2 && (m.n >= 2 || known(m)))
    .map(({ fixed: _f, ...m }) => ({ ...m, k: known(m) ? 1 : 0 }))
    .sort((x, y) => y.n - x.n || y.k - x.k || y.last.localeCompare(x.last))
}

export function buildHistoryModel(input: { cat: Catalog; attempts: KhAttempt[]; mocks: KhMockAttempt[]; progress: Map<string, KhProgress>; unitProg: Map<string, KhUnitProgress>; sessions: KhSession[]; today: string }): HistoryModel {
  const { cat, attempts, mocks, progress, unitProg, sessions, today } = input
  const { byConcept, seen, lastOn } = evidenceByConcept(attempts, mocks)
  const list = cat.concepts.map((c) => buildConceptModel(c, byConcept.get(c.concept_key) ?? [], cat, seen, progress.get(c.concept_key)))
  const byKey = new Map(list.map((m) => [m.key, m]))
  const previewed = previewedUnits(sessions)
  const units = buildUnits(cat, byKey, unitProg, previewed, today)
  const readyUnits = units.filter((u) => u.ready && !u.learned)
  const learnKeys = attempts.filter((a) => !a.question_key.startsWith('mock_'))
  return {
    today,
    list,
    byKey,
    seen,
    lastOn,
    units,
    unitMap: new Map(units.map((u) => [u.key, u])),
    due: list.filter((m) => isDueOn(m, today) && hasMaterial(cat, m.key)).sort(dueOrder),
    weak: list.filter((m) => m.weak).sort((a, b) => b.repeatWrong.length - a.repeatWrong.length || a.mastery - b.mastery || b.c.importance - a.c.importance),
    mastered: list.filter((m) => m.status === 'mastered').length,
    memorized: list.filter((m) => m.memorized).length,
    studied: list.filter((m) => m.attempts > 0).length,
    skill: skillOf(attempts),
    mixups: mixupsOf(attempts, cat, today),
    learnedUnits: units.filter((u) => u.learned).length,
    masteredUnits: units.filter((u) => u.mastered).length,
    readyUnits,
    nextUnit: units.find((u) => !u.learned) ?? null,
    basic: rate(learnKeys.filter((a) => a.level <= 2)),
    deep: rate(learnKeys.filter((a) => a.level === 4)),
    previewed,
    taught: taughtConcepts(sessions),
    flowFrom: sessions.reduce<string | null>((a, s) => (s.plan.some((p) => p.kind === 'learn') && (!a || s.study_date < a) ? s.study_date : a), null),
  }
}

/** 앞으로 7일 동안 날짜별 복습 예정 개념 수 (오늘은 밀린 것 포함) */
export function dueForecast(m: HistoryModel, days = 7): { date: string; n: number }[] {
  const out: { date: string; n: number }[] = []
  for (let i = 0; i < days; i++) out.push({ date: addDays(m.today, i), n: 0 })
  for (const c of m.list) {
    if (!c.box || !c.due) continue
    const d = Math.max(0, diffDays(c.due, m.today))
    if (d < days) out[d].n += 1
  }
  return out
}
