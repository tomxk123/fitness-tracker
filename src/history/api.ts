// 한국사 데이터 읽기·쓰기 (kh_* 테이블). 새 열·테이블(15·16 SQL)이 아직 없으면 그 부분만 빼고 동작
import { supabase } from '../lib/supabase'
import { dbCheck } from '../lib/outbox'
import type { ErrorCause } from '../learn/core'
import type { KhAttempt, KhMockAttempt, KhMockQuestion, KhMockRound, KhProgress, KhSession, KhSettings, KhUnitProgress } from './types'

/**
 * DB에 있는 열·테이블 (불러올 때 확인).
 * 마지막으로 확인한 값을 기기에 적어 둠: 앱을 다시 켜자마자 밀린 답안을 보낼 때도 확신도·원인이 빠지지 않게
 */
const CAPS_KEY = 'kh-db-caps'
const NO_CAPS = { coachCols: false, weekend: false, mock: false, coachTable: false, stock: false }
export const caps = { ...NO_CAPS }
try {
  const v = JSON.parse(localStorage.getItem(CAPS_KEY) ?? 'null')
  if (v) for (const k of Object.keys(NO_CAPS) as (keyof typeof NO_CAPS)[]) caps[k] = v[k] === true
} catch {
  /* 무시 */
}
export function setCaps(next: typeof NO_CAPS) {
  Object.assign(caps, next)
  try {
    localStorage.setItem(CAPS_KEY, JSON.stringify(next))
  } catch {
    /* 무시 */
  }
}

export type Op =
  | { t: 'attempt'; row: KhAttempt }
  | { t: 'cause'; id: string; cause: ErrorCause }
  | { t: 'progress'; row: KhProgress }
  | { t: 'unit'; row: KhUnitProgress }
  | { t: 'session_new'; row: KhSession }
  | { t: 'session'; id: string; patch: Partial<KhSession> }
  | { t: 'settings'; row: KhSettings }
  | { t: 'mock_new'; row: KhMockAttempt }
  | { t: 'mock'; id: string; patch: Partial<KhMockAttempt> }
  | { t: 'mock_key'; round: KhMockRound; questions: KhMockQuestion[] }

export const WEEKEND_LOCAL = 'kh-weekend-minutes'

function attemptRow(r: KhAttempt) {
  if (caps.coachCols) return r
  const { confidence: _c, error_cause: _e, time_limit_ms: _t, ...rest } = r
  return rest
}
function settingsRow(r: KhSettings) {
  const { weekend_minutes, ...rest } = r
  if (caps.weekend) return { ...rest, weekend_minutes }
  try {
    if (weekend_minutes != null) localStorage.setItem(WEEKEND_LOCAL, String(weekend_minutes))
  } catch {
    /* 무시 */
  }
  return rest
}

export async function runOp(op: Op): Promise<void> {
  switch (op.t) {
    case 'attempt':
      dbCheck(await supabase.from('kh_attempts').upsert(attemptRow(op.row), { onConflict: 'id', ignoreDuplicates: true }))
      return
    case 'cause':
      if (caps.coachCols) dbCheck(await supabase.from('kh_attempts').update({ error_cause: op.cause }).eq('id', op.id))
      return
    case 'progress':
      dbCheck(await supabase.from('kh_progress').upsert({ ...op.row, mastery: Math.min(1, Math.max(0, op.row.mastery)) }, { onConflict: 'user_id,concept_key' }))
      return
    case 'unit':
      dbCheck(await supabase.from('kh_unit_progress').upsert(op.row, { onConflict: 'user_id,unit_key' }))
      return
    case 'session_new': {
      const { updated_at: _u, ...row } = op.row
      dbCheck(await supabase.from('kh_sessions').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
      return
    }
    case 'session': {
      const { updated_at: _u, ...patch } = op.patch
      dbCheck(await supabase.from('kh_sessions').update(patch).eq('id', op.id))
      return
    }
    case 'settings':
      dbCheck(await supabase.from('kh_settings').upsert(settingsRow(op.row), { onConflict: 'user_id' }))
      return
    case 'mock_new': {
      const { updated_at: _u, ...row } = op.row
      dbCheck(await supabase.from('kh_mock_attempts').upsert(row, { onConflict: 'id', ignoreDuplicates: true }))
      return
    }
    case 'mock': {
      const { updated_at: _u, ...patch } = op.patch
      dbCheck(await supabase.from('kh_mock_attempts').update(patch).eq('id', op.id))
      return
    }
    case 'mock_key': {
      const { created_at: _c, ...round } = op.round
      dbCheck(await supabase.from('kh_mock_rounds').upsert(round, { onConflict: 'user_id,round_key' }))
      dbCheck(await supabase.from('kh_mock_questions').upsert(op.questions, { onConflict: 'user_id,round_key,question_no' }))
      return
    }
  }
}

/** 아직 보내지 않은 같은 대상의 작업 합치기 */
export function mergeOp(a: Op, b: Op): Op | null {
  if (a.t === 'progress' && b.t === 'progress' && a.row.concept_key === b.row.concept_key) return b
  if (a.t === 'unit' && b.t === 'unit' && a.row.unit_key === b.row.unit_key) return b
  if (a.t === 'settings' && b.t === 'settings') return b
  if (a.t === 'attempt' && b.t === 'cause' && a.row.id === b.id) return { t: 'attempt', row: { ...a.row, error_cause: b.cause } }
  if (a.t === 'cause' && b.t === 'cause' && a.id === b.id) return b
  if (a.t === 'session_new' && b.t === 'session' && a.row.id === b.id) return { t: 'session_new', row: { ...a.row, ...b.patch } }
  if (a.t === 'session' && b.t === 'session' && a.id === b.id) return { t: 'session', id: a.id, patch: { ...a.patch, ...b.patch } }
  if (a.t === 'mock_new' && b.t === 'mock' && a.row.id === b.id) return { t: 'mock_new', row: { ...a.row, ...b.patch } }
  if (a.t === 'mock' && b.t === 'mock' && a.id === b.id) return { t: 'mock', id: a.id, patch: { ...a.patch, ...b.patch } }
  return null
}

/** 한 번에 1000행까지만 주므로 나눠서 모두 받음 */
export async function fetchPaged<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>, size = 1000, max = 30000): Promise<T[]> {
  const get = async (from: number) => (dbCheck(await page(from, from + size - 1)) as T[] | null) ?? []
  const out = await get(0)
  // 첫 묶음이 꽉 찼으면 나머지는 세 묶음씩 동시에 (기록이 쌓여도 첫 화면이 늦어지지 않게)
  for (let from = size; out.length === from && from < max; from += size * 3) {
    const more = await Promise.all([0, 1, 2].map((i) => get(from + i * size)))
    for (const rows of more) out.push(...rows)
    if (more.some((rows) => rows.length < size)) break
  }
  return out
}

export const Q_COLS = 'question_key,concept_key,related_concepts,unit_key,step,era,topic,level,importance,qtype,stem,source_text,image_url,image_alt,image_credit,image_license,image_source_url,choices,answer,hint,explanation,choice_notes,source_ref,source,batch,active,updated_at'
export const MOCK_Q_COLS = 'round_key,question_no,points,step,unit_key,concept_key,category,topic,qtype,stem,source_text,image_url,image_alt,image_credit,image_license,image_source_url,choices,answer,explanation,choice_notes,source_ref,answer_only'

/** 한 회차의 문제 전체 */
export async function loadMockQuestions(round: string): Promise<Record<string, unknown>[]> {
  return dbCheck(await supabase.from('kh_mock_questions').select(MOCK_Q_COLS).eq('round_key', round).order('question_no', { ascending: true })) as unknown as Record<string, unknown>[]
}
