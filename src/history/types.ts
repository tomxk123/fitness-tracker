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
  daily_minutes: number
}

// 오늘의 학습 계획 항목
export type PlanItem =
  | { kind: 'story' | 'keywords' | 'relations'; unit_key: string; minutes: number }
  | { kind: 'quiz'; mode: KhMode; title: string; questions: string[]; minutes: number; unit_key?: string }

export interface QResult {
  correct: boolean
  hint: boolean
  chosen: string
}
export interface SessionState {
  idx: number // 진행 중인 계획 항목
  qidx: number // 문제 묶음 안 위치
  results: Record<string, QResult> // `${항목번호}:${문제키}`
  extra: Record<number, string[]> // 틀린 개념의 다른 변형 문제(재도전) — 항목별로 뒤에 붙음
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
}
