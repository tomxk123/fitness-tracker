// AI 개발 공부 탭 — Supabase ai_* 테이블과 1:1로 맞춘 타입

export type Level = 1 | 2 | 3 | 4 | 5
export type QKind = 'choice' | 'short' | 'code'
export type QPurpose = 'check' | 'review' | 'practice'
export type AttemptMode = 'lesson' | 'review' | 'practice' | 'retry'
export type Activity = 'lesson' | 'review' | 'practice' | 'project'

export interface LineNote {
  code: string
  note: string
}
export interface RefDoc {
  title: string
  url: string
  checked_on?: string
}

export interface AiLesson {
  lesson_key: string
  step: number
  seq: number
  title: string
  goal: string
  concept_key: string
  est_minutes: number
  explanation: string
  analogy: string
  example_code: string
  example_output: string | null
  line_notes: LineNote[]
  summary: string[]
  ref_docs: RefDoc[]
  source: string
  batch?: string | null
  /** ai_lessons.is_optional — 선택 단원 (다음 단계 진입·필수 진도율에서 제외) */
  is_optional?: boolean
}

export interface AiQuestion {
  question_key: string
  lesson_key: string
  concept_key: string
  step: number
  level: Level
  kind: QKind
  purpose: QPurpose
  prompt: string
  code: string | null
  choices: string[] | null
  answer: string
  accept: string[]
  tests: string | null
  starter: string | null
  hint: string | null
  explanation: string
  source: string
  batch?: string | null
}

export interface AiProgress {
  id?: string
  key: string // 'concept:py_vars' | 'lesson:s1_l1'
  kind: 'concept' | 'lesson'
  step: number
  level: number
  mastery: number
  attempts: number
  correct: number
  hint_count: number
  streak: number
  wrong_streak: number
  weak: boolean
  status: 'new' | 'learning' | 'completed' | 'mastered'
  lesson_stage: number
  completed_at: string | null
  last_studied_at: string | null
  updated_at?: string
}

export interface AiAttempt {
  id?: string
  question_key: string
  lesson_key: string | null
  concept_key: string
  step: number | null
  level: number | null
  kind: QKind | null
  mode: AttemptMode
  answer: string | null
  correct: boolean
  self_graded: boolean
  used_hint: boolean
  time_ms: number | null
  study_date: string
  answered_at?: string
}

export interface AiReview {
  id?: string
  item_key: string // 'concept:py_vars'
  concept_key: string
  lesson_key: string | null
  stage: number // 1:+1일 2:+3일 3:+7일 4:+14일
  due_on: string
  status: 'pending' | 'done'
  last_result: boolean | null
  reason: string | null
  updated_at?: string
}

export interface MilestoneState {
  done: boolean
  done_at?: string
  note?: string
}

export interface AiProjectRow {
  id?: string
  project_key: string
  status: 'not_started' | 'in_progress' | 'completed'
  milestones: Record<string, MilestoneState>
  repo_url: string | null
  demo_url: string | null
  notes: string | null
  started_at?: string
  completed_at: string | null
  updated_at?: string
}

export interface AiLog {
  id?: string
  study_date: string
  activity: Activity
  ref_key: string | null
  seconds: number
  started_at: string | null
  ended_at: string | null
}
