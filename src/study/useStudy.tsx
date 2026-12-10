import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { todayKST } from '../lib/date'
import { isMockState, type MockState, type StudyAttempt, type StudyProfile, type StudyProgress, type StudyRecord, type StudySessionRow } from './types'
import type { ProgressMap } from './engine'
import type { PlanDayRow, StudyGoal } from './goals'
import { registerExtraQuestions, setAnswered, setFreshGpt, type ExtraResult, type ExtraRow } from './content'

const DEFAULT_PROFILE: Omit<StudyProfile, 'user_id'> = {
  exam_name: '2027 경찰공무원(순경) 공채',
  exam_date: null,
  gtelp_target_score: 50,
  gtelp_exam_date: null,
  daily_goal_minutes: 20,
}

interface StudyCtx {
  ready: boolean // study_* 테이블 존재 여부
  loading: boolean
  error: string | null
  profile: Omit<StudyProfile, 'user_id'>
  progress: ProgressMap
  sessions: StudySessionRow[]
  attempts: StudyAttempt[] // 최근 120일
  totalAttempts: number
  records: StudyRecord[]
  extra: ExtraResult | null // ChatGPT가 넣은 문제 등록 결과
  goalsReady: boolean // study_goals · study_plan_days 테이블 존재 여부
  goals: StudyGoal[]
  planDays: PlanDayRow[]
  setLocalGoal: (g: StudyGoal | { id: string; deleted: true }) => void
  setLocalPlanDay: (row: PlanDayRow) => void
  addLocalRecord: (r: StudyRecord) => void
  reload: () => Promise<void>
  setLocalProgress: (rows: StudyProgress[]) => void
  setLocalSession: (row: StudySessionRow) => void
  enqueue: (label: string, fn: () => Promise<unknown>) => void
  pendingWrites: number
  writeError: string | null
  retryWrites: () => void
  saveProfile: (p: Partial<StudyProfile>) => Promise<void>
}

const Ctx = createContext<StudyCtx | null>(null)

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export function StudyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [profile, setProfile] = useState(DEFAULT_PROFILE)
  const [progress, setProgress] = useState<ProgressMap>(new Map())
  const [sessions, setSessions] = useState<StudySessionRow[]>([])
  const [attempts, setAttempts] = useState<StudyAttempt[]>([])
  const [totalAttempts, setTotalAttempts] = useState(0)
  const [records, setRecords] = useState<StudyRecord[]>([])
  const [extra, setExtra] = useState<ExtraResult | null>(null)
  const [goalsReady, setGoalsReady] = useState(false)
  const [goals, setGoals] = useState<StudyGoal[]>([])
  const [planDays, setPlanDays] = useState<PlanDayRow[]>([])
  const [pendingWrites, setPending] = useState(0)
  const [writeError, setWriteError] = useState<string | null>(null)
  const queue = useRef<{ label: string; fn: () => Promise<unknown> }[]>([])
  const running = useRef(false)
  const writingRef = useRef(0)

  const load = useCallback(async () => {
    if (!user) return
    try {
      const probe = await supabase.from('study_progress').select('key').limit(1)
      if (probe.error) {
        setReady(false)
        setLoading(false)
        return
      }
      setReady(true)
      const since = new Date(Date.now() - 120 * 86400000).toISOString()
      const [prof, prog, sess, att, cnt, rec, qs, gl, pd] = await Promise.all([
        supabase.from('study_profile').select('*').maybeSingle(),
        supabase.from('study_progress').select('*'),
        supabase.from('study_sessions').select('*').order('started_at', { ascending: false }).limit(400),
        supabase.from('study_attempts').select('*').gte('answered_at', since).order('answered_at', { ascending: true }).limit(5000),
        supabase.from('study_attempts').select('id', { count: 'exact', head: true }),
        supabase.from('study_records').select('*').order('recorded_on', { ascending: true }),
        supabase.from('study_questions').select('id,skill_key,level,text,choices,answer,hint,why,ko,card,created_at,batch').eq('active', true).order('created_at', { ascending: true }),
        supabase.from('study_goals').select('*').order('exam_date', { ascending: true }),
        supabase.from('study_plan_days').select('*').gte('plan_date', new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10)).order('plan_date', { ascending: true }),
      ])
      // 시험 목표 테이블은 07 SQL 실행 전이면 없음 → 목표 기능만 설정 안내
      setGoalsReady(!gl.error)
      if (!gl.error) setGoals((gl.data ?? []).map((g) => ({ ...g, target_score: g.target_score == null ? null : Number(g.target_score), stretch_score: g.stretch_score == null ? null : Number(g.stretch_score), max_score: Number(g.max_score), result_score: g.result_score == null ? null : Number(g.result_score) })) as StudyGoal[])
      if (!pd.error && writingRef.current === 0) setPlanDays((pd.data ?? []) as PlanDayRow[])
      const pr = check(prof) as StudyProfile | null
      if (pr) setProfile({ ...DEFAULT_PROFILE, ...pr })
      // 진행 중인 쓰기가 있으면 로컬 상태를 덮어쓰지 않음
      // ChatGPT 문제: 형식 검사 후 출제 풀에 등록, 아직 안 푼 문제는 우선 출제
      const attemptRows = check(att) as StudyAttempt[]
      setAnswered(attemptRows.map((a) => a.question_id))
      if (!qs.error) {
        // 이미 응시(제출)한 모의고사 배치는 일반 학습에도 사용
        const taken = new Set((check(sess) as StudySessionRow[]).filter((x) => isMockState(x.state) && x.state.submittedAt).map((x) => (x.state as MockState).batch))
        const res = registerExtraQuestions((qs.data ?? []) as ExtraRow[], todayKST(), taken)
        const answered = new Set(attemptRows.map((a) => a.question_id))
        setFreshGpt(((qs.data ?? []) as ExtraRow[]).map((r) => `gpt-${r.id}`).filter((id) => !answered.has(id) && !res.heldBack.has(id) && !res.invalid.some((x) => `gpt-${x.id}` === id)))
        setExtra(res)
      }
      if (writingRef.current === 0) {
        setProgress(new Map((check(prog) as StudyProgress[]).map((p) => [p.key, { ...p, mastery: Number(p.mastery) }])))
        setSessions(check(sess) as StudySessionRow[])
        setAttempts(attemptRows)
        setTotalAttempts(cnt.count ?? 0)
      }
      setRecords(check(rec) as StudyRecord[])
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

  // 다른 기기에서 공부한 내용 반영: 실시간 + 탭 복귀 시 재조회
  useEffect(() => {
    if (!user || !ready) return
    let t: ReturnType<typeof setTimeout> | undefined
    const trigger = () => {
      clearTimeout(t)
      t = setTimeout(() => load(), 800)
    }
    let ch = supabase.channel(`study-${user.id}`)
    for (const table of ['study_progress', 'study_sessions', 'study_profile', 'study_records', 'study_questions', 'study_goals', 'study_plan_days']) {
      ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
    }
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
        writingRef.current = queue.current.length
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
      writingRef.current = queue.current.length
      setPending(queue.current.length)
      pump()
    },
    [pump],
  )

  // 저장 대기 중 창을 닫으려 하면 경고
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (queue.current.length) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [])

  const value = useMemo<StudyCtx>(
    () => ({
      ready,
      loading,
      error,
      profile,
      progress,
      sessions,
      attempts,
      totalAttempts,
      records,
      extra,
      goalsReady,
      goals,
      planDays,
      setLocalGoal: (g) =>
        setGoals((list) => {
          if ('deleted' in g) return list.filter((x) => x.id !== g.id)
          const i = list.findIndex((x) => x.id === g.id)
          const n = i < 0 ? [...list, g] : list.map((x) => (x.id === g.id ? g : x))
          return n.sort((a, b) => a.exam_date.localeCompare(b.exam_date))
        }),
      setLocalPlanDay: (row) =>
        setPlanDays((list) => {
          const i = list.findIndex((x) => x.goal_id === row.goal_id && x.plan_date === row.plan_date)
          return i < 0 ? [...list, row] : list.map((x, j) => (j === i ? row : x))
        }),
      addLocalRecord: (r) => setRecords((list) => [...list, r]),
      reload: load,
      setLocalProgress: (rows) =>
        setProgress((m) => {
          const n = new Map(m)
          for (const r of rows) n.set(r.key, r)
          return n
        }),
      setLocalSession: (row) =>
        setSessions((list) => {
          const i = list.findIndex((s) => s.id === row.id)
          if (i < 0) return [row, ...list]
          const n = [...list]
          n[i] = row
          return n
        }),
      enqueue,
      pendingWrites,
      writeError,
      retryWrites: () => pump(),
      saveProfile: async (p) => {
        const next = { ...profile, ...p }
        check(await supabase.from('study_profile').upsert({ ...next, user_id: user!.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }))
        setProfile(next)
      },
    }),
    [ready, loading, error, profile, progress, sessions, attempts, totalAttempts, records, extra, goalsReady, goals, planDays, load, enqueue, pendingWrites, writeError, pump, user],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStudy() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StudyProvider 필요')
  return c
}

// eslint-disable-next-line react-refresh/only-export-components
export const studyApi = {
  async createSession(row: Omit<StudySessionRow, 'id' | 'started_at' | 'last_active_at' | 'ended_at'>): Promise<StudySessionRow> {
    return check(await supabase.from('study_sessions').insert(row).select('*').single()) as StudySessionRow
  },
  async updateSession(id: string, patch: Partial<StudySessionRow>) {
    check(await supabase.from('study_sessions').update(patch).eq('id', id))
  },
  async insertAttempts(rows: StudyAttempt[]) {
    if (rows.length) check(await supabase.from('study_attempts').insert(rows))
  },
  async insertAttempt(a: StudyAttempt) {
    check(await supabase.from('study_attempts').insert(a))
  },
  async upsertProgress(rows: StudyProgress[]) {
    if (!rows.length) return
    const clean = rows.map(({ id: _id, ...r }) => ({ ...r, updated_at: new Date().toISOString() }))
    check(await supabase.from('study_progress').upsert(clean, { onConflict: 'user_id,key' }))
  },
  async saveGoal(g: Partial<StudyGoal> & { id?: string }): Promise<StudyGoal> {
    const { id, created_at: _c, ...rest } = g
    const row = { ...rest, updated_at: new Date().toISOString() }
    const r = id ? await supabase.from('study_goals').update(row).eq('id', id).select('*').single() : await supabase.from('study_goals').insert(row).select('*').single()
    return check(r) as StudyGoal
  },
  async deleteGoal(id: string) {
    check(await supabase.from('study_goals').delete().eq('id', id))
  },
  async upsertPlanDay(row: PlanDayRow) {
    const { id: _id, ...r } = row
    check(await supabase.from('study_plan_days').upsert({ ...r, updated_at: new Date().toISOString() }, { onConflict: 'user_id,goal_id,plan_date' }))
  },
  async addRecord(r: Omit<StudyRecord, 'id'>) {
    return check(await supabase.from('study_records').insert(r).select('*').single()) as StudyRecord
  },
  today: todayKST,
}
