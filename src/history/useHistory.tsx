// 한국사 학습 데이터 (kh_* 테이블 — 다른 과목과 완전히 분리) · 공부 탭과 한국사 화면이 함께 씀
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useToday } from '../lib/useToday'
import { addDays, todayKST } from '../lib/date'
import { Outbox, dbCheck, newId, type OutboxStatus } from '../lib/outbox'
import { causeOf, type Confidence, type ErrorCause } from '../learn/core'
import { EXAM_GOAL } from './curriculum'
import { buildCatalog, confusedConcept, normConcept, normMockQuestion, normQuestion, normUnit, progressAfter, scheduleAfter, type Catalog, type ContentSet } from './engine'
import { LIMIT_MS, buildHistoryModel, evidenceByConcept, buildConceptModel, type CM, type HistoryModel } from './model'
import { speedsOf, type DayMinutes, type Speeds } from './plan'
import { Q_COLS, WEEKEND_LOCAL, caps, setCaps, fetchPaged, loadMockQuestions, mergeOp, runOp, type Op } from './api'
import { coachRowsOf } from './coach'
import type { KhAttempt, KhConcept, KhMockAttempt, KhMockQuestion, KhMockRound, KhMockStat, KhMode, KhProgress, KhQuestion, KhSession, KhSettings, KhUnitProgress, PlanItem, SessionState } from './types'

export const EMPTY_STATE: SessionState = { idx: 0, qidx: 0, results: {}, extra: {}, order: {}, sec: {}, cards: {} }

export interface AnswerResult {
  id: string
  correct: boolean
  first: boolean
  cause: ErrorCause | null
  confused: KhConcept | null
  before: CM | null
  after: CM | null
}
export interface MockRoundView extends KhMockRound {
  stat: KhMockStat | null
  complete: boolean // 문항 수와 배점 합계가 맞아 응시할 수 있음
  attempts: KhMockAttempt[]
}

interface HistoryCtx {
  ready: boolean // kh_* 테이블 존재 여부 (12 SQL)
  loading: boolean
  mockLoading: boolean // 모의고사 오답 문항을 불러오는 중
  error: string | null
  today: string
  catalog: Catalog
  model: HistoryModel
  speeds: Speeds
  progress: Map<string, KhProgress>
  attempts: KhAttempt[]
  unitProg: Map<string, KhUnitProgress>
  sessions: KhSession[]
  goal: KhSettings // 저장된 설정 + 기본 목표
  minutesOf: DayMinutes
  mockReady: boolean // 15 SQL
  mockRounds: MockRoundView[]
  mockAttempts: KhMockAttempt[]
  save: OutboxStatus
  retrySave: () => void
  reload: (full?: boolean) => Promise<void>
  answer: (q: KhQuestion, chosen: string, o: { hint: boolean; confidence: Confidence | null; mode: KhMode; sessionId: string | null; ms: number }) => AnswerResult
  setCause: (attemptId: string, cause: ErrorCause) => void
  setStage: (unitKey: string, stage: number) => void
  startSession: (plan: PlanItem[], minutes: number) => Promise<KhSession>
  patchSession: (id: string, patch: Partial<KhSession>) => void
  saveGoal: (patch: Partial<KhSettings>) => void
  addMockAttempt: (row: KhMockAttempt) => void
  patchMock: (id: string, patch: Partial<KhMockAttempt>) => void
  finishMock: (row: KhMockAttempt) => void
  saveMockKey: (round: KhMockRound, questions: KhMockQuestion[]) => void
}

const Ctx = createContext<HistoryCtx | null>(null)

const isMissing = (e: { code?: string; message: string } | null) => !!e && (e.code === 'PGRST205' || e.code === '42P01' || e.code === 'PGRST204' || e.code === '42703' || /does not exist|could not find/i.test(e.message))
const localWeekend = () => {
  try {
    const n = Number(localStorage.getItem(WEEKEND_LOCAL))
    return n >= 5 ? n : null
  } catch {
    return null
  }
}
export function effectiveGoal(row: KhSettings | null): KhSettings {
  const base: KhSettings = { exam_date: EXAM_GOAL.exam_date, exam_round: EXAM_GOAL.exam_round, target_grade: EXAM_GOAL.target_grade, target_score: EXAM_GOAL.target_score, daily_minutes: 60, weekend_minutes: 120 }
  if (!row) return { ...base, weekend_minutes: localWeekend() ?? 120 }
  return { exam_date: row.exam_date ?? base.exam_date, exam_round: row.exam_date ? row.exam_round : (row.exam_round ?? base.exam_round), target_grade: row.target_grade, target_score: row.target_score, daily_minutes: row.daily_minutes, weekend_minutes: row.weekend_minutes ?? localWeekend() ?? 120 }
}

const EMPTY_SET: ContentSet = { units: [], concepts: [], questions: [] }
const normProgress = (x: KhProgress): KhProgress => ({ ...x, mastery: Number(x.mastery), level_correct: Array.isArray(x.level_correct) ? x.level_correct : [] })
const normSession = (s: KhSession): KhSession => ({ ...s, plan: Array.isArray(s.plan) ? s.plan : [], state: { ...EMPTY_STATE, ...(s.state ?? {}) } })
const normMock = (m: KhMockAttempt): KhMockAttempt => ({ ...m, answers: m.answers ?? {}, guessed: m.guessed ?? [], flagged: m.flagged ?? [], times: m.times ?? {}, score: m.score == null ? null : Number(m.score) })

interface UserData {
  progress: Map<string, KhProgress>
  attempts: KhAttempt[]
  unitProg: Map<string, KhUnitProgress>
  sessions: KhSession[]
  settings: KhSettings | null
  mocks: KhMockAttempt[]
}
/** 아직 서버에 도착하지 않은 기록을 화면 상태에 덧씌움 */
function overlay(d: UserData, ops: Op[]): UserData {
  const r: UserData = { progress: new Map(d.progress), attempts: [...d.attempts], unitProg: new Map(d.unitProg), sessions: [...d.sessions], settings: d.settings, mocks: [...d.mocks] }
  const upS = (id: string, patch: Partial<KhSession>) => {
    r.sessions = r.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s))
  }
  for (const op of ops) {
    if (op.t === 'attempt') {
      if (!r.attempts.some((a) => a.id === op.row.id)) r.attempts.push(op.row)
    } else if (op.t === 'cause') r.attempts = r.attempts.map((a) => (a.id === op.id ? { ...a, error_cause: op.cause } : a))
    else if (op.t === 'progress') r.progress.set(op.row.concept_key, op.row)
    else if (op.t === 'unit') r.unitProg.set(op.row.unit_key, op.row)
    else if (op.t === 'session_new') {
      if (!r.sessions.some((s) => s.id === op.row.id)) r.sessions.push(op.row)
    } else if (op.t === 'session') upS(op.id, op.patch)
    else if (op.t === 'settings') r.settings = op.row
    else if (op.t === 'mock_new') {
      if (!r.mocks.some((m) => m.id === op.row.id)) r.mocks.push(op.row)
    } else if (op.t === 'mock') r.mocks = r.mocks.map((m) => (m.id === op.id ? { ...m, ...op.patch } : m))
  }
  return r
}

export function HistoryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const today = useToday()
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [builtin, setBuiltin] = useState<ContentSet | null>(null)
  const [db, setDb] = useState<ContentSet>(EMPTY_SET)
  const [data, setData] = useState<UserData>({ progress: new Map(), attempts: [], unitProg: new Map(), sessions: [], settings: null, mocks: [] })
  const [mockReady, setMockReady] = useState(false)
  const [rounds, setRounds] = useState<KhMockRound[]>([])
  const [mockStats, setMockStats] = useState<Map<string, KhMockStat>>(new Map())
  const [mockQs, setMockQs] = useState<KhMockQuestion[]>([])
  const [save, setSave] = useState<OutboxStatus>({ pending: 0, failed: 0, offline: false, error: null })
  const dataRef = useRef(data)
  const change = useCallback((f: (d: UserData) => UserData) => {
    dataRef.current = f(dataRef.current)
    setData(dataRef.current)
  }, [])
  const mut = useRef(0) // 화면에서 기록을 바꾼 횟수 — 불러오는 사이에 바뀌었으면 옛 값으로 덮지 않음
  const box = useRef<Outbox<Op> | null>(null)
  if (user && !box.current) box.current = new Outbox<Op>(`kh-outbox:${user.id}`, runOp, mergeOp, setSave)

  const push = useCallback((label: string, op: Op) => {
    mut.current += 1
    box.current?.push(label, op)
  }, [])

  // 기본 탑재 자료 (STEP 1)
  useEffect(() => {
    import('./content/builtin').then((m) => setBuiltin(m.BUILTIN)).catch(() => setBuiltin(EMPTY_SET))
  }, [])

  const since = useRef<Record<string, string>>({})
  const content = useRef({ units: new Map<string, ContentSet['units'][number]>(), concepts: new Map<string, ContentSet['concepts'][number]>(), questions: new Map<string, KhQuestion>() })
  const lastFull = useRef(0)
  const loadingNow = useRef(false)
  const again = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const load = useCallback(
    async (full = false): Promise<void> => {
      if (!user || loadingNow.current) return
      loadingNow.current = true
      const start = mut.current
      const wantFull = full || !lastFull.current || Date.now() - lastFull.current > 30 * 60000
      if (wantFull) {
        // 끝까지 반영했을 때만 '전체를 불러왔다'고 표시 (중간에 끊긴 뒤 일부만 불러와 진도가 비어 보이지 않게)
        since.current = {}
        lastFull.current = 0
      }
      const pull = async <T extends { updated_at?: string }>(table: string, cols: string, order: string): Promise<T[]> => {
        const from = since.current[table]
        const rows = await fetchPaged<T>((a, b) => {
          let q = supabase.from(table).select(cols)
          if (from) q = q.gt('updated_at', from)
          return q.order(order, { ascending: true }).range(a, b)
        })
        let max = from ?? ''
        for (const r of rows) if (r.updated_at && r.updated_at > max) max = r.updated_at
        // 큰 묶음이 늦게 저장되는 경우를 위해 10분 겹쳐서 다시 확인
        if (max) since.current[table] = new Date(Date.parse(max) - 600000).toISOString()
        return rows
      }
      try {
        await box.current?.settle(5000)
        const waiting = (box.current?.jobs ?? []).map((j) => j.op) // 아직 못 보낸 기록. 불러오는 사이에 도착해도 화면에서 빠지지 않게 덧씌움
        const probe = await supabase.from('kh_settings').select('*').limit(1)
        if (probe.error) {
          if (!isMissing(probe.error)) throw new Error(probe.error.message)
          setReady(false)
          setLoading(false)
          return
        }
        const settingsRow = ((probe.data ?? []) as KhSettings[])[0] ?? null
        const attemptsFrom = wantFull ? null : new Date(Date.now() - 2 * 86400000).toISOString()
        const [us, cs, qs, pr, at, up, ss, coach, weekendProbe, coachT, mr] = await Promise.all([
          pull<Record<string, unknown> & { updated_at?: string }>('kh_units', '*', 'unit_key'),
          pull<Record<string, unknown> & { updated_at?: string }>('kh_concepts', '*', 'concept_key'),
          pull<Record<string, unknown> & { updated_at?: string }>('kh_questions', Q_COLS, 'question_key'),
          fetchPaged<KhProgress>((a, b) => supabase.from('kh_progress').select('*').order('concept_key', { ascending: true }).range(a, b)),
          fetchPaged<KhAttempt>((a, b) => {
            let q = supabase.from('kh_attempts').select('*')
            if (attemptsFrom) q = q.gte('answered_at', attemptsFrom)
            return q.order('answered_at', { ascending: false }).range(a, b)
          }),
          fetchPaged<KhUnitProgress>((a, b) => supabase.from('kh_unit_progress').select('*').order('unit_key', { ascending: true }).range(a, b)),
          pull<KhSession>('kh_sessions', '*', 'started_at'),
          supabase.from('kh_attempts').select('confidence,error_cause,time_limit_ms').limit(1),
          settingsRow ? null : supabase.from('kh_settings').select('weekend_minutes').limit(1),
          supabase.from('study_coach_state').select('concept_key').limit(1),
          supabase.from('kh_mock_rounds').select('*').order('created_at', { ascending: true }),
        ])
        // '없음'으로 확인됐을 때만 없는 것으로 (잠깐 끊긴 오류는 마지막으로 확인한 값 유지)
        const has = (r: { error: { code?: string; message: string } | null } | null, was: boolean) => (r?.error ? (isMissing(r.error) ? false : was) : true)
        setCaps({ coachCols: has(coach, caps.coachCols), weekend: settingsRow ? 'weekend_minutes' in settingsRow : has(weekendProbe, caps.weekend), coachTable: has(coachT, caps.coachTable), mock: has(mr, caps.mock) })
        if (wantFull) content.current = { units: new Map(), concepts: new Map(), questions: new Map() }
        for (const r of us) content.current.units.set(String(r.unit_key), normUnit(r))
        for (const r of cs) content.current.concepts.set(String(r.concept_key), normConcept(r))
        for (const r of qs) content.current.questions.set(String(r.question_key), normQuestion(r))
        if (us.length || cs.length || qs.length || wantFull) setDb({ units: [...content.current.units.values()], concepts: [...content.current.concepts.values()], questions: [...content.current.questions.values()] })

        // 실전 모의고사 (15 SQL 이후)
        let mocks: KhMockAttempt[] = dataRef.current.mocks
        if (caps.mock) {
          if (mr.error) throw new Error(mr.error.message)
          setRounds((mr.data ?? []) as KhMockRound[])
          const [stat, ma] = await Promise.all([
            fetchPaged<{ round_key: string; question_no: number; points: number; answer_only: boolean }>((a, b) => supabase.from('kh_mock_questions').select('round_key,question_no,points,answer_only').order('round_key', { ascending: true }).order('question_no', { ascending: true }).range(a, b)),
            fetchPaged<KhMockAttempt>((a, b) => supabase.from('kh_mock_attempts').select('*').order('started_at', { ascending: false }).range(a, b)),
          ])
          const st = new Map<string, KhMockStat>()
          for (const r of stat) {
            const x = st.get(r.round_key) ?? { round_key: r.round_key, n: 0, points: 0, answerOnly: false }
            st.set(r.round_key, { ...x, n: x.n + 1, points: x.points + Number(r.points), answerOnly: x.answerOnly || r.answer_only === true })
          }
          setMockStats(st)
          mocks = ma.map(normMock)
        }
        setMockReady(caps.mock)

        if (mut.current !== start) {
          // 불러오는 사이에 문제를 풀었음 → 기록은 그대로 두고 잠시 뒤 다시 확인
          clearTimeout(again.current)
          again.current = setTimeout(() => load(), 4000)
        } else {
          change((d) => {
            const byId = new Map<string, KhAttempt>()
            if (!wantFull) for (const a of d.attempts) byId.set(a.id ?? `${a.question_key}|${a.answered_at}`, a)
            for (const a of at) byId.set(a.id ?? `${a.question_key}|${a.answered_at}`, a)
            const sm = new Map<string, KhSession>(wantFull ? [] : d.sessions.map((s) => [s.id, s]))
            for (const s of ss) sm.set(s.id, normSession(s))
            const fresh: UserData = {
              progress: new Map(pr.map((x) => [x.concept_key, normProgress(x)])),
              attempts: [...byId.values()].sort((a, b) => a.answered_at.localeCompare(b.answered_at)),
              unitProg: new Map(up.map((x) => [x.unit_key, x])),
              sessions: [...sm.values()].sort((a, b) => a.started_at.localeCompare(b.started_at)),
              settings: settingsRow,
              mocks,
            }
            return overlay(fresh, waiting)
          })
          if (wantFull) lastFull.current = Date.now()
        }
        setReady(true)
        setError(null)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      } finally {
        loadingNow.current = false
        setLoading(false)
      }
    },
    [user, change],
  )
  useEffect(() => {
    load(true)
    return () => clearTimeout(again.current)
  }, [load])

  // 연결이 돌아오면 밀린 저장부터 · 화면으로 돌아오면 새로 확인
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined
    const trigger = () => {
      clearTimeout(t)
      t = setTimeout(() => load(), 800)
    }
    const online = () => {
      box.current?.flush()
      trigger()
    }
    const vis = () => document.visibilityState === 'visible' && online()
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', vis)
    let ch: ReturnType<typeof supabase.channel> | undefined
    if (user && ready) {
      ch = supabase.channel(`kh-${user.id}`)
      for (const table of ['kh_units', 'kh_concepts', 'kh_questions']) ch = ch.on('postgres_changes', { event: '*', schema: 'public', table }, trigger)
      ch.subscribe()
    }
    return () => {
      clearTimeout(t)
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', vis)
      if (ch) supabase.removeChannel(ch)
    }
  }, [user, ready, load])
  useEffect(() => () => box.current?.stop(), [])

  // 기본 탑재 자료가 DB에 없으면 한 번 등록 (ChatGPT가 기존 개념 키를 볼 수 있도록) — 이미 있는 키는 건드리지 않음
  const synced = useRef(false)
  useEffect(() => {
    if (!ready || loading || !builtin || synced.current) return
    synced.current = true
    const us = builtin.units.filter((x) => !db.units.some((y) => y.unit_key === x.unit_key))
    const haveC = new Set(db.concepts.map((x) => x.concept_key))
    const haveQ = new Set(db.questions.map((x) => x.question_key))
    const cs = builtin.concepts.filter((x) => !haveC.has(x.concept_key))
    const qs = builtin.questions.filter((x) => !haveQ.has(x.question_key))
    if (!us.length && !cs.length && !qs.length) return
    ;(async () => {
      try {
        if (us.length) dbCheck(await supabase.from('kh_units').upsert(us, { onConflict: 'user_id,unit_key', ignoreDuplicates: true }))
        if (cs.length) dbCheck(await supabase.from('kh_concepts').upsert(cs, { onConflict: 'user_id,concept_key', ignoreDuplicates: true }))
        if (qs.length) dbCheck(await supabase.from('kh_questions').upsert(qs, { onConflict: 'user_id,question_key', ignoreDuplicates: true }))
      } catch (e) {
        console.warn('한국사 기본 자료 등록 실패', e)
      }
    })()
  }, [ready, loading, builtin, db])

  // 틀리거나 찍은 문항이 있는 회차의 문제 (오답 복습용). 다 불러오기 전에 계획을 만들면 모의고사 오답이 빠지므로 첫 화면은 기다림
  const needRounds = useMemo(() => [...new Set(data.mocks.filter((m) => m.status === 'submitted' && m.kind === 'original' && m.result?.items.some((i) => !i.correct || i.guessed)).map((m) => m.round_key))], [data.mocks])
  const [settled, setSettled] = useState<Set<string>>(new Set())
  const asked = useRef(new Set<string>())
  const mockLoading = needRounds.some((k) => !settled.has(k))
  useEffect(() => {
    for (const k of needRounds) {
      if (asked.current.has(k)) continue
      asked.current.add(k)
      loadMockQuestions(k)
        .then((xs) => setMockQs((old) => [...old.filter((q) => q.round_key !== k), ...xs.map(normMockQuestion)]))
        .catch(() => asked.current.delete(k)) // 다음에 다시 불러옴
        .finally(() => setSettled((s) => new Set([...s, k])))
    }
  }, [needRounds])
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (!loading && !mockLoading) setOpened(true)
  }, [loading, mockLoading])

  const catalog = useMemo(() => buildCatalog(builtin ?? EMPTY_SET, db, mockQs), [builtin, db, mockQs])
  const model = useMemo(() => buildHistoryModel({ cat: catalog, attempts: data.attempts, mocks: data.mocks, progress: data.progress, unitProg: data.unitProg, sessions: data.sessions, today }), [catalog, data, today])
  const speeds = useMemo(() => speedsOf(data.attempts, data.sessions), [data.attempts, data.sessions])
  const goal = useMemo(() => effectiveGoal(data.settings), [data.settings])
  const minutesOf = useMemo<DayMinutes>(() => ({ weekday: goal.daily_minutes, weekend: goal.weekend_minutes ?? 120 }), [goal])
  const live = useRef({ catalog, model, goal })
  live.current = { catalog, model, goal }

  // 시험 목표가 아직 저장되지 않았으면 처음 한 번 저장 (제82회 심화 · 목표 80점)
  const goalSaved = useRef(false)
  useEffect(() => {
    if (!ready || loading || error || data.settings || goalSaved.current) return
    goalSaved.current = true
    const row = effectiveGoal(null)
    change((d) => ({ ...d, settings: row }))
    push('시험 목표', { t: 'settings', row })
  }, [ready, loading, error, data.settings, change, push])

  // ChatGPT가 읽는 개념별 상태 (study_coach_state) — 바뀐 경우에만
  const coachSig = useRef('')
  useEffect(() => {
    if (!ready || loading || !caps.coachTable || !data.attempts.length) return
    const rows = coachRowsOf(model)
    const sig = JSON.stringify(rows)
    if (sig === coachSig.current) return
    const t = setTimeout(async () => {
      coachSig.current = sig
      const now = new Date().toISOString()
      const r = await supabase.from('study_coach_state').upsert(rows.map((x) => ({ ...x, updated_at: now })), { onConflict: 'user_id,subject,concept_key' })
      if (r.error) coachSig.current = ''
    }, 5000)
    return () => clearTimeout(t)
  }, [model, ready, loading, data.attempts.length])

  // ───────── 기록 ─────────
  const answer = useCallback<HistoryCtx['answer']>(
    (q, chosen, o) => {
      const d = dataRef.current
      const { catalog: cat, goal: g } = live.current
      const day = todayKST()
      const now = new Date().toISOString()
      const correct = chosen === q.answer
      const ms = Math.min(Math.max(0, Math.round(o.ms)), 3600000)
      // 바로 앞 답까지 반영한 최신 상태로 계산
      const { byConcept, seen } = evidenceByConcept(d.attempts, d.mocks)
      const c = cat.conceptMap.get(q.concept_key)
      const prev = d.progress.get(q.concept_key)
      const before = c ? buildConceptModel(c, byConcept.get(c.concept_key) ?? [], cat, seen, prev) : null
      const confused = correct ? null : confusedConcept(q, chosen, cat)
      const limit = o.mode === 'real' ? LIMIT_MS[4] : null
      const cause = causeOf({ correct, hint: o.hint, confidence: o.confidence, timeMs: ms, timeLimitMs: limit, confusedWith: confused?.concept_key ?? null, strongConcept: (before?.verified ?? 0) >= 3 || (before?.mastery ?? 0) >= 0.7 })
      const id = newId()
      const row: KhAttempt = { id, question_key: q.question_key, concept_key: q.concept_key, level: q.level, correct, used_hint: o.hint, chosen, mode: o.mode, session_id: o.sessionId, time_ms: ms, study_date: day, answered_at: now, confidence: o.confidence, error_cause: cause, time_limit_ms: limit }
      push('문제 풀이', { t: 'attempt', row })
      let after: CM | null = null
      let first = !seen.has(q.question_key)
      if (c && before) {
        const r = progressAfter(prev, before, q, { correct, hint: o.hint, confidence: o.confidence, ms, mode: o.mode, today: day, now, examDate: g.exam_date }, cat, seen)
        after = r.model
        first = r.first
        push('개념 진도', { t: 'progress', row: r.row })
        change((x) => ({ ...x, attempts: [...x.attempts, row], progress: new Map(x.progress).set(r.row.concept_key, r.row) }))
      } else change((x) => ({ ...x, attempts: [...x.attempts, row] }))
      return { id, correct, first, cause, confused, before, after }
    },
    [push, change],
  )
  const setCause = useCallback<HistoryCtx['setCause']>(
    (id, cause) => {
      change((d) => ({ ...d, attempts: d.attempts.map((a) => (a.id === id ? { ...a, error_cause: cause } : a)) }))
      push('오답 원인', { t: 'cause', id, cause })
    },
    [push, change],
  )
  const setStage = useCallback<HistoryCtx['setStage']>(
    (unitKey, stage) => {
      const prev = dataRef.current.unitProg.get(unitKey)
      if ((prev?.stage ?? 0) >= stage) return
      const now = new Date().toISOString()
      const row: KhUnitProgress = { unit_key: unitKey, stage, started_at: prev?.started_at ?? now, completed_at: stage >= 4 ? now : (prev?.completed_at ?? null) }
      change((d) => ({ ...d, unitProg: new Map(d.unitProg).set(unitKey, row) }))
      push('단원 진도', { t: 'unit', row })
    },
    [push, change],
  )
  const patchSession = useCallback<HistoryCtx['patchSession']>(
    (id, patch) => {
      change((d) => ({ ...d, sessions: d.sessions.map((s) => (s.id === id ? { ...s, ...patch, updated_at: new Date().toISOString() } : s)) }))
      push('학습 진행', { t: 'session', id, patch })
    },
    [push, change],
  )
  const startSession = useCallback<HistoryCtx['startSession']>(
    async (plan, minutes) => {
      const day = todayKST()
      // 다른 기기에서 이미 시작한 오늘의 학습이 있으면 그것을 이어서 (중복 생성 방지)
      try {
        const r = await supabase.from('kh_sessions').select('*').eq('study_date', day).eq('status', 'in_progress').order('started_at', { ascending: false }).limit(1)
        const other = ((r.data ?? []) as KhSession[])[0]
        if (!r.error && other) {
          const s = normSession(other)
          change((d) => ({ ...d, sessions: [...d.sessions.filter((x) => x.id !== s.id), s] }))
          return s
        }
      } catch {
        /* 연결이 안 되면 기기에서 먼저 시작 */
      }
      const now = new Date().toISOString()
      const row: KhSession = { id: newId(), study_date: day, minutes, plan, state: EMPTY_STATE, status: 'in_progress', seconds: 0, started_at: now, finished_at: null, updated_at: now }
      change((d) => ({ ...d, sessions: [...d.sessions, row] }))
      push('오늘의 학습', { t: 'session_new', row })
      return row
    },
    [push, change],
  )
  const saveGoal = useCallback<HistoryCtx['saveGoal']>(
    (patch) => {
      const row = { ...effectiveGoal(dataRef.current.settings), ...patch }
      change((d) => ({ ...d, settings: row }))
      push('시험 목표', { t: 'settings', row })
    },
    [push, change],
  )
  const addMockAttempt = useCallback<HistoryCtx['addMockAttempt']>(
    (row) => {
      change((d) => ({ ...d, mocks: [row, ...d.mocks.filter((m) => m.id !== row.id)] }))
      push('모의고사', { t: 'mock_new', row })
    },
    [push, change],
  )
  const patchMock = useCallback<HistoryCtx['patchMock']>(
    (id, patch) => {
      change((d) => ({ ...d, mocks: d.mocks.map((m) => (m.id === id ? { ...m, ...patch } : m)) }))
      push('모의고사 답안', { t: 'mock', id, patch })
    },
    [push, change],
  )
  /** 채점 결과 저장 + 틀리거나 찍은 문항의 개념을 내일 복습으로 */
  const finishMock = useCallback<HistoryCtx['finishMock']>(
    (row) => {
      const d0 = dataRef.current
      const { id, ...patch } = row
      const mocks = d0.mocks.some((m) => m.id === id) ? d0.mocks.map((m) => (m.id === id ? row : m)) : [row, ...d0.mocks]
      push('모의고사 채점', { t: 'mock', id, patch })
      const progress = new Map(d0.progress)
      const { catalog: cat, goal: g } = live.current
      const { byConcept, seen } = evidenceByConcept(d0.attempts, mocks)
      const touched = new Set((row.result?.items ?? []).filter((i) => i.concept_key && (!i.correct || i.guessed)).map((i) => i.concept_key!))
      for (const key of touched) {
        const c = cat.conceptMap.get(key)
        const prev = progress.get(key)
        if (!c || !prev || prev.box === 0) continue // 아직 안 배운 개념은 단원을 배울 때 처음부터
        const wrong = row.result!.items.some((i) => i.concept_key === key && !i.correct)
        const sch = scheduleAfter({ box: prev.box, due: prev.next_review_on }, { correct: !wrong, hint: false, confidence: wrong ? null : 'guess', ms: null, mode: 'real', today: todayKST(), now: '', examDate: g.exam_date, level: 4, weak: true })
        const m = buildConceptModel(c, byConcept.get(key) ?? [], cat, seen, { ...prev, box: sch.box, next_review_on: sch.due })
        const next: KhProgress = { ...prev, level: m.level, verified_level: m.verified, mastery: m.mastery, box: sch.box, next_review_on: sch.due, weak: m.weak, last_wrong_at: wrong ? new Date().toISOString() : prev.last_wrong_at }
        progress.set(key, next)
        push('개념 진도', { t: 'progress', row: next })
      }
      change((d) => ({ ...d, mocks, progress }))
    },
    [push, change],
  )
  const saveMockKey = useCallback<HistoryCtx['saveMockKey']>(
    (round, questions) => {
      setRounds((rs) => [...rs.filter((r) => r.round_key !== round.round_key), round])
      setMockStats((m) => new Map(m).set(round.round_key, { round_key: round.round_key, n: questions.length, points: questions.reduce((a, q) => a + q.points, 0), answerOnly: true }))
      push('기출 정답표', { t: 'mock_key', round, questions })
    },
    [push],
  )

  const mockRounds = useMemo<MockRoundView[]>(
    () =>
      rounds
        .filter((r) => r.active !== false)
        .map((r) => {
          const stat = mockStats.get(r.round_key) ?? null
          return { ...r, stat, complete: !!stat && stat.n === r.total_questions && stat.points === r.total_points, attempts: data.mocks.filter((m) => m.round_key === r.round_key) }
        }),
    [rounds, mockStats, data.mocks],
  )

  const value = useMemo<HistoryCtx>(
    () => ({
      ready,
      loading: loading || !builtin || !opened,
      mockLoading,
      error,
      today,
      catalog,
      model,
      speeds,
      progress: data.progress,
      attempts: data.attempts,
      unitProg: data.unitProg,
      sessions: data.sessions,
      goal,
      minutesOf,
      mockReady,
      mockRounds,
      mockAttempts: data.mocks,
      save,
      retrySave: () => box.current?.retry(),
      reload: load,
      answer,
      setCause,
      setStage,
      startSession,
      patchSession,
      saveGoal,
      addMockAttempt,
      patchMock,
      finishMock,
      saveMockKey,
    }),
    [ready, loading, builtin, opened, mockLoading, error, today, catalog, model, speeds, data, goal, minutesOf, mockReady, mockRounds, save, load, answer, setCause, setStage, startSession, patchSession, saveGoal, addMockAttempt, patchMock, finishMock, saveMockKey],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useHistory() {
  const c = useContext(Ctx)
  if (!c) throw new Error('HistoryProvider 안에서만 사용할 수 있어요')
  return c
}

/** 이어서 할 학습: 오늘 시작한 것, 또는 자정을 넘겨 4시간 안에 이어 하는 어제의 학습 */
export function openSession(sessions: KhSession[], today: string, now = Date.now()): KhSession | null {
  const xs = sessions.filter((s) => s.status === 'in_progress')
  const t = xs.filter((s) => s.study_date === today).at(-1)
  if (t) return t
  const y = xs.filter((s) => s.study_date === addDays(today, -1)).at(-1)
  return y && now - Date.parse(y.updated_at ?? y.started_at) < 4 * 3600000 ? y : null
}
