// G-TELP 실전 모의고사 (회차별: 문법 26 + 독해 4지문 28) — 타입 · 등록 현황 · 일괄 채점 · ChatGPT 등록 요청문
// 테이블: mock_rounds · mock_passages · mock_questions · mock_attempts (supabase/10_mock_exam.sql)
import { CONCEPT_MAP } from './content'

export type RSection = 'grammar' | 'reading'
export type RMode = 'full' | 'grammar' | 'reading'

export const GRAMMAR_N = 26
export const READING_N = 28
export const PASSAGE_N = 4
export const PER_PASSAGE = 7

export interface MockRound {
  id: string
  round_key: string
  round_no: number
  title: string
  exam_type: string
  grammar_minutes: number
  reading_minutes: number
  description: string | null
  source: string
  active: boolean
  created_at: string
  updated_at: string
}
export interface MockPassageLite {
  round_key: string
  passage_no: number
  title: string
}
export interface MockPassage extends MockPassageLite {
  id: string
  genre: string | null
  body: string
  translation: string | null
}
export interface MockQuestionLite {
  id: string
  round_key: string
  section: RSection
  number: number
  passage_no: number | null
  qtype: string | null
}
/** 시험 중에 쓰는 문항 (정답·해설은 제출 후에 따로 불러옴) */
export interface MockQuestion extends MockQuestionLite {
  stem: string
  choices: string[]
  vocab_word: string | null
  paragraph_no: number | null
}
export interface MockKeyRow {
  section: RSection
  number: number
  answer: string
  explanation: string
  translation: string | null
}
export interface SectionScore {
  correct: number
  total: number
  score: number
}
export interface ResultItem {
  key: string
  section: RSection
  number: number
  passage_no: number | null
  qtype: string | null
  selected: string | null
  answer: string
  correct: boolean
}
export interface RoundResult {
  v: 1
  items: ResultItem[]
  answered: number
  grammar: SectionScore | null
  reading: SectionScore | null
  total_score: number
  by_passage: Record<string, SectionScore>
  by_qtype: Record<string, SectionScore>
}
export interface MockAttempt {
  id: string
  round_key: string
  round_title: string | null
  mode: RMode
  status: 'in_progress' | 'submitted'
  study_date: string
  started_at: string
  duration_sec: number
  answers: Record<string, string>
  flagged: string[]
  current_key: string | null
  submitted_at: string | null
  auto_submitted: boolean
  used_seconds: number | null
  grammar_correct: number | null
  grammar_total: number | null
  grammar_score: number | null
  reading_correct: number | null
  reading_total: number | null
  reading_score: number | null
  total_score: number | null
  result: RoundResult | null
  plan_task_id: string | null
  created_at: string
  updated_at: string
}

export const LETTERS = ['a', 'b', 'c', 'd'] as const
export const MODE_LABEL: Record<RMode, string> = { full: '전체 (문법+독해)', grammar: '문법', reading: '독해' }
export const PASSAGE_LABEL: Record<number, string> = { 1: 'Part 1 · 인물', 2: 'Part 2 · 기사', 3: 'Part 3 · 백과사전', 4: 'Part 4 · 비즈니스 편지' }
export const READING_QTYPE_LABEL: Record<string, string> = { main_idea: '주제·요지', detail: '세부 정보', inference: '추론', not_true: '사실이 아닌 것', purpose: '목적', vocabulary: '어휘' }
export const qtypeLabel = (section: RSection, t: string | null) => (!t ? '유형 미지정' : section === 'grammar' ? CONCEPT_MAP.get(t)?.title ?? t : READING_QTYPE_LABEL[t] ?? t)

export const qkey = (q: { section: RSection; number: number }) => `${q.section === 'grammar' ? 'g' : 'r'}${q.number}`
export const passageOf = (readingNumber: number) => Math.floor((readingNumber - 1) / PER_PASSAGE) + 1
export const pct = (c: number, t: number) => (t ? Math.round((c / t) * 100) : 0)
/** 보기 앞에 (a) · a) · a. 같은 기호가 붙어 들어와도 화면에는 한 번만 표시 */
export const cleanChoice = (s: string) => s.replace(/^\s*\(?[a-dA-D][).]\s+/, '').trim()

export function modeSections(mode: RMode): RSection[] {
  return mode === 'full' ? ['grammar', 'reading'] : [mode]
}
export function modeMinutes(r: Pick<MockRound, 'grammar_minutes' | 'reading_minutes'>, mode: RMode): number {
  return mode === 'grammar' ? r.grammar_minutes : mode === 'reading' ? r.reading_minutes : r.grammar_minutes + r.reading_minutes
}

/** 시험 순서: 문법 1~26 → 독해 1~28 */
export function orderQuestions<T extends MockQuestionLite>(qs: T[], mode: RMode): T[] {
  const secs = modeSections(mode)
  return qs.filter((q) => secs.includes(q.section)).sort((a, b) => (a.section === b.section ? a.number - b.number : a.section === 'grammar' ? -1 : 1))
}

// ───────── 등록 현황 ─────────
export interface RoundInfo {
  round: MockRound
  grammarN: number
  readingN: number
  passagesN: number
  grammarOk: boolean
  readingOk: boolean
  missing: string[]
  attempts: MockAttempt[] // 제출한 기록 (오래된 순)
  open: MockAttempt | null // 진행 중
}

const listNums = (xs: number[]) => (xs.length > 6 ? `${xs.slice(0, 6).join('·')} 외 ${xs.length - 6}개` : xs.join('·'))

export function roundInfos(rounds: MockRound[], qs: MockQuestionLite[], ps: MockPassageLite[], attempts: MockAttempt[]): RoundInfo[] {
  return rounds
    .filter((r) => r.active)
    .sort((a, b) => a.round_no - b.round_no || a.created_at.localeCompare(b.created_at))
    .map((round) => {
      const mine = qs.filter((q) => q.round_key === round.round_key)
      const g = new Set(mine.filter((q) => q.section === 'grammar').map((q) => q.number))
      const rd = new Set(mine.filter((q) => q.section === 'reading').map((q) => q.number))
      const pn = new Set(ps.filter((p) => p.round_key === round.round_key).map((p) => p.passage_no))
      const missG = Array.from({ length: GRAMMAR_N }, (_, i) => i + 1).filter((n) => !g.has(n))
      const missP = Array.from({ length: PASSAGE_N }, (_, i) => i + 1).filter((n) => !pn.has(n))
      const missR = Array.from({ length: READING_N }, (_, i) => i + 1).filter((n) => !rd.has(n))
      const missing: string[] = []
      if (missG.length) missing.push(`문법 ${missG.length === GRAMMAR_N ? '전체' : `${listNums(missG)}번`} 없음`)
      if (missP.length) missing.push(`독해 지문 ${missP.join('·')} 없음`)
      if (missR.length) missing.push(`독해 ${missR.length === READING_N ? '문항 전체' : `${listNums(missR)}번`} 없음`)
      const mineA = attempts.filter((a) => a.round_key === round.round_key)
      return {
        round,
        grammarN: g.size,
        readingN: rd.size,
        passagesN: pn.size,
        grammarOk: missG.length === 0,
        readingOk: missP.length === 0 && missR.length === 0,
        missing,
        attempts: mineA.filter((a) => a.status === 'submitted').sort((a, b) => (a.submitted_at ?? '').localeCompare(b.submitted_at ?? '')),
        open: mineA.find((a) => a.status === 'in_progress') ?? null,
      }
    })
}

export const canStart = (info: RoundInfo, mode: RMode) => (mode === 'full' ? info.grammarOk && info.readingOk : mode === 'grammar' ? info.grammarOk : info.readingOk)
/** 이 영역을 이미 응시했는지 (전체 응시는 두 영역 모두 응시한 것으로 봄) */
export const sectionTaken = (info: RoundInfo, s: RSection) => info.attempts.some((a) => a.mode === 'full' || a.mode === s)

// ───────── 시간 ─────────
export function remainingOf(a: Pick<MockAttempt, 'started_at' | 'duration_sec'>, now = Date.now()): number {
  return Math.max(0, Math.round(a.duration_sec - (now - Date.parse(a.started_at)) / 1000))
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`

// ───────── 일괄 채점 ─────────
export function gradeRound(mode: RMode, questions: MockQuestionLite[], answers: Record<string, string>, key: MockKeyRow[]): RoundResult {
  const k = new Map(key.map((x) => [qkey(x), x.answer]))
  const items: ResultItem[] = orderQuestions(questions, mode).map((q) => {
    const id = qkey(q)
    const selected = answers[id] ?? null
    const answer = k.get(id) ?? ''
    return { key: id, section: q.section, number: q.number, passage_no: q.passage_no, qtype: q.qtype, selected, answer, correct: !!selected && selected === answer }
  })
  const sec = (s: RSection): SectionScore | null => {
    const xs = items.filter((i) => i.section === s)
    if (!xs.length) return null
    const c = xs.filter((i) => i.correct).length
    return { correct: c, total: xs.length, score: pct(c, xs.length) }
  }
  const group = (f: (i: ResultItem) => string | null) => {
    const out: Record<string, SectionScore> = {}
    for (const i of items) {
      const g = f(i)
      if (!g) continue
      const o = (out[g] ??= { correct: 0, total: 0, score: 0 })
      o.total += 1
      if (i.correct) o.correct += 1
    }
    for (const o of Object.values(out)) o.score = pct(o.correct, o.total)
    return out
  }
  const grammar = sec('grammar')
  const reading = sec('reading')
  const scores = [grammar, reading].filter((x): x is SectionScore => !!x).map((x) => x.score)
  return {
    v: 1,
    items,
    answered: items.filter((i) => i.selected).length,
    grammar,
    reading,
    total_score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0,
    by_passage: group((i) => (i.section === 'reading' && i.passage_no ? String(i.passage_no) : null)),
    by_qtype: group((i) => `${i.section}:${i.qtype ?? '-'}`),
  }
}

// ───────── ChatGPT 등록 요청문 (= 문제 등록 규격) ─────────
export function buildRoundPrompt(rounds: MockRound[]): string {
  const nextNo = rounds.reduce((m, r) => Math.max(m, r.round_no), 0) + 1
  const key = `gtelp-${String(nextNo).padStart(2, '0')}`
  const have = rounds.length ? rounds.map((r) => `${r.round_key}(${r.round_no}회)`).join(', ') : '없음'
  return `G-TELP Level 2 실전 모의고사 ${nextNo}회분(문법 26문항 + 독해 4지문 28문항)을 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에 INSERT 해 줘. 내 공부 사이트의 '실전 모의고사' 화면이 이 회차를 그대로 출제하고, 시간 제한·일괄 채점·해설을 보여 줘.

[이미 있는 회차 — round_key를 겹치지 말 것] ${have}

[저장 순서] mock_rounds 1행 → mock_passages 4행 → mock_questions 54행. user_id는 넣지 마 (자동으로 내 계정).

1) mock_rounds
- round_key '${key}' (영문 소문자·숫자·-·_만), round_no ${nextNo}, title 'G-TELP 실전 모의고사 ${nextNo}회'
- grammar_minutes 20, reading_minutes 40, source 'chatgpt'

2) mock_passages (round_key 같게, passage_no 1~4)
- 1 인물 일대기 · 2 잡지/신문 기사 · 3 백과사전 · 4 비즈니스 편지 (genre에 biography / article / encyclopedia / letter)
- title, body(영어 본문, 문단은 빈 줄로 구분, 실제 시험 길이), translation(본문 한국어 해석 — 채점 후에만 보여 줌)

3) mock_questions (round_key 같게)
- 공통: section, number, qtype, stem, choices, answer, explanation, translation(문항 해석, 선택)
- choices: 보기 4개 JSON 배열 ["…","…","…","…"] — (a)·(b) 같은 기호는 붙이지 말고 서로 다르게
- answer: 정답 기호 'a'|'b'|'c'|'d' (choices의 첫 번째가 a)
- explanation: 정답 이유와 오답이 틀린 이유를 쉬운 한국어로
- 문법: section 'grammar', number 1~26, stem은 2~3문장 지문에 빈칸 ___ 1개, passage_no 비움
  qtype: tense_progressive · tense_perfect_prog · subj_past · subj_past_perfect · gerund_inf · suggest_demand · modal · conjunction · rel_pronoun
  구성: 시제 6(진행 3 · 완료진행 3) · 가정법 6(과거 3 · 과거완료 3) · 준동사 6 · that절 동사원형 2 · 조동사 2 · 접속사/접속부사 2 · 관계사 2
- 독해: section 'reading', number 1~28 (지문 1 = 1~7번, 지문 2 = 8~14번, 지문 3 = 15~21번, 지문 4 = 22~28번)
  지문마다 7문항(내용 5 + 어휘 2). qtype: main_idea · detail · inference · not_true · purpose · vocabulary
  어휘 문제: stem 예 "In the context of the passage, ___ means" 형식, vocab_word에 대상 단어, paragraph_no에 그 단어가 있는 문단 번호
  내용 문제도 paragraph_no에 근거 문단 번호를 넣어 줘

[검증] 다 넣은 뒤 select * from mock_round_status where round_key = '${key}'; 를 실행해서 grammar_questions 26 · passages 4 · reading_questions 28 · complete true 인지 확인하고, 아니면 빠진 것을 채워 줘.
정답이 하나뿐이고 실제 시험 난이도에 가깝게, 원어민 기준으로 검토한 뒤 넣어 줘. 넣은 뒤 회차 이름과 영역별 문항 수만 알려 줘.`
}
