// 한국사 학습 데이터 (kh_* 테이블 — 다른 과목과 완전히 분리)
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { fetchNewestFirst } from '../lib/fetchAll'
import { useAuth } from '../hooks/useAuth'
import { todayKST } from '../lib/date'
import { buildCatalog, normConcept, normQuestion, normUnit, type Catalog } from './engine'
import type { KhAttempt, KhProgress, KhSession, KhSettings, KhUnitProgress } from './types'

type Builtin = Parameters<typeof buildCatalog>[0]

interface HistoryCtx {
  ready: boolean // kh_* 테이블 존재 여부 (12 SQL)
  loading: boolean
  error: string | null
  catalog: Catalog
  progress: Map<string, KhProgress>
  attempts: KhAttempt[]
  unitProg: Map<string, KhUnitProgress>
  sessions: KhSession[]
  settings: KhSettings | null
  reload: () => Promise<void>
  setLocalProgress: (rows: KhProgress[]) => void
  addLocalAttempts: (rows: KhAttempt[]) => void
  setLocalUnitProg: (row: KhUnitProgress) => void
  setLocalSession: (row: KhSession) => void
  setLocalSettings: (row: KhSettings) => void
  enqueue: (label: string, fn: () => Promise<unknown>) => void
  pendingWrites: number
  writeError: string | null
  retryWrites: () => void
}

const Ctx = createContext<HistoryCtx | null>(null)

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

let khCoachCols = false

export const khApi = {
  async upsertProgress(rows: KhProgress[]) {
    check(await supabase.from('kh_progress').upsert(rows.map((r) => ({ ...r, mastery: Math.min(1, Math.max(0, r.mastery)) })), { onConflict: 'user_id,concept_key' }))
  },
  async insertAttempts(rows: KhAttempt[]) {
    if (!rows.length) return
    // 확신도·원인 열(13_study_coach.sql)이 없으면 빼고 저장
    const clean = khCoachCols ? rows : rows.map(({ confidence: _c, error_cause: _e, time_limit_ms: _t, ...r }) => r)
    check(await supabase.from('kh_attempts').insert(clean))
  },
  async upsertUnitProg(row: KhUnitProgress) {
    check(await supabase.from('kh_unit_progress').upsert(row, { onConflict: 'user_id,unit_key' }))
  },
  async createSession(row: Pick<KhSession, 'study_date' | 'minutes' | 'plan' | 'state'>): Promise<KhSession> {
    return check(await supabase.from('kh_sessions').insert({ ...row, status: 'in_progress', started_at: new Date().toISOString() }).select('*').single()) as KhSession
  },
  async updateSession(id: string, patch: Partial<KhSession>) {
    check(await supabase.from('kh_sessions').update(patch).eq('id', id))
  },
  async saveSettings(row: KhSettings) {
    check(await supabase.from('kh_settings').upsert(row, { onConflict: 'user_id' }))
  },
}

export function HistoryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [builtin, setBuiltin] = useState<Builtin | null>(null)
  const [db, setDb] = useState<Builtin>({ units: [], concepts: [], questions: [] })
  const [progress, setProgress] = useState<Map<string, KhProgress>>(new Map())
  const [attempts, setAttempts] = useState<KhAttempt[]>([])
  const [unitProg, setUnitProg] = useState<Map<string, KhUnitProgress>>(new Map())
  const [sessions, setSessions] = useState<KhSession[]>([])
  const [settings, setSettings] = useState<KhSettings | null>(null)
  const [pendingWrites, setPending] = useState(0)
  const [writeError, setWriteError] = useState<string | null>(null)
  const queue = useRef<{ label: string; fn: () => Promise<unknown> }[]>([])
  const running = useRef(false)
  const synced = useRef(false)

  // 기본 탑재 자료 (STEP 1) — 이 화면에 들어올 때만 불러옴
  useEffect(() => {
    import('./content/builtin').then((m) => setBuiltin(m.BUILTIN))
  }, [])

  const load = useCallback(async () => {
    if (!user) return
    try {
      const probe = await supabase.from('kh_settings').select('id').limit(1)
      if (probe.error) {
        setReady(false)
        setLoading(false)
        return
      }
      setReady(true)
      const since = new Date(Date.now() - 120 * 86400000).toISOString()
      const [u, c, q, p, a, up, s, st, cc] = await Promise.all([
        supabase.from('kh_units').select('*'),
        supabase.from('kh_concepts').select('*'),
        supabase.from('kh_questions').select('*'),
        supabase.from('kh_progress').select('*'),
        fetchNewestFirst((a, b) => supabase.from('kh_attempts').select('*').order('answered_at', { ascending: false }).range(a, b)),
        supabase.from('kh_unit_progress').select('*'),
        supabase.from('kh_sessions').select('*').gte('started_at', since).order('started_at', { ascending: true }),
        supabase.from('kh_settings').select('*').maybeSingle(),
        supabase.from('kh_attempts').select('confidence,error_cause,time_limit_ms').limit(1),
      ])
      khCoachCols = !cc.error
      setDb({
        units: (check(u) as Record<string, unknown>[]).map(normUnit),
        concepts: (check(c) as Record<string, unknown>[]).map(normConcept),
        questions: (check(q) as Record<string, unknown>[]).map(normQuestion),
      })
      // 저장 대기 중이면 화면의 최신 상태를 서버 값으로 덮어쓰지 않음
      if (queue.current.length === 0) {
        setProgress(new Map((check(p) as KhProgress[]).map((x) => [x.concept_key, { ...x, mastery: Number(x.mastery), level_correct: Array.isArray(x.level_correct) ? x.level_correct : [] }])))
        setAttempts(check(a) as KhAttempt[])
        setUnitProg(new Map((check(up) as KhUnitProgress[]).map((x) => [x.unit_key, x])))
        setSessions(check(s) as KhSession[])
        setSettings((check(st) as KhSettings | null) ?? null)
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

  // 기본 탑재 자료가 DB에 없으면 한 번 등록 (ChatGPT가 기존 개념 키를 볼 수 있도록) — 이미 있는 키는 건드리지 않음
  useEffect(() => {
    if (!ready || !builtin || synced.current) return
    synced.current = true
    const haveU = new Set(db.units.map((x) => x.unit_key))
    const haveC = new Set(db.concepts.map((x) => x.concept_key))
    const haveQ = new Set(db.questions.map((x) => x.question_key))
    const us = builtin.units.filter((x) => !haveU.has(x.unit_key))
    const cs = builtin.concepts.filter((x) => !haveC.has(x.concept_key))
    const qs = builtin.questions.filter((x) => !haveQ.has(x.question_key))
    if (!us.length && !cs.length && !qs.length) return
    ;(async () => {
      try {
        if (us.length) check(await supabase.from('kh_units').upsert(us, { onConflict: 'user_id,unit_key', ignoreDuplicates: true }))
        if (cs.length) check(await supabase.from('kh_concepts').upsert(cs, { onConflict: 'user_id,concept_key', ignoreDuplicates: true }))
        if (qs.length) check(await supabase.from('kh_questions').upsert(qs, { onConflict: 'user_id,question_key', ignoreDuplicates: true }))
      } catch (e) {
        console.warn('한국사 기본 자료 등록 실패', e)
      }
    })()
  }, [ready, builtin, db])

  // ChatGPT가 단원·개념·문제를 넣으면 바로 반영 + 탭 복귀 시 재조회
  useEffect(() => {
    if (!user || !ready) return
    let t: ReturnType<typeof setTimeout> | undefined
    const trigger = () => {
      clearTimeout(t)
      t = setTimeout(() => load(), 1000)
    }
    let ch = supabase.channel(`kh-${user.id}`)
    for (const table of ['kh_units', 'kh_concepts', 'kh_questions']) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
    ch.subscribe()
    const onVis = () => document.visibilityState === 'visible' && trigger()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(t)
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

  const catalog = useMemo(() => buildCatalog(builtin ?? { units: [], concepts: [], questions: [] }, db), [builtin, db])

  const value = useMemo<HistoryCtx>(
    () => ({
      ready,
      loading: loading || !builtin,
      error,
      catalog,
      progress,
      attempts,
      unitProg,
      sessions,
      settings,
      reload: load,
      setLocalProgress: (rows) =>
        setProgress((m) => {
          const n = new Map(m)
          for (const r of rows) n.set(r.concept_key, r)
          return n
        }),
      addLocalAttempts: (rows) => setAttempts((a) => [...a, ...rows]),
      setLocalUnitProg: (row) => setUnitProg((m) => new Map(m).set(row.unit_key, row)),
      setLocalSession: (row) =>
        setSessions((list) => {
          const i = list.findIndex((x) => x.id === row.id)
          return i < 0 ? [...list, row] : list.map((x) => (x.id === row.id ? row : x))
        }),
      setLocalSettings: (row) => setSettings(row),
      enqueue,
      pendingWrites,
      writeError,
      retryWrites: () => {
        setWriteError(null)
        pump()
      },
    }),
    [ready, loading, builtin, error, catalog, progress, attempts, unitProg, sessions, settings, load, enqueue, pendingWrites, writeError, pump],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useHistory() {
  const c = useContext(Ctx)
  if (!c) throw new Error('HistoryProvider 안에서만 사용할 수 있어요')
  return c
}

export const DEFAULT_SETTINGS: KhSettings = { exam_date: null, exam_round: null, target_grade: '심화 3급', target_score: 70, daily_minutes: 15 }
export const todaySessions = (sessions: KhSession[], today = todayKST()) => sessions.filter((s) => s.study_date === today)
