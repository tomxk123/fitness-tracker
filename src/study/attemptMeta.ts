// 확신도·오답 원인·시간 제한 — DB 열(13_study_coach.sql)이 생기기 전에는 이 기기에 보관했다가, 열이 생기면 DB로 옮김
import type { Confidence, ErrorCause } from '../learn/core'
import type { StudyAttempt } from './types'

const KEY = 'study-attempt-meta-v1'
const MAX = 4000

export interface AttemptMeta {
  confidence?: Confidence | null
  error_cause?: ErrorCause | null
  time_limit_ms?: number | null
}

function read(): Record<string, AttemptMeta> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, AttemptMeta>
  } catch {
    return {}
  }
}
function write(m: Record<string, AttemptMeta>) {
  try {
    const keys = Object.keys(m)
    if (keys.length > MAX) for (const k of keys.slice(0, keys.length - MAX)) delete m[k]
    localStorage.setItem(KEY, JSON.stringify(m))
  } catch {
    /* 저장 공간이 없으면 이번 세션에만 반영 */
  }
}

export function putMeta(id: string, meta: AttemptMeta) {
  const m = read()
  m[id] = { ...m[id], ...meta }
  write(m)
}

export function pendingMeta(): Record<string, AttemptMeta> {
  return read()
}

export function dropMeta(ids: string[]) {
  const m = read()
  for (const id of ids) delete m[id]
  write(m)
}

/** 불러온 기록에 이 기기에 보관한 값을 합침 (DB 값이 있으면 DB 우선) */
export function mergeMeta(rows: StudyAttempt[]): StudyAttempt[] {
  const m = read()
  if (!Object.keys(m).length) return rows
  return rows.map((r) => {
    const x = r.id ? m[r.id] : undefined
    if (!x) return r
    return { ...r, confidence: r.confidence ?? x.confidence ?? null, error_cause: r.error_cause ?? x.error_cause ?? null, time_limit_ms: r.time_limit_ms ?? x.time_limit_ms ?? null }
  })
}

/** 브라우저가 지원하지 않으면 직접 만드는 UUID v4 (재시도해도 같은 기록이 두 번 저장되지 않게 미리 id를 정함) */
export function newId(): string {
  const c = globalThis.crypto
  if (c?.randomUUID) return c.randomUUID()
  const b = new Uint8Array(16)
  if (c?.getRandomValues) c.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
