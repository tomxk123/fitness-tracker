// 한국사 콘텐츠 목록(기본 탑재 + DB + 내장 설명으로 만든 문제) · 답을 채점한 뒤의 개념 진도 계산
// 개념별 실력 판정은 model.ts, 오늘의 계획은 plan.ts
import { LADDER, nextReview, reviewGrade, type Confidence } from '../learn/core'
import { addDays, diffDays } from '../lib/date'
import { comparable, factLike, hash, makeGen, namesIn, ownerOf, similar, type Gen, type Lesson, type LessonIndex, type Mix } from './gen'
import { buildConceptModel, isSlow, mockQKey, type CM, type Ev } from './model'
import { mergeSite } from './site'
import type { KhAttempt, KhConcept, KhMockQuestion, KhProgress, KhQuestion, KhUnit } from './types'

// ───────────────── 콘텐츠 목록 (기본 탑재 + DB, 같은 키는 DB 우선) ─────────────────
export interface Catalog {
  units: KhUnit[]
  unitMap: Map<string, KhUnit>
  concepts: KhConcept[]
  conceptMap: Map<string, KhConcept>
  questions: KhQuestion[] // 등록된 문제 (기본 탑재 + DB)
  qmap: Map<string, KhQuestion> // 학습 문제 + 이미 본 실전 모의고사 문항(mock_…, 오답 복습용) + 사이트가 만든 문제(g_…, 찾을 때 만듦)
  byConcept: Map<string, KhQuestion[]> // 학습 문제만 (모의고사 문항은 새 문제로 내지 않음). 사이트가 만든 문제는 처음 꺼낼 때 만듦
  conceptsOfUnit: Map<string, KhConcept[]>
  invalid: { key: string; reason: string }[]
  ix: LessonIndex | null // 내장 설명 색인
  lessonsOf: Map<string, Lesson[]> // 개념에 붙은 내장 설명
  dbCount: Map<string, number[]> // 개념별 등록된 문제 수 [_, Lv1, Lv2, Lv3, Lv4]
  alias: Map<string, string> // 같은 내용이라 문제를 합친 등록 개념 → 기준 개념
}

/** 처음 꺼낼 때 만들어 넣는 문제 묶음 (개념 186개를 한꺼번에 만들지 않도록) */
class PoolMap extends Map<string, KhQuestion[]> {
  private base = new Map<string, KhQuestion[]>()
  private make: (key: string) => KhQuestion[] = () => []
  static of(base: Map<string, KhQuestion[]>, make: (key: string) => KhQuestion[]): PoolMap {
    const m = new PoolMap()
    m.base = base
    m.make = make
    return m
  }
  get(key: string): KhQuestion[] | undefined {
    const hit = super.get(key)
    if (hit) return hit.length ? hit : undefined
    const xs = [...(this.base.get(key) ?? []), ...this.make(key)]
    super.set(key, xs)
    return xs.length ? xs : undefined
  }
}
class QuestionMap extends Map<string, KhQuestion> {
  find: (key: string) => KhQuestion | undefined = () => undefined
  get(key: string): KhQuestion | undefined {
    const hit = super.get(key)
    if (hit || !key.startsWith('g_')) return hit
    const q = this.find(key)
    if (q) super.set(key, q)
    return q
  }
  has(key: string): boolean {
    return super.has(key) || (key.startsWith('g_') && !!this.get(key))
  }
}
/** 배울 내용이 있는 개념인지 (내장 설명이 있거나 등록된 문제가 있음) */
export const hasMaterial = (cat: Pick<Catalog, 'lessonsOf' | 'dbCount'>, key: string) => !!cat.lessonsOf.get(key)?.length || !!cat.dbCount.get(key)

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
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
    source_text: str(r.source_text),
    image_url: str(r.image_url),
    image_alt: str(r.image_alt),
    image_credit: str(r.image_credit),
    image_license: str(r.image_license),
    image_source_url: str(r.image_source_url),
    active: r.active !== false,
  }
}
export function normMockQuestion(r: Record<string, unknown>): KhMockQuestion {
  return {
    ...(r as unknown as KhMockQuestion),
    question_no: Number(r.question_no),
    points: Number(r.points),
    step: r.step == null ? null : Number(r.step),
    unit_key: str(r.unit_key),
    concept_key: str(r.concept_key),
    category: str(r.category),
    topic: str(r.topic),
    qtype: str(r.qtype),
    stem: str(r.stem),
    source_text: str(r.source_text),
    image_url: str(r.image_url),
    image_alt: str(r.image_alt),
    image_credit: str(r.image_credit),
    image_license: str(r.image_license),
    image_source_url: str(r.image_source_url),
    choices: arr<string>(r.choices).map(String),
    choice_notes: arr<string>(r.choice_notes).map((x) => String(x ?? '')),
    answer: Number(r.answer),
    explanation: str(r.explanation),
    source_ref: str(r.source_ref),
    answer_only: r.answer_only === true,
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

/** 이미 응시한 모의고사 문항 → 오답 복습용 문제 (숙달 판정의 '새 문제'로는 쓰지 않음) */
export function mockToQuestion(m: KhMockQuestion): KhQuestion | null {
  if (m.answer_only || !m.stem || m.choices.length !== 5 || !(m.answer >= 1 && m.answer <= 5)) return null
  return {
    question_key: mockQKey(m.round_key, m.question_no),
    concept_key: m.concept_key ?? `mock_${m.round_key}`,
    related_concepts: [],
    unit_key: m.unit_key ?? '',
    step: m.step ?? 0,
    era: '',
    topic: m.topic ?? '',
    level: 4,
    importance: m.points,
    qtype: (m.qtype as KhQuestion['qtype']) ?? 'mixed',
    stem: m.stem,
    source_text: m.source_text,
    image_url: m.image_url,
    image_alt: m.image_alt,
    image_credit: m.image_credit,
    image_license: m.image_license,
    image_source_url: m.image_source_url,
    choices: m.choices,
    answer: m.choices[m.answer - 1],
    hint: '',
    explanation: m.explanation ?? '',
    choice_notes: m.choice_notes.length === 5 ? m.choice_notes : ['', '', '', '', ''],
    source_ref: m.source_ref ?? '실전 모의고사',
    source: 'mock',
    active: true,
  }
}

export interface ContentSet {
  units: KhUnit[]
  concepts: KhConcept[]
  questions: KhQuestion[]
}
export interface SiteOption {
  ix: LessonIndex
  gen?: Gen
  own?: Set<string> // 풀이 기록이 있는 개념 키
}
export function buildCatalog(builtin: ContentSet, db: ContentSet, mockQuestions: KhMockQuestion[] = [], site?: SiteOption | null): Catalog {
  const merge = <T,>(a: T[], b: T[], key: (x: T) => string) => {
    const m = new Map<string, T>()
    for (const x of a) m.set(key(x), x)
    for (const x of b) m.set(key(x), x)
    return [...m.values()]
  }
  let units = merge(builtin.units, db.units, (u) => u.unit_key).filter((u) => u.active)
  const known = new Set(units.map((u) => u.unit_key))
  let concepts = merge(builtin.concepts, db.concepts, (c) => c.concept_key).filter((c) => c.active && known.has(c.unit_key))
  let lessonsOf = new Map<string, Lesson[]>()
  let alias = new Map<string, string>()
  if (site) ({ units, concepts, lessonsOf, alias } = mergeSite(site.ix, units, concepts, site.own ?? new Set()))
  units.sort((a, b) => a.step - b.step || a.seq - b.seq)
  const unitMap = new Map(units.map((u) => [u.unit_key, u]))
  const conceptMap = new Map(concepts.map((c) => [c.concept_key, c]))
  const invalid: Catalog['invalid'] = []
  const all = merge(builtin.questions, db.questions, (q) => q.question_key).map((q) => (alias.has(q.concept_key) ? { ...q, concept_key: alias.get(q.concept_key)! } : q))
  const questions = all.filter((q) => {
    if (!q.active) return false
    const p = questionProblem(q, conceptMap)
    if (p) invalid.push({ key: q.question_key, reason: p })
    return !p
  })
  // 등록된 문제끼리도 '같은 사실을 묻는 문제'를 알아볼 수 있게 정답 문장으로 묶음
  for (const q of questions) q.fam ??= hash(`${q.concept_key}|${q.answer.replace(/\s/g, '')}`).toString(36)
  const qmap = new QuestionMap()
  for (const q of questions) qmap.set(q.question_key, q)
  for (const m of mockQuestions) {
    const q = mockToQuestion(m)
    if (q) qmap.set(q.question_key, q)
  }
  const stored = new Map<string, KhQuestion[]>()
  const dbCount = new Map<string, number[]>()
  for (const q of questions) {
    const xs = stored.get(q.concept_key)
    if (xs) xs.push(q)
    else stored.set(q.concept_key, [q])
    const n = dbCount.get(q.concept_key) ?? [0, 0, 0, 0, 0]
    n[q.level] += 1
    dbCount.set(q.concept_key, n)
  }
  const gen = site ? (site.gen ?? makeGen(site.ix)) : null
  const byConcept = PoolMap.of(stored, (key) => {
    const c = conceptMap.get(key)
    return gen && c ? gen.of(c, lessonsOf.get(key) ?? [], unitMap.get(c.unit_key) ?? null) : []
  })
  const conceptOfLesson = new Map<string, string>()
  for (const [c, ls] of lessonsOf) for (const l of ls) conceptOfLesson.set(l.key, c)
  // g_{설명 키}_{난이도}{방식}_{해시} → 그 개념의 문제를 만들어 찾음
  qmap.find = (key) => {
    const m = /^g_(.+)_\d[a-z]+_[a-z0-9]+$/.exec(key)
    if (!m) return undefined
    const c = conceptOfLesson.get(m[1]) ?? (conceptMap.has(m[1]) ? m[1] : [...conceptMap.keys()].find((k) => k.slice(0, 50) === m[1]))
    return c ? byConcept.get(c)?.find((q) => q.question_key === key) : undefined
  }
  const conceptsOfUnit = new Map<string, KhConcept[]>()
  for (const c of concepts) {
    const xs = conceptsOfUnit.get(c.unit_key)
    if (xs) xs.push(c)
    else conceptsOfUnit.set(c.unit_key, [c])
  }
  return { units, unitMap, concepts, conceptMap, questions, qmap, byConcept, conceptsOfUnit, invalid, ix: site?.ix ?? null, lessonsOf, dbCount, alias }
}

export function emptyProgress(concept_key: string): KhProgress {
  return { concept_key, level: 1, verified_level: 0, level_correct: [], mastery: 0, box: 0, next_review_on: null, attempts: 0, correct: 0, hints: 0, wrong_streak: 0, correct_streak: 0, weak: false, last_question_key: null, last_seen_at: null, last_wrong_at: null, first_learned_on: null }
}

export interface AnswerInput {
  correct: boolean
  hint: boolean
  confidence: Confidence | null
  ms: number | null
  mode: KhAttempt['mode']
  today: string
  now: string
  examDate: string | null
}

/**
 * 간격 반복: 1 → 3 → 7 → 14 → 30일
 *  - 처음 배운 개념은 내일
 *  - 복습일이 되었을 때(또는 간격의 절반 이상 지났을 때) 확실히 맞히면 다음 단계 · 헷갈렸거나 오래 걸리면 같은 간격 · 찍기와 힌트는 한 단계 뒤로 · 틀리면 처음부터
 *  - 방금 배운 것을 같은 날 또 맞혔다고 올리지 않고, 찍어서 맞혔으면 내일 다시 확인
 *  - 다음 복습이 시험 뒤로 넘어가면 시험 전 일주일 안으로 당김. 개념이 200개라 모든 간격을 줄이면 하루에 다 볼 수 없으므로 마지막 점검일만 나눠 배치
 */
export function scheduleAfter(prev: { box: number; due: string | null }, a: AnswerInput & { level: number; weak: boolean; key?: string }): { box: number; due: string | null } {
  const tomorrow = addDays(a.today, 1)
  if (prev.box === 0 || !a.correct) return { box: 1, due: tomorrow }
  const soon = (d: string) => (prev.due && prev.due < d ? prev.due : d)
  const gap = LADDER[Math.min(LADDER.length - 1, prev.box)]
  const elapsed = prev.due ? gap - diffDays(prev.due, a.today) : gap
  const counts = !prev.due || prev.due <= a.today || (elapsed >= 2 && elapsed >= gap / 2)
  if (counts) {
    let grade = reviewGrade({ correct: true, hint: a.hint, confidence: a.confidence })
    if (grade === 'good' && isSlow(a.level, a.ms)) grade = 'steady'
    const nx = nextReview(prev.box, grade, a.today, { weak: a.weak })
    return { box: nx.stage, due: beforeExam(nx.due, a.today, a.examDate, a.key ?? '') }
  }
  if (a.confidence === 'guess' || a.hint) return { box: prev.box, due: soon(tomorrow) }
  if (a.confidence === 'unsure') return { box: prev.box, due: soon(addDays(a.today, 3)) }
  return { box: prev.box, due: prev.due }
}
/** 시험 뒤로 넘어가는 복습은 시험 1~7일 전에 고르게 나눔. 마지막 일주일에 확실히 맞힌 개념은 시험 전에 다시 잡지 않음 */
function beforeExam(due: string, today: string, exam: string | null, key: string): string {
  if (!exam || due < exam) return due
  const left = diffDays(exam, today)
  if (left <= 7) return due
  let h = 0
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0
  const back = 1 + (h % 7)
  return addDays(exam, -back)
}

/** 한 문제를 푼 뒤 개념 진도(kh_progress 한 줄)와 갱신된 상태 */
export function progressAfter(prev: KhProgress | undefined, cm: CM, q: KhQuestion, a: AnswerInput, cat: Catalog, seen: Map<string, number>): { row: KhProgress; model: CM; first: boolean } {
  const first = !seen.has(q.question_key) && !q.question_key.startsWith('mock_')
  const last = cm.ev.findLast((e) => e.q === q.question_key)
  const ev: Ev = { q: q.question_key, at: a.now, date: a.today, level: q.level, correct: a.correct, hint: a.hint, conf: a.confidence, first, mode: a.mode, ms: a.ms, cause: null, ...(last ? { rest: diffDays(a.today, last.date) } : {}) }
  const seen2 = new Map(seen).set(q.question_key, (seen.get(q.question_key) ?? 0) + 1)
  const base = prev ?? emptyProgress(q.concept_key)
  const evs = [...cm.ev, ev]
  const draft = buildConceptModel(cm.c, evs, cat, seen2, base)
  const sch = scheduleAfter({ box: base.box, due: base.next_review_on }, { ...a, level: q.level, weak: draft.weak, key: q.concept_key })
  const model = buildConceptModel(cm.c, evs, cat, seen2, { ...base, box: sch.box, next_review_on: sch.due })
  const row: KhProgress = {
    ...base,
    level: model.level,
    verified_level: model.verified,
    level_correct: [],
    mastery: model.mastery,
    box: sch.box,
    next_review_on: sch.due,
    attempts: base.attempts + 1,
    correct: base.correct + (a.correct ? 1 : 0),
    hints: base.hints + (a.hint ? 1 : 0),
    wrong_streak: a.correct ? 0 : base.wrong_streak + 1,
    correct_streak: a.correct ? base.correct_streak + 1 : 0,
    weak: model.weak,
    last_question_key: q.question_key,
    last_seen_at: a.now,
    last_wrong_at: a.correct ? base.last_wrong_at : a.now,
    first_learned_on: base.first_learned_on ?? a.today,
  }
  return { row, model, first }
}

/** 이 문제가 묻는 대상의 이름. 등록된 문제는 확실할 때만 (잘못 짚으면 엉뚱한 비교를 보여 주게 됨) */
export function subjectName(q: KhQuestion, cat: Catalog): string | null {
  if (q.subject) return q.subject
  if (!cat.ix || /않은|아닌|틀린/.test(q.stem)) return null
  const only = (xs: string[]) => (xs.length === 1 ? xs[0] : null)
  const inChoices = new Set(q.choices)
  return (
    ownerOf(cat.ix, q.answer) ??
    only(namesIn(cat.ix, q.stem).filter((n) => !inChoices.has(n))) ??
    only(namesIn(cat.ix, q.choice_notes[q.choices.indexOf(q.answer)] ?? '')) ??
    null
  )
}
/** 고른 오답이 무엇(누구)의 내용인지 이름으로. 사이트가 만든 문제는 적혀 있고, 등록된 문제는 선택지와 그 해설에서 찾음 */
export function rivalName(q: KhQuestion, chosen: string | null, cat: Catalog): string | null {
  const i = chosen == null ? -1 : q.choices.indexOf(chosen)
  if (chosen == null || i < 0 || chosen === q.answer) return null
  if (q.owners) return q.owners[i] ?? null
  if (!cat.ix) return null
  const me = subjectName(q, cat)
  const name = ownerOf(cat.ix, chosen) ?? namesIn(cat.ix, q.choice_notes[i] ?? '').find((n) => n !== me) ?? null
  return name && name !== me ? name : null
}
/** 틀린 답에서 '무엇을 무엇과, 어떤 사실끼리' 바꿔 골랐는지 */
export function mixOf(q: KhQuestion, chosen: string | null, cat: Catalog): (Mix & { a: string; b: string }) | null {
  if (chosen == null) return null
  const a = subjectName(q, cat)
  const b = rivalName(q, chosen, cat)
  if (q.form === 'both' && q.two && b) {
    // 공통점을 물었는데 한쪽에만 맞는 것을 고름 → 그 둘의 차이 (둘 다 아닌 다른 대상의 사실이면 그 대상과의 차이)
    const [x, y] = q.two
    return b === x ? { a: x, b: y, fa: chosen } : b === y ? { a: x, b: y, fb: chosen } : { a: y, b, fb: chosen }
  }
  if (!a || !b || a === b) return null
  const quote = /^“([^”]+)”/.exec(q.stem)?.[1] ?? /\n“([^”]+)”$/.exec(q.stem)?.[1] ?? null
  switch (q.form) {
    case 'pick':
    case 'clue':
    case 'two':
    case 'desc':
      return chosen === b ? { a, b } : { a, b, fa: q.answer, fb: chosen } // 이름을 고르는 문제면 사실은 이름으로 찾음
    case 'ox':
      return { a, b, fb: q.body ?? null }
    case 'who':
    case 'term':
      return { a, b, fa: quote }
    case 'pair':
      return { a, b, fa: q.answer.split(' - ').slice(1).join(' - ') || null }
    case 'blank':
      return { a, b }
    default:
      // 등록된 문제: 문제의 글을 그대로 쓰지 않고, 검수된 사실에서 같은 내용을 찾음 (없으면 이름으로만 비교)
      return cat.ix && comparable(cat.ix, a, b) ? { a, b, fa: factLike(cat.ix, a, q.answer), fb: factLike(cat.ix, b, chosen) } : null
  }
}
/** 이 문제와 가장 가까운 쉬운 설명 (개념 하나에 설명이 여러 개 붙은 경우 내용이 비슷한 것) */
export function lessonFor(q: KhQuestion, cat: Catalog): Lesson | null {
  const ls = cat.lessonsOf.get(q.concept_key) ?? []
  if (ls.length <= 1) return ls[0] ?? null
  const mine = ls.find((l) => q.question_key.startsWith(`g_${l.key}_`))
  if (mine) return mine
  const text = `${q.answer} ${q.explanation}`
  const near = (l: Lesson) => Math.max(...[...l.must, ...l.who.flatMap((w) => w.s.map((x) => x[0]))].map((t) => similar(t, text)))
  return [...ls].sort((x, y) => near(y) - near(x))[0]
}


/** 고른 오답이 어느 개념의 내용인지 (비슷한 개념과 헷갈린 경우 비교해서 보여 주려고) */
export function confusedConcept(q: KhQuestion, chosen: string | null, cat: Catalog): KhConcept | null {
  if (chosen == null) return null
  const i = q.choices.indexOf(chosen)
  const text = `${chosen} ${q.choice_notes[i] ?? ''}`
  const own = cat.conceptMap.get(q.concept_key)
  const ownWords = new Set([own?.title ?? '', ...(own?.keywords ?? [])])
  let best: { c: KhConcept; score: number } | null = null
  for (const c of cat.concepts) {
    if (c.concept_key === q.concept_key) continue
    let score = 0
    for (const w of [c.title, ...c.keywords]) {
      const t = w.trim()
      if (t.length < 2 || ownWords.has(t) || !text.includes(t)) continue
      score = Math.max(score, t.length + (q.related_concepts.includes(c.concept_key) ? 3 : 0) + (t === c.title ? 2 : 0))
    }
    if (score >= 3 && (!best || score > best.score)) best = { c, score }
  }
  return best?.c ?? null
}
