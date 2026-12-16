// 기본 콘텐츠(STEP 1) + Supabase ai_lessons / ai_questions 를 합쳐 하나의 카탈로그로 만듦
// 같은 키가 있으면 DB 행이 우선 (ChatGPT가 내용을 고치거나 추가할 수 있도록)
import { BUILTIN_LESSONS, BUILTIN_QUESTIONS } from './step1'
import type { AiLesson, AiQuestion, Level, QKind, QPurpose } from './types'

export interface ConceptInfo {
  key: string
  title: string
  step: number
  lesson_key: string | null
}

export interface Catalog {
  lessons: AiLesson[] // step, seq 순
  lessonMap: Map<string, AiLesson>
  questions: AiQuestion[]
  qMap: Map<string, AiQuestion>
  byConcept: Map<string, AiQuestion[]>
  byLesson: Map<string, AiQuestion[]>
  concepts: Map<string, ConceptInfo>
  invalid: { table: string; key: string; reason: string }[]
  dbLessons: number
  dbQuestions: number
}

const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const arr = (v: unknown): unknown[] | null => {
  if (Array.isArray(v)) return v
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v)
      return Array.isArray(p) ? p : null
    } catch {
      return null
    }
  }
  return null
}

function toLesson(r: Record<string, unknown>): AiLesson | string {
  for (const f of ['lesson_key', 'title', 'goal', 'concept_key', 'explanation', 'analogy', 'example_code']) if (!isStr(r[f])) return `${f} 비어 있음`
  const step = Number(r.step)
  if (!(step >= 1 && step <= 12)) return 'step 범위(1~12) 오류'
  const notes = arr(r.line_notes)
  if (!notes || !notes.every((n) => n && typeof n === 'object' && isStr((n as { code?: unknown }).code) && isStr((n as { note?: unknown }).note))) return 'line_notes 형식 오류 ([{code, note}])'
  const summary = arr(r.summary)
  if (!summary || !summary.every(isStr)) return 'summary 형식 오류 (문자열 배열)'
  const refs = arr(r.ref_docs) ?? []
  return {
    lesson_key: String(r.lesson_key),
    step,
    seq: Number(r.seq) || 1,
    title: String(r.title),
    goal: String(r.goal),
    concept_key: String(r.concept_key),
    est_minutes: Number(r.est_minutes) || 15,
    explanation: String(r.explanation),
    analogy: String(r.analogy),
    example_code: String(r.example_code),
    example_output: isStr(r.example_output) ? String(r.example_output) : null,
    line_notes: notes as AiLesson['line_notes'],
    summary: summary as string[],
    ref_docs: refs.filter((x) => x && typeof x === 'object' && isStr((x as { url?: unknown }).url)) as AiLesson['ref_docs'],
    source: isStr(r.source) ? String(r.source) : 'chatgpt',
    batch: (r.batch as string) ?? null,
    is_optional: r.is_optional === true || r.is_optional === 'true',
  }
}

function toQuestion(r: Record<string, unknown>): AiQuestion | string {
  for (const f of ['question_key', 'lesson_key', 'concept_key', 'prompt', 'answer', 'explanation']) if (!isStr(r[f])) return `${f} 비어 있음`
  const level = Number(r.level)
  if (![1, 2, 3, 4, 5].includes(level)) return 'level 범위(1~5) 오류'
  const kind = r.kind as QKind
  if (!['choice', 'short', 'code'].includes(kind)) return 'kind 오류'
  const purpose = (['check', 'review', 'practice'].includes(r.purpose as string) ? r.purpose : 'check') as QPurpose
  const choices = r.choices == null ? null : (arr(r.choices) as string[] | null)
  if (kind === 'choice') {
    if (!choices || choices.length < 2 || !choices.every(isStr)) return 'choices 형식 오류'
    if (!choices.includes(String(r.answer))) return '정답이 보기에 없음'
  }
  if (kind === 'code' && !isStr(r.tests)) return '코드 문제에 tests 없음'
  return {
    question_key: String(r.question_key),
    lesson_key: String(r.lesson_key),
    concept_key: String(r.concept_key),
    step: Number(r.step) || 1,
    level: level as Level,
    kind,
    purpose,
    prompt: String(r.prompt),
    code: isStr(r.code) ? String(r.code) : null,
    choices: kind === 'choice' ? choices : null,
    answer: String(r.answer),
    accept: ((arr(r.accept) ?? []) as unknown[]).filter(isStr) as string[],
    tests: isStr(r.tests) ? String(r.tests) : null,
    starter: isStr(r.starter) ? String(r.starter) : null,
    hint: isStr(r.hint) ? String(r.hint) : null,
    explanation: String(r.explanation),
    source: isStr(r.source) ? String(r.source) : 'chatgpt',
    batch: (r.batch as string) ?? null,
  }
}

export function buildCatalog(dbLessons: Record<string, unknown>[], dbQuestions: Record<string, unknown>[]): Catalog {
  const invalid: Catalog['invalid'] = []
  const lessonMap = new Map<string, AiLesson>(BUILTIN_LESSONS.map((l) => [l.lesson_key, l]))
  for (const r of dbLessons) {
    const l = toLesson(r)
    if (typeof l === 'string') invalid.push({ table: 'ai_lessons', key: String(r.lesson_key ?? r.id), reason: l })
    else if (l.source !== 'builtin' || !lessonMap.has(l.lesson_key)) lessonMap.set(l.lesson_key, l) // 기본 콘텐츠는 사이트 코드가 최신본
    else lessonMap.set(l.lesson_key, { ...lessonMap.get(l.lesson_key)!, is_optional: l.is_optional }) // 단, 선택 여부는 DB 설정을 따름
  }
  const qMap = new Map<string, AiQuestion>(BUILTIN_QUESTIONS.map((q) => [q.question_key, q]))
  for (const r of dbQuestions) {
    const q = toQuestion(r)
    if (typeof q === 'string') invalid.push({ table: 'ai_questions', key: String(r.question_key ?? r.id), reason: q })
    else if (q.source !== 'builtin' || !qMap.has(q.question_key)) qMap.set(q.question_key, q)
  }
  const lessons = [...lessonMap.values()].sort((a, b) => a.step - b.step || a.seq - b.seq || a.lesson_key.localeCompare(b.lesson_key))
  const questions = [...qMap.values()].sort((a, b) => a.level - b.level)
  const byConcept = new Map<string, AiQuestion[]>()
  const byLesson = new Map<string, AiQuestion[]>()
  for (const q of questions) {
    byConcept.set(q.concept_key, [...(byConcept.get(q.concept_key) ?? []), q])
    byLesson.set(q.lesson_key, [...(byLesson.get(q.lesson_key) ?? []), q])
  }
  const concepts = new Map<string, ConceptInfo>()
  for (const l of lessons) if (!concepts.has(l.concept_key)) concepts.set(l.concept_key, { key: l.concept_key, title: l.title, step: l.step, lesson_key: l.lesson_key })
  for (const q of questions) if (!concepts.has(q.concept_key)) concepts.set(q.concept_key, { key: q.concept_key, title: q.concept_key, step: q.step, lesson_key: null })
  return { lessons, lessonMap, questions, qMap, byConcept, byLesson, concepts, invalid, dbLessons: dbLessons.length, dbQuestions: dbQuestions.length }
}

/** 단답형 채점: 공백 무시, 따옴표 종류 통일, 대소문자는 정답이 영문 키워드일 때만 구분 안 함 */
export function normalizeShort(s: string): string {
  return s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/'/g, '"').replace(/\s+/g, '').trim()
}
export function gradeShort(q: AiQuestion, input: string): boolean {
  const n = normalizeShort(input)
  if (!n) return false
  return [q.answer, ...q.accept].some((a) => normalizeShort(a) === n)
}

// ───────── 기본 콘텐츠를 내 DB(ai_lessons / ai_questions)에 등록·최신화할 행 계산 ─────────
// ChatGPT가 오답을 조회할 때(ai_wrong_answers 뷰) 문제 내용이 함께 보이도록, 사이트가 처음 열릴 때 자동 등록
const LESSON_FIELDS = ['step', 'seq', 'title', 'goal', 'concept_key', 'est_minutes', 'explanation', 'analogy', 'example_code', 'example_output', 'line_notes', 'summary', 'ref_docs', 'source'] as const
const QUESTION_FIELDS = ['lesson_key', 'concept_key', 'step', 'level', 'kind', 'purpose', 'prompt', 'code', 'choices', 'answer', 'accept', 'tests', 'starter', 'hint', 'explanation', 'source'] as const
// jsonb는 객체 키 순서를 바꿔 저장하므로 키를 정렬해서 비교
const stable = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}` : JSON.stringify(v ?? null)
const same = (a: unknown, b: unknown) => stable(a) === stable(b)

export function builtinSyncRows(dbLessons: Record<string, unknown>[], dbQuestions: Record<string, unknown>[]) {
  const lmap = new Map(dbLessons.map((r) => [String(r.lesson_key), r]))
  const qmap = new Map(dbQuestions.map((r) => [String(r.question_key), r]))
  const lessons = BUILTIN_LESSONS.filter((l) => {
    const r = lmap.get(l.lesson_key)
    if (!r) return true
    if (r.source !== 'builtin') return false // ChatGPT가 고친 단원은 건드리지 않음
    return LESSON_FIELDS.some((f) => !same(r[f], (l as unknown as Record<string, unknown>)[f]))
  }).map((l) => Object.fromEntries([['lesson_key', l.lesson_key], ...LESSON_FIELDS.map((f) => [f, (l as unknown as Record<string, unknown>)[f]])]))
  const questions = BUILTIN_QUESTIONS.filter((q) => {
    const r = qmap.get(q.question_key)
    if (!r) return true
    if (r.source !== 'builtin') return false
    return QUESTION_FIELDS.some((f) => !same(r[f], (q as unknown as Record<string, unknown>)[f]))
  }).map((q) => Object.fromEntries([['question_key', q.question_key], ...QUESTION_FIELDS.map((f) => [f, (q as unknown as Record<string, unknown>)[f]])]))
  return { lessons, questions }
}
