// study_* 테이블 행 타입 (supabase/03_study_schema.sql)

import type { Confidence, ErrorCause } from '../learn/core'

export type StudyMode = 'daily' | 'm3' | 'm5' | 'm10' | 'm30' | 'm60' | 'retry' | 'gpt'
export type AttemptMode = 'learn' | 'review' | 'weak' | 'practice' | 'mock' | 'card'
export type ProgressStatus = 'new' | 'learning' | 'reviewing' | 'mastered'

export interface StudyProfile {
  user_id: string
  exam_name: string
  exam_date: string | null
  gtelp_target_score: number
  gtelp_exam_date: string | null
  daily_goal_minutes: number
}

export interface StudyProgress {
  id?: string
  key: string
  kind: 'skill' | 'card'
  subject: string
  level: number
  mastery: number
  basic_attempts: number
  basic_correct: number
  exam_attempts: number
  exam_correct: number
  hint_count: number
  streak: number
  wrong_streak: number
  review_stage: number
  next_review_on: string | null
  retention_checks: number
  retention_correct: number
  weak: boolean
  status: ProgressStatus
  introduced_at: string | null
  last_seen_at: string | null
}

export interface StudySessionRow {
  id: string
  study_date: string
  mode: StudyMode
  planned_minutes: number | null
  active_seconds: number
  status: 'active' | 'completed' | 'abandoned'
  state: SessionState | MockState | Record<string, never>
  answered: number
  correct: number
  started_at: string
  last_active_at: string
  ended_at: string | null
}

export interface StudyAttempt {
  id?: string
  session_id: string | null
  study_date: string
  answered_at?: string
  subject: string
  skill_key: string
  question_id: string
  card_key: string | null
  mode: AttemptMode
  level: number | null
  choice_count: number | null
  selected: string | null
  correct: boolean
  used_hint: boolean
  time_ms: number | null
  // 13_study_coach.sql 이후 저장 (그 전에는 이 기기에만 보관했다가 열이 생기면 올림)
  confidence?: Confidence | null
  error_cause?: ErrorCause | null
  time_limit_ms?: number | null
}

export interface StudyRecord {
  id: string
  recorded_on: string
  subject: string
  category: string
  label: string | null
  attempts: number | null
  correct: number | null
  score: number | null
  notes: string | null
}

/* 세션 진행 상태 (study_sessions.state 에 저장 → 이어하기) */

// mixed: 유형을 숨기고 여러 유형을 섞은 연습 (보완 학습 있음) · practice: 실전처럼 푸는 혼합 세트 (보완 학습·힌트 없음)
export type BlockKind = 'cards' | 'review' | 'learn' | 'weak' | 'practice' | 'mock' | 'fresh' | 'mixed'

export interface Block {
  kind: BlockKind
  skills: string[]
  cards: string[]
  qids?: string[] // fresh: ChatGPT 문제 id
  concept?: boolean // learn: 개념 설명을 먼저 보여 줌
  timeLimitMs?: number // practice: 문제당 제한 시간 (실전 타임어택 · Lv.5)
  remaining: number
  total: number
}

export type Step =
  | { t: 'concept'; skill: string }
  | { t: 'recap'; skill: string }
  | { t: 'compare'; skill: string; other: string | null }
  | { t: 'q'; skill: string; qid: string; mode: AttemptMode; order: string[]; hintAllowed: boolean; hideType?: boolean; exam?: boolean; why?: string; timeLimitMs?: number }
  | { t: 'card'; card: string; order: string[] }

export interface SessionState {
  v: 1
  blocks: Block[]
  current: Step | null
  answeredStep: { selected: string; correct: boolean; usedHint: boolean; confidence?: Confidence | null; cause?: ErrorCause | null; autoCause?: ErrorCause | null; confusedWith?: string | null; attemptId?: string } | null
  totalSteps: number
  doneSteps: number
  shown: string[]
  conceptShown: string[]
  retries: { skill: string; level: number; card?: string; mode: AttemptMode; after?: number; why?: string; hideType?: boolean }[]
  compareQueue?: { skill: string; other: string | null }[]
  recapped?: string[] // 이번 세션에서 쉬운 재설명을 이미 본 개념
  retryCount: Record<string, number>
  recapQueue: string[]
  reviewed: string[]
  log: { id: string; skill: string; correct: boolean; mode: AttemptMode }[]
  before: Record<string, { level: number; score: number }>
  finished: boolean
  title?: string // 화면에 보일 세션 이름 (유형 선택 학습 등)
  focusSkill?: string
  planTaskId?: string // 오늘의 학습(계획 항목)에서 시작한 세션
}

/* 실전 모의고사 세션 상태 (study_sessions.state, v = 'mock') */
export interface MockResult {
  correct: number
  total: number
  answered: number
  score: number // 문법 환산 점수 = 정답 수 ÷ 문항 수 × 100
  bySkill: Record<string, { correct: number; total: number }>
  usedSeconds: number
}

export interface MockState {
  v: 'mock'
  batch: string
  qids: string[]
  orders: Record<string, string[]>
  answers: Record<string, string>
  flagged: string[]
  current: number
  startedAt: string
  durationSec: number
  submittedAt: string | null
  result: MockResult | null
  planTaskId?: string // 오늘의 학습에서 시작한 모의고사
}

export const isMockState = (s: unknown): s is MockState => !!s && typeof s === 'object' && (s as MockState).v === 'mock'
