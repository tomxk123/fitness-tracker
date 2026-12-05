// 실제 Supabase 스키마(2026-12-05 확인) 기준 타입
// numeric 컬럼은 PostgREST 에서 number 로 내려옵니다.

export type SessionKind = 'strength' | 'running' | 'swimming' | 'walking' | 'rest'
export type SessionStatus = 'completed' | 'planned' | 'skipped'

export interface WorkoutSession {
  id: string
  user_id: string | null
  workout_date: string // date
  kind: SessionKind
  title: string
  status: SessionStatus
  notes: string | null
  created_at: string
}

export interface StrengthLog {
  id: string
  session_id: string
  exercise: string
  weight_kg: number | null
  reps: number | null
  sets: number | null
  duration_seconds: number | null
  rest_seconds: number | null
  rir: number | null
  notes: string | null
}

export type RunType = 'easy' | 'tempo' | 'interval' | 'long' | 'race'

export interface RunningLog {
  session_id: string
  distance_km: number | null
  duration_seconds: number | null
  pace_seconds_per_km: number | null
  avg_hr: number | null
  max_hr: number | null
  cadence: number | null
  vo2max: number | null
  elevation_m: number | null
  notes: string | null
  run_type?: RunType | null // 01_additive_schema.sql 적용 시
}

export interface TrainingPlan {
  id: string
  user_id: string | null
  workout_date: string
  title: string
  details: string | null
  status: 'planned' | 'completed' | 'skipped'
  kind?: SessionKind | null // 01_additive_schema.sql 적용 시
}

export interface BodyMetric {
  id: string
  user_id: string | null
  measured_date: string
  weight_kg: number | null
  skeletal_muscle_kg: number | null
  body_fat_pct: number | null
  notes: string | null
}

export interface RaceRecord {
  id: string
  user_id: string | null
  race_date: string
  name: string
  distance_km: number
  official_seconds: number
  notes: string | null
}

export type GoalCategory = 'race' | 'weight' | 'strength' | 'running' | 'health' | 'other'

export interface TrainingGoal {
  id: string
  user_id: string | null
  title: string
  details: string | null
  target_date: string | null
  active: boolean
  category?: GoalCategory | null // 01_additive_schema.sql 적용 시
}

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'legs' | 'core' | 'other'
export type LoadBasis = 'per_hand' | 'total' | 'single_dumbbell' | 'machine' | 'bodyweight'

export interface ExerciseCatalog {
  id: string
  user_id: string
  exercise: string
  muscle_group: MuscleGroup | null
  load_basis: LoadBasis | null
  rep_min: number | null
  rep_max: number | null
  target_rir: number | null
  increment_kg: number | null
  notes: string | null
}

export interface UserSettings {
  user_id: string
  target_weight_kg: number | null
  weekly_strength: number
  weekly_running: number
  weekly_rest: number
  block_start_date: string | null
  block_weeks: number
}

/** 01_additive_schema.sql 적용 여부 (런타임 감지) */
export interface Capabilities {
  exerciseCatalog: boolean
  userSettings: boolean
  runType: boolean
  planKind: boolean
  goalCategory: boolean
}

export const KIND_LABEL: Record<SessionKind, string> = {
  strength: '근력',
  running: '러닝',
  swimming: '수영',
  walking: '걷기',
  rest: '휴식',
}

export const RUN_TYPE_LABEL: Record<RunType, string> = {
  easy: 'E런',
  tempo: 'T런',
  interval: '인터벌',
  long: '롱런',
  race: '레이스',
}

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  chest: '가슴',
  back: '등',
  shoulders: '어깨',
  biceps: '이두',
  triceps: '삼두',
  legs: '하체',
  core: '코어',
  other: '기타',
}

export const LOAD_BASIS_LABEL: Record<LoadBasis, string> = {
  per_hand: '덤벨 한 손 기준',
  total: '바벨/총중량',
  single_dumbbell: '덤벨 1개',
  machine: '머신/케이블 설정값',
  bodyweight: '맨몸',
}

export const GOAL_CATEGORY_LABEL: Record<GoalCategory, string> = {
  race: '대회',
  weight: '체중',
  strength: '근력',
  running: '러닝',
  health: '건강',
  other: '기타',
}
