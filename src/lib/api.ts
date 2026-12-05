import { supabase } from './supabase'
import type {
  BodyMetric,
  Capabilities,
  ExerciseCatalog,
  RaceRecord,
  RunningLog,
  SessionKind,
  SessionStatus,
  StrengthLog,
  TrainingGoal,
  TrainingPlan,
  UserSettings,
} from './types'

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const m = res.error.message
    if (res.error.code === '23505') throw new Error('같은 날짜·종류·제목(또는 같은 세션의 같은 종목) 기록이 이미 있습니다.')
    if (res.error.code === '23514') throw new Error('입력값이 허용 범위를 벗어났습니다(0 이하 값 등). ' + m)
    if (res.error.code === '42501') throw new Error('권한이 없습니다(RLS). 본인 소유 기록인지 확인하세요.')
    throw new Error(m)
  }
  return res.data
}

/* 세션 ---------------------------------------------------------------- */

export interface SessionInput {
  workout_date: string
  kind: SessionKind
  title: string
  status: SessionStatus
  notes: string | null
}

export async function upsertSession(input: SessionInput, id?: string): Promise<string> {
  if (id) {
    check(await supabase.from('workout_sessions').update(input).eq('id', id).select('id'))
    return id
  }
  const row = check(await supabase.from('workout_sessions').insert(input).select('id').single())
  return (row as { id: string }).id
}

export async function deleteSession(id: string) {
  // strength_logs / running_logs 는 ON DELETE CASCADE
  check(await supabase.from('workout_sessions').delete().eq('id', id))
}

/* 근력 ---------------------------------------------------------------- */

export type StrengthLogInput = Omit<StrengthLog, 'id' | 'session_id'> & { id?: string }

export async function saveStrengthSession(session: SessionInput, logs: StrengthLogInput[], sessionId?: string) {
  const sid = await upsertSession({ ...session, kind: 'strength' }, sessionId)
  if (sessionId) {
    const keep = logs.filter((l) => l.id).map((l) => l.id as string)
    let del = supabase.from('strength_logs').delete().eq('session_id', sid)
    if (keep.length) del = del.not('id', 'in', `(${keep.join(',')})`)
    check(await del)
  }
  for (const l of logs) {
    const { id, ...rest } = l
    if (id) check(await supabase.from('strength_logs').update({ ...rest }).eq('id', id))
    else check(await supabase.from('strength_logs').insert({ ...rest, session_id: sid }))
  }
  return sid
}

/* 러닝 ---------------------------------------------------------------- */

export type RunningInput = Omit<RunningLog, 'session_id'>

export async function saveRun(session: SessionInput, log: RunningInput, caps: Capabilities, sessionId?: string) {
  const sid = await upsertSession({ ...session, kind: 'running' }, sessionId)
  const payload: Partial<RunningLog> = { ...log, session_id: sid }
  if (!caps.runType) delete payload.run_type
  check(await supabase.from('running_logs').upsert(payload, { onConflict: 'session_id' }))
  return sid
}

/* 일반 테이블 --------------------------------------------------------- */

type TableRow = {
  body_metrics: BodyMetric
  race_records: RaceRecord
  training_plans: TrainingPlan
  training_goals: TrainingGoal
  exercise_catalog: ExerciseCatalog
}

export async function saveRow<T extends keyof TableRow>(
  table: T,
  row: Partial<TableRow[T]>,
  id?: string,
): Promise<void> {
  const clean = Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'id' && k !== 'user_id'))
  if (id) check(await supabase.from(table).update(clean).eq('id', id))
  else check(await supabase.from(table).insert(clean))
}

export async function deleteRow(table: keyof TableRow, id: string) {
  check(await supabase.from(table).delete().eq('id', id))
}

export async function saveSettings(userId: string, s: Omit<UserSettings, 'user_id'>) {
  check(
    await supabase
      .from('user_settings')
      .upsert({ ...s, user_id: userId, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }),
  )
}

export async function upsertCatalog(row: Omit<ExerciseCatalog, 'id' | 'user_id'>, userId: string) {
  check(await supabase.from('exercise_catalog').upsert({ ...row, user_id: userId }, { onConflict: 'user_id,exercise' }))
}

export function stripMissing<T extends object>(row: T, caps: Capabilities, keys: { key: keyof T; cap: keyof Capabilities }[]): T {
  const out = { ...row }
  for (const { key, cap } of keys) if (!caps[cap]) delete out[key]
  return out
}
