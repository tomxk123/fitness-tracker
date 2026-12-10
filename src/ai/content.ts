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
    else lessonMap.set(l.lesson_key, l)
  }
  const qMap = new Map<string, AiQuestion>(BUILTIN_QUESTIONS.map((q) => [q.question_key, q]))
  for (const r of dbQuestions) {
    const q = toQuestion(r)
    if (typeof q === 'string') invalid.push({ table: 'ai_questions', key: String(r.question_key ?? r.id), reason: q })
    else qMap.set(q.question_key, q)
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
