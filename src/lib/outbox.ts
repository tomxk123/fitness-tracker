// 저장 대기열 — 보낼 기록을 기기에 먼저 적어 두고 순서대로 전송
//  · 인터넷이 끊기거나 앱을 꺼도 남아 있다가, 다시 켜거나 연결되면 이어서 저장
//  · 같은 기록을 두 번 보내도 서버에는 한 번만 남도록 모든 작업은 고유 번호(id) 기준으로 저장함
export interface Job<O> {
  id: string
  label: string
  op: O
  error?: string // 서버가 거절한 작업 (형식 오류 등) — 자동으로 다시 보내지 않음
}

/** 서버가 내용 때문에 거절한 오류. 그 밖의 오류(연결 끊김 등)는 자동으로 다시 시도 */
export class DbError extends Error {
  code: string
  constructor(message: string, code: string) {
    super(message)
    this.code = code
  }
}
const TRANSIENT = new Set(['', 'PGRST301', 'PGRST302', 'PGRST303', 'PGRST000', 'PGRST001', 'PGRST002', 'PGRST003', '57014', '53300', '08006', '40001'])
export function dbCheck<T>(r: { data: T; error: { message: string; code?: string } | null }): T {
  if (r.error) throw TRANSIENT.has(r.error.code ?? '') ? new Error(r.error.message) : new DbError(r.error.message, r.error.code ?? '')
  return r.data
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  const b = Array.from({ length: 16 }, () => Math.floor(Math.random() * 256))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = b.map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export interface OutboxStatus {
  pending: number
  failed: number
  offline: boolean // 연결 문제로 기다리는 중
  error: string | null
}

const BACKOFF = [3000, 8000, 20000, 45000]

export class Outbox<O> {
  jobs: Job<O>[] = []
  private busy: string | null = null
  private tries = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private waiters: (() => void)[] = []
  private storageKey: string
  private run: (op: O) => Promise<void>
  private merge: (pending: O, next: O) => O | null
  private onChange: (s: OutboxStatus) => void

  constructor(storageKey: string, run: (op: O) => Promise<void>, merge: (pending: O, next: O) => O | null, onChange: (s: OutboxStatus) => void) {
    this.storageKey = storageKey
    this.run = run
    this.merge = merge
    this.onChange = onChange
    try {
      const v = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      if (Array.isArray(v)) this.jobs = v
    } catch {
      /* 저장 공간을 쓸 수 없으면 메모리에서만 */
    }
  }

  status(): OutboxStatus {
    const failed = this.jobs.filter((j) => j.error)
    return { pending: this.jobs.length - failed.length, failed: failed.length, offline: this.tries > 0 && this.jobs.length > failed.length, error: failed[0] ? `${failed[0].label} 저장 실패: ${failed[0].error}` : null }
  }

  private save() {
    try {
      if (this.jobs.length) localStorage.setItem(this.storageKey, JSON.stringify(this.jobs))
      else localStorage.removeItem(this.storageKey)
    } catch {
      /* 무시 */
    }
    this.onChange(this.status())
  }

  push(label: string, op: O) {
    // 아직 보내지 않은 같은 대상의 작업은 하나로 합침 (전송 중인 작업은 건드리지 않음)
    for (let i = this.jobs.length - 1; i >= 0; i--) {
      const j = this.jobs[i]
      if (j.id === this.busy || j.error) continue
      const m = this.merge(j.op, op)
      if (m) {
        this.jobs[i] = { ...j, op: m }
        this.save()
        this.flush()
        return
      }
    }
    this.jobs.push({ id: newId(), label, op })
    this.save()
    this.flush()
  }

  /** 지금 보낼 수 있는 만큼 전송 */
  async flush(): Promise<void> {
    if (this.busy) return
    clearTimeout(this.timer)
    for (;;) {
      const job = this.jobs.find((j) => !j.error)
      if (!job) break
      this.busy = job.id
      try {
        await this.run(job.op)
        this.jobs = this.jobs.filter((j) => j.id !== job.id)
        this.tries = 0
        this.busy = null
        this.save()
      } catch (e) {
        this.busy = null
        const msg = e instanceof Error ? e.message : String(e)
        if (e instanceof DbError) {
          this.jobs = this.jobs.map((j) => (j.id === job.id ? { ...j, error: msg } : j))
          this.save()
          continue
        }
        this.tries += 1
        this.save()
        this.timer = setTimeout(() => this.flush(), BACKOFF[Math.min(this.tries - 1, BACKOFF.length - 1)])
        break
      }
    }
    const w = this.waiters
    this.waiters = []
    w.forEach((f) => f())
  }

  /** 대기열이 비거나 이번 전송 시도가 끝날 때까지 (최대 ms) */
  settle(ms = 6000): Promise<void> {
    if (!this.jobs.some((j) => !j.error)) return Promise.resolve()
    return new Promise((res) => {
      const t = setTimeout(res, ms)
      this.waiters.push(() => {
        clearTimeout(t)
        res()
      })
      this.flush()
    })
  }

  retry() {
    this.jobs = this.jobs.map(({ error: _e, ...j }) => j)
    this.tries = 0
    this.save()
    this.flush()
  }

  stop() {
    clearTimeout(this.timer)
  }
}
