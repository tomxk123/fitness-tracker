import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { DEFAULT_SETTINGS } from '../lib/domain'
import type {
  BodyMetric,
  Capabilities,
  ExerciseCatalog,
  RaceRecord,
  RunningLog,
  StrengthLog,
  TrainingGoal,
  TrainingPlan,
  UserSettings,
  WorkoutSession,
} from '../lib/types'
import { useAuth } from './useAuth'

export type SyncMode = 'connecting' | 'realtime' | 'polling' | 'offline'

export interface DataState {
  sessions: WorkoutSession[]
  strength: StrengthLog[]
  running: RunningLog[]
  plans: TrainingPlan[]
  body: BodyMetric[]
  races: RaceRecord[]
  goals: TrainingGoal[]
  catalog: ExerciseCatalog[]
  settingsRow: UserSettings | null
}

interface DataCtx extends DataState {
  settings: Omit<UserSettings, 'user_id'>
  catalogMap: Map<string, ExerciseCatalog>
  caps: Capabilities
  loading: boolean
  error: string | null
  lastSync: Date | null
  syncMode: SyncMode
  reload: () => Promise<void>
}

const EMPTY: DataState = {
  sessions: [],
  strength: [],
  running: [],
  plans: [],
  body: [],
  races: [],
  goals: [],
  catalog: [],
  settingsRow: null,
}

const NO_CAPS: Capabilities = {
  exerciseCatalog: false,
  userSettings: false,
  runType: false,
  planKind: false,
  goalCategory: false,
}

const TABLES = [
  'workout_sessions',
  'strength_logs',
  'running_logs',
  'training_plans',
  'body_metrics',
  'race_records',
  'training_goals',
  'exercise_catalog',
  'user_settings',
] as const

const POLL_REALTIME_MS = 60_000 // 실시간 연결 중에도 안전망으로 재조회
const POLL_FALLBACK_MS = 20_000 // 실시간 불가 시 재조회 주기

/** 1000행 제한을 넘어도 전부 가져오기 */
async function fetchAll<T>(table: string, order?: string): Promise<T[]> {
  const out: T[] = []
  const page = 1000
  for (let from = 0; ; from += page) {
    let q = supabase.from(table).select('*').range(from, from + page - 1)
    if (order) q = q.order(order, { ascending: true })
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    out.push(...((data ?? []) as T[]))
    if (!data || data.length < page) break
  }
  return out
}

async function probe(table: string, column = '*'): Promise<boolean> {
  const { error } = await supabase.from(table).select(column).limit(1)
  return !error
}

async function detectCaps(): Promise<Capabilities> {
  const [exerciseCatalog, userSettings, runType, planKind, goalCategory] = await Promise.all([
    probe('exercise_catalog'),
    probe('user_settings'),
    probe('running_logs', 'run_type'),
    probe('training_plans', 'kind'),
    probe('training_goals', 'category'),
  ])
  return { exerciseCatalog, userSettings, runType, planKind, goalCategory }
}

const Ctx = createContext<DataCtx | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [state, setState] = useState<DataState>(EMPTY)
  const [caps, setCaps] = useState<Capabilities>(NO_CAPS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [syncMode, setSyncMode] = useState<SyncMode>('connecting')
  const [capsLoaded, setCapsLoaded] = useState(false)
  const capsRef = useRef<Capabilities | null>(null)
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const loadRef = useRef<() => Promise<void>>(async () => {})

  const load = useCallback(async () => {
    if (!user) return
    if (inflight.current) {
      queued.current = true
      return inflight.current
    }
    const run = (async () => {
      try {
        const c = capsRef.current ?? (await detectCaps())
        capsRef.current = c
        setCaps(c)
        setCapsLoaded(true)
        const [sessions, strength, running, plans, body, races, goals, catalog, settings] = await Promise.all([
          fetchAll<WorkoutSession>('workout_sessions', 'workout_date'),
          fetchAll<StrengthLog>('strength_logs'),
          fetchAll<RunningLog>('running_logs'),
          fetchAll<TrainingPlan>('training_plans', 'workout_date'),
          fetchAll<BodyMetric>('body_metrics', 'measured_date'),
          fetchAll<RaceRecord>('race_records', 'race_date'),
          fetchAll<TrainingGoal>('training_goals'),
          c.exerciseCatalog ? fetchAll<ExerciseCatalog>('exercise_catalog') : Promise.resolve([]),
          c.userSettings ? fetchAll<UserSettings>('user_settings') : Promise.resolve([]),
        ])
        setState({ sessions, strength, running, plans, body, races, goals, catalog, settingsRow: settings[0] ?? null })
        setError(null)
        setLastSync(new Date())
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        setLoading(false)
      }
    })()
    inflight.current = run
    await run
    inflight.current = null
    if (queued.current) {
      queued.current = false
      await loadRef.current()
    }
  }, [user])

  useEffect(() => {
    loadRef.current = load
  }, [load])

  // 사용자 변경 시 초기화 + 최초 로드
  useEffect(() => {
    capsRef.current = null
    setCapsLoaded(false)
    setState(EMPTY)
    setLoading(true)
    if (user) load()
  }, [user, load])

  // Realtime 구독 + 재조회 안전망
  useEffect(() => {
    if (!user || !capsLoaded) return
    const c = capsRef.current ?? NO_CAPS
    const tables = TABLES.filter(
      (t) => (t !== 'exercise_catalog' || c.exerciseCatalog) && (t !== 'user_settings' || c.userSettings),
    )
    let debounce: ReturnType<typeof setTimeout> | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    const trigger = () => {
      clearTimeout(debounce)
      debounce = setTimeout(() => load(), 400)
    }
    const setPoll = (ms: number) => {
      clearInterval(timer)
      timer = setInterval(() => {
        if (document.visibilityState === 'visible') load()
      }, ms)
    }
    setPoll(POLL_FALLBACK_MS)

    let channel = supabase.channel(`fitness-${user.id}`)
    for (const t of tables) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, trigger)
    }
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setSyncMode('realtime')
        setPoll(POLL_REALTIME_MS)
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setSyncMode(navigator.onLine ? 'polling' : 'offline')
        setPoll(POLL_FALLBACK_MS)
      }
    })

    const onVisible = () => document.visibilityState === 'visible' && trigger()
    const onOnline = () => {
      setSyncMode((m) => (m === 'offline' ? 'polling' : m))
      trigger()
    }
    const onOffline = () => setSyncMode('offline')
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      clearTimeout(debounce)
      clearInterval(timer)
      supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [user, load, capsLoaded])

  const value = useMemo<DataCtx>(() => {
    const s = state.settingsRow
    const settings = s
      ? {
          target_weight_kg: s.target_weight_kg,
          weekly_strength: s.weekly_strength,
          weekly_running: s.weekly_running,
          weekly_rest: s.weekly_rest,
          block_start_date: s.block_start_date,
          block_weeks: s.block_weeks,
        }
      : DEFAULT_SETTINGS
    return {
      ...state,
      settings,
      catalogMap: new Map(state.catalog.map((c) => [c.exercise.trim(), c])),
      caps,
      loading,
      error,
      lastSync,
      syncMode,
      reload: load,
    }
  }, [state, caps, loading, error, lastSync, syncMode, load])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useData() {
  const c = useContext(Ctx)
  if (!c) throw new Error('DataProvider 필요')
  return c
}
