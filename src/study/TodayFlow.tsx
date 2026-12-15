import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, BookOpen, BrainCircuit, CalendarDays, CheckCircle2, Circle, ClipboardCheck, Clock, Headphones, Loader2, Pause, Play, Repeat, SkipForward, Target, Trophy, XCircle } from 'lucide-react'
import { Card, ErrorText, PageTitle, Progress, cx } from '../components/ui'
import { addDays, diffDays, fmtMD, todayKST, weekdayKo } from '../lib/date'
import { useStudy, studyApi } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { usePlan } from './planHooks'
import { runPlanFor, type RunPlan } from './todayFlow'
import { ResultForm, TaskTimer } from './planParts'
import { newMockState } from './mock'
import { CONCEPT_MAP } from './content'
import { KIND_LABEL, PHASE_LABEL, type PlanTask, type TaskKind } from './goals'
import { isMockState, type MockState, type SessionState } from './types'
import { fmtHM } from './stats'
import { mockApi } from './mockApi'
import { useSubjectPrefs } from '../subjects/prefs'
import { NextSubject } from '../subjects/SubjectHub'

const EXTERNAL: TaskKind[] = ['listening', 'reading', 'full_mock', 'exam', 'custom']
const ICON: Partial<Record<TaskKind, typeof Play>> = { review: Repeat, wrong: XCircle, learn: BookOpen, focus: Target, mixed_review: Repeat, grammar_set: ClipboardCheck, mock: ClipboardCheck, full_mock: ClipboardCheck, listening: Headphones, reading: BookOpen, ai: BrainCircuit, exam: Trophy, formula: Repeat }

// '나중에 하기'로 미룬 항목 (오늘 하루 · 이 기기 화면 설정)
const dkey = (d: string) => `today-deferred:${d}`
const readDeferred = (d: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(dkey(d)) ?? '[]') as string[]
  } catch {
    return []
  }
}

export default function TodayFlow() {
  const st = useStudy()
  const plan = usePlan()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const auto = sp.get('auto') === '1'
  const { today, exam, todayPlan } = plan
  const [deferred, setDeferred] = useState<string[]>(() => readDeferred(todayKST()))
  const [result, setResult] = useState<PlanTask | null>(null)
  const { startBlocks, busy, err } = useStartStudy()
  const [mockErr, setMockErr] = useState<string | null>(null)
  const synced = useRef(false)
  const requested = useRef(false)

  const tasks = useMemo(() => (todayPlan ? plan.tasksOf(todayPlan.id) : []), [todayPlan, plan])
  const { aiManual } = useSubjectPrefs()
  const flowData = { progress: st.progress, attempts: st.attempts, sessions: st.sessions, mockBatches: st.extra?.mockBatches ?? [], today, rounds: st.rounds }
  const doneOf = (t: PlanTask) => t.status === 'done' || (!EXTERNAL.includes(t.kind) && plan.evalOf(t).p >= 1)
  // AI 개발 공부를 '수동'으로 설정했으면 자동 순서에서 빼고 원할 때만 시작
  const current = tasks.find((t) => t.status === 'todo' && !doneOf(t) && !deferred.includes(t.id) && !(aiManual && t.kind === 'ai')) ?? null
  const rp: RunPlan | null = current ? runPlanFor(current, flowData) : null

  // 실제 기록으로 끝난 항목(예: AI 시간 채움)은 완료로 저장 — 청취·독해 등 직접 입력이 필요한 항목은 제외
  useEffect(() => {
    for (const t of tasks) {
      if (t.status !== 'todo' || EXTERNAL.includes(t.kind) || plan.evalOf(t).p < 1) continue
      const patch = { status: 'done' as const, done_at: new Date().toISOString(), done_source: 'auto' as const }
      st.setLocalTask({ ...t, ...patch })
      st.enqueue('완료 반영', () => studyApi.updateTask(t.id, patch))
    }
  }, [tasks, plan, st])
  // 예정 시간 = 세부 항목 시간 합계
  useEffect(() => {
    if (!todayPlan || synced.current) return
    const sum = tasks.filter((t) => t.kind !== 'ai' && t.status !== 'skipped').reduce((a, t) => a + t.planned_minutes, 0)
    if (tasks.length && sum !== todayPlan.planned_minutes) {
      synced.current = true
      st.enqueue('예정 시간', async () => {
        await studyApi.syncPlanMinutes(todayPlan.id)
        await st.reloadPlan()
      })
    }
  }, [todayPlan, tasks, st])
  // 오늘 계획이 아직 없으면 한 번 만들기 요청
  useEffect(() => {
    if (st.planReady && exam && !todayPlan && !requested.current && !st.loading) {
      requested.current = true
      st.requestRecalc()
    }
  }, [st, exam, todayPlan])

  const defer = (id: string) => {
    const next = [...new Set([...deferred, id])]
    setDeferred(next)
    try {
      localStorage.setItem(dkey(today), JSON.stringify(next))
    } catch {
      /* 무시 */
    }
  }
  const undefer = (id: string) => {
    const next = deferred.filter((x) => x !== id)
    setDeferred(next)
    try {
      localStorage.setItem(dkey(today), JSON.stringify(next))
    } catch {
      /* 무시 */
    }
  }

  // 진행 중이던(이어서 할) 세션
  const linkedSession = (t: PlanTask) => st.sessions.find((s) => s.status === 'active' && !isMockState(s.state) && (s.state as SessionState).v === 1 && (s.state as SessionState).planTaskId === t.id && !(s.state as SessionState).finished)
  const linkedMock = (t: PlanTask) => st.sessions.find((s) => isMockState(s.state) && (s.state as MockState).planTaskId === t.id && !(s.state as MockState).submittedAt)
  const todayMock = st.sessions.filter((s) => isMockState(s.state) && (s.state as MockState).submittedAt && s.study_date === today).map((s) => (s.state as MockState).result!).at(-1)

  async function startMock(t: PlanTask, batch: string) {
    setMockErr(null)
    const open = linkedMock(t)
    if (open) return nav(`/study/mock/${open.id}`)
    const b = st.extra?.mockBatches.find((x) => x.batch === batch)
    if (!b) return setMockErr('모의고사 회차를 찾을 수 없어요.')
    try {
      const row = await studyApi.createSession({ study_date: today, mode: 'retry', planned_minutes: 20, active_seconds: 0, status: 'active', state: { ...newMockState(b), planTaskId: t.id }, answered: 0, correct: 0 })
      st.setLocalSession(row)
      nav(`/study/mock/${row.id}`)
    } catch (e) {
      setMockErr(e instanceof Error ? e.message : String(e))
    }
  }

  // 회차별 실전 모의고사 (문법·독해) — 이 항목에서 시작한 응시가 있으면 이어서
  const linkedRound = (t: PlanTask) => st.mockAttempts.find((a) => a.status === 'in_progress' && a.plan_task_id === t.id)
  async function startRound(t: PlanTask, r: Extract<RunPlan, { type: 'round' }>) {
    setMockErr(null)
    const open = linkedRound(t)
    if (open) return nav(`/study/exam/${open.id}`)
    const round = st.mockRounds.find((x) => x.round_key === r.roundKey)
    if (!round) return setMockErr('모의고사 회차를 찾을 수 없어요.')
    try {
      const a = await mockApi.createAttempt(round, r.mode, t.id)
      st.setLocalMockAttempt(a)
      nav(`/study/exam/${a.id}`)
    } catch (e) {
      setMockErr(e instanceof Error ? e.message : String(e))
    }
  }

  function run(t: PlanTask, r: RunPlan) {
    if (r.type === 'round') return startRound(t, r)
    if (r.type === 'session') {
      const open = linkedSession(t)
      if (open) return nav(`/study/session/${open.id}`)
      return startBlocks(r.blocks, `오늘의 학습 · ${t.title}`, t.planned_minutes, t.id)
    }
    if (r.type === 'mock') return startMock(t, r.batch)
  }

  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  const back = (
    <Link to="/study" className="btn-ghost">
      <ArrowLeft size={16} />
      공부 탭
    </Link>
  )
  if (!st.planReady || !exam)
    return (
      <div className="space-y-4">
        <PageTitle title="오늘의 학습" action={back} />
        <Card>
          <p className="text-sm text-zinc-500">시험 목표와 학습 계획이 없어요.</p>
          <Link to="/study/plan" className="btn-primary mt-3">
            시험 목표 · 계획 설정
          </Link>
        </Card>
      </div>
    )
  if (!todayPlan)
    return (
      <div className="space-y-4">
        <PageTitle title="오늘의 학습" action={back} />
        <Card>
          <p className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 size={15} className="animate-spin" /> 오늘 계획을 만드는 중이에요…
          </p>
        </Card>
      </div>
    )

  const active = tasks.filter((t) => t.status !== 'skipped' && !(aiManual && t.kind === 'ai'))
  const doneN = active.filter(doneOf).length
  const studySec = st.sessions.filter((s) => s.study_date === today).reduce((a, s) => a + (s.active_seconds ?? 0), 0) + tasks.filter((t) => EXTERNAL.includes(t.kind) && t.status === 'done').reduce((a, t) => a + (t.result?.seconds ?? 0), 0)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTitle title="오늘의 학습" sub={`${exam.exam_name} D-${diffDays(exam.exam_date, today)} · ${fmtMD(today)} (${weekdayKo(today)}) · ${PHASE_LABEL[todayPlan.phase] ?? todayPlan.phase}`} action={back} />

      <section className="card p-4">
        {todayPlan.goal_text && <p className="text-sm font-medium">{todayPlan.goal_text}</p>}
        <div className="mt-3 flex items-center gap-3 text-sm">
          <Progress value={active.length ? doneN / active.length : 0} className="flex-1" color="var(--c-run)" />
          <span className="tabular-nums text-zinc-500">
            {doneN}/{active.length}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-zinc-500">
          <span>
            <Clock size={11} className="mr-0.5 inline" />
            시험 공부 {Math.round(studySec / 60)}/{todayPlan.planned_minutes}분
          </span>
          {todayPlan.ai_minutes > 0 && <span>AI {Math.round((plan.aiByDate.get(today) ?? 0) / 60)}/{todayPlan.ai_minutes}분</span>}
        </div>
        <ol className="mt-3 space-y-1">
          {tasks.map((t, i) => {
            const d = doneOf(t)
            const Icon = ICON[t.kind] ?? Circle
            const isCur = current?.id === t.id
            return (
              <li key={t.id} className={cx('flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm', isCur && 'bg-blue-50 font-medium dark:bg-blue-950/40')}>
                <span className="w-4 text-right text-xs tabular-nums text-zinc-400">{i + 1}</span>
                {d ? <CheckCircle2 size={16} className="shrink-0 text-emerald-600" /> : t.status === 'skipped' ? <SkipForward size={16} className="shrink-0 text-zinc-400" /> : <Icon size={16} className={cx('shrink-0', isCur ? 'text-blue-600' : 'text-zinc-400')} />}
                <span className={cx('min-w-0 flex-1 truncate', (d || t.status === 'skipped') && 'text-zinc-500')}>{t.title}</span>
                {aiManual && t.kind === 'ai' && !d && (
                  <Link to="/ai" className="shrink-0 rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    수동 · 원할 때
                  </Link>
                )}
                {deferred.includes(t.id) && !d && (
                  <button className="text-xs text-blue-600 underline" onClick={() => undefer(t.id)}>
                    나중에 → 지금
                  </button>
                )}
                {d && t.result?.total != null && (
                  <span className="text-xs tabular-nums text-zinc-500">
                    {t.result.correct}/{t.result.total}
                  </span>
                )}
                <span className="w-10 text-right text-xs tabular-nums text-zinc-500">{t.planned_minutes ? `${t.planned_minutes}분` : ''}</span>
              </li>
            )
          })}
        </ol>
      </section>

      {current && rp ? (
        <CurrentTask
          key={current.id}
          task={current}
          rp={rp}
          auto={auto}
          busy={busy}
          resumable={!!linkedSession(current) || !!linkedMock(current) || !!linkedRound(current)}
          onRun={() => run(current, rp)}
          onStopAuto={() => setSp({}, { replace: true })}
          onDefer={() => defer(current.id)}
          onResult={() => setResult(current)}
          onManualDone={() =>
            st.enqueue('완료 표시', async () => {
              await studyApi.updateTask(current.id, { status: 'done', done_at: new Date().toISOString(), done_source: 'manual' })
              await st.reloadPlan()
            })
          }
          onMock={(batch) => startMock(current, batch)}
          aiSec={plan.aiByDate.get(today) ?? 0}
          grammarMock={todayMock ? `${todayMock.correct}/${todayMock.total}` : null}
          error={err ?? mockErr}
        />
      ) : (
        <DaySummary plan={plan} deferred={deferred} onUndefer={undefer} studySec={studySec} />
      )}
      <ResultForm task={result} onClose={() => setResult(null)} grammarPrefill={result?.kind === 'full_mock' && todayMock ? { correct: todayMock.correct, total: todayMock.total } : null} />
    </div>
  )
}

function CurrentTask(props: {
  task: PlanTask
  rp: RunPlan
  auto: boolean
  busy: boolean
  resumable: boolean
  onRun: () => void
  onStopAuto: () => void
  onDefer: () => void
  onResult: () => void
  onManualDone: () => void
  onMock: (batch: string) => void
  aiSec: number
  grammarMock: string | null
  error: string | null
}) {
  const { task: t, rp } = props
  const nav = useNavigate()
  const runnable = rp.type === 'session' || rp.type === 'mock' || rp.type === 'round'
  const [left, setLeft] = useState(3)
  const [paused, setPaused] = useState(!props.auto)
  const fired = useRef(false)
  const onRun = useRef(props.onRun)
  onRun.current = props.onRun
  useEffect(() => {
    if (!runnable || paused || fired.current) return
    if (left <= 0) {
      fired.current = true
      onRun.current()
      return
    }
    const i = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(i)
  }, [left, paused, runnable])
  useEffect(() => {
    if (props.error) setPaused(true)
  }, [props.error])
  const Icon = ICON[t.kind] ?? Circle
  const skills = t.skills.filter((s) => CONCEPT_MAP.has(s))
  return (
    <section className="card overflow-hidden">
      <div className="bg-blue-600 p-5 text-white">
        <div className="flex items-center gap-2 text-sm opacity-90">
          <Icon size={16} /> 지금 할 학습 · {KIND_LABEL[t.kind]}
        </div>
        <div className="mt-1 text-xl font-bold">{t.title}</div>
        <div className="mt-1 text-sm opacity-90">
          {t.planned_minutes ? `${t.planned_minutes}분` : ''}
          {rp.type === 'session' && ` · ${Math.min(rp.planned, rp.available)}문제`}
          {rp.type === 'mock' && ' · 26문제 · 20분'}
          {rp.type === 'round' && ` · ${rp.count}문항 · ${rp.minutes}분`}
          {t.target_correct ? ` · 목표 ${t.target_correct}개 이상` : ''}
        </div>
        {skills.length > 0 && <div className="mt-1 text-xs opacity-90">유형: {skills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ')}</div>}
      </div>
      <div className="space-y-3 p-4">
        {t.note && <p className="text-sm text-zinc-600 dark:text-zinc-400">{t.note}</p>}
        {rp.notes.map((n, i) => (
          <p key={i} className={cx('flex items-start gap-1.5 text-sm', n.includes('부족') || n.includes('없어') ? 'text-amber-700 dark:text-amber-400' : 'text-zinc-600 dark:text-zinc-400')}>
            {(n.includes('부족') || n.includes('없어')) && <AlertTriangle size={15} className="mt-0.5 shrink-0" />}
            {n}
          </p>
        ))}
        {rp.type === 'session' && rp.shortage > 0 && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            계획 {rp.planned}문제 중 <b>{rp.shortage}문제 부족</b> — 지금 있는 {Math.min(rp.planned, rp.available)}문제로 진행해요.
          </div>
        )}

        {runnable && (
          <>
            <button className="btn-primary w-full py-3.5 text-base" disabled={props.busy} onClick={props.onRun}>
              {props.busy ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />} {props.resumable ? '이어서 하기' : '시작'}
              {!paused && !props.busy && <span className="tabular-nums opacity-80">({left}초 후 자동)</span>}
            </button>
            {!paused && (
              <button
                className="btn-ghost w-full text-xs"
                onClick={() => {
                  setPaused(true)
                  props.onStopAuto()
                }}
              >
                <Pause size={13} /> 자동 시작 멈추기
              </button>
            )}
          </>
        )}

        {rp.type === 'external' && (
          <div className="space-y-3">
            {rp.withMock && (
              <div className="rounded-lg border border-zinc-200 p-3 text-sm dark:border-zinc-800">
                <div className="font-medium">① 문법: 사이트 모의고사 {rp.withMock}</div>
                {props.grammarMock ? <div className="text-emerald-700 dark:text-emerald-400">오늘 응시 완료 · {props.grammarMock}</div> : (
                  <button className="btn-outline mt-2" onClick={() => props.onMock(rp.withMock!)}>
                    <Play size={14} /> 문법 모의고사 시작
                  </button>
                )}
              </div>
            )}
            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="mb-2 text-sm font-medium">{rp.withMock ? '② 청취 · 독해: 교재·기출 1회분' : '교재·기출로 풀기'}</div>
              <TaskTimer taskId={t.id} minutes={t.planned_minutes || 30} />
            </div>
            <button className="btn-primary w-full py-3" onClick={props.onResult}>
              결과 입력하고 완료
            </button>
          </div>
        )}

        {rp.type === 'ai' && (
          <div className="space-y-2">
            <p className="text-sm">
              오늘 AI 공부 {Math.round(props.aiSec / 60)}분 / {t.planned_minutes}분
            </p>
            <Progress value={Math.min(1, props.aiSec / Math.max(60, t.planned_minutes * 60 * 0.8))} />
            <button className="btn-primary w-full py-3" onClick={() => nav('/ai')}>
              <BrainCircuit size={16} /> AI 공부 하러 가기
            </button>
            <p className="text-[11px] text-zinc-500">AI 탭에서 공부한 시간이 기록되면 돌아왔을 때 자동으로 완료돼요.</p>
          </div>
        )}

        {rp.type === 'manual' && (
          <button className="btn-outline w-full py-3" onClick={props.onManualDone}>
            <CheckCircle2 size={16} /> 공부를 마쳤으면 완료로 표시
          </button>
        )}

        <button className="btn-ghost w-full text-sm" onClick={props.onDefer}>
          <SkipForward size={14} /> 나중에 하기 (완료 처리하지 않고 다음 항목으로)
        </button>
        <ErrorText>{props.error}</ErrorText>
      </div>
    </section>
  )
}

function DaySummary({ plan, deferred, onUndefer, studySec }: { plan: ReturnType<typeof usePlan>; deferred: string[]; onUndefer: (id: string) => void; studySec: number }) {
  const st = useStudy()
  const { aiManual } = useSubjectPrefs()
  const { today, todayPlan, exam } = plan
  const tasks = todayPlan ? plan.tasksOf(todayPlan.id).filter((t) => !(aiManual && t.kind === 'ai')) : []
  const active = tasks.filter((t) => t.status !== 'skipped')
  const done = active.filter((t) => t.status === 'done' || plan.evalOf(t).p >= 1)
  const left = active.filter((t) => !done.includes(t))
  const at = st.attempts.filter((a) => a.study_date === today && a.mode !== 'card')
  const correct = at.filter((a) => a.correct).length
  const bySkill = new Map<string, { c: number; n: number }>()
  for (const a of at) {
    const x = bySkill.get(a.skill_key) ?? { c: 0, n: 0 }
    bySkill.set(a.skill_key, { c: x.c + (a.correct ? 1 : 0), n: x.n + 1 })
  }
  const weak = [...bySkill].filter(([k, x]) => CONCEPT_MAP.has(k) && x.n >= 2 && x.c / x.n < 0.7).sort((a, b) => a[1].c / a[1].n - b[1].c / b[1].n)
  const tomorrow = plan.plans.find((p) => p.plan_date === addDays(today, 1))
  const allDone = left.length === 0
  return (
    <section className="space-y-4">
      <div className={cx('card p-5', allDone && 'border-emerald-300 dark:border-emerald-800')}>
        <div className="flex items-center gap-2">
          {allDone ? <Trophy className="text-amber-500" /> : <CalendarDays className="text-blue-600" />}
          <h2 className="text-lg font-bold">{allDone ? '오늘의 학습을 모두 마쳤어요!' : '오늘 할 수 있는 학습을 마쳤어요'}</h2>
        </div>
        <div className="mt-3">
          <NextSubject after="gtelp" />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SumStat label="공부 시간" value={fmtHM(studySec)} sub={`계획 ${todayPlan?.planned_minutes ?? 0}분`} />
          <SumStat label="정답률" value={at.length ? `${Math.round((correct / at.length) * 100)}%` : '-'} sub={`${correct}/${at.length}문제`} />
          <SumStat label="계획 달성률" value={active.length ? `${Math.round((done.length / active.length) * 100)}%` : '-'} sub={`${done.length}/${active.length} 항목`} />
          <SumStat label="AI 공부" value={`${Math.round((plan.aiByDate.get(today) ?? 0) / 60)}분`} sub={todayPlan?.ai_minutes ? `계획 ${todayPlan.ai_minutes}분` : ''} />
        </div>
      </div>

      <Card title="오늘의 취약 유형" sub="오늘 정답률 70% 미만 (2문제 이상 푼 유형)">
        {weak.length === 0 ? (
          <p className="text-sm text-zinc-500">{at.length ? '오늘 크게 흔들린 유형은 없어요.' : '오늘 푼 문제가 없어요.'}</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {weak.map(([k, x]) => (
              <li key={k} className="flex items-center gap-2">
                <XCircle size={15} className="text-red-500" />
                <span className="flex-1">{CONCEPT_MAP.get(k)?.title}</span>
                <span className="tabular-nums text-zinc-500">
                  {x.c}/{x.n} ({Math.round((x.c / x.n) * 100)}%)
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-zinc-500">틀린 유형과 오답은 남은 일정(내일부터)에 더 많이 배정돼요.</p>
      </Card>

      {left.length > 0 && (
        <Card title={`남은 항목 ${left.length}개`} sub="완료 처리되지 않았어요 — 오늘 안에 하면 반영돼요">
          <ul className="space-y-2 text-sm">
            {left.map((t) => (
              <li key={t.id} className="flex items-center gap-2">
                <Circle size={15} className="text-zinc-300" />
                <span className="flex-1">
                  {t.title}
                  {['listening', 'reading', 'full_mock'].includes(t.kind) && <span className="block text-xs text-amber-600">교재로 풀고 결과를 입력해야 완료돼요</span>}
                </span>
                {deferred.includes(t.id) && (
                  <button className="btn-outline px-2.5 py-1 text-xs" onClick={() => onUndefer(t.id)}>
                    지금 하기
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tomorrow && (
        <Card title={`내일 (${fmtMD(tomorrow.plan_date)}) 미리 보기`} sub="오늘 결과를 반영해 다시 계산된 계획">
          <p className="text-sm">{tomorrow.goal_text}</p>
          <p className="mt-1 text-xs text-zinc-500">
            {PHASE_LABEL[tomorrow.phase] ?? tomorrow.phase} · {tomorrow.planned_minutes}분{tomorrow.ai_minutes ? ` + AI ${tomorrow.ai_minutes}분` : ''} · 시험까지 D-{exam ? diffDays(exam.exam_date, tomorrow.plan_date) : '-'}
          </p>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link to="/study/plan" className="btn-outline py-3">
          캘린더 · 계획 보기
        </Link>
        <Link to="/study" className="btn-primary py-3">
          공부 탭
        </Link>
      </div>
    </section>
  )
}

function SumStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-zinc-500">{sub}</div>}
    </div>
  )
}

export function useTodayStatus() {
  const plan = usePlan()
  const st = useStudy()
  const { aiManual } = useSubjectPrefs()
  const tasks = plan.todayPlan ? plan.tasksOf(plan.todayPlan.id).filter((t) => !(aiManual && t.kind === 'ai')) : []
  const active = tasks.filter((t) => t.status !== 'skipped')
  const done = active.filter((t) => t.status === 'done' || (!EXTERNAL.includes(t.kind) && plan.evalOf(t).p >= 1))
  const started = done.length > 0 || st.sessions.some((s) => s.study_date === plan.today && !!(s.state as { planTaskId?: string })?.planTaskId)
  const next = active.find((t) => !done.includes(t))
  return { plan, tasks, active, done, started, next }
}
