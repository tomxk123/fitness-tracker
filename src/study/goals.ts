// 시험 목표 (supabase/07_study_goals.sql · study_goals / study_plan_days)

export type ExamType = 'gtelp' | 'police' | 'korean_history' | 'other'
export type PrepStatus = 'not_started' | 'preparing' | 'final' | 'taken' | 'cancelled'

export interface StudyGoal {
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
  result_passed: boolean | null
  result_note: string | null
  notes: string | null
  created_at?: string
  updated_at?: string
}

export const EXAM_TYPE_LABEL: Record<ExamType, string> = { gtelp: 'G-TELP', police: '경찰공무원 필기', korean_history: '한국사', other: '기타' }
export const PREP_LABEL: Record<PrepStatus, string> = { not_started: '준비 전', preparing: '준비 중', final: '마무리 단계', taken: '응시 완료', cancelled: '취소' }
export const PRIORITY_LABEL: Record<number, string> = { 1: '낮음', 2: '조금 낮음', 3: '보통', 4: '높음', 5: '최우선' }

export const isOpenGoal = (g: StudyGoal, today: string) => g.prep_status !== 'taken' && g.prep_status !== 'cancelled' && g.exam_date >= today

/** 완료되지 않은 미래 시험 중 가장 가까운 시험 (같은 날이면 중요도 높은 시험) */
export function activeGoal(goals: StudyGoal[], today: string): StudyGoal | null {
  return [...goals].filter((g) => isOpenGoal(g, today)).sort((a, b) => a.exam_date.localeCompare(b.exam_date) || b.priority - a.priority)[0] ?? null
}

export type PlanItemKind = 'review' | 'wrong' | 'learn' | 'weak' | 'mock' | 'mixed' | 'reading' | 'ai' | 'exam' | 'warmup'

export interface PlanItem {
  kind: PlanItemKind
  title: string
  minutes: number
  skills?: string[]
  cards?: string[]
  qids?: string[]
  batch?: string | null
  count?: number // 목표 문제 수
  note?: string
}

export interface PlanDayRow {
  id?: string
  goal_id: string
  plan_date: string
  phase: Phase
  planned_minutes: number
  ai_minutes: number
  items: PlanItem[]
  basis: Record<string, unknown>
  updated_at?: string
}

export type Phase = 'foundation' | 'focus' | 'final' | 'eve' | 'exam'
export const PHASE_LABEL: Record<Phase, string> = { foundation: '기초 다지기', focus: '취약 유형 집중', final: '실전 마무리', eve: '시험 전날', exam: '시험일' }
