// 메인 화면 쪽: 파이썬 워커 관리 · 시간 제한 · 결과 전달
export interface RunResult {
  ok: boolean
  stdout: string
  error?: string
  line?: number | null
  phase?: 'code' | 'tests' | 'load' | 'timeout'
}

let worker: Worker | null = null
let loaded = false
let seq = 1
const pending = new Map<number, (r: RunResult) => void>()
const listeners = new Set<() => void>()
let loading = false

const notify = () => listeners.forEach((f) => f())
export function onPyStatus(f: () => void) {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}
export const pyStatus = (): 'idle' | 'loading' | 'ready' => (loaded ? 'ready' : loading ? 'loading' : 'idle')

function ensure(): Worker {
  if (worker) return worker
  const w = new Worker(new URL('./py.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<RunResult & { id: number }>) => {
    const { id, ...r } = e.data
    if (r.phase !== 'load') loaded = true
    loading = false
    notify()
    pending.get(id)?.(r)
    pending.delete(id)
  }
  w.onerror = (e) => {
    for (const [, res] of pending) res({ ok: false, phase: 'load', stdout: '', error: e.message || '실행 환경 오류' })
    pending.clear()
    kill()
  }
  worker = w
  return w
}

function kill() {
  worker?.terminate()
  worker = null
  loaded = false
  loading = false
  notify()
}

function send(msg: { code?: string; tests?: string | null }, timeoutMs: number): Promise<RunResult> {
  const w = ensure()
  const id = seq++
  if (!loaded) loading = true
  notify()
  return new Promise((resolve) => {
    // 처음엔 실행 환경(약 10MB) 내려받는 시간까지 기다림
    const limit = loaded ? timeoutMs : timeoutMs + 90000
    const t = setTimeout(() => {
      if (!pending.has(id)) return
      pending.delete(id)
      kill()
      resolve(
        loaded || msg.code == null
          ? { ok: false, phase: 'timeout', stdout: '', error: `실행 시간이 ${Math.round(timeoutMs / 1000)}초를 넘어 중단했어요. 끝나지 않는 반복문이 없는지 확인하세요.` }
          : { ok: false, phase: 'load', stdout: '', error: '파이썬 실행 환경을 불러오지 못했어요 (네트워크 확인).' },
      )
    }, limit)
    pending.set(id, (r) => {
      clearTimeout(t)
      resolve(r)
    })
    w.postMessage({ id, ...msg })
  })
}

export const preloadPython = () => (loaded ? Promise.resolve({ ok: true, stdout: '' }) : send({}, 0))
export const runPython = (code: string, tests?: string | null, timeoutMs = 8000) => send({ code, tests: tests ?? null }, timeoutMs)
