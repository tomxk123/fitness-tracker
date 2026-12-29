// 오늘의 자동 학습 — 풀이 속도 · 남은 날짜 · 진도 · 복습일로 매번 새로 짜는 계획
//
//  시험까지 세 구간 (제82회 2027-02-13 기준)
//   · 1회독  시험 20일 전(1월 24일)까지  : 전 범위를 한 번. 복습 20 · 새 개념 25 · 기초 반복 40 · 혼합과 실전 15(%)에서 시작해 자동 조절
//   · 기출   시험 19~8일 전(1/25~2/5)   : 기출 시험지와 시대별 혼합
//   · 실전   시험 7~1일 전(2/6~2/12)    : 실전 모의고사와 약점
//
//  · 새 개념은 한 번에 하나씩: 이야기 → 바로 쉬운 문제 → 몇 개 배운 뒤 섞어서 다시 → 학습 끝에 떠올리기
//  · 못 한 날의 분량을 다음 날로 떠넘기지 않음: 매일 '남은 개념 ÷ 남은 날'로 다시 나눔
//  · 복습에는 시간 상한이 있어서 밀린 복습 때문에 새 진도가 멈추지 않음 (급한 것부터, 나머지는 다음 날로 나눔)
import { addDays, diffDays, weekdayKo } from '../lib/date'
import { MINUTE_MODES, UNIT_DEFS } from './curriculum'
import { OUTLINE } from './content/outline'
import { hasMaterial, type Catalog } from './engine'
import { hash } from './gen'
import { LIMIT_MS, conceptDone, missOf, mockQKey, type CM, type HistoryModel, type UnitView } from './model'
import type { CardRef, KhAttempt, KhMockAttempt, KhMode, KhQuestion, KhSession, PlanItem, PlanPart } from './types'

export const isWeekend = (d: string) => ['토', '일'].includes(weekdayKo(d))

// ───────── 실제 속도 ─────────
export interface Speeds {
  q: Record<number, number> // 난이도별 문제 1개(풀이 + 해설 읽기) 초
  read: number // 읽기 자료: 자료에 적힌 시간 대비 실제 비율
}
const Q_PRIOR: Record<number, number> = { 1: 20, 2: 26, 3: 50, 4: 80 }
const Q_AUTO: Record<number, number> = { 1: 14, 2: 18, 3: 42, 4: 80 } // 자동 암기 모드 (시간이 정해져 있고 저절로 넘어감)
const READ_PRIOR = 0.7
const CARD_SEC = 9
/** 풀이 기록으로 내 속도를 추정 (기록이 적으면 기본값 쪽으로). auto = 자동 암기 모드로 공부하는지 */
export function speedsOf(attempts: KhAttempt[], sessions: KhSession[], auto = false): Speeds {
  const q: Record<number, number> = {}
  const mine = attempts.filter((a) => !a.question_key.startsWith('mock_'))
  for (const lv of [1, 2, 3, 4]) {
    const quick = auto && lv <= 3
    const prior = (quick ? Q_AUTO : Q_PRIOR)[lv]
    const xs = mine.filter((a) => a.level === lv && a.time_ms != null && a.time_ms > 0).slice(-40)
    const cap = quick ? prior * 1.5 : (LIMIT_MS[lv] / 1000) * 3
    const solve = xs.map((a) => Math.min(cap, a.time_ms! / 1000))
    const share = (f: (a: KhAttempt) => boolean) => (xs.length ? xs.filter(f).length / xs.length : 0)
    // 풀고 나서 해설을 보고 넘어가기까지
    const after = quick ? 3 + 6.5 * share((a) => !(a.correct && a.confidence === 'sure')) : 8 + 17 * share((a) => !a.correct)
    const mean = solve.length ? solve.reduce((a, b) => a + b, 0) / solve.length + after : 0
    const w = 6
    q[lv] = (mean * xs.length + prior * w) / (xs.length + w)
  }
  // 문제 묶음에 실제로 걸린 시간과 견줘서 맞춤 (같은 모드로 푼 최근 학습만)
  const levelOf = new Map(mine.slice(-1500).map((a) => [a.question_key, a.level]))
  let real = 0
  let guess = 0
  let act = 0
  let base = 0
  let n = 0
  for (const s of sessions.slice(-20)) {
    const same = (s.state?.auto?.on ?? false) === auto
    s.plan.forEach((p, i) => {
      const t = s.state?.sec?.[i]
      if (!t || i >= (s.state?.idx ?? 0)) return
      if ((p.kind === 'quiz' || p.kind === 'drill') && same) {
        const est = Object.keys(s.state.results).reduce((a, k) => a + (k.startsWith(`${i}:`) ? (q[levelOf.get(k.slice(k.indexOf(':') + 1)) ?? 0] ?? 0) : 0), 0)
        if (est < 30) return
        real += Math.min(t, est * 2)
        guess += est
      }
      const b = 'base' in p ? p.base : undefined
      if (!b) return
      act += Math.min(t, b * 2)
      base += b
      n += 1
    })
  }
  const k = Math.max(0.6, Math.min(1.6, (real + 600) / (guess + 600)))
  for (const lv of [1, 2, 3, 4]) q[lv] = Math.round(q[lv] * k * 10) / 10
  const read = Math.max(0.3, Math.min(1.5, (act + READ_PRIOR * 1200) / (base + 1200)))
  return { q, read: n ? read : READ_PRIOR }
}

// ───────── 시험까지 구간 ─────────
export const LEARN_END = 20 // 시험 며칠 전까지 전 범위 1회독
export const FINAL_DAYS = 7 // 시험 직전 실전 구간
export type Phase = 'learn' | 'drill' | 'final' | 'exam' | 'after' | 'free'
export const phaseOf = (daysLeft: number | null): Phase => (daysLeft == null ? 'free' : daysLeft < 0 ? 'after' : daysLeft === 0 ? 'exam' : daysLeft <= FINAL_DAYS ? 'final' : daysLeft < LEARN_END ? 'drill' : 'learn')
export const PHASE_LABEL: Record<Phase, string> = { learn: '전 범위 1회독', drill: '기출과 시대별 혼합', final: '실전 모의고사와 약점', exam: '시험 날', after: '시험 뒤', free: '시험일 미정' }

export interface DayMinutes {
  weekday: number
  weekend: number
}
export interface Pace {
  daysLeft: number | null
  phase: Phase
  total: number // 단원
  done: number
  remaining: number
  concepts: number // 배울 개념 전체
  conceptsDone: number
  conceptsLeft: number
  targetOn: string | null // 1회독 목표일
  quota: number // 오늘 새로 배울 개념 수 (오늘 이미 배운 것 포함)
  newToday: number // 오늘 이미 배운 개념 수
  finishOn: string | null // 오늘 몫을 매일 해내면 1회독이 끝나는 날
  actualOn: string | null // 최근 일주일의 속도로는 언제 끝나는지 (늦어질 때만)
  behind: boolean // 지금 시간으로는 목표일까지 다 못 배움
}

/** 개념 설명 하나를 읽는 기준 시간(초). 실제로는 여기에 내 읽기 속도 비율을 곱함 */
export function lessonBase(cat: Catalog, key: string): number {
  const ls = cat.lessonsOf.get(key) ?? []
  if (!ls.length) return Math.max(60, Math.round((cat.conceptMap.get(key)?.summary.length ?? 80) / 3.4) + 30)
  return Math.round(ls.reduce((a, l) => a + l.story.join('').length / 3.4 + l.words.length * 5 + l.must.length * 7 + 10, 0))
}
const FIRST_N = 7 // 새 개념 바로 뒤에 푸는 기초 문제 최대 수 (잘 알면 4개 안팎에서 끝남)
const FIRST_N_FAST = 5 // 시간이 모자랄 때
const AGAIN_N = 5 // 다시 배우는 개념
const easySec = (sp: Speeds) => sp.q[1] * 0.6 + sp.q[2] * 0.4
const FIRST_AVG = 7 // 실제로 푸는 평균 (틀리면 두 문제까지 더, 잘 알면 일찍 끝남)
const conceptCost = (sp: Speeds, base: number, fast: boolean) => base * sp.read + (fast ? 5 : FIRST_AVG) * easySec(sp)
const AVG_BASE = 175
/** 이 시간 안에 새로 배울 수 있는 개념 수 (새 개념과 기초 반복에 쓰는 65% 안에서) */
const capOf = (minutes: number, sp: Speeds, fast = false) => Math.floor((minutes * 60 * 0.65) / conceptCost(sp, AVG_BASE, fast))

/** 아직 배우지 않은 개념 (배우는 순서대로). 마친 단원에 새로 추가된 개념을 먼저 */
export function newConcepts(m: HistoryModel, cat: Pick<Catalog, 'lessonsOf' | 'dbCount'>): CM[] {
  const added = m.units.filter((u) => u.learned).flatMap((u) => u.fresh.map((k) => m.byKey.get(k)!))
  return [...added, ...m.units.filter((u) => !u.learned).flatMap((u) => u.concepts.filter((c) => hasMaterial(cat, c.key) && !conceptDone(c, false)))]
}

export function paceOf(m: HistoryModel, cat: Pick<Catalog, 'lessonsOf' | 'dbCount'>, examDate: string | null, mins: DayMinutes, sp: Speeds): Pace {
  const total = m.units.length
  const done = m.learnedUnits
  const today = m.today
  const daysLeft = examDate ? diffDays(examDate, today) : null
  const phase = phaseOf(daysLeft)
  const queue = newConcepts(m, cat).length
  const concepts = m.list.filter((c) => hasMaterial(cat, c.key)).length
  const newToday = m.list.filter((c) => c.firstOn === today && c.learned).length
  const base: Pace = { daysLeft, phase, total, done, remaining: total - done, concepts, conceptsDone: concepts - queue, conceptsLeft: queue, targetOn: null, quota: 0, newToday, finishOn: null, actualOn: null, behind: false }
  if (phase === 'after' || phase === 'exam') return base
  if (!queue) return { ...base, targetOn: examDate ? addDays(examDate, -LEARN_END) : null, finishOn: today }
  const minOf = (d: string) => (isWeekend(d) ? mins.weekend : mins.weekday)
  if (daysLeft == null || !examDate) {
    const quota = Math.max(1, Math.min(capOf(minOf(today), sp), Math.round(minOf(today) / 12)))
    return { ...base, quota, finishOn: null }
  }
  // 1회독 목표일: 시험 20일 전. 그날이 지났으면 실전 구간에 들어가기 전까지, 그것도 지났으면 시험 이틀 전까지
  const target = phase === 'learn' ? addDays(examDate, -LEARN_END) : phase === 'drill' ? addDays(examDate, -(FINAL_DAYS + 1)) : addDays(examDate, -2)
  const span = Math.max(1, diffDays(target, today) + 1)
  const left = queue + newToday // 오늘 시작할 때 남아 있던 개념
  let room = 0
  for (let i = 0; i < span; i++) room += capOf(minOf(addDays(today, i)), sp)
  const behind = room < left
  /** 오늘부터 i일 뒤에 배울 몫: 그날 남은 개념을 목표일까지 남은 시간에 고르게 나눔 (여유가 있으면 이틀 먼저 끝내는 속도로) */
  const share = (i: number, rest: number) => {
    const days = Math.max(1, span - i)
    let W = 0
    for (let j = 0; j < (days > 10 ? days - 2 : days); j++) W += minOf(addDays(today, i + j))
    const d = addDays(today, i)
    return Math.max(1, Math.min(capOf(minOf(d), sp, behind), Math.ceil((rest / Math.max(1, W)) * minOf(d) - 0.15)))
  }
  const quota = share(0, left)
  let rest = left
  let finishOn: string | null = null
  for (let i = 0; i < daysLeft && rest > 0; i++) {
    rest -= i === 0 ? Math.max(quota, newToday) : share(i, rest)
    if (rest <= 0) finishOn = addDays(today, i)
  }
  // 최근 일주일(오늘 제외)에 실제로 배운 속도
  const firsts = m.list.map((c) => c.firstOn).filter((d): d is string => !!d && d < today)
  const from = [addDays(today, -7), m.flowFrom ?? today].sort().at(-1)!
  const days = diffDays(today, from)
  let actualOn: string | null = null
  if (days >= 3) {
    const rate = firsts.filter((d) => d >= from).length / days
    const on = rate > 0 ? addDays(today, Math.ceil(queue / rate)) : null
    if (on && (!finishOn || diffDays(on, finishOn) > 2)) actualOn = on
  }
  return { ...base, targetOn: target, quota, finishOn, actualOn, behind }
}

// ───────── 오늘 시간의 비율 ─────────
export type Mix = Record<PlanPart, number>
export const PART_LABEL: Record<PlanPart, string> = { review: '이전 학습 복습', learn: '새 개념 이해', basic: '기초 반복', mixed: '혼합과 실전' }
/** 기본 비율에서 시작해 지금 실력과 남은 기간에 맞춰 옮김. why = 왜 바꿨는지 (화면에 한 줄로 보여 줌) */
export function mixOf(m: HistoryModel, pace: Pace): { mix: Mix; why: string | null } {
  const mix: Mix = { review: 0.2, learn: 0.25, basic: 0.4, mixed: 0.15 }
  const move = (from: PlanPart, to: PlanPart, v: number) => {
    const x = Math.min(v, Math.max(0, mix[from] - 0.05))
    mix[from] -= x
    mix[to] += x
  }
  let why: string | null = null
  if (pace.phase === 'final') return { mix: { review: 0.35, learn: 0, basic: 0.1, mixed: 0.55 }, why: '시험 일주일 전이라 실전 문제와 약점에 집중해요' }
  if (pace.phase === 'drill') {
    const learn = pace.conceptsLeft ? 0.2 : 0
    return { mix: { review: 0.25, learn, basic: 0.15, mixed: 0.6 - learn }, why: pace.conceptsLeft ? '남은 단원을 마저 배우면서 기출과 섞어 풀기를 늘렸어요' : '전 범위를 배웠으니 기출과 시대별 섞어 풀기를 늘렸어요' }
  }
  if (!pace.conceptsLeft) return { mix: { review: 0.3, learn: 0, basic: 0.25, mixed: 0.45 }, why: '모든 단원을 배워서 복습과 실전 문제를 늘렸어요' }
  const k = m.skill
  if (m.due.length > 30) {
    move('mixed', 'review', 0.05)
    move('basic', 'review', 0.05)
    why = '밀린 복습이 많아 복습을 조금 늘렸어요. 새 진도는 그대로 나가요'
  }
  if (k.n >= 20 && missOf(k) >= 0.4) {
    move('mixed', 'basic', 0.05)
    why ??= '찍거나 틀리거나 못 고른 답이 많아 쉬운 문제 반복을 늘렸어요'
  } else if (k.n >= 40 && k.sure / k.n >= 0.75 && m.learnedUnits >= 12) {
    move('basic', 'mixed', 0.08)
    why ??= '확신하고 맞히는 문제가 많아 비교와 실전 문제를 늘렸어요'
  }
  if (pace.behind) {
    move('mixed', 'learn', 0.05)
    why = '목표일까지 시간이 빠듯해 새 개념 비중을 높이고 핵심만 빠르게 나가요'
  }
  return { mix, why }
}

// ───────── 문제 고르기 ─────────
/** 한 개념은 하루에 최대 2문제 (한꺼번에 몰아 풀기보다 날을 나눠 푸는 편이 오래 남음) */
const PER_CONCEPT = 2
export interface Picker {
  used: Set<string>
  perConcept: Map<string, number>
  fams: Set<string>
  forms: Map<string, number>
  max: number
  seen: Map<string, number>
  lastSeen: Map<string, string>
}
export function makePicker(m: HistoryModel, attempts: KhAttempt[], max = PER_CONCEPT): Picker {
  const lastSeen = new Map<string, string>()
  for (const a of attempts) lastSeen.set(a.question_key, a.answered_at)
  return { used: new Set(), perConcept: new Map(), fams: new Set(), forms: new Map(), max, seen: m.seen, lastSeen }
}
/**
 * 개념에 맞는 문제 1개
 *  1) 지금 난이도의 '처음 보는' 문제 (등록된 문제 먼저, 오늘 물은 사실과 다른 것)  2) 없으면 한 단계 위(취약하면 아래)의 처음 보는 문제
 *  3) 새 문제가 하나도 없으면 마지막에 틀린 문제 → 가장 오래전에 본 문제
 */
export function pickFor(cm: CM, cat: Catalog, p: Picker, o: { level?: number; exact?: boolean; unseenOnly?: boolean; rival?: string } = {}): KhQuestion | null {
  if ((p.perConcept.get(cm.key) ?? 0) >= p.max) return null
  const pool = (cat.byConcept.get(cm.key) ?? []).filter((q) => !p.used.has(q.question_key))
  if (!pool.length) return null
  const L = Math.max(1, Math.min(4, o.level ?? cm.level))
  const steps = o.exact ? [0] : cm.weak ? [0, -1, 1, 2, -2, 3, -3] : [0, 1, 2, -1, 3, -2, -3]
  const levels = steps.map((d) => L + d).filter((l) => l >= 1 && l <= 4)
  const score = (q: KhQuestion) =>
    (q.fam && p.fams.has(q.fam) ? 10 : 0) + (o.rival && (q.owners?.includes(o.rival) || q.subject === o.rival) ? -20 : 0) + (q.source === 'site' ? 2 : 0) + Math.min(3, (p.forms.get(q.form ?? '') ?? 0) * 0.5) + (q.form === 'ox' ? 1 : 0) + (hash(q.question_key) % 100) / 100
  for (const lv of levels) {
    const xs = pool.filter((q) => q.level === lv && !p.seen.has(q.question_key))
    if (xs.length) return xs.sort((a, b) => score(a) - score(b))[0]
  }
  if (o.unseenOnly) return null
  const wrong = new Set(cm.openWrong)
  const cands = pool.filter((q) => (o.exact ? q.level === L : q.level <= Math.max(L, 2)))
  return (cands.length ? cands : o.exact ? [] : pool).sort((a, b) => Number(wrong.has(b.question_key)) - Number(wrong.has(a.question_key)) || (p.lastSeen.get(a.question_key) ?? '').localeCompare(p.lastSeen.get(b.question_key) ?? '') || b.level - a.level)[0] ?? null
}

export const take = (p: Picker, q: KhQuestion) => {
  p.used.add(q.question_key)
  p.perConcept.set(q.concept_key, (p.perConcept.get(q.concept_key) ?? 0) + 1)
  if (q.fam) p.fams.add(q.fam)
  if (q.form) p.forms.set(q.form, (p.forms.get(q.form) ?? 0) + 1)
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

// ───────── 암기카드 ─────────
/** 개념의 암기 줄 하나를 카드로. 날마다 다른 줄이 나오도록 돌려 씀 */
export function cardFor(cat: Catalog, key: string, turn: number): CardRef | null {
  const ls = cat.lessonsOf.get(key) ?? []
  const all = ls.flatMap((l, i) => l.must.map((_, j) => `${i}.${j}`))
  if (all.length) return [key, 'must', all[turn % all.length]]
  const c = cat.conceptMap.get(key)
  const terms = (cat.unitMap.get(c?.unit_key ?? '')?.keywords ?? []).filter((k) => k.concept_key === key).map((k) => k.term)
  return terms.length ? [key, 'term', terms[turn % terms.length]] : null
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
  past?: boolean // 오늘 공식 기출 한 회를 풀 차례
}

/** 핵심 요약을 볼 순서: 약한 개념이 있는 단원 → 못 배운 단원 → 중요한 단원 */
function summaryOrder(model: HistoryModel): UnitView[] {
  const rank = (u: UnitView) => (u.weak > 0 ? 3 : 0) + (u.learned ? 0 : 2) + u.def.weight * 0.5
  return model.units.filter((u) => OUTLINE[u.key]).sort((a, b) => rank(b) - rank(a) || a.def.step - b.def.step || a.def.seq - b.def.seq)
}
/** 기출·실전 구간에서 오늘 집중할 두 시대 (약한 시대가 두 번에 한 번, 나머지는 차례대로) */
export function focusSteps(model: HistoryModel, daysLeft: number): number[] {
  const steps = [...new Set(model.units.filter((u) => u.learned && u.def.step <= 9).map((u) => u.def.step))].sort((a, b) => a - b)
  if (steps.length <= 2) return steps
  const i = Math.max(0, LEARN_END - 1 - daysLeft)
  const turn = steps[i % steps.length]
  const weak = weakSteps(model).map((x) => x.step).filter((x) => x !== turn && steps.includes(x))
  return [turn, weak.length ? weak[i % Math.min(3, weak.length)] : steps[(i + Math.ceil(steps.length / 2)) % steps.length]].sort((a, b) => a - b)
}
/** 약한 시대: 배운 개념 가운데 아직 확실하지 않은 비율이 높은 순 */
export function weakSteps(model: HistoryModel): { step: number; weak: number; n: number; rate: number }[] {
  const by = new Map<number, { n: number; bad: number; weak: number }>()
  for (const c of model.list) {
    if (!c.attempts) continue
    const x = by.get(c.c.step) ?? { n: 0, bad: 0, weak: 0 }
    x.n += 1
    x.bad += c.weak ? 1 : c.verify ? 0.6 : c.memorized ? 0 : 0.35
    x.weak += c.weak ? 1 : 0
    by.set(c.c.step, x)
  }
  return [...by.entries()].map(([step, x]) => ({ step, weak: x.weak, n: x.n, rate: x.bad / x.n })).sort((a, b) => b.rate - a.rate || b.weak - a.weak)
}

export function buildPlan(x: PlanInput): PlanItem[] {
  const { cat, model, speeds: sp, pace, minutes } = x
  const budget = minutes * 60
  const toMin = (sec: number) => Math.max(0.5, Math.round(sec / 6) / 10) // 0.1분까지 (화면에서는 더한 뒤 반올림)
  // 시험 날: 새 문제로 흔들리지 않게 핵심 요약만 가볍게 (약한 단원과 중요한 단원부터)
  if (pace.phase === 'exam') {
    const chosen = summaryOrder(model).slice(0, Math.min(24, Math.max(4, Math.round(budget / (75 * sp.read)))))
    if (chosen.length) return [{ kind: 'summary', unit_keys: chosen.map((u) => u.key), minutes: toMin(chosen.length * 75 * sp.read), base: chosen.length * 75, part: 'review' }]
  }
  const { mix } = mixOf(model, pace)
  const pick = makePicker(model, x.attempts)
  const turn = Math.max(0, diffDays(model.today, '2026-01-01'))
  // 틀리거나 찍으면 변형 문제가 뒤에 더 붙으므로, 최근에 그런 답이 많았던 만큼 시간을 넉넉히 잡음
  const k = model.skill
  const missRate = Math.min(0.45, k.n >= 10 ? missOf(k) : 0.25)
  const again = 1 + Math.min(0.5, 1.6 * missRate) // 모른 문제마다 다시 묻기 1~2번 (묶음의 절반까지)
  const qSec = (q: KhQuestion) => (sp.q[q.level] ?? 60) * again
  const secOf = (qs: KhQuestion[]) => qs.reduce((a, q) => a + qSec(q), 0)
  const easy = easySec(sp)
  const quiz = (mode: KhMode, part: PlanPart, title: string, qs: KhQuestion[]): PlanItem => ({ kind: 'quiz', mode, title, questions: qs.map((q) => q.question_key), minutes: toMin(secOf(qs)), part })
  const cardsItem = (title: string, cards: CardRef[], part: PlanPart): PlanItem => ({ kind: 'cards', title, cards, minutes: toMin(cards.length * CARD_SEC), part })

  const covered = new Set<string>() // 오늘 이미 넣은 개념
  const short = minutes <= 10
  // 학습 끝에 오늘 틀리거나 찍거나 못 고른 것만 한 번 더 (없으면 저절로 건너뜀)
  const recheckN = minutes >= 90 ? 14 : minutes >= 60 ? 10 : minutes >= 30 ? 6 : minutes >= 15 ? 4 : 2
  const recheckSec = recheckN * (sp.q[1] * 0.35 + sp.q[2] * 0.4 + sp.q[3] * 0.25) * (missRate >= 0.15 ? 0.95 : 0.6)
  const withRecheck = (xs: PlanItem[], close: PlanItem[] = []): PlanItem[] =>
    xs.some((p) => p.kind === 'quiz' || p.kind === 'drill') ? [...xs, { kind: 'drill', role: 'recheck', mode: 'review', title: '오늘 헷갈린 것 다시 확인', concepts: [], n: recheckN, minutes: toMin(recheckSec), part: 'review' }, ...close] : [...xs, ...close]

  // ───── ① 이전 학습 복습 ─────
  const review: KhQuestion[] = []
  const reviewItems: PlanItem[] = []
  let reviewSec = 0
  const addReview = (cm: CM, o: Parameters<typeof pickFor>[3] = {}) => {
    const q = pickFor(cm, cat, pick, { level: Math.min(3, cm.level), ...o })
    if (!q) return null
    review.push(q)
    take(pick, q)
    covered.add(cm.key)
    reviewSec += qSec(q)
    return q
  }
  const addDue = (limit: number, min: number) => {
    let n = 0
    for (const cm of model.due) {
      if (covered.has(cm.key)) continue
      if (reviewSec + sp.q[Math.min(3, cm.level)] > limit && n >= min) break
      if (addReview(cm)) n += 1
    }
  }
  for (const key of short ? [] : (x.mockReview ?? [])) {
    const q = cat.qmap.get(key)
    if (!q || pick.used.has(key)) continue
    if (reviewSec + qSec(q) > budget * mix.review * 0.6 && review.length >= 1) break
    review.push(q)
    take(pick, q)
    reviewSec += qSec(q)
  }

  // 5분·10분: 암기카드와 쉬운 복습 문제만
  if (short) {
    const order = [...model.due, ...model.weak, ...model.list.filter((m) => m.attempts > 0 && m.lastOn === model.today), ...model.list.filter((m) => m.attempts > 0).sort((a, b) => a.mastery - b.mastery)].filter((m, i, xs) => xs.findIndex((z) => z.key === m.key) === i)
    const cards: CardRef[] = []
    const nCards = Math.round((budget * 0.4) / CARD_SEC)
    for (const cm of order) {
      if (cards.length >= nCards) break
      const c = cardFor(cat, cm.key, turn)
      if (c) cards.push(c)
    }
    for (const cm of order) {
      if (reviewSec + easy > budget - cards.length * CARD_SEC - recheckSec) break
      addReview(cm, { level: Math.min(2, cm.level) })
    }
    const items = [...(cards.length ? [cardsItem('암기카드', cards, 'review')] : []), ...(review.length ? [quiz('review', 'review', '쉬운 복습', review)] : [])]
    if (items.length) return withRecheck(items)
  }

  // 자주 헷갈린 둘을 나란히 비교하고 바로 구별 문제
  if (!short && pace.phase !== 'exam') {
    for (const mx of model.mixups.slice(0, minutes >= 90 ? 2 : 1)) {
      const cm = model.byKey.get(mx.concept)
      if (!cm || !cat.ix) continue
      const other = model.list.find((c) => c.key !== cm.key && c.attempts > 0 && (cat.lessonsOf.get(c.key) ?? []).some((l) => l.who.some((w) => w.n === mx.b) || l.cards.includes(mx.b)))
      reviewItems.push({ kind: 'compare', a: mx.a, b: mx.b, fa: mx.fa ?? null, fb: mx.fb ?? null, concept_key: mx.concept, minutes: toMin(45 * sp.read), base: 45, part: 'review' })
      reviewSec += 45 * sp.read
      addReview(cm, { level: Math.min(2, cm.level), rival: mx.b })
      if (other) addReview(other, { level: Math.min(2, other.level), rival: mx.a })
      else addReview(cm, { level: Math.min(3, cm.level + 1), rival: mx.b })
    }
  }
  // 쉬운 설명 없이 문제부터 풀었던 개념 가운데 아직 확실하지 않은 것은, 다시 묻기 전에 설명부터 (배우는 순서대로 하루 몇 개씩)
  const queue = pace.phase === 'final' && pace.conceptsLeft > 0 && minutes < 60 ? [] : newConcepts(model, cat)
  const wantNew = Math.max(0, pace.quota - pace.newToday)
  const room = budget * (mix.learn + mix.basic)
  const cost = (cm: CM) => conceptCost(sp, lessonBase(cat, cm.key), pace.behind)
  const relearn: CM[] = []
  let relearnSec = 0
  if (minutes >= 30 && !pace.behind && (pace.phase === 'learn' || pace.phase === 'free' || pace.phase === 'drill')) {
    const quotaSec = queue.slice(0, wantNew).reduce((a, cm) => a + cost(cm), 0)
    const limit = Math.min(budget * 0.18, Math.max(0, room - quotaSec))
    for (const u of model.units)
      for (const cm of u.concepts) {
        if (!cm.attempts || cm.memorized || (cm.verified >= 2 && !cm.weak && !cm.verify) || cm.lastOn === null || model.taught.has(cm.key) || !cat.lessonsOf.get(cm.key)?.length) continue
        const c = lessonBase(cat, cm.key) * sp.read + (AGAIN_N + 2) * easy
        if (relearnSec + c > limit) continue
        relearn.push(cm)
        relearnSec += c
        covered.add(cm.key)
      }
  }
  addDue(budget * mix.review, minutes <= 15 ? 2 : 3)

  // 실전 모의고사·기출이 있는 날: 짧은 복습 → 시험
  const exam = x.mockRound ? x.mockRound.minutes : x.past ? 80 : 0
  if (exam && minutes >= exam * 0.95) {
    const keep = review.slice(0, Math.max(3, Math.floor(((budget - exam * 60) * 0.9) / 28)))
    return [
      ...(keep.length ? [quiz('review', 'review', '오늘의 복습', keep)] : []),
      x.mockRound ? { kind: 'mock', round_key: x.mockRound.round_key, title: x.mockRound.title, minutes: x.mockRound.minutes, part: 'mixed' } : { kind: 'past', title: '공식 기출 한 회', minutes: 80, part: 'mixed' },
    ]
  }

  // ───── ② 새 개념 → 바로 쉬운 문제, ③ 기초 반복 ─────
  const body: PlanItem[] = []
  const todays: string[] = [] // 오늘 설명으로 배우는 개념
  let learnSec = 0
  let basicSec = 0
  let nNew = 0
  if (queue.length && mix.learn > 0) {
    // 오늘 몫을 이미 채웠으면 내일 몫을 조금 당겨 배움 (30분 이상 더 공부할 때만)
    const goal = wantNew > 0 ? wantNew : minutes >= 30 ? Math.max(1, Math.floor(capOf(minutes, sp) / 2)) : 0
    let t = 0
    for (const cm of queue) {
      if (nNew >= goal) break
      if (relearnSec + t + cost(cm) > room * (minutes <= 15 ? 1 : 0.97) && nNew >= 1) break
      t += cost(cm)
      nNew += 1
    }
    if (minutes <= 15) nNew = Math.min(nNew, wantNew > 0 ? 1 : 0)
  }
  const fresh = queue.slice(0, nNew)
  // 어제까지 배웠지만 아직 기초 단계인 개념 (최근에 배운 것부터)
  const climb = model.list.filter((m) => m.attempts > 0 && m.verified < 2 && !covered.has(m.key)).sort((a, b) => Number(b.weak) - Number(a.weak) || (b.firstOn ?? '').localeCompare(a.firstOn ?? '') || a.key.localeCompare(b.key))
  const spent = fresh.reduce((a, cm) => a + cost(cm), 0)
  let extra = Math.max(0, room - spent - relearnSec) // 기초 반복에 더 쓸 시간
  // 배운 개념이 적은 초반에는 섞어 풀 문제가 모자라 시간이 남음 → 그만큼 새 개념을 조금 더 (오늘 몫의 절반까지)
  if (nNew && nNew >= wantNew && !relearn.length && minutes >= 30 && mix.learn > 0 && (pace.phase === 'learn' || pace.phase === 'free')) {
    const known = model.list.filter((m) => m.verified >= 1).length
    const spare = extra - (Math.ceil(fresh.length / 3) * 18 + Math.max(0, known - 10)) * easy + (known < 12 ? budget * mix.mixed * 0.8 : 0)
    let t = 0
    for (const cm of queue.slice(nNew, nNew + Math.ceil(pace.quota / 2))) {
      if (t + cost(cm) > spare) break
      t += cost(cm)
      fresh.push(cm)
      extra -= Math.min(extra, cost(cm))
    }
  }
  const groups: CM[][] = []
  for (let i = 0; i < fresh.length; i += 3) groups.push(fresh.slice(i, i + 3))
  if (groups.length > 1 && groups.at(-1)!.length === 1 && groups.at(-2)!.length === 3) groups.at(-1)!.unshift(groups.at(-2)!.pop()!)
  let lastUnit = ''
  let ci = 0
  /** 섞어서 다시 풀 때 한 문제에 걸리는 시간: 오늘 배운 개념은 쉬운 문제, 이미 익힌 개념은 비교 문제까지 */
  const mixSec = (cms: CM[]) => cms.reduce((a, c) => a + (!c.attempts ? easy : c.verified >= 2 ? sp.q[3] * 0.6 + sp.q[2] * 0.4 : c.verified >= 1 ? sp.q[2] : easy), 0) / Math.max(1, cms.length)
  /** 섞어서 다시 (sec 안에 들어가는 만큼). 쓴 시간을 돌려줌 */
  const mixDrill = (cms: CM[], max: number, title: string, sec = Infinity) => {
    const per = mixSec(cms)
    const n = Math.min(max, cms.length * 4, Math.floor(sec / per)) // 한 개념만 몰아서 묻지 않게
    if (!cms.length || n < 3) return 0
    body.push({ kind: 'drill', role: 'mix', mode: 'check', title, concepts: cms.map((c) => c.key), n, minutes: toMin(n * per), part: 'basic' })
    basicSec += n * per
    return n * per
  }
  const teach = (cm: CM, o: { again?: boolean }) => {
    const base = lessonBase(cat, cm.key)
    body.push({ kind: 'learn', concept_key: cm.key, unit_key: cm.c.unit_key, minutes: toMin(base * sp.read), base, part: 'learn', ...(cm.c.unit_key !== lastUnit ? { open: true } : {}), ...(o.again ? { again: true } : {}) })
    learnSec += base * sp.read
    lastUnit = cm.c.unit_key
    const n = o.again ? AGAIN_N : pace.behind ? FIRST_N_FAST : FIRST_N
    const avg = o.again || pace.behind ? 5 : FIRST_AVG
    body.push({ kind: 'drill', role: 'first', mode: 'check', title: cm.c.title, concepts: [cm.key], n, minutes: toMin(avg * easy), unit_key: cm.c.unit_key, part: 'basic' })
    basicSec += avg * easy
    todays.push(cm.key)
  }
  for (let i = 0; i < relearn.length; i += 3) {
    const g = relearn.slice(i, i + 3)
    g.forEach((cm) => teach(cm, { again: true }))
    mixDrill(g, g.length * 2, g.length > 1 ? `다시 배운 ${g.length}개 섞어서` : '다시 배운 개념 한 번 더')
  }
  lastUnit = ''
  groups.forEach((g, gi) => {
    for (const cm of g) teach(cm, {})
    // 배운 것들을 섞어서 다시 + 최근에 배운 개념 몇 개
    const share = extra / (groups.length - gi)
    const n = Math.min(18, Math.floor(share / easy))
    const old = climb.slice(ci, ci + Math.max(2, Math.min(5, Math.floor(n / 3))))
    ci += old.length
    old.forEach((c) => covered.add(c.key))
    if (n >= 3) extra -= mixDrill([...g, ...old], n, g.length > 1 ? `방금 배운 ${g.length}개 섞어서 다시` : '방금 배운 개념 다시', share)
  })
  if (!groups.length && extra >= easy * 3) {
    // 새 개념이 없는 날: 기초 단계인 개념 → 약한 개념 → 덜 익은 개념
    const pool = [...climb, ...model.weak.filter((m) => !covered.has(m.key)), ...model.list.filter((m) => m.attempts > 0 && !covered.has(m.key) && m.status !== 'mastered').sort((a, b) => a.mastery - b.mastery)].filter((m, i, xs) => xs.findIndex((z) => z.key === m.key) === i)
    for (let i = 0; i < pool.length && extra >= easy * 4; i += 6) {
      const g = pool.slice(i, i + 6)
      const spent = mixDrill(g, Math.min(12, g.length * 2), '기초 반복', extra)
      if (!spent) break
      g.forEach((c) => covered.add(c.key))
      extra -= spent
    }
  }

  // 시험 직전: 핵심 요약 몰아 보기 (날마다 다른 단원)
  const tail: PlanItem[] = []
  let tailSec = 0
  if (pace.phase === 'final' && minutes >= 15) {
    const n = Math.max(2, Math.round((budget * 0.1) / (75 * sp.read)))
    const list = summaryOrder(model)
    const offset = list.length ? (Math.max(0, FINAL_DAYS - (pace.daysLeft ?? 0)) * n) % list.length : 0
    const chosen = [...list.slice(offset), ...list.slice(0, offset)].slice(0, n)
    tailSec = chosen.length * 75 * sp.read
    if (chosen.length) tail.push({ kind: 'summary', unit_keys: chosen.map((u) => u.key), minutes: toMin(chosen.length * 75 * sp.read), base: chosen.length * 75, part: 'review' })
  }

  // ───── ④ 혼합과 실전 ─────
  const mixed: KhQuestion[] = []
  const real: KhQuestion[] = []
  let mixedSec = 0
  const dueKeys = new Set(model.due.map((m) => m.key))
  const focus = pace.phase === 'drill' || pace.phase === 'final' ? new Set(focusSteps(model, pace.daysLeft ?? 0)) : null
  const recallCards = todays.length ? todays.slice(0, 14).map((k) => cardFor(cat, k, 0)).filter((c): c is CardRef => !!c) : []
  const used = () => reviewSec + learnSec + basicSec + mixedSec + tailSec + recheckSec + recallCards.length * CARD_SEC
  const left = () => budget - used()
  const rank = (m: CM) => (focus?.has(m.c.step) ? 4 : 0) + (covered.has(m.key) ? 0 : dueKeys.has(m.key) ? 3 : m.weak ? 2 : 1)
  const olds = (ready: (m: CM) => boolean) => model.list.filter((m) => m.attempts > 0 && !todays.includes(m.key) && ready(m)).sort((a, b) => rank(b) - rank(a) || a.mastery - b.mastery || hash(`${turn}${a.key}`) - hash(`${turn}${b.key}`))
  // 비교형(3단계): 기초를 넘긴 개념. 아직 없으면 2단계 문제를 시대를 섞어서
  const addMixed = (limit: number) => {
    let t = 0
    for (const cm of olds((m) => m.verified >= 1)) {
      const q = pickFor(cm, cat, pick, { level: Math.max(2, Math.min(3, cm.level)), unseenOnly: true })
      if (!q || q.level === 4) continue
      if (t + qSec(q) > limit) break
      mixed.push(q)
      take(pick, q)
      covered.add(cm.key)
      t += qSec(q)
      mixedSec += qSec(q)
    }
  }
  // 실전 수준(4단계): 기본이 잡힌 개념의 처음 보는 문제만
  const realReady = (m: CM) => m.verified >= 3 || (m.verified >= 2 && (m.fresh.strict ?? 0) >= 0.6)
  const addReal = (limit: number) => {
    let t = 0
    for (const cm of olds(realReady)) {
      const q = pickFor(cm, cat, pick, { level: 4, exact: true, unseenOnly: true })
      if (!q) continue
      if (t + qSec(q) > limit) break
      real.push(q)
      take(pick, q)
      covered.add(cm.key)
      t += qSec(q)
      mixedSec += qSec(q)
    }
  }
  const mixBudget = Math.max(0, Math.min(budget * mix.mixed, left()))
  const realShare = pace.phase === 'final' ? 0.8 : pace.phase === 'drill' ? 0.6 : model.learnedUnits >= 15 ? 0.5 : 0.4
  if (minutes >= 30) addReal(mixBudget * realShare)
  addMixed(Math.max(0, Math.min(budget * mix.mixed, left() + mixedSec) - mixedSec))

  // 시간이 남으면: 남은 복습 → 기초 단계인 개념 → 비교·실전 문제. 그래도 남으면 일찍 마침
  if (left() > 30) addDue(reviewSec + left(), 0)
  if (left() > easy * 4) {
    const rest = climb.filter((c) => !covered.has(c.key)).slice(0, 6)
    if (rest.length && mixDrill(rest, Math.min(12, rest.length * 2), '최근에 배운 개념 다시', left())) rest.forEach((c) => covered.add(c.key))
  }
  if (left() > easy * 6 && todays.length >= 3) mixDrill(todays.map((k) => model.byKey.get(k)!), 24, '오늘 배운 개념 모두 섞어서', left())
  if (minutes >= 30 && left() > 70) addReal(left() * 0.5)
  if (left() > 50) addMixed(left())

  const items: PlanItem[] = [
    ...reviewItems,
    ...(review.length ? [quiz('review', 'review', '오늘의 복습', review)] : []),
    ...body,
    ...(mixed.length ? [quiz('mixed', 'mixed', '지난 시대와 섞어 풀기', spread(mixed))] : []),
    ...(real.length ? [quiz('real', 'mixed', '실전 수준 문제', pace.phase === 'learn' || pace.phase === 'free' ? spread(real) : [...real].sort((a, b) => a.step - b.step))] : []),
    ...tail,
  ]
  if (items.length) return withRecheck(items, recallCards.length ? [cardsItem('오늘 배운 것 떠올리기', recallCards, 'review')] : [])

  // 아무것도 없으면: 가장 약한 개념을 다시, 그것도 없으면 다음 개념 배우기
  const qs: KhQuestion[] = []
  for (const cm of [...model.weak, ...model.list.filter((m) => m.attempts > 0).sort((a, b) => a.mastery - b.mastery)]) {
    const q = pickFor(cm, cat, pick)
    if (!q) continue
    if (secOf(qs) + qSec(q) > budget) break
    qs.push(q)
    take(pick, q)
  }
  if (qs.length) return [quiz('review', 'review', '약한 개념 다시 풀기', qs)]
  const cm = newConcepts(model, cat)[0]
  if (!cm) return []
  const base = lessonBase(cat, cm.key)
  return [
    { kind: 'learn', concept_key: cm.key, unit_key: cm.c.unit_key, minutes: toMin(base * sp.read), base, part: 'learn', open: true },
    { kind: 'drill', role: 'first', mode: 'check', title: cm.c.title, concepts: [cm.key], n: 5, minutes: toMin(5 * easy), unit_key: cm.c.unit_key, part: 'basic' },
  ]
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

export const planMinutes = (plan: PlanItem[]) => Math.round(plan.reduce((s, p) => s + p.minutes, 0))
const PART_BY_KIND: Partial<Record<PlanItem['kind'], PlanPart>> = { story: 'learn', keywords: 'learn', relations: 'learn', preview: 'learn', concepts: 'learn', learn: 'learn', cards: 'review', summary: 'review', compare: 'review', drill: 'basic', mock: 'mixed', past: 'mixed' }
export const partOf = (p: PlanItem): PlanPart => ('part' in p && p.part ? p.part : p.kind === 'quiz' ? (p.mode === 'review' ? 'review' : p.mode === 'check' ? 'basic' : 'mixed') : (PART_BY_KIND[p.kind] ?? 'basic'))
/** 네 갈래로 나눈 오늘의 분량 (분) */
export function partMinutes(plan: PlanItem[]): Mix {
  const r: Mix = { review: 0, learn: 0, basic: 0, mixed: 0 }
  for (const p of plan) r[partOf(p)] += p.minutes
  for (const k of Object.keys(r) as PlanPart[]) r[k] = r[k] > 0 ? Math.max(1, Math.round(r[k])) : 0
  return r
}

// ───────── 화면 표시용 순서 ─────────
export interface PlanRow {
  key: string
  label: string
  value: string
  minutes: number
  from: number // 계획 항목 번호 범위 (진행 표시용)
  to: number
}
export function planRows(plan: PlanItem[], title: (unitKey: string) => string, concept: (key: string) => string = () => ''): PlanRow[] {
  const rows: PlanRow[] = []
  const names = new Map<PlanRow, string[]>()
  plan.forEach((p, i) => {
    const last = rows[rows.length - 1]
    const push = (key: string, label: string, value: string) => {
      const r = { key, label, value, minutes: p.minutes, from: i, to: i }
      rows.push(r)
      return r
    }
    const join = (value?: string) => {
      last.minutes += p.minutes
      last.to = i
      if (value) last.value = value
    }
    switch (p.kind) {
      case 'learn': {
        if (p.again) {
          if (last?.key === 'again') {
            const xs = names.get(last)!
            xs.push(concept(p.concept_key))
            join(`개념 ${xs.length}개: ${xs.join(', ')}`)
          } else names.set(push('again', '설명부터 다시 배우기', `개념 1개: ${concept(p.concept_key)}`), [concept(p.concept_key)])
        } else if (last?.key === `u:${p.unit_key}`) {
          const xs = names.get(last)!
          xs.push(concept(p.concept_key))
          join(`새 개념 ${xs.length}개: ${xs.join(', ')}`)
        } else {
          const r = push(`u:${p.unit_key}`, title(p.unit_key), `새 개념 1개: ${concept(p.concept_key)}`)
          names.set(r, [concept(p.concept_key)])
        }
        break
      }
      case 'drill':
        if (p.role === 'first' && (last?.key === `u:${p.unit_key}` || last?.key === 'again')) join()
        else if (p.role === 'first') push(`d:${i}`, '기초 문제', p.title)
        else if (p.role === 'recheck') push(`r:${i}`, p.title, '틀리거나 찍거나 못 고른 것만')
        else push(`d:${i}`, '기초 반복', `${p.title}, ${p.n}문제`)
        break
      case 'cards':
        push(`c:${i}`, p.title, `카드 ${p.cards.length}장`)
        break
      case 'compare':
        push(`x:${i}`, '헷갈린 것 비교', `${p.a}, ${p.b}`)
        break
      case 'past':
        push('past', '공식 기출 풀기', '50문항 80분')
        break
      case 'quiz':
        if (p.mode === 'check' && last?.key === `u:${p.unit_key}`) {
          last.value += `, 확인 문제 ${p.questions.length}개`
          join()
        } else if (p.mode === 'review') push('review', p.title === '쉬운 복습' ? p.title : '복습', `${p.questions.length}문제`)
        else if (p.mode === 'check') push(`u:${p.unit_key}`, '확인 문제', `${p.unit_key ? `${title(p.unit_key)}, ` : ''}${p.questions.length}문제`)
        else if (p.mode === 'mixed') push('mixed', '지난 시대와 섞어 풀기', `${p.questions.length}문제`)
        else if (p.mode === 'real') push('real', '실전 수준 문제', `${p.questions.length}문제`)
        else push('practice', p.title, `${p.questions.length}문제`)
        break
      case 'summary':
        push('summary', '핵심 요약 다시 보기', `${p.unit_keys.length}개 단원`)
        break
      case 'mock':
        push('mock', '실전 모의고사', p.title)
        break
      case 'preview':
        push(`p:${p.unit_key}`, '핵심 요약 예습', title(p.unit_key))
        break
      case 'concepts':
        push(`u:${p.unit_key}`, '새로 추가된 개념', title(p.unit_key))
        break
      default: {
        const part = p.kind === 'story' ? '이야기' : p.kind === 'keywords' ? '키워드' : '관계와 연표'
        if (last?.key === `u:${p.unit_key}`) join(`${last.value}, ${part}`)
        else push(`u:${p.unit_key}`, title(p.unit_key), part)
      }
    }
  })
  for (const r of rows) r.minutes = Math.max(1, Math.round(r.minutes))
  return rows
}

/** 오늘 새로 배우는 첫 개념 */
export function firstNewOf(plan: PlanItem[]): { unit: string; concept: string | null } | null {
  for (const p of plan) {
    if (p.kind === 'learn' && !p.again) return { unit: p.unit_key, concept: p.concept_key }
    if (p.kind === 'story' || p.kind === 'keywords' || p.kind === 'relations' || p.kind === 'preview') return { unit: p.unit_key, concept: null }
  }
  return null
}

/** 진행 중인 학습의 남은 부분만 다른 시간으로 다시 짜기 — 이미 푼 문제와 끝낸 항목은 그대로 */
export function replan(s: KhSession, next: PlanItem[], minutes: number): Pick<KhSession, 'plan' | 'state' | 'minutes'> {
  const idx = s.state.idx
  const done = s.plan.slice(0, idx)
  const cur = s.plan[idx]
  let state = { ...s.state }
  if (cur?.kind === 'quiz' || cur?.kind === 'drill') {
    const order = state.order?.[idx] ?? (cur.kind === 'quiz' ? [...cur.questions, ...(state.extra?.[idx] ?? [])] : [])
    const answered = order.filter((k) => state.results[`${idx}:${k}`])
    if (answered.length) {
      // 풀던 묶음은 푼 데까지만 남기고 끝난 것으로
      const all = cur.kind === 'quiz' ? cur.questions.length : cur.n
      const mins = Math.max(1, Math.round((cur.minutes * answered.length) / Math.max(1, all)))
      done.push(cur.kind === 'quiz' ? { ...cur, questions: cur.questions.filter((k) => answered.includes(k)), minutes: mins } : { ...cur, n: answered.length, minutes: mins })
      state = { ...state, idx: idx + 1, qidx: 0, order: { ...state.order, [idx]: answered } }
    }
  }
  return { plan: [...done, ...next], state, minutes }
}

/** 그날의 기본 학습 시간. 시험 날은 핵심 요약만 15분 */
export const defaultMinutes = (today: string, m: DayMinutes, examDate?: string | null) => (examDate === today ? 15 : isWeekend(today) ? m.weekend : m.weekday)
export const nearestMode = (n: number) => MINUTE_MODES.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), MINUTE_MODES[0] as number)
export const UNIT_TOTAL = UNIT_DEFS.length
