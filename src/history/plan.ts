// 오늘의 자동 학습 — 실제 풀이 속도 · 남은 날짜 · 진도 · 복습일로 매번 새로 짜는 계획
//
//  순서: 복습 → 새 단원 이야기 → 키워드 → 관계·연표 → 확인 문제 → 섞어 풀기 → 심화 수준 문제 → 결과 요약
//  · 못 한 날의 분량을 다음 날로 넘기지 않음: 매일 '남은 단원 ÷ 남은 날(하루 시간 비율)'로 다시 나눔
//  · 자료가 아직 없는 단원은 내장 핵심 요약으로 예습하고 넘어감 (학습이 멈추지 않음, 마친 단원으로 세지 않음)
//  · 시험 7일 전부터는 새 단원 대신 복습 · 심화 문제 · 핵심 요약
import { addDays, diffDays, weekdayKo } from '../lib/date'
import { MINUTE_MODES, UNIT_DEFS } from './curriculum'
import { OUTLINE } from './content/outline'
import type { Catalog } from './engine'
import { LIMIT_MS, mockQKey, type CM, type HistoryModel, type UnitView } from './model'
import type { KhAttempt, KhMode, KhMockAttempt, KhQuestion, KhSession, PlanItem } from './types'

export const isWeekend = (d: string) => ['토', '일'].includes(weekdayKo(d))

// ───────── 실제 속도 ─────────
export interface Speeds {
  q: Record<number, number> // 난이도별 문제 1개(풀이 + 해설 읽기) 초
  read: number // 읽기 자료: 자료에 적힌 시간 대비 실제 비율
}
const Q_PRIOR: Record<number, number> = { 1: 20, 2: 26, 3: 55, 4: 85 }
const READ_PRIOR = 0.7
/** 풀이 기록으로 내 속도를 추정 (기록이 적으면 기본값 쪽으로) */
export function speedsOf(attempts: KhAttempt[], sessions: KhSession[]): Speeds {
  const q: Record<number, number> = {}
  for (const lv of [1, 2, 3, 4]) {
    const xs = attempts.filter((a) => a.level === lv && a.time_ms != null && a.time_ms > 0 && !a.question_key.startsWith('mock_')).slice(-40)
    const cap = (LIMIT_MS[lv] / 1000) * 3
    const solve = xs.map((a) => Math.min(cap, a.time_ms! / 1000))
    const wrong = xs.length ? xs.filter((a) => !a.correct).length / xs.length : 0
    const mean = solve.length ? solve.reduce((a, b) => a + b, 0) / solve.length + 8 + 17 * wrong : 0
    const w = 6
    q[lv] = Math.round((mean * xs.length + Q_PRIOR[lv] * w) / (xs.length + w))
  }
  let act = 0
  let base = 0
  let n = 0
  for (const s of sessions.slice(-20)) {
    s.plan.forEach((p, i) => {
      const b = 'base' in p ? p.base : undefined
      const t = s.state?.sec?.[i]
      if (!b || !t || i >= (s.state?.idx ?? 0)) return
      act += Math.min(t, b * 2)
      base += b
      n += 1
    })
  }
  const read = Math.max(0.3, Math.min(1.5, (act + READ_PRIOR * 1200) / (base + 1200)))
  return { q, read: n ? read : READ_PRIOR }
}

// ───────── 진도 페이스 ─────────
export const FINAL_DAYS = 7 // 시험 직전 총복습
export interface DayMinutes {
  weekday: number
  weekend: number
}
export interface Pace {
  daysLeft: number | null
  total: number
  done: number
  remaining: number
  reserve: number // 진도를 마친 뒤 총정리에 쓰는 날 수
  quota: number // 오늘 권장하는 새 단원 수
  perDay: number | null // 하루 평균 단원 수
  finishOn: string | null // 지금 시간으로 전체 진도를 마치는 날
  behind: boolean // 지금 시간으로는 시험 전에 진도를 다 못 마침
  phase: 'learn' | 'final' | 'after' | 'free'
}
/** 하루에 새로 배울 수 있는 최대 단원 수 (머리에 남는 양을 넘기지 않도록) */
export const maxUnits = (minutes: number) => (minutes < 15 ? 0 : minutes < 60 ? 1 : minutes < 90 ? 2 : minutes < 120 ? 3 : 4)
const unitCostMin = (sp: Speeds) => 12 * sp.read + (8 * (sp.q[1] + sp.q[2])) / 2 / 60
const capOf = (minutes: number, sp: Speeds) => Math.min(maxUnits(minutes), (minutes * 0.5) / unitCostMin(sp))

export function paceOf(m: HistoryModel, examDate: string | null, mins: DayMinutes, todayMinutes: number, sp: Speeds): Pace {
  const total = m.units.length
  const done = m.learnedUnits
  const remaining = total - done
  const today = m.today
  const daysLeft = examDate ? diffDays(examDate, today) : null
  const base = { daysLeft, total, done, remaining }
  if (daysLeft == null) return { ...base, reserve: 0, quota: Math.min(1, maxUnits(todayMinutes)), perDay: null, finishOn: null, behind: false, phase: 'free' }
  if (daysLeft < 0) return { ...base, reserve: 0, quota: 0, perDay: null, finishOn: null, behind: false, phase: 'after' }
  if (daysLeft <= FINAL_DAYS) return { ...base, reserve: FINAL_DAYS, quota: 0, perDay: null, finishOn: null, behind: remaining > 0, phase: 'final' }
  const reserve = Math.max(FINAL_DAYS, Math.min(14, Math.round(daysLeft * 0.3)))
  const studyDays = Math.max(1, daysLeft - reserve)
  const minOf = (d: string) => (isWeekend(d) ? mins.weekend : mins.weekday)
  let cap = 0
  for (let i = 0; i < studyDays; i++) cap += capOf(minOf(addDays(today, i)), sp)
  const ratio = cap > 0 ? remaining / cap : 1
  const todayCap = capOf(todayMinutes, sp)
  const raw = ratio * capOf(minOf(today), sp)
  // 시간을 평소보다 짧게 고른 날은 그 시간에 들어가는 만큼만
  const quota = remaining === 0 ? 0 : Math.max(todayCap > 0.4 ? 1 : 0, Math.min(maxUnits(todayMinutes), Math.floor(Math.min(raw, todayCap) + 0.6)))
  // 지금 시간 그대로일 때 전체 진도를 마치는 날
  let left = remaining
  let finishOn: string | null = null
  for (let i = 0; i < daysLeft && left > 0; i++) {
    left -= Math.max(0, Math.min(1, ratio)) * capOf(minOf(addDays(today, i)), sp)
    if (left <= 0.001) finishOn = addDays(today, i)
  }
  if (!remaining) finishOn = today
  return { ...base, reserve, quota, perDay: remaining / studyDays, finishOn, behind: ratio > 1.02, phase: 'learn' }
}

// ───────── 문제 고르기 ─────────
/** 한 개념은 하루에 최대 2문제 (한꺼번에 몰아 풀기보다 날을 나눠 푸는 편이 오래 남고, 새 문제도 아낌) */
const PER_CONCEPT = 2
export interface Picker {
  used: Set<string>
  perConcept: Map<string, number>
  max: number
  seen: Map<string, number>
  lastSeen: Map<string, string>
}
export function makePicker(m: HistoryModel, attempts: KhAttempt[], max = PER_CONCEPT): Picker {
  const lastSeen = new Map<string, string>()
  for (const a of attempts) lastSeen.set(a.question_key, a.answered_at)
  return { used: new Set(), perConcept: new Map(), max, seen: m.seen, lastSeen }
}
/**
 * 개념에 맞는 문제 1개
 *  1) 지금 난이도의 '처음 보는' 문제  2) 없으면 한 단계 위(취약하면 아래)의 처음 보는 문제
 *  3) 새 문제가 하나도 없으면 마지막에 틀린 문제 → 가장 오래전에 본 문제
 */
export function pickFor(cm: CM, cat: Catalog, p: Picker, o: { level?: number; exact?: boolean; unseenOnly?: boolean } = {}): KhQuestion | null {
  if ((p.perConcept.get(cm.key) ?? 0) >= p.max) return null
  const pool = (cat.byConcept.get(cm.key) ?? []).filter((q) => !p.used.has(q.question_key))
  if (!pool.length) return null
  const L = Math.max(1, Math.min(4, o.level ?? cm.level))
  const steps = o.exact ? [0] : cm.weak ? [0, -1, 1, 2, -2, 3, -3] : [0, 1, 2, -1, 3, -2, -3]
  const levels = steps.map((d) => L + d).filter((l) => l >= 1 && l <= 4)
  for (const lv of levels) {
    const xs = pool.filter((q) => q.level === lv && !p.seen.has(q.question_key))
    if (xs.length) return xs.sort((a, b) => a.question_key.localeCompare(b.question_key))[0]
  }
  if (o.unseenOnly) return null
  const wrong = new Set(cm.openWrong)
  const cands = pool.filter((q) => (o.exact ? q.level === L : q.level <= Math.max(L, 2)))
  return (cands.length ? cands : o.exact ? [] : pool).sort((a, b) => Number(wrong.has(b.question_key)) - Number(wrong.has(a.question_key)) || (p.lastSeen.get(a.question_key) ?? '').localeCompare(p.lastSeen.get(b.question_key) ?? '') || b.level - a.level)[0] ?? null
}

export const take = (p: Picker, q: KhQuestion) => {
  p.used.add(q.question_key)
  p.perConcept.set(q.concept_key, (p.perConcept.get(q.concept_key) ?? 0) + 1)
}
const untake = (p: Picker, q: KhQuestion) => {
  p.used.delete(q.question_key)
  p.perConcept.set(q.concept_key, Math.max(0, (p.perConcept.get(q.concept_key) ?? 1) - 1))
}

// ───────── 모의고사 오답 다시 풀기 ─────────
const MOCK_GAPS = [1, 3, 7]
/** 실전에서 틀렸거나 찍은 문항: 다음 날 → 3일 뒤 → 7일 뒤에 다시. 서로 다른 날 두 번 맞히면 끝 */
export function mockReviewDue(mocks: KhMockAttempt[], attempts: KhAttempt[], today: string): string[] {
  const by = new Map<string, KhAttempt[]>()
  for (const a of attempts) if (a.question_key.startsWith('mock_')) by.set(a.question_key, [...(by.get(a.question_key) ?? []), a])
  const out: { key: string; due: string; wrong: boolean }[] = []
  const seen = new Set<string>()
  for (const m of [...mocks].filter((x) => x.status === 'submitted' && x.result && x.kind === 'original').sort((a, b) => b.started_at.localeCompare(a.started_at))) {
    for (const it of m.result!.items) {
      const key = mockQKey(m.round_key, it.no)
      if (seen.has(key)) continue
      seen.add(key)
      if (it.correct && !it.guessed) continue
      const rs = by.get(key) ?? []
      let run = 0
      let last = m.study_date
      for (const r of rs) {
        const ok = r.correct && !r.used_hint && r.confidence !== 'guess'
        if (ok && r.study_date !== last) run += 1
        else if (!ok) run = 0
        last = r.study_date
      }
      if (run >= 2) continue
      out.push({ key, due: addDays(last, MOCK_GAPS[run]), wrong: !it.correct })
    }
  }
  return out.filter((x) => x.due <= today).sort((a, b) => Number(b.wrong) - Number(a.wrong) || a.due.localeCompare(b.due)).map((x) => x.key)
}

// ───────── 계획 만들기 ─────────
export interface PlanInput {
  cat: Catalog
  model: HistoryModel
  attempts: KhAttempt[]
  speeds: Speeds
  pace: Pace
  minutes: number
  mockReview?: string[] // 오늘 다시 풀 모의고사 문항
  mockRound?: { round_key: string; title: string; minutes: number } | null // 오늘 볼 실전 모의고사
}
interface Share {
  review: number
  mixed: number
  real: number
}
function sharesOf(minutes: number, phase: Pace['phase'], daysLeft: number | null): Share {
  if (minutes <= 5) return { review: 1, mixed: 0.6, real: 0 }
  if (minutes <= 15) return { review: 0.65, mixed: 0.25, real: 0 }
  if (phase === 'final') return { review: 0.4, mixed: 0.15, real: 0.3 }
  if (daysLeft != null && daysLeft <= 14) return { review: 0.35, mixed: 0.15, real: 0.25 }
  if (minutes <= 30) return { review: 0.35, mixed: 0.15, real: 0.12 }
  return { review: 0.3, mixed: 0.15, real: 0.2 }
}

/** 핵심 요약을 볼 순서: 약한 개념이 있는 단원 → 못 배운 단원 → 중요한 단원 */
function summaryOrder(model: HistoryModel): UnitView[] {
  const rank = (u: UnitView) => (u.weak > 0 ? 3 : 0) + (u.learned ? 0 : 2) + u.def.weight * 0.5
  return model.units.filter((u) => OUTLINE[u.key]).sort((a, b) => rank(b) - rank(a) || a.def.step - b.def.step || a.def.seq - b.def.seq)
}

export function buildPlan(x: PlanInput): PlanItem[] {
  const { cat, model, speeds: sp, pace, minutes } = x
  const budget = minutes * 60
  const share = sharesOf(minutes, pace.phase, pace.daysLeft)
  // 시험 날: 새 문제로 흔들리지 않게 핵심 요약만 가볍게 (약한 단원과 중요한 단원부터)
  if (pace.daysLeft === 0) {
    const chosen = summaryOrder(model).slice(0, Math.min(24, Math.max(4, Math.round(budget / (75 * sp.read)))))
    if (chosen.length) return [{ kind: 'summary', unit_keys: chosen.map((u) => u.key), minutes: Math.max(1, Math.round((chosen.length * 75 * sp.read) / 60)), base: chosen.length * 75 }]
  }
  const pick = makePicker(model, x.attempts)
  const qSec = (q: KhQuestion) => sp.q[q.level] ?? 60
  const secOf = (qs: KhQuestion[]) => qs.reduce((a, q) => a + qSec(q), 0)
  const quiz = (mode: KhMode, title: string, qs: KhQuestion[], unit_key?: string): PlanItem => ({ kind: 'quiz', mode, title, questions: qs.map((q) => q.question_key), minutes: Math.max(1, Math.round(secOf(qs) / 60)), ...(unit_key ? { unit_key } : {}) })

  const reviewQ: KhQuestion[] = [] // ① 복습
  const lessons: PlanItem[] = [] // ②~④ 새 단원 · 예습 · 요약
  const mixedQ: KhQuestion[] = [] // ⑤ 섞어 풀기
  const realQ: KhQuestion[] = [] // ⑥ 심화 수준
  let lessonSec = 0
  const left = () => budget - secOf(reviewQ) - lessonSec - secOf(mixedQ) - secOf(realQ)
  const covered = new Set<string>() // 오늘 복습·섞어 풀기로 다시 보는 개념

  // ① 복습: 모의고사 오답 → 복습일이 된 개념 (취약 → 확인 필요 → 오래 밀린 것 → 중요한 것)
  for (const key of x.mockReview ?? []) {
    const q = cat.qmap.get(key)
    if (!q || pick.used.has(key)) continue
    if (secOf(reviewQ) + qSec(q) > budget * share.review * 0.6 && reviewQ.length >= 1) break
    reviewQ.push(q)
    take(pick, q)
  }
  const addDue = (limit: number, min: number) => {
    for (const cm of model.due) {
      if (covered.has(cm.key)) continue
      const q = pickFor(cm, cat, pick)
      if (!q) continue
      if (secOf(reviewQ) + qSec(q) > limit && reviewQ.length >= min) break
      reviewQ.push(q)
      take(pick, q)
      covered.add(cm.key)
    }
  }
  addDue(budget * share.review, minutes <= 5 ? 1 : 3)
  // 짧은 학습인데 복습일이 된 개념이 적으면: 취약 · 확인이 필요한 개념으로 채움
  if (minutes <= 15) {
    const more = [...model.weak, ...model.list.filter((m) => m.verify && !m.weak), ...model.list.filter((m) => m.attempts > 0 && !m.weak && !m.verify).sort((a, b) => a.mastery - b.mastery)]
    for (const cm of more) {
      if (covered.has(cm.key)) continue
      const q = pickFor(cm, cat, pick, { unseenOnly: minutes > 5 && !cm.weak })
      if (!q) continue
      if (secOf(reviewQ) + qSec(q) > budget * (minutes <= 5 ? 1 : 0.5)) break
      reviewQ.push(q)
      take(pick, q)
      covered.add(cm.key)
    }
  }

  // 실전 모의고사가 있는 날: 복습 → 모의고사
  if (x.mockRound && left() >= x.mockRound.minutes * 60 * 0.85)
    return [...(reviewQ.length ? [quiz('review', '오늘의 복습', reviewQ)] : []), { kind: 'mock', round_key: x.mockRound.round_key, title: x.mockRound.title, minutes: x.mockRound.minutes }]

  // ② ~ ④ 새 단원
  const todayConcepts: string[] = []
  const used = () => secOf(reviewQ) + lessonSec
  const hasAny = () => reviewQ.length > 0 || lessons.length > 0
  let newUnits = 0
  const partSec = (u: UnitView, sh: number) => Math.round((u.unit?.est_minutes ?? 12) * 60 * sh)
  const PARTS = [
    { kind: 'story', share: 0.5 },
    { kind: 'keywords', share: 0.25 },
    { kind: 'relations', share: 0.25 },
  ] as const
  const checkOf = (concepts: CM[]) => {
    const qs: KhQuestion[] = []
    const add = (q: KhQuestion | null) => {
      if (!q) return
      qs.push(q)
      take(pick, q)
    }
    for (const lv of [1, 2]) for (const cm of concepts) add(pickFor(cm, cat, pick, { level: lv, exact: true, unseenOnly: true }))
    // 연습에서 이미 다 본 단원도 확인 문제를 풀고 마칠 수 있게
    if (!qs.length) for (const cm of concepts) add(pickFor(cm, cat, pick, { level: 2 }))
    return qs
  }
  /** 남은 시간에 들어가는 만큼만 넣고, 나머지 단계는 다음에 이어서 (단계는 저장됨) */
  const addUnit = (u: UnitView, limit: number): boolean => {
    let added = false
    for (let i = Math.min(3, u.stage); i < 3; i++) {
      const base = partSec(u, PARTS[i].share)
      const s = base * sp.read
      if (used() + s > limit && (added || hasAny())) return added
      lessons.push({ kind: PARTS[i].kind, unit_key: u.key, minutes: Math.max(1, Math.round(s / 60)), base })
      lessonSec += s
      added = true
    }
    const qs = checkOf(u.concepts)
    const s = secOf(qs)
    if (!qs.length) return added
    if (used() + s > limit * 1.15 && added) {
      for (const q of qs) untake(pick, q)
      return added
    }
    lessons.push(quiz('check', `확인 문제: ${u.title}`, qs, u.key))
    lessonSec += s
    todayConcepts.push(...u.concepts.map((c) => c.key))
    return true
  }
  const previewCards = (key: string, n: number) => (OUTLINE[key]?.cards ?? []).filter((c) => c[2] >= 2).slice(0, 8).sort((a, b) => b[2] - a[2]).slice(0, n).map((c) => c[0])
  const lastPreview = [...model.previewed.entries()].filter(([k, d]) => d < model.today && !model.unitMap.get(k)?.ready).sort((a, b) => b[1].localeCompare(a[1]))
  let recallUsed = false
  const addPreview = (u: UnitView, limit: number): boolean => {
    if (!OUTLINE[u.key]) return false
    const base = 240
    const cards = previewCards(u.key, 5)
    const recall: [string, string][] = []
    if (!recallUsed) for (const [k] of lastPreview.slice(0, 2)) for (const t of previewCards(k, 8).slice(-2)) recall.push([k, t])
    const s = base * sp.read + (cards.length + recall.length) * 12
    if (used() + s > limit && hasAny()) return false
    lessons.push({ kind: 'preview', unit_key: u.key, minutes: Math.max(1, Math.round(s / 60)), base, cards, ...(recall.length ? { recall } : {}) })
    recallUsed = true
    lessonSec += s
    return true
  }
  const learning = pace.phase === 'learn' || pace.phase === 'free'
  const reserveSec = Math.min(budget * (share.mixed + share.real), budget * 0.4)

  // 이미 마친 단원에 새로 추가된 개념 → 단원을 처음부터 다시 하지 않고 새 개념만
  if (minutes >= 15 && pace.phase !== 'after') {
    for (const u of model.units.filter((v) => v.fresh.length).slice(0, minutes >= 60 ? 2 : 1)) {
      const keys = u.fresh.slice(0, 3)
      const base = keys.length * 60
      if (used() + base * sp.read > budget - reserveSec && hasAny()) break
      lessons.push({ kind: 'concepts', unit_key: u.key, concept_keys: keys, minutes: Math.max(1, Math.round((base * sp.read) / 60)), base })
      lessonSec += base * sp.read
      const qs = checkOf(keys.map((k) => model.byKey.get(k)!))
      if (qs.length) {
        lessons.push(quiz('check', `새로 추가된 개념: ${u.title}`, qs, u.key))
        lessonSec += secOf(qs)
      }
      todayConcepts.push(...keys)
    }
  }
  if (minutes >= 15 && learning) {
    const limit = budget - reserveSec
    const quota = Math.max(1, pace.quota)
    // 자료가 있는 단원 앞이 비어 있으면 요약으로 흐름만 잇고(하루 2개까지) 자료가 있는 단원을 배움.
    // 뒤에 배울 자료가 없으면 예습도 하루 몫으로 셈
    const pending = model.units.filter((u) => !u.learned)
    const lastReady = pending.map((v) => v.ready).lastIndexOf(true)
    let bridges = 0
    for (const [i, u] of pending.entries()) {
      if (newUnits >= quota) break
      if (u.ready) {
        if (!addUnit(u, limit)) break
        newUnits += 1
      } else if (!u.previewed && (i > lastReady || bridges < 2)) {
        if (!addPreview(u, limit)) break
        if (i > lastReady) newUnits += 1
        else bridges += 1
      }
    }
  }
  // 시험 직전: 핵심 요약 몰아 보기 (취약 단원 → 못 배운 단원 → 비중 높은 단원, 날마다 다른 단원)
  if (pace.phase === 'final' && minutes >= 15) {
    const n = Math.max(2, Math.round((budget * 0.18) / (75 * sp.read)))
    const list = summaryOrder(model)
    const offset = list.length ? (Math.max(0, FINAL_DAYS - (pace.daysLeft ?? 0)) * n) % list.length : 0
    const chosen = [...list.slice(offset), ...list.slice(0, offset)].slice(0, n)
    if (chosen.length) {
      const base = chosen.length * 75
      lessons.push({ kind: 'summary', unit_keys: chosen.map((u) => u.key), minutes: Math.max(1, Math.round((base * sp.read) / 60)), base })
      lessonSec += base * sp.read
    }
  }

  // ⑤ 섞어 풀기: 지난 시대 + 오늘 배운 개념, 비교형(Level 3) 위주. 오늘 복습하지 못한 복습 예정 개념을 먼저
  const dueKeys = new Set(model.due.map((m) => m.key))
  const addMixed = (limit: number) => {
    const inMixed = new Set(mixedQ.map((q) => q.concept_key))
    const rank = (m: CM) => (covered.has(m.key) ? 0 : dueKeys.has(m.key) ? 3 : m.weak ? 2 : 1)
    const old = model.list.filter((m) => m.attempts > 0 && !todayConcepts.includes(m.key) && !inMixed.has(m.key)).sort((a, b) => rank(b) - rank(a) || a.mastery - b.mastery || a.key.localeCompare(b.key))
    const fresh = todayConcepts.filter((k) => !inMixed.has(k)).map((k) => model.byKey.get(k)!)
    const order: CM[] = []
    for (let i = 0; i < Math.max(old.length, fresh.length); i++) {
      if (old[i]) order.push(old[i])
      if (fresh[i]) order.push(fresh[i])
    }
    for (const cm of order) {
      const today = todayConcepts.includes(cm.key)
      const q = pickFor(cm, cat, pick, { level: Math.min(3, Math.max(today ? 3 : 2, cm.level)), unseenOnly: !dueKeys.has(cm.key) || covered.has(cm.key) })
      if (!q || q.level === 4) continue
      if (secOf(mixedQ) + qSec(q) > limit) break
      mixedQ.push(q)
      take(pick, q)
      covered.add(cm.key)
    }
  }
  // ⑥ 심화 수준(Level 4): 기본이 잡힌 개념의 처음 보는 문제만
  const realReady = (m: CM) => m.verified >= 2 || (m.fresh.n >= 3 && (m.fresh.strict ?? 0) >= 0.65)
  const addReal = (limit: number) => {
    const rank = (m: CM) => (covered.has(m.key) ? 0 : dueKeys.has(m.key) ? 3 : m.weak ? 2 : 1)
    for (const cm of model.list.filter((m) => realReady(m) && !todayConcepts.includes(m.key)).sort((a, b) => rank(b) - rank(a) || b.c.importance - a.c.importance || a.mastery - b.mastery || a.key.localeCompare(b.key))) {
      const q = pickFor(cm, cat, pick, { level: 4, exact: true, unseenOnly: true })
      if (!q) continue
      if (secOf(realQ) + qSec(q) > limit) break
      realQ.push(q)
      take(pick, q)
      covered.add(cm.key)
    }
  }
  // 개념마다 하루 2문제까지라, 배운 개념이 적을 때는 섞어 풀기가 자리를 다 써서 심화 문제가 빠짐 → 그럴 때만 심화 몫을 먼저 확보
  const room = model.list.reduce((n, m) => n + (m.attempts > 0 && !todayConcepts.includes(m.key) ? Math.max(0, pick.max - (pick.perConcept.get(m.key) ?? 0)) : 0), 0)
  const tight = room < Math.min(budget * (share.mixed + share.real), left()) / (((sp.q[3] ?? 60) + (sp.q[4] ?? 90)) / 2)
  const mixedShare = () => (minutes > 5 || !hasAny()) && addMixed(Math.max(0, Math.min(budget * share.mixed, left())))
  const realShare = () => minutes >= 30 && addReal(Math.max(0, Math.min(budget * share.real, left())))
  if (tight) {
    realShare()
    mixedShare()
  } else {
    mixedShare()
    realShare()
  }

  // 시간이 남으면: 남은 복습 → 새 단원 더(하루 최대치까지) → 처음 보는 심화·비교 문제 → 그래도 남으면 일찍 마침
  const backlog = () => model.due.filter((m) => !covered.has(m.key)).length
  if (minutes >= 15 && left() > 30) addDue(secOf(reviewQ) + left(), 0)
  if (minutes >= 30 && learning && backlog() <= 12) {
    for (const u of model.units.filter((v) => !v.learned)) {
      if (newUnits >= maxUnits(minutes) || left() < 240) break
      if (lessons.some((it) => 'unit_key' in it && it.unit_key === u.key)) continue
      const limit = used() + left()
      if (u.ready) {
        if (!addUnit(u, limit)) break
        newUnits += 1
      } else if (!u.previewed && !model.readyUnits.length) {
        if (!addPreview(u, limit)) break
        newUnits += 1
      }
    }
  }
  if (minutes >= 30 && left() > 60) addReal(secOf(realQ) + left())
  if (minutes >= 15 && left() > 60) addMixed(secOf(mixedQ) + left())

  const items: PlanItem[] = [
    ...(reviewQ.length ? [quiz('review', '오늘의 복습', reviewQ)] : []),
    ...lessons,
    ...(mixedQ.length ? [quiz('mixed', '지난 시대와 섞어 풀기', spread(mixedQ))] : []),
    ...(realQ.length ? [quiz('real', '심화 수준 문제', spread(realQ))] : []),
  ]
  if (items.length) return items

  // 아무것도 없으면(자료도 복습도 없음): 가장 약한 개념을 다시, 그것도 없으면 다음 단원 예습
  const qs: KhQuestion[] = []
  for (const cm of [...model.weak, ...model.list.filter((m) => m.attempts > 0).sort((a, b) => a.mastery - b.mastery)]) {
    const q = pickFor(cm, cat, pick)
    if (!q) continue
    if (secOf(qs) + qSec(q) > budget) break
    qs.push(q)
    take(pick, q)
  }
  if (qs.length) return [quiz('review', '약한 개념 다시 풀기', qs)]
  const u = model.units.find((v) => !v.learned && !v.previewed && OUTLINE[v.key]) ?? model.units.find((v) => !v.learned && OUTLINE[v.key])
  if (u) addPreview(u, Infinity)
  return lessons
}

/** 같은 단원 문제가 이어지지 않게 섞음 */
function spread(qs: KhQuestion[]): KhQuestion[] {
  const left = [...qs]
  const out: KhQuestion[] = []
  while (left.length) {
    const last = out[out.length - 1]
    let i = left.findIndex((q) => q.step !== last?.step)
    if (i < 0) i = left.findIndex((q) => q.unit_key !== last?.unit_key)
    out.push(left.splice(Math.max(0, i), 1)[0])
  }
  return out
}

export const planMinutes = (plan: PlanItem[]) => plan.reduce((s, p) => s + p.minutes, 0)

// ───────── 화면 표시용 순서 ─────────
export interface PlanRow {
  key: string
  label: string
  value: string
  minutes: number
  from: number // 계획 항목 번호 범위 (진행 표시용)
  to: number
}
export function planRows(plan: PlanItem[], title: (unitKey: string) => string): PlanRow[] {
  const rows: PlanRow[] = []
  plan.forEach((p, i) => {
    const last = rows[rows.length - 1]
    const push = (key: string, label: string, value: string) => rows.push({ key, label, value, minutes: p.minutes, from: i, to: i })
    if (p.kind === 'quiz') {
      if (p.mode === 'check' && last?.key === `u:${p.unit_key}`) {
        last.value += `, 확인 문제 ${p.questions.length}개`
        last.minutes += p.minutes
        last.to = i
        return
      }
      if (p.mode === 'review') push('review', '복습', `${p.questions.length}문제`)
      else if (p.mode === 'check') push(`u:${p.unit_key}`, '확인 문제', `${p.unit_key ? `${title(p.unit_key)}, ` : ''}${p.questions.length}문제`)
      else if (p.mode === 'mixed') push('mixed', '지난 시대와 섞어 풀기', `${p.questions.length}문제`)
      else if (p.mode === 'real') push('real', '심화 수준 문제', `${p.questions.length}문제`)
      else push('practice', p.title, `${p.questions.length}문제`)
    } else if (p.kind === 'preview') push(`p:${p.unit_key}`, '핵심 요약 예습', title(p.unit_key))
    else if (p.kind === 'concepts') push(`u:${p.unit_key}`, '새로 추가된 개념', title(p.unit_key))
    else if (p.kind === 'summary') push('summary', '핵심 요약 다시 보기', `${p.unit_keys.length}개 단원`)
    else if (p.kind === 'mock') push('mock', '실전 모의고사', p.title)
    else {
      const part = p.kind === 'story' ? '이야기' : p.kind === 'keywords' ? '키워드' : '관계와 연표'
      if (last?.key === `u:${p.unit_key}`) {
        last.value += `, ${part}`
        last.minutes += p.minutes
        last.to = i
      } else push(`u:${p.unit_key}`, title(p.unit_key), part)
    }
  })
  return rows
}

/** 오늘 새로 배우는(또는 예습하는) 첫 단원 */
export function firstUnitOf(plan: PlanItem[]): { key: string; preview: boolean } | null {
  for (const p of plan) if (p.kind === 'story' || p.kind === 'keywords' || p.kind === 'relations') return { key: p.unit_key, preview: false }
  for (const p of plan) if (p.kind === 'preview') return { key: p.unit_key, preview: true }
  return null
}

/** 진행 중인 학습의 남은 부분만 다른 시간으로 다시 짜기 — 이미 푼 문제와 끝낸 항목은 그대로 */
export function replan(s: KhSession, next: PlanItem[], minutes: number): Pick<KhSession, 'plan' | 'state' | 'minutes'> {
  const idx = s.state.idx
  const done = s.plan.slice(0, idx)
  const cur = s.plan[idx]
  let state = { ...s.state }
  if (cur?.kind === 'quiz') {
    const order = state.order?.[idx] ?? [...cur.questions, ...(state.extra?.[idx] ?? [])]
    const answered = order.filter((k) => state.results[`${idx}:${k}`])
    if (answered.length) {
      // 풀던 묶음은 푼 데까지만 남기고 끝난 것으로
      done.push({ ...cur, questions: cur.questions.filter((k) => answered.includes(k)), minutes: Math.max(1, Math.round((cur.minutes * answered.length) / Math.max(1, cur.questions.length))) })
      state = { ...state, idx: idx + 1, qidx: 0, order: { ...state.order, [idx]: answered } }
    }
  }
  return { plan: [...done, ...next], state, minutes }
}

/** 평일·주말 기본 시간 */
/** 그날의 기본 학습 시간. 시험 날은 핵심 요약만 15분 */
export const defaultMinutes = (today: string, m: DayMinutes, examDate?: string | null) => (examDate === today ? 15 : isWeekend(today) ? m.weekend : m.weekday)
export const nearestMode = (n: number) => MINUTE_MODES.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), MINUTE_MODES[0] as number)
export const UNIT_TOTAL = UNIT_DEFS.length
