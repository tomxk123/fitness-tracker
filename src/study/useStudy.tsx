import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { fetchNewestFirst } from '../lib/fetchAll'
import { useAuth } from '../hooks/useAuth'
import { addDays, todayKST } from '../lib/date'
import { isMockState, type MockState, type StudyAttempt, type StudyProfile, type StudyProgress, type StudyRecord, type StudySessionRow } from './types'
import type { ProgressMap } from './engine'
import type { DailyPlan, PlanSettings, PlanTask, StudyExam } from './goals'
import { registerExtraQuestions, setAnswered, setFreshGpt, type ExtraResult, type ExtraRow } from './content'
import { roundInfos, type MockAttempt, type MockPassageLite, type MockQuestionLite, type MockRound, type RoundInfo } from './mockRound'
import { buildModel, coachRows, type StudyModel } from './model'
import { isOpenExam } from './goals'
import { dropMeta, mergeMeta, pendingMeta, putMeta, type AttemptMeta } from './attemptMeta'
import { useSubjectPrefs } from '../subjects/prefs'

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
  planReady: boolean // study_exams 등 계획 테이블 존재 여부 (07 SQL)
  mockReady: boolean // mock_rounds 등 실전 모의고사 테이블 존재 여부 (10 SQL)
  mockRounds: MockRound[]
  mockQuestions: MockQuestionLite[] // 목록·등록 현황용 (본문·정답 제외)
  mockPassages: MockPassageLite[]
  mockAttempts: MockAttempt[] // 응시 기록 (채점 결과 포함)
  rounds: RoundInfo[] // 회차별 등록 현황 + 응시 기록
  setLocalMockAttempt: (a: MockAttempt) => void
  exams: StudyExam[]
  planSettings: PlanSettings[]
  dailyPlans: DailyPlan[]
  planTasks: PlanTask[]
  reloadPlan: () => Promise<void>
  setLocalTask: (t: PlanTask) => void
  setLocalExam: (g: StudyExam | { id: string; deleted: true }) => void
  recalcSignal: number // 값이 바뀌면 자동 계획이 다시 계산됨
  requestRecalc: () => void
  addLocalRecord: (r: StudyRecord) => void
  reload: () => Promise<void>
  setLocalProgress: (rows: StudyProgress[]) => void
  setLocalSession: (row: StudySessionRow) => void
  addLocalAttempts: (rows: StudyAttempt[]) => void
  enqueue: (label: string, fn: () => Promise<unknown>) => void
  pendingWrites: number
  writeError: string | null
  retryWrites: () => void
  saveProfile: (p: Partial<StudyProfile>) => Promise<void>
  /** 개념별 실전 숙련도·재학습·복습일 (사이트 풀이 + 회차 모의고사 + 기존 문법 모의고사) */
  model: StudyModel
  gtelpExamDate: string | null
  coachCols: boolean // 13_study_coach.sql 의 확신도·원인 열이 있는지
  /** 답한 뒤 확신도·오답 원인을 고쳐 저장 */
  setAttemptMeta: (id: string, meta: AttemptMeta) => void
}

const Ctx = createContext<StudyCtx | null>(null)

const num = (v: unknown) => (v == null ? null : Number(v))
export const normExam = (g: StudyExam): StudyExam => ({ ...g, target_score: num(g.target_score), stretch_score: num(g.stretch_score), max_score: Number(g.max_score), result_score: num(g.result_score), result_sections: g.result_sections ?? {} })

/** 실전 모의고사 (회차·문항 목록·응시 기록) — 10 SQL 실행 전이면 null */
const ATTEMPT_COLS = 'id,round_key,round_title,mode,status,study_date,started_at,duration_sec,answers,flagged,current_key,submitted_at,auto_submitted,used_seconds,grammar_correct,grammar_total,grammar_score,reading_correct,reading_total,reading_score,total_score,result,plan_task_id,created_at,updated_at'

/** 확신도·오답 원인 열 (13_study_coach.sql) — 없으면 이 기기에 보관 */
let coachColsAvailable = false
const COACH_FIELDS = ['confidence', 'error_cause', 'time_limit_ms'] as const
function forDb(a: StudyAttempt): StudyAttempt {
  if (coachColsAvailable) return a
  const { confidence, error_cause, time_limit_ms, ...rest } = a
  if (a.id && (confidence || error_cause || time_limit_ms)) putMeta(a.id, { confidence, error_cause, time_limit_ms })
  return rest
}
async function loadMockData(): Promise<{ rounds: MockRound[]; questions: MockQuestionLite[]; passages: MockPassageLite[]; attempts: MockAttempt[] } | null> {
  const [r, q, p, a] = await Promise.all([
    supabase.from('mock_rounds').select('*').order('round_no', { ascending: true }),
    supabase.from('mock_questions').select('id,round_key,section,number,passage_no,qtype'),
    supabase.from('mock_passages').select('round_key,passage_no,title'),
    supabase.from('mock_attempts').select(ATTEMPT_COLS).order('started_at', { ascending: false }).limit(300),
  ])
  if (r.error || q.error || p.error || a.error) return null
  const rounds = r.data as MockRound[]
  const questions = q.data as MockQuestionLite[]
  const passages = p.data as MockPassageLite[]
  // 사이트에 기본 탑재된 회차: DB에 같은 round_key가 없을 때만 추가
  const { BUNDLED_ROUNDS } = await import('./mockBundled')
  for (const b of BUNDLED_ROUNDS) {
    if (rounds.some((x) => x.round_key === b.round.round_key)) continue
    rounds.push(b.round)
    questions.push(...b.questions.map(({ id, round_key, section, number, passage_no, qtype }) => ({ id, round_key, section, number, passage_no, qtype })))
    passages.push(...b.passages.map(({ round_key, passage_no, title }) => ({ round_key, passage_no, title })))
  }
  return { rounds, questions, passages, attempts: a.data as unknown as MockAttempt[] }
}

/** 시험 목표·계획 (최근 60일~) — 07 SQL 실행 전이면 null */
async function loadPlanData(): Promise<{ exams: StudyExam[]; settings: PlanSettings[]; plans: DailyPlan[]; tasks: PlanTask[] } | null> {
  const since = addDays(todayKST(), -60) // 한국 날짜 기준
  const [ex, st, pl, tk] = await Promise.all([
    supabase.from('study_exams').select('*').order('exam_date', { ascending: true }),
    supabase.from('study_plan_settings').select('*'),
    supabase.from('study_daily_plans').select('*').gte('plan_date', since).order('plan_date', { ascending: true }),
    supabase.from('study_plan_tasks').select('*').gte('plan_date', since).order('plan_date', { ascending: true }).order('seq', { ascending: true }),
  ])
  if (ex.error || st.error || pl.error || tk.error) return null
  return { exams: (ex.data as StudyExam[]).map(normExam), settings: st.data as PlanSettings[], plans: pl.data as DailyPlan[], tasks: tk.data as PlanTask[] }
}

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
  const [planReady, setPlanReady] = useState(false)
  const [mockReady, setMockReady] = useState(false)
  const [mockRounds, setMockRounds] = useState<MockRound[]>([])
  const [mockQuestions, setMockQuestions] = useState<MockQuestionLite[]>([])
  const [mockPassages, setMockPassages] = useState<MockPassageLite[]>([])
  const [mockAttempts, setMockAttempts] = useState<MockAttempt[]>([])
  const [exams, setExams] = useState<StudyExam[]>([])
  const [planSettings, setPlanSettings] = useState<PlanSettings[]>([])
  const [dailyPlans, setDailyPlans] = useState<DailyPlan[]>([])
  const [planTasks, setPlanTasks] = useState<PlanTask[]>([])
  const [recalcSignal, setRecalcSignal] = useState(0)
  const [pendingWrites, setPending] = useState(0)
  const [writeError, setWriteError] = useState<string | null>(null)
  const [coachCols, setCoachCols] = useState(false)
  const [coachTable, setCoachTable] = useState(false)
  const lastCoach = useRef('')
  const enqueueRef = useRef<((label: string, fn: () => Promise<unknown>) => void) | null>(null)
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
      const since = addDays(todayKST(), -120) // 한국 날짜 기준
      const [prof, prog, sess, att, cnt, rec, qs, gl, pd, cc, ct] = await Promise.all([
        supabase.from('study_profile').select('*').maybeSingle(),
        supabase.from('study_progress').select('*'),
        supabase.from('study_sessions').select('*').order('started_at', { ascending: false }).limit(400),
        fetchNewestFirst((a, b) => supabase.from('study_attempts').select('*').gte('study_date', since).order('answered_at', { ascending: false }).range(a, b)),
        supabase.from('study_attempts').select('id', { count: 'exact', head: true }),
        supabase.from('study_records').select('*').order('recorded_on', { ascending: true }),
        supabase.from('study_questions').select('id,skill_key,level,text,choices,answer,hint,why,ko,card,created_at,batch').eq('active', true).order('created_at', { ascending: true }),
        loadPlanData(),
        loadMockData(),
        supabase.from('study_attempts').select(COACH_FIELDS.join(',')).limit(1),
        supabase.from('study_coach_state').select('concept_key').limit(1),
      ])
      coachColsAvailable = !cc.error
      setCoachCols(!cc.error)
      setCoachTable(!ct.error)
      // 실전 모의고사 테이블은 10 SQL 실행 전이면 없음 → 모의고사 화면만 설정 안내
      setMockReady(!!pd)
      if (pd) {
        setMockRounds(pd.rounds)
        setMockQuestions(pd.questions)
        setMockPassages(pd.passages)
        setMockAttempts(pd.attempts)
      }
      // 계획 테이블은 07 SQL 실행 전이면 없음 → 계획 기능만 설정 안내
      setPlanReady(!!gl)
      if (gl) {
        setExams(gl.exams)
        setPlanSettings(gl.settings)
        setDailyPlans(gl.plans)
        setPlanTasks(gl.tasks)
      }
      const pr = check(prof) as StudyProfile | null
      if (pr) setProfile({ ...DEFAULT_PROFILE, ...pr })
      // 진행 중인 쓰기가 있으면 로컬 상태를 덮어쓰지 않음
      // ChatGPT 문제: 형식 검사 후 출제 풀에 등록, 아직 안 푼 문제는 우선 출제
      // 같은 기록이 두 번 오지 않게 id로 정리 + 이 기기에 보관한 확신도·원인 합치기
      const seenIds = new Set<string>()
      const attemptRows = mergeMeta((check(att) as StudyAttempt[]).filter((a) => !a.id || (seenIds.has(a.id) ? false : (seenIds.add(a.id), true))))
      // 열이 새로 생겼으면 이 기기에 보관한 값을 DB로 옮김
      if (!cc.error) {
        const pend = Object.entries(pendingMeta()).filter(([id]) => seenIds.has(id))
        if (pend.length) {
          enqueueRef.current?.('확신도·원인 옮기기', async () => {
            for (const [id, m] of pend) check(await supabase.from('study_attempts').update(m).eq('id', id))
            dropMeta(pend.map(([id]) => id))
          })
        }
      }
      setAnswered(attemptRows.map((a) => a.question_id))
      {
        // 추가 문제 = DB(study_questions, ChatGPT 등) + 사이트에 탑재된 Claude 문제
        // 같은 문장이 DB에 있으면 DB 쪽만 사용 (SQL로 이미 넣은 경우 중복·기록 분리 방지)
        const dbRows = qs.error ? [] : ((qs.data ?? []) as ExtraRow[])
        const { CLAUDE_ROWS } = await import('./claudeQuestions')
        const dbTexts = new Set(dbRows.map((r) => r.text.trim()))
        const rows = [...dbRows, ...CLAUDE_ROWS.filter((r) => !dbTexts.has(r.text.trim()))].sort((a, b) => a.created_at.localeCompare(b.created_at))
        // 이미 응시(제출)한 모의고사 배치는 일반 학습에도 사용
        const taken = new Set((check(sess) as StudySessionRow[]).filter((x) => isMockState(x.state) && x.state.submittedAt).map((x) => (x.state as MockState).batch))
        const res = registerExtraQuestions(rows, todayKST(), taken)
        const answered = new Set(attemptRows.map((a) => a.question_id))
        setFreshGpt(rows.map((r) => `gpt-${r.id}`).filter((id) => !answered.has(id) && !res.heldBack.has(id) && !res.invalid.some((x) => `gpt-${x.id}` === id)))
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
    for (const table of ['study_progress', 'study_sessions', 'study_profile', 'study_records', 'study_questions', 'study_exams', 'study_plan_settings', 'study_daily_plans', 'study_plan_tasks']) {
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

  // 실전 모의고사: ChatGPT가 회차·문항을 넣으면 바로 반영
  useEffect(() => {
    if (!user || !mockReady) return
    let t: ReturnType<typeof setTimeout> | undefined
    const trigger = () => {
      clearTimeout(t)
      t = setTimeout(async () => {
        const d = await loadMockData()
        if (!d) return
        setMockRounds(d.rounds)
        setMockQuestions(d.questions)
        setMockPassages(d.passages)
        setMockAttempts(d.attempts)
      }, 1200)
    }
    let ch = supabase.channel(`mock-${user.id}`)
    for (const table of ['mock_rounds', 'mock_passages', 'mock_questions', 'mock_attempts']) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
    ch.subscribe()
    return () => {
      clearTimeout(t)
      supabase.removeChannel(ch)
    }
  }, [user, mockReady])

  const rounds = useMemo(() => roundInfos(mockRounds, mockQuestions, mockPassages, mockAttempts), [mockRounds, mockQuestions, mockPassages, mockAttempts])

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

  useEffect(() => {
    enqueueRef.current = enqueue
  }, [enqueue])

  // 저장 대기 중 창을 닫으려 하면 경고
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (queue.current.length) e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [])

  // 지텔프 시험일: 계획에 등록한 가장 가까운 지텔프 시험 → 없으면 프로필 값
  const gtelpExamDate = useMemo(() => {
    const t = todayKST()
    return exams.filter((g) => g.exam_type === 'gtelp' && isOpenExam(g, t)).sort((a, b) => a.exam_date.localeCompare(b.exam_date))[0]?.exam_date ?? profile.gtelp_exam_date ?? null
  }, [exams, profile.gtelp_exam_date])
  const model = useMemo(() => buildModel(progress, attempts, mockAttempts, todayKST(), gtelpExamDate), [progress, attempts, mockAttempts, gtelpExamDate])

  // 응시 완료로 보관 중(남은 지텔프 시험이 없고 자동 계획도 꺼짐)이면 ChatGPT에 새 영어 문제를 요청하지 않음
  const subjects = useSubjectPrefs()
  const prefsLoaded = subjects.loaded
  const paused = !subjects.pref('gtelp').auto_plan && !exams.some((g) => g.exam_type === 'gtelp' && isOpenExam(g, todayKST()))

  // ChatGPT가 읽는 개념별 상태 공유 (13_study_coach.sql 실행 후) — 바뀐 경우에만, 학습 기록 저장과 별도로
  useEffect(() => {
    if (!coachTable || loading || !ready || !prefsLoaded) return
    const rows = coachRows(model).map((r) => (paused ? { ...r, need_new: 0, need_levels: [], next_action: '응시 완료로 보관 중이라 새 문제가 필요 없음' } : r))
    const sig = JSON.stringify(rows)
    if (sig === lastCoach.current) return
    const t = setTimeout(async () => {
      lastCoach.current = sig
      const now = new Date().toISOString()
      const { error } = await supabase.from('study_coach_state').upsert(rows.map((r) => ({ ...r, updated_at: now })), { onConflict: 'user_id,subject,concept_key' })
      if (error) {
        lastCoach.current = ''
        console.warn('학습 상태 공유 실패', error.message)
      }
    }, 4000)
    return () => clearTimeout(t)
  }, [model, coachTable, loading, ready, prefsLoaded, paused])

  const setAttemptMeta = useCallback(
    (id: string, meta: AttemptMeta) => {
      setAttempts((list) => list.map((a) => (a.id === id ? { ...a, ...meta } : a)))
      if (!coachColsAvailable) {
        putMeta(id, meta)
        return
      }
      enqueue('오답 원인', async () => check(await supabase.from('study_attempts').update(meta).eq('id', id)))
    },
    [enqueue],
  )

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
      planReady,
      mockReady,
      mockRounds,
      mockQuestions,
      mockPassages,
      mockAttempts,
      rounds,
      setLocalMockAttempt: (a) =>
        setMockAttempts((list) => {
          const i = list.findIndex((x) => x.id === a.id)
          const n = i < 0 ? [a, ...list] : list.map((x) => (x.id === a.id ? a : x))
          return n.sort((x, y) => y.started_at.localeCompare(x.started_at))
        }),
      exams,
      planSettings,
      dailyPlans,
      planTasks,
      reloadPlan: async () => {
        const d = await loadPlanData()
        if (!d) return
        setPlanReady(true)
        setExams(d.exams)
        setPlanSettings(d.settings)
        setDailyPlans(d.plans)
        setPlanTasks(d.tasks)
      },
      setLocalTask: (t) => setPlanTasks((list) => list.map((x) => (x.id === t.id ? t : x))),
      setLocalExam: (g) =>
        setExams((list) => {
          if ('deleted' in g) return list.filter((x) => x.id !== g.id)
          const i = list.findIndex((x) => x.id === g.id)
          const n = i < 0 ? [...list, g] : list.map((x) => (x.id === g.id ? g : x))
          return n.sort((a, b) => a.exam_date.localeCompare(b.exam_date))
        }),
      recalcSignal,
      requestRecalc: () => setRecalcSignal((n) => n + 1),
      addLocalRecord: (r) => setRecords((list) => [...list, r]),
      reload: load,
      setLocalProgress: (rows) =>
        setProgress((m) => {
          const n = new Map(m)
          for (const r of rows) n.set(r.key, r)
          return n
        }),
      addLocalAttempts: (rows) => setAttempts((a) => [...a, ...rows]),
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
      model,
      gtelpExamDate,
      coachCols,
      setAttemptMeta,
    }),
    [ready, loading, error, profile, progress, sessions, attempts, totalAttempts, records, extra, planReady, mockReady, mockRounds, mockQuestions, mockPassages, mockAttempts, rounds, exams, planSettings, dailyPlans, planTasks, recalcSignal, load, enqueue, pendingWrites, writeError, pump, user, model, gtelpExamDate, coachCols, setAttemptMeta],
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
  /** id를 미리 정해 보내므로 재시도해도 같은 풀이가 두 번 저장되지 않음 */
  async insertAttempts(rows: StudyAttempt[]) {
    if (!rows.length) return
    const clean = rows.map(forDb)
    if (clean.every((r) => r.id)) check(await supabase.from('study_attempts').upsert(clean, { onConflict: 'id', ignoreDuplicates: true }))
    else check(await supabase.from('study_attempts').insert(clean))
  },
  async insertAttempt(a: StudyAttempt) {
    await studyApi.insertAttempts([a])
  },
  async upsertProgress(rows: StudyProgress[]) {
    if (!rows.length) return
    const clean = rows.map(({ id: _id, ...r }) => ({ ...r, updated_at: new Date().toISOString() }))
    check(await supabase.from('study_progress').upsert(clean, { onConflict: 'user_id,key' }))
  },
  async saveExam(g: Partial<StudyExam> & { id?: string }): Promise<StudyExam> {
    const { id, created_at: _c, updated_at: _u, ...rest } = g
    const row = { ...rest, updated_at: new Date().toISOString() }
    const r = id ? await supabase.from('study_exams').update(row).eq('id', id).select('*').single() : await supabase.from('study_exams').insert(row).select('*').single()
    return normExam(check(r) as StudyExam)
  },
  async deleteExam(id: string) {
    check(await supabase.from('study_exams').delete().eq('id', id))
  },
  async saveSettings(s: Partial<PlanSettings> & { exam_id: string }) {
    const { id: _id, ...rest } = s
    check(await supabase.from('study_plan_settings').upsert({ ...rest, updated_at: new Date().toISOString() }, { onConflict: 'user_id,exam_id' }))
  },
  async updateTask(id: string, patch: Partial<PlanTask>) {
    check(await supabase.from('study_plan_tasks').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id))
  },
  async insertTask(t: Omit<PlanTask, 'id'>) {
    return check(await supabase.from('study_plan_tasks').insert(t).select('*').single()) as PlanTask
  },
  async deleteTask(id: string) {
    check(await supabase.from('study_plan_tasks').delete().eq('id', id))
  },
  /** 날짜 예정 시간 = 세부 항목(AI·건너뜀 제외) 시간 합계 */
  async syncPlanMinutes(planId: string) {
    const r = check(await supabase.from('study_plan_tasks').select('kind,status,planned_minutes').eq('plan_id', planId)) as { kind: string; status: string; planned_minutes: number }[]
    const total = r.filter((t) => t.kind !== 'ai' && t.status !== 'skipped').reduce((a, t) => a + t.planned_minutes, 0)
    check(await supabase.from('study_daily_plans').update({ planned_minutes: total, updated_at: new Date().toISOString() }).eq('id', planId))
  },
  async updatePlan(id: string, patch: Partial<DailyPlan>) {
    check(await supabase.from('study_daily_plans').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id))
  },
  async addRecord(r: Omit<StudyRecord, 'id'>) {
    return check(await supabase.from('study_records').insert(r).select('*').single()) as StudyRecord
  },
  today: todayKST,
}
