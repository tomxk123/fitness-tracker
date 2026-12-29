// 한국사능력검정시험 학습 — 데이터 타입 (supabase/12_korean_history.sql 과 같은 구조)

export interface KhImage {
  url: string
  alt: string
  caption?: string
  credit: string
  license: string
  source_url: string
  concept_key?: string
}
export interface KhKeyword {
  term: string
  desc: string
  importance?: number
  concept_key?: string
}
export interface KhRelation {
  from: string
  to: string
  relation: string
  desc?: string
}
export interface KhTimelineItem {
  year: number // 기원전은 음수 (예: -2333)
  when?: string // 화면 표기 (예: '기원전 2333년')
  label: string
  desc?: string
  concept_key?: string
}
export interface KhUnit {
  unit_key: string
  step: number
  seq: number
  title: string
  era: string
  period: string | null
  goal: string
  est_minutes: number
  story: string
  keywords: KhKeyword[]
  relations: KhRelation[]
  timeline: KhTimelineItem[]
  images: KhImage[]
  summary: string[]
  source: string
  batch?: string | null
  active: boolean
}
export type KhCategory = '정치' | '경제' | '사회' | '문화' | '유물·유적' | '인물' | '대외 관계'
export interface KhConcept {
  concept_key: string
  unit_key: string
  step: number
  era: string
  topic: string
  category: KhCategory
  title: string
  summary: string
  keywords: string[]
  importance: number
  related: string[]
  image: KhImage | null
  source: string
  batch?: string | null
  active: boolean
}
export type KhQType = 'concept' | 'keyword' | 'compare' | 'source' | 'artifact' | 'order' | 'mixed'
export interface KhQuestion {
  question_key: string
  concept_key: string
  related_concepts: string[]
  unit_key: string
  step: number
  era: string
  topic: string
  level: 1 | 2 | 3 | 4
  importance: number
  qtype: KhQType
  stem: string
  source_text: string | null
  image_url: string | null
  image_alt: string | null
  image_credit: string | null
  image_license: string | null
  image_source_url: string | null
  choices: string[]
  answer: string
  hint: string
  explanation: string
  choice_notes: string[]
  source_ref: string
  source: string
  batch?: string | null
  created_at?: string
  active: boolean
  // 사이트가 만든 문제에만 있는 값 (DB에는 저장하지 않음)
  form?: string // 묻는 방식 (ox · pick · who · blank …)
  fam?: string // 묻는 사실 — 같은 사실을 다른 방식으로 묻는 문제끼리 같음
  root?: string // O·X의 맞는 문장과 틀린 문장까지 한 사실로 묶은 값
  subject?: string // 정답이 가리키는 대상
  owners?: (string | null)[] // 선택지마다 누구(무엇)의 내용인지
  recall?: string // 선택지를 보기 전에 떠올릴 것
  body?: string // O·X 문제의 문장
  two?: [string, string] // 공통점을 묻는 두 대상
}
export interface KhProgress {
  concept_key: string
  level: number
  verified_level: number
  level_correct: string[]
  mastery: number
  box: number
  next_review_on: string | null
  attempts: number
  correct: number
  hints: number
  wrong_streak: number
  correct_streak: number
  weak: boolean
  last_question_key: string | null
  last_seen_at: string | null
  last_wrong_at: string | null
  first_learned_on: string | null
}
export type KhMode = 'check' | 'mixed' | 'review' | 'real' | 'practice'
export interface KhAttempt {
  id?: string // 화면에서 만든 고유 번호 — 다시 보내도 한 번만 저장됨
  question_key: string
  concept_key: string
  level: number
  correct: boolean
  used_hint: boolean
  chosen: string | null
  mode: KhMode
  session_id: string | null
  time_ms: number | null
  study_date: string
  answered_at: string
  // 13_study_coach.sql 이후 저장 (열이 없으면 보내지 않음)
  confidence?: 'sure' | 'unsure' | 'guess' | null
  error_cause?: 'concept' | 'confusion' | 'careless' | 'time' | 'guess_correct' | 'unsure_correct' | null
  time_limit_ms?: number | null
}
export interface KhUnitProgress {
  unit_key: string
  stage: number // 0 시작 전 · 1 이야기 · 2 키워드 · 3 관계·타임라인 · 4 확인 문제 완료
  started_at: string | null
  completed_at: string | null
}
export interface KhSettings {
  exam_date: string | null
  exam_round: string | null
  target_grade: string
  target_score: number
  daily_minutes: number // 평일
  weekend_minutes?: number | null // 주말 (15_kh_upgrade.sql 이후 저장 — 없으면 이 기기에만)
}

// ───────── 오늘의 학습 계획 항목 ─────────
/** 오늘 학습의 네 갈래: 이전 학습 복습 · 새 개념 이해 · 기초 반복 · 혼합과 실전 */
export type PlanPart = 'review' | 'learn' | 'basic' | 'mixed'
/** 암기카드 한 장 — must: 암기 줄에서 가린 말 떠올리기(번호) · term: 용어의 뜻 떠올리기(용어) */
export type CardRef = [concept_key: string, kind: 'must' | 'term', id: string]
export type PlanItem =
  | { kind: 'learn'; concept_key: string; unit_key: string; minutes: number; base?: number; part?: PlanPart; open?: boolean; again?: boolean } // 개념 하나를 이야기로 (open: 단원의 첫 개념이라 단원 흐름을 먼저 보여 줌 / again: 이미 풀어 봤지만 확실하지 않아 설명부터 다시)
  | { kind: 'drill'; role: 'first' | 'mix' | 'recheck'; mode: KhMode; title: string; concepts: string[]; n: number; minutes: number; unit_key?: string; part?: PlanPart } // 답을 보며 다음 문제를 고르는 기초 문제 (recheck: 학습 끝에 오늘 헷갈린 것만 다시 확인)
  | { kind: 'cards'; title: string; cards: CardRef[]; minutes: number; part?: PlanPart }
  | { kind: 'compare'; a: string; b: string; fa?: string | null; fb?: string | null; concept_key: string; minutes: number; base?: number; part?: PlanPart } // 헷갈린 둘을 나란히 비교
  | { kind: 'past'; title: string; minutes: number; part?: PlanPart } // 공식 기출 시험지 한 회
  | { kind: 'quiz'; mode: KhMode; title: string; questions: string[]; minutes: number; unit_key?: string; part?: PlanPart }
  | { kind: 'summary'; unit_keys: string[]; minutes: number; base?: number; part?: PlanPart } // 시험 직전 핵심 요약 몰아 보기
  | { kind: 'mock'; round_key: string; title: string; minutes: number; part?: PlanPart } // 실전 모의고사 (등록된 회차)
  // 아래 넷은 예전 방식으로 시작한 학습을 이어서 볼 때만 쓰임 (새 계획에는 넣지 않음)
  | { kind: 'story' | 'keywords' | 'relations'; unit_key: string; minutes: number; base?: number }
  | { kind: 'preview'; unit_key: string; minutes: number; base?: number; cards: string[]; recall?: [unit_key: string, term: string][] }
  | { kind: 'concepts'; unit_key: string; concept_keys: string[]; minutes: number; base?: number }

/** 답을 고르지 않고 정답을 본 까닭: 시간이 다 됨 · ‘모르겠어요’를 누름 */
export type OutKind = 'time' | 'unknown'
export interface QResult {
  correct: boolean
  hint: boolean
  chosen: string | null // null = 답을 고르지 않고 정답을 봄
  out?: OutKind
  confidence?: 'sure' | 'unsure' | 'guess' | null
  cause?: KhAttempt['error_cause']
  first?: boolean // 처음 보는 문제였는지
  id?: string // 풀이 기록(kh_attempts) id — 원인을 나중에 고칠 때
}
/** 자동 암기 모드 설정. 기기에 적어 두고, 학습 기록(kh_sessions.state)에도 함께 남겨 다른 기기에서 이어 씀 */
export interface AutoCfg {
  on: boolean
  sec: { 1: number; 2: number; 3: number } // 단계별 생각할 시간(초)
  ok: number // 확신하고 맞힌 뒤 넘어가기까지(초)
  miss: number // 틀리거나 찍거나 헷갈린 뒤 넘어가기까지(초, 최소)
  fit: boolean // 긴 문제와 긴 설명은 읽을 시간만큼 더
  at: string // 마지막으로 바꾼 때 (기기마다 다르면 새것이 이김)
}
export interface SessionState {
  idx: number // 진행 중인 계획 항목
  qidx: number // 문제 묶음 안 위치
  results: Record<string, QResult> // `${항목번호}:${문제키}`
  extra: Record<number, string[]> // 보완 문제(같은 개념의 새 변형) — 항목별 목록
  order?: Record<number, string[]> // 보완 문제를 끼워 넣은 실제 출제 순서 (없으면 questions + extra)
  sec?: Record<number, number> // 항목별 실제 걸린 시간(초) — 다음 계획의 예상 시간 보정용, 화면에는 표시하지 않음
  cards?: Record<string, boolean> // 암기카드 `${개념}|${종류}|${번호}` 또는 옛 예습 카드 `${단원}|${용어}` → 떠올렸는지 (스스로 매긴 결과라 숙달 판정에는 넣지 않음)
  auto?: AutoCfg
}
export interface KhSession {
  id: string
  study_date: string
  minutes: number
  plan: PlanItem[]
  state: SessionState
  status: 'in_progress' | 'done'
  seconds: number
  started_at: string
  finished_at: string | null
  updated_at?: string
}

// ───────── 심화 실전 모의고사 (15_kh_upgrade.sql · 학습용 문제와 분리) ─────────
export type MockKind = 'original' | 'past' // original: 새로 만든 회차 · past: 공식 기출 시험지를 직접 풀고 답만 입력
export interface KhMockRound {
  round_key: string
  title: string
  kind: MockKind
  duration_min: number
  total_questions: number
  total_points: number
  note: string | null
  source: string
  active: boolean
  created_at?: string
}
export interface KhMockQuestion {
  round_key: string
  question_no: number
  points: number
  step: number | null
  unit_key: string | null
  concept_key: string | null
  category: string | null
  topic: string | null
  qtype: string | null
  stem: string | null
  source_text: string | null
  image_url: string | null
  image_alt: string | null
  image_credit: string | null
  image_license: string | null
  image_source_url: string | null
  choices: string[]
  answer: number // 1~5
  explanation: string | null
  choice_notes: string[]
  source_ref: string | null
  answer_only: boolean
}
/** 목록에서 보여 줄 때 쓰는 가벼운 정보 (문제·정답은 응시할 때만 불러옴) */
export interface KhMockStat {
  round_key: string
  n: number
  points: number
  answerOnly: boolean
}
export interface KhMockItem {
  no: number
  points: number
  step: number | null
  unit_key: string | null
  concept_key: string | null
  category: string | null
  answer: number
  selected: number | null
  correct: boolean
  guessed: boolean
  ms: number | null
}
export interface KhMockResult {
  correct: number
  total: number
  score: number | null // 배점을 모르면 null (맞힌 개수만)
  max: number
  grade: string | null
  items: KhMockItem[]
}
export interface KhMockAttempt {
  id: string
  round_key: string
  round_title: string
  kind: MockKind
  status: 'in_progress' | 'submitted'
  started_at: string
  duration_sec: number
  submitted_at: string | null
  auto_submitted: boolean
  used_seconds: number | null
  answers: Record<string, number>
  guessed: number[]
  flagged: number[]
  times: Record<string, number> // 문항별 걸린 시간(ms)
  current_no: number | null
  correct: number | null
  total: number | null
  score: number | null
  result: KhMockResult | null
  study_date: string
  session_id: string | null
  updated_at?: string
}
