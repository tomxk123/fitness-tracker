/// <reference lib="webworker" />
// 브라우저 안 격리 환경(Web Worker + Pyodide/WebAssembly)에서 파이썬 실행
// - 서버나 내 컴퓨터 파일에 접근하지 않고, 이 탭 안에서만 실행됩니다.
// - 실행마다 새 변수 공간을 쓰고, 오래 걸리면 메인 화면이 워커를 통째로 종료합니다.
const PYODIDE_VERSION = '314.0.8'
const BASE = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`

interface PyApi {
  globals: { get(name: string): (...a: unknown[]) => { destroy(): void } }
  setStdout(o: { batched: (s: string) => void }): void
  setStderr(o: { batched: (s: string) => void }): void
  setStdin(o: { error: boolean }): void
  runPythonAsync(code: string, o: { globals: unknown }): Promise<unknown>
}

let pyPromise: Promise<PyApi> | null = null
function getPy(): Promise<PyApi> {
  if (!pyPromise) {
    pyPromise = (async () => {
      const mod = (await import(/* @vite-ignore */ `${BASE}pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<PyApi> }
      return mod.loadPyodide({ indexURL: BASE })
    })()
    pyPromise.catch(() => (pyPromise = null))
  }
  return pyPromise
}

function clean(err: unknown): { error: string; line: number | null } {
  const msg = err instanceof Error ? err.message : String(err)
  const lines = msg.split('\n').filter((l) => l.trim())
  let line: number | null = null
  for (const l of lines) {
    const m = l.match(/File "<exec>", line (\d+)/)
    if (m) line = Number(m[1])
  }
  return { error: lines[lines.length - 1] ?? msg, line }
}

self.onmessage = async (e: MessageEvent<{ id: number; code?: string; tests?: string | null }>) => {
  const { id, code, tests } = e.data
  const post = (r: object) => (self as unknown as Worker).postMessage({ id, ...r })
  let out = ''
  let py: PyApi
  try {
    py = await getPy()
  } catch (err) {
    post({ ok: false, phase: 'load', stdout: '', error: String(err), line: null })
    return
  }
  if (code == null) {
    post({ ok: true, stdout: '' }) // 미리 불러오기
    return
  }
  py.setStdout({ batched: (s) => { out += s + '\n' } })
  py.setStderr({ batched: (s) => { out += s + '\n' } })
  py.setStdin({ error: true }) // input()은 사용할 수 없음
  const g = py.globals.get('dict')()
  try {
    try {
      await py.runPythonAsync(code, { globals: g })
    } catch (err) {
      post({ ok: false, phase: 'code', stdout: out, ...clean(err) })
      return
    }
    if (tests) {
      try {
        await py.runPythonAsync(tests, { globals: g })
      } catch (err) {
        post({ ok: false, phase: 'tests', stdout: out, ...clean(err) })
        return
      }
    }
    post({ ok: true, stdout: out })
  } finally {
    g.destroy()
  }
}
