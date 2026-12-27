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
export type PlanItem =
  | { kind: 'story' | 'keywords' | 'relations'; unit_key: string; minutes: number; base?: number }
  | { kind: 'quiz'; mode: KhMode; title: string; questions: string[]; minutes: number; unit_key?: string }
  | { kind: 'preview'; unit_key: string; minutes: number; base?: number; cards: string[]; recall?: [unit_key: string, term: string][] } // 자료가 없는 단원: 내장 요약으로 예습
  | { kind: 'concepts'; unit_key: string; concept_keys: string[]; minutes: number; base?: number } // 이미 마친 단원에 새로 추가된 개념
  | { kind: 'summary'; unit_keys: string[]; minutes: number; base?: number } // 시험 직전 핵심 요약 몰아 보기
  | { kind: 'mock'; round_key: string; title: string; minutes: number } // 실전 모의고사 (등록된 회차)

export interface QResult {
  correct: boolean
  hint: boolean
  chosen: string
  confidence?: 'sure' | 'unsure' | 'guess' | null
  cause?: KhAttempt['error_cause']
  first?: boolean // 처음 보는 문제였는지
  id?: string // 풀이 기록(kh_attempts) id — 원인을 나중에 고칠 때
}
export interface SessionState {
  idx: number // 진행 중인 계획 항목
  qidx: number // 문제 묶음 안 위치
  results: Record<string, QResult> // `${항목번호}:${문제키}`
  extra: Record<number, string[]> // 보완 문제(같은 개념의 새 변형) — 항목별 목록
  order?: Record<number, string[]> // 보완 문제를 끼워 넣은 실제 출제 순서 (없으면 questions + extra)
  sec?: Record<number, number> // 항목별 실제 걸린 시간(초) — 다음 계획의 예상 시간 보정용, 화면에는 표시하지 않음
  cards?: Record<string, boolean> // 예습 확인 `${단원}|${용어}` → 맞혔는지 (숙달도에는 반영하지 않음)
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
