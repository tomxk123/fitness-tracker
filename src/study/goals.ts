// 시험 목표 · 계획 (supabase/07_study_plan.sql)

export type ExamType = 'gtelp' | 'police' | 'korean_history' | 'other'
export type PrepStatus = 'not_started' | 'preparing' | 'final' | 'taken' | 'cancelled'

export interface StudyExam {
  id: string
  exam_name: string
  exam_type: ExamType
  exam_date: string
  target_score: number | null
  stretch_score: number | null
  max_score: number
  daily_min_minutes: number
  daily_max_minutes: number
  ai_daily_minutes: number
  priority: number
  prep_status: PrepStatus
  result_score: number | null
  result_sections: Record<string, number>
  result_passed: boolean | null
  result_note: string | null
  notes: string | null
  created_at?: string
  updated_at?: string
}

export interface PhaseDef {
  key: string
  title: string
  from: string
  to: string
  focus_skills?: string[]
  mixed_review?: boolean
  diagnose?: boolean
  grammar_set?: boolean
  full_mock?: boolean
  targets?: Record<string, number>
}

/** 하루 공부 시간 배분 (study_plan_settings.strategy 안에 저장 — 새 열 없음) */
export interface Allocator {
  job_until?: string | null // 이 날까지 직장 병행, 다음 날부터 전업
  full_weekday?: number | null // 전업 평일 공부 시간(분)
  full_weekend?: number | null // 전업 주말 공부 시간(분)
  workout_factor?: number | null // 운동(계획·완료)이 있는 날 공부 시간 비율 0.5~1
}
export interface PlanSettings {
  id?: string
  exam_id: string
  auto_recalc: boolean
  weekday_minutes: number
  weekend_minutes: number
  rest_weekdays: number[]
  strategy: { version?: number; phases?: PhaseDef[]; allocator?: Allocator }
  last_recalc_at: string | null
  last_recalc_on: string | null
  last_recalc_reason: string | null
}

export type DayStatus = 'planned' | 'done' | 'partial' | 'missed'

export interface DailyPlan {
  id: string
  exam_id: string
  plan_date: string
  phase: string
  goal_text: string | null
  planned_minutes: number
  ai_minutes: number
  status: DayStatus
  locked: boolean
  actual_seconds: number | null
  actual_attempts: number | null
  actual_correct: number | null
  basis: Record<string, unknown>
  generated_at?: string
  updated_at?: string
}

export type TaskKind =
  | 'review'
  | 'focus'
  | 'learn'
  | 'mixed_review'
  | 'wrong'
  | 'grammar_set'
  | 'mock'
  | 'listening'
  | 'reading'
  | 'full_mock'
  | 'formula'
  | 'ai'
  | 'exam'
  | 'custom'
export type Area = 'grammar' | 'listening' | 'reading' | 'all' | 'ai' | 'other'

export interface PlanTask {
  id: string
  plan_id: string
  exam_id: string
  plan_date: string
  seq: number
  kind: TaskKind
  area: Area
  title: string
  skills: string[]
  planned_minutes: number
  planned_count: number | null
  target_correct: number | null
  status: 'todo' | 'done' | 'skipped'
  done_at: string | null
  done_source: 'auto' | 'manual' | null
  result: { correct?: number; total?: number; seconds?: number; session_id?: string; attempt_id?: string; shortage?: number; planned?: number; score?: number; sections?: Record<string, { correct: number; total: number }> } | null
  source: 'auto' | 'manual'
  locked: boolean
  note: string | null
  updated_at?: string
}

/** 계획기가 만드는 항목 (DB 저장 전) */
export type TaskDraft = Pick<PlanTask, 'kind' | 'area' | 'title' | 'skills' | 'planned_minutes' | 'planned_count' | 'target_correct' | 'note'>

export const EXAM_TYPE_LABEL: Record<ExamType, string> = { gtelp: 'G-TELP', police: '경찰공무원 필기', korean_history: '한국사', other: '기타' }
export const PREP_LABEL: Record<PrepStatus, string> = { not_started: '준비 전', preparing: '준비 중', final: '마무리 단계', taken: '응시 완료', cancelled: '취소' }
export const PRIORITY_LABEL: Record<number, string> = { 1: '낮음', 2: '조금 낮음', 3: '보통', 4: '높음', 5: '최우선' }
export const PHASE_LABEL: Record<string, string> = { foundation: '기초 보완 · 진단', practice: '실전 연습', mock: '전 영역 모의고사', eve: '시험 전날', exam: '시험일', general: '학습' }
export const KIND_LABEL: Record<TaskKind, string> = {
  review: '간격 복습',
  focus: '유형 집중',
  learn: '새 유형',
  mixed_review: '9개 유형 혼합 복습',
  wrong: '반복 오답',
  grammar_set: '문법 26문제 실전',
  mock: '문법 모의고사',
  listening: '청취',
  reading: '독해',
  full_mock: '전 영역 모의고사',
  formula: '핵심 공식',
  ai: 'AI 공부',
  exam: '시험',
  custom: '직접 추가',
}
export const AREA_LABEL: Record<Area, string> = { grammar: '문법', listening: '청취', reading: '독해', all: '전 영역', ai: 'AI', other: '기타' }

export const isOpenExam = (g: StudyExam, today: string) => g.prep_status !== 'taken' && g.prep_status !== 'cancelled' && g.exam_date >= today

/** 완료되지 않은 미래의 지텔프 시험 중 가장 가까운 시험 (같은 날이면 중요도 높은 시험) — 다른 과목은 각자의 계획기를 씀 */
export function activeExam(exams: StudyExam[], today: string): StudyExam | null {
  return [...exams].filter((g) => g.exam_type === 'gtelp' && isOpenExam(g, today)).sort((a, b) => a.exam_date.localeCompare(b.exam_date) || b.priority - a.priority)[0] ?? null
}
