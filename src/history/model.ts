// 한국사 개념별 학습 상태 — 실제 풀이 기록(kh_attempts)과 실전 모의고사 결과에서 매번 다시 계산
//
//  · 난이도: '처음 보는 문제'를 확실하게 맞혀야 올라감. 찍기·힌트·헷갈림은 근거로 세지 않음
//  · 같은 난이도의 새 문제가 떨어지면 한 단계 위의 새 문제로 확인 (같은 문제만 되풀이하다 멈추지 않도록)
//  · 숙달 = Level 3 이상의 새 문제로 확인 + 3일 이상 지난 복습 통과 + 취약 아님
//  · 풀이 시간이 기준보다 많이 걸린 정답은 조금 덜 인정
import { credit, type Confidence, type ErrorCause } from '../learn/core'
import { addDays, diffDays } from '../lib/date'
import { UNIT_DEFS, type UnitDef } from './curriculum'
import type { Catalog } from './engine'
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
}
/** 확실하게 맞힌 답 (확신도 기록 전의 정답은 확실함으로 봄) */
export const solid = (e: Pick<Ev, 'correct' | 'hint' | 'conf'>) => e.correct && !e.hint && e.conf !== 'guess' && e.conf !== 'unsure'
/** 실력으로 인정하는 비율: 찍음 0 · 힌트 .25 · 헷갈림 .5 · 확실 1, 오래 걸렸으면 × .8 */
export const evCredit = (e: Ev) => credit({ correct: e.correct, hint: e.hint, confidence: e.conf }) * (e.correct && isSlow(e.level, e.ms) ? 0.8 : 1)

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
const LV = [1, 2, 3, 4] as const

/** 풀이 기록 → 개념별 목록 (시간순, 처음 본 문제 표시) + 모의고사 문항 */
export function evidenceByConcept(attempts: KhAttempt[], mocks: KhMockAttempt[]): { byConcept: Map<string, Ev[]>; seen: Map<string, number> } {
  const seen = new Map<string, number>()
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
    // 모의고사 오답을 다시 푼 기록(mock_…)은 이미 본 문제
    push(a.concept_key, { q: a.question_key, at: a.answered_at, date: a.study_date, level: a.level, correct: a.correct, hint: a.used_hint, conf: a.confidence ?? null, first: n === 0 && !a.question_key.startsWith('mock_'), mode: a.mode, ms: a.time_ms, cause: a.error_cause ?? null })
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
  return { byConcept: by, seen }
}
export const mockQKey = (round: string, no: number) => `mock_${round}_${no}`

/** 난이도 판정: 처음 보는 문제를 시간순으로 따라가며 */
export function replayLevel(ev: Ev[], pool: LevelStock): { level: number; verified: number } {
  const has = (lv: number) => (pool[lv as 1] ?? 0) > 0
  let level = 1
  let verified = 0
  let gain = 0
  let wrongRun = 0
  const up = () => {
    verified = Math.max(verified, level)
    if (level < 4) {
      level += 1
      while (level < 4 && !has(level)) level += 1
    }
    gain = 0
  }
  for (const e of ev) {
    if (e.first) {
      if (solid(e)) {
        wrongRun = 0
        if (e.level >= level) {
          if (e.level > level) {
            // 더 어려운 새 문제를 확실히 맞힘 → 그 아래 난이도는 통과
            verified = Math.max(verified, e.level - 1)
            level = e.level
            gain = 1
          } else gain += 1
          if (gain >= Math.min(2, Math.max(1, pool[level as 1] ?? 1))) up()
        }
      } else if (!e.correct && e.level <= level) {
        gain = 0
        if (e.level < level) {
          level = e.level
          verified = Math.min(verified, e.level - 1)
          wrongRun = 0
        } else if (++wrongRun >= 2) {
          level = Math.max(1, level - 1)
          verified = Math.min(verified, level - 1)
          wrongRun = 0
        }
      }
    } else if (!e.correct && e.level <= Math.max(verified, level) && e.mode !== 'mock') {
      // 전에 본 문제까지 틀렸으면 그 난이도부터 다시
      gain = 0
      level = Math.min(level, Math.max(1, e.level))
      verified = Math.min(verified, e.level - 1)
    }
  }
  return { level, verified: Math.max(0, verified) }
}

const daysWithSolid = (xs: Ev[]) => new Set(xs.filter(solid).map((e) => e.date)).size

export function buildConceptModel(c: KhConcept, ev: Ev[], cat: Catalog, seen: Map<string, number>, p: KhProgress | undefined): CM {
  const qs = cat.byConcept.get(c.concept_key) ?? []
  const pool: LevelStock = { ...EMPTY }
  const unseen: LevelStock = { ...EMPTY }
  for (const q of qs) {
    pool[q.level] += 1
    if (!seen.has(q.question_key)) unseen[q.level] += 1
  }
  const { level, verified } = replayLevel(ev, pool)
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
  const freshWeak = freshEv.length >= 4 && freshCorrect / freshEv.length <= 0.5
  if (freshWeak) reasons.push(`처음 보는 문제 ${freshEv.length}개 중 ${freshCorrect}개 정답`)
  const weak = badOpen || repeatWrong.length > 0 || freshWeak
  if (!weak && shakyOpen) reasons.push(ev[lastShaky].conf === 'guess' ? '찍어서 맞힌 뒤 확인 전' : ev[lastShaky].hint ? '힌트로 맞힌 뒤 확인 전' : '헷갈려서 맞힌 뒤 확인 전')

  const causes: CM['causes'] = {}
  for (const e of practice) if (e.cause) causes[e.cause] = (causes[e.cause] ?? 0) + 1
  const lastCause = badOpen ? (ev[lastBad].cause ?? 'concept') : shakyOpen ? (ev[lastShaky].cause ?? (ev[lastShaky].conf === 'guess' ? 'guess_correct' : 'unsure_correct')) : null

  const box = p?.box ?? 0
  const m = 0.45 * (verified / 4) + 0.35 * (strict ?? 0) * Math.min(1, freshEv.length / 3) + 0.2 * (Math.min(box, 4) / 4)
  const mastery = ev.length ? Math.round(Math.max(0, Math.min(1, weak ? m * 0.8 : m)) * 1000) / 1000 : 0
  const status: ConceptStatus = !ev.length ? 'new' : weak ? 'weak' : verified >= 3 && box >= 3 && (strict ?? 0) >= 0.7 ? 'mastered' : box <= 2 ? 'learning' : 'review'

  // 새 변형 문제 필요량: 지금 난이도와 바로 위 난이도에 안 푼 문제가 2개씩 있어야 '외워서 맞힌 것'과 구별할 수 있음
  const need: LevelStock = { ...EMPTY }
  if (ev.length) {
    const top = Math.min(4, level + 1)
    for (const lv of LV) if (lv === level || lv === top) need[lv] = Math.max(0, 2 - unseen[lv])
    if (weak && level >= 1) need[level as 1] = Math.max(need[level as 1], 3 - unseen[level as 1])
    if (status === 'mastered') need[3] = 0
  } else {
    for (const lv of LV) need[lv] = Math.max(0, 2 - pool[lv])
  }
  for (const lv of LV) need[lv] = Math.max(0, need[lv])

  return {
    key: c.concept_key,
    c,
    ev,
    attempts: ev.length,
    correct: ev.filter((e) => e.correct).length,
    level,
    verified,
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
    unseen,
    need,
  }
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
  learned: boolean // 이야기부터 확인 문제까지 마침
  mastered: boolean // 단원의 개념을 새 문제와 시간 간격으로 모두 확인함
  ready: boolean // 학습 자료와 문제가 등록됨
  previewed: boolean // 자료가 없을 때 내장 요약으로 예습함
  concepts: CM[]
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

export function buildUnits(cat: Catalog, byKey: Map<string, CM>, unitProg: Map<string, KhUnitProgress>, previewed: Map<string, string>, today: string): UnitView[] {
  const known = new Set(UNIT_DEFS.map((u) => u.unit_key))
  const extra: UnitDef[] = cat.units.filter((u) => !known.has(u.unit_key)).map((u) => ({ unit_key: u.unit_key, step: u.step, seq: u.seq, title: u.title, scope: u.goal, weight: 2 }))
  return [...UNIT_DEFS, ...extra]
    .sort((a, b) => a.step - b.step || a.seq - b.seq)
    .map((def) => {
      const unit = cat.unitMap.get(def.unit_key) ?? null
      const concepts = (cat.conceptsOfUnit.get(def.unit_key) ?? []).map((c) => byKey.get(c.concept_key)!).filter(Boolean)
      const ready = !!unit && concepts.some((c) => (cat.byConcept.get(c.key)?.length ?? 0) > 0)
      const stage = unitProg.get(def.unit_key)?.stage ?? 0
      const learned = stage >= 4
      const due = concepts.filter((c) => isDueOn(c, today)).length
      const weak = concepts.filter((c) => c.weak).length
      const masteredN = concepts.filter((c) => c.status === 'mastered').length
      const studied = concepts.filter((c) => c.attempts > 0)
      const status: UnitStatus = learned ? (due > 0 || weak > 0 ? 'review' : 'done') : stage > 0 ? 'learning' : ready ? 'todo' : 'preparing'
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
        masteredN,
        due,
        weak,
        fresh: learned && studied.length > 0 ? concepts.filter((c) => c.attempts === 0 && (cat.byConcept.get(c.key)?.length ?? 0) > 0).map((c) => c.key) : [],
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
export interface HistoryModel {
  today: string
  list: CM[]
  byKey: Map<string, CM>
  seen: Map<string, number>
  units: UnitView[]
  unitMap: Map<string, UnitView>
  due: CM[] // 오늘까지 복습할 개념 (우선순위 순)
  weak: CM[]
  mastered: number
  studied: number
  learnedUnits: number
  masteredUnits: number
  readyUnits: UnitView[] // 자료가 있고 아직 못 마친 단원 (순서대로)
  nextUnit: UnitView | null // 다음에 배울 단원 (자료 유무와 관계없이 순서대로)
  basic: Rate // 기초 학습 정답률 (Level 1·2)
  deep: Rate // 심화 수준 학습 문제 (Level 4) — 실전 점수가 아님
  previewed: Map<string, string>
}

/** 복습 우선순위: 취약 → 찍기·헷갈림 확인 → 오래 밀린 것 → 중요한 것 */
export function dueOrder(a: CM, b: CM): number {
  return Number(b.weak) - Number(a.weak) || Number(b.verify) - Number(a.verify) || (a.due ?? '').localeCompare(b.due ?? '') || b.c.importance - a.c.importance || a.key.localeCompare(b.key)
}

export function buildHistoryModel(input: { cat: Catalog; attempts: KhAttempt[]; mocks: KhMockAttempt[]; progress: Map<string, KhProgress>; unitProg: Map<string, KhUnitProgress>; sessions: KhSession[]; today: string }): HistoryModel {
  const { cat, attempts, mocks, progress, unitProg, sessions, today } = input
  const { byConcept, seen } = evidenceByConcept(attempts, mocks)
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
    units,
    unitMap: new Map(units.map((u) => [u.key, u])),
    due: list.filter((m) => isDueOn(m, today) && (cat.byConcept.get(m.key)?.length ?? 0) > 0).sort(dueOrder),
    weak: list.filter((m) => m.weak).sort((a, b) => b.repeatWrong.length - a.repeatWrong.length || a.mastery - b.mastery || b.c.importance - a.c.importance),
    mastered: list.filter((m) => m.status === 'mastered').length,
    studied: list.filter((m) => m.attempts > 0).length,
    learnedUnits: units.filter((u) => u.learned).length,
    masteredUnits: units.filter((u) => u.mastered).length,
    readyUnits,
    nextUnit: units.find((u) => !u.learned) ?? null,
    basic: rate(learnKeys.filter((a) => a.level <= 2)),
    deep: rate(learnKeys.filter((a) => a.level === 4)),
    previewed,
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
