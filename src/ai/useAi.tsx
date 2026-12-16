import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { fetchNewestFirst } from '../lib/fetchAll'
import { useAuth } from '../hooks/useAuth'
import { buildCatalog, builtinSyncRows, type Catalog } from './content'
import type { ProgressMap } from './engine'
import type { AiAttempt, AiLog, AiProgress, AiProjectRow, AiReview } from './types'

interface AiCtx {
  ready: boolean // ai_* 테이블 존재 여부
  loading: boolean
  error: string | null
  catalog: Catalog
  progress: ProgressMap
  attempts: AiAttempt[]
  reviews: AiReview[]
  projects: Map<string, AiProjectRow>
  logs: AiLog[]
  reload: () => Promise<void>
  setLocalProgress: (rows: AiProgress[]) => void
  addLocalAttempts: (rows: AiAttempt[]) => void
  setLocalReviews: (rows: AiReview[]) => void
  setLocalProject: (row: AiProjectRow) => void
  addLocalLog: (row: AiLog) => void
  enqueue: (label: string, fn: () => Promise<unknown>) => void
  pendingWrites: number
  writeError: string | null
  retryWrites: () => void
}

const Ctx = createContext<AiCtx | null>(null)

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export function AiProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [catalog, setCatalog] = useState<Catalog>(() => buildCatalog([], []))
  const [progress, setProgress] = useState<ProgressMap>(new Map())
  const [attempts, setAttempts] = useState<AiAttempt[]>([])
  const [reviews, setReviews] = useState<AiReview[]>([])
  const [projects, setProjects] = useState<Map<string, AiProjectRow>>(new Map())
  const [logs, setLogs] = useState<AiLog[]>([])
  const [pendingWrites, setPending] = useState(0)
  const [writeError, setWriteError] = useState<string | null>(null)
  const queue = useRef<{ label: string; fn: () => Promise<unknown> }[]>([])
  const running = useRef(false)
  const synced = useRef(false)

  const load = useCallback(async () => {
    if (!user) return
    try {
      const probe = await supabase.from('ai_progress').select('key').limit(1)
      if (probe.error) {
        setReady(false)
        setLoading(false)
        return
      }
      setReady(true)
      const [les, qs, prog, att, rev, proj, lg] = await Promise.all([
        supabase.from('ai_lessons').select('*').eq('active', true),
        supabase.from('ai_questions').select('*').eq('active', true),
        supabase.from('ai_progress').select('*'),
        fetchNewestFirst((a, b) => supabase.from('ai_attempts').select('*').order('answered_at', { ascending: false }).range(a, b)),
        supabase.from('ai_reviews').select('*'),
        supabase.from('ai_projects').select('*'),
        fetchNewestFirst((a, b) => supabase.from('ai_study_logs').select('*').order('study_date', { ascending: false }).order('started_at', { ascending: false }).range(a, b)),
      ])
      const dbL = check(les) as Record<string, unknown>[]
      const dbQ = check(qs) as Record<string, unknown>[]
      setCatalog(buildCatalog(dbL, dbQ))
      // STEP 1 기본 콘텐츠가 내 DB에 없거나 예전 버전이면 한 번 등록·갱신 (세션당 1회)
      if (!synced.current) {
        synced.current = true
        const sync = builtinSyncRows(dbL, dbQ)
        if (sync.lessons.length || sync.questions.length) {
          ;(async () => {
            try {
              if (sync.lessons.length) check(await supabase.from('ai_lessons').upsert(sync.lessons.map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: 'user_id,lesson_key' }))
              if (sync.questions.length) check(await supabase.from('ai_questions').upsert(sync.questions, { onConflict: 'user_id,question_key' }))
            } catch (e) {
              console.warn('기본 콘텐츠 등록 실패', e)
            }
          })()
        }
      }
      // 저장 대기 중이면 화면의 최신 상태를 서버 값으로 덮어쓰지 않음
      if (queue.current.length === 0) {
        setProgress(new Map((check(prog) as AiProgress[]).map((p) => [p.key, { ...p, mastery: Number(p.mastery) }])))
        setAttempts(check(att) as AiAttempt[])
        setReviews(check(rev) as AiReview[])
        setProjects(new Map((check(proj) as AiProjectRow[]).map((p) => [p.project_key, p])))
        setLogs(check(lg) as AiLog[])
      }
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  // 다른 기기·ChatGPT에서 바뀐 내용 반영: 실시간 구독 + 탭 복귀 시 재조회 + 60초 안전 재조회
  useEffect(() => {
    if (!user || !ready) return
    let t: ReturnType<typeof setTimeout> | undefined
    const trigger = () => {
      clearTimeout(t)
      t = setTimeout(() => load(), 800)
    }
    let ch = supabase.channel(`ai-${user.id}`)
    for (const table of ['ai_lessons', 'ai_questions', 'ai_progress', 'ai_reviews', 'ai_projects']) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
    }
    ch.subscribe()
    const onVis = () => document.visibilityState === 'visible' && trigger()
    document.addEventListener('visibilitychange', onVis)
    const poll = setInterval(() => document.visibilityState === 'visible' && load(), 60000)
    return () => {
      clearTimeout(t)
      clearInterval(poll)
      supabase.removeChannel(ch)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [user, ready, load])

  const pump = useCallback(async () => {
    if (running.current) return
    running.current = true
    while (queue.current.length) {
      const job = queue.current[0]
      try {
        await job.fn()
        queue.current.shift()
        setPending(queue.current.length)
        setWriteError(null)
      } catch (e) {
        setWriteError(`${job.label} 저장 실패: ${e instanceof Error ? e.message : String(e)}`)
        break
      }
    }
    running.current = false
  }, [])

  const enqueue = useCallback(
    (label: string, fn: () => Promise<unknown>) => {
      queue.current.push({ label, fn })
      setPending(queue.current.length)
      pump()
    },
    [pump],
  )

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (queue.current.length) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [])

  const value = useMemo<AiCtx>(
    () => ({
      ready,
      loading,
      error,
      catalog,
      progress,
      attempts,
      reviews,
      projects,
      logs,
      reload: load,
      setLocalProgress: (rows) =>
        setProgress((m) => {
          const n = new Map(m)
          for (const r of rows) n.set(r.key, r)
          return n
        }),
      addLocalAttempts: (rows) => setAttempts((a) => [...a, ...rows]),
      setLocalReviews: (rows) =>
        setReviews((list) => {
          const n = [...list]
          for (const r of rows) {
            const i = n.findIndex((x) => x.item_key === r.item_key)
            if (i < 0) n.push(r)
            else n[i] = { ...n[i], ...r }
          }
          return n
        }),
      setLocalProject: (row) => setProjects((m) => new Map(m).set(row.project_key, row)),
      addLocalLog: (row) => setLogs((l) => [...l, row]),
      enqueue,
      pendingWrites,
      writeError,
      retryWrites: () => pump(),
    }),
    [ready, loading, error, catalog, progress, attempts, reviews, projects, logs, load, enqueue, pendingWrites, writeError, pump],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAi() {
  const c = useContext(Ctx)
  if (!c) throw new Error('AiProvider 필요')
  return c
}

const now = () => new Date().toISOString()

// eslint-disable-next-line react-refresh/only-export-components
export const aiApi = {
  async upsertProgress(rows: AiProgress[]) {
    if (!rows.length) return
    const clean = rows.map(({ id: _id, ...r }) => ({ ...r, updated_at: now() }))
    check(await supabase.from('ai_progress').upsert(clean, { onConflict: 'user_id,key' }))
  },
  async insertAttempts(rows: AiAttempt[]) {
    if (rows.length) check(await supabase.from('ai_attempts').insert(rows.map(({ id: _id, ...r }) => r)))
  },
  async upsertReviews(rows: AiReview[]) {
    if (!rows.length) return
    const clean = rows.map(({ id: _id, ...r }) => ({ ...r, updated_at: now() }))
    check(await supabase.from('ai_reviews').upsert(clean, { onConflict: 'user_id,item_key' }))
  },
  async upsertProject(row: AiProjectRow) {
    const { id: _id, ...r } = row
    check(await supabase.from('ai_projects').upsert({ ...r, updated_at: now() }, { onConflict: 'user_id,project_key' }))
  },
  async insertLog(row: AiLog) {
    const { id: _id, ...r } = row
    check(await supabase.from('ai_study_logs').insert(r))
  },
}
