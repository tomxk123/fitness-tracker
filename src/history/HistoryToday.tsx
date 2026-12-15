// 오늘의 한국사 — 계획 항목을 순서대로 (이야기 → 키워드 → 관계·타임라인 → 확인 문제 → 섞어 풀기 → 심화 실전)
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, CheckCircle2, Clock, KeyRound, ListChecks, Network, Pause, Shuffle, Trophy, XCircle } from 'lucide-react'
import { Badge, ErrorText, Progress, cx } from '../components/ui'
import { todayKST } from '../lib/date'
import { fmtHM } from '../study/stats'
import { MODE_LABEL, STEP_MAP } from './curriculum'
import { buildPlan, pace, planMinutes, statusOf, STATUS_LABEL } from './engine'
import { DEFAULT_SETTINGS, khApi, todaySessions, useHistory } from './useHistory'
import { KeywordCards, MasteryBar, Prose, QuizRunner, RelationsView, SaveStatus, StoryCard, Timeline, useActiveSeconds, type Answered } from './parts'
import { useSubjectPrefs } from '../subjects/prefs'
import { NextSubject } from '../subjects/SubjectHub'
import type { KhSession, KhUnitProgress, PlanItem, SessionState } from './types'

const EMPTY_STATE: SessionState = { idx: 0, qidx: 0, results: {}, extra: {} }

function itemLabel(p: PlanItem, unitTitle?: string) {
  if (p.kind === 'story') return `이야기로 이해하기 · ${unitTitle ?? ''}`
  if (p.kind === 'keywords') return '핵심 키워드'
  if (p.kind === 'relations') return '관계 · 타임라인'
  if (p.kind === 'quiz') return p.title || MODE_LABEL[p.mode]
  return ''
}
function itemIcon(p: PlanItem) {
  if (p.kind === 'story') return BookOpen
  if (p.kind === 'keywords') return KeyRound
  if (p.kind === 'relations') return Network
  if (p.kind === 'quiz' && p.mode === 'mixed') return Shuffle
  return ListChecks
}

export default function HistoryToday() {
  const h = useHistory()
  const sp = useSubjectPrefs()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const today = todayKST()
  const todays = todaySessions(h.sessions, today)
  const open = todays.find((s) => s.status === 'in_progress')
  const lastDone = [...todays].reverse().find((s) => s.status === 'done')
  const [sessionId, setSessionId] = useState<string | null>(open?.id ?? null)
  const [want, setWant] = useState(params.get('start') === '1')
  const [err, setErr] = useState<string | null>(null)
  const creating = useRef(false)
  const minutes = sp.ready ? sp.pref('korean_history').daily_minutes : (h.settings ?? DEFAULT_SETTINGS).daily_minutes

  // 진행 중인 학습이 있으면 이어서, 없으면 새로 만들기 (오늘 이미 끝냈으면 '더 공부하기'를 눌렀을 때만)
  useEffect(() => {
    if (h.loading || !h.ready || !sp.loaded || creating.current) return
    if (open) {
      if (sessionId !== open.id) setSessionId(open.id)
      return
    }
    if (sessionId) return
    if (lastDone && !want) return
    creating.current = true
    const pc = pace(h.settings, h.catalog, h.unitProg, today, minutes)
    const plan = buildPlan({ cat: h.catalog, progress: h.progress, unitProg: h.unitProg, attempts: h.attempts, minutes, today, daysLeft: pc.daysLeft, behind: pc.behind })
    if (!plan.length) {
      creating.current = false
      setWant(false)
      setErr('오늘 할 복습도, 새 단원 자료도 없어요. 한국사 홈에서 ChatGPT 요청문으로 다음 단원을 추가하세요.')
      return
    }
    khApi
      .createSession({ study_date: today, minutes, plan, state: EMPTY_STATE })
      .then((row) => {
        h.setLocalSession(row)
        setSessionId(row.id)
        setWant(false)
        if (params.get('start')) nav('/history/today', { replace: true })
      })
      .catch((e: Error) => setErr(`학습을 시작하지 못했어요: ${e.message}`))
      .finally(() => (creating.current = false))
  }, [h, sp.loaded, open, lastDone, sessionId, want, today, minutes, nav, params])

  if (h.loading || !sp.loaded) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!h.ready) {
    return (
      <div className="space-y-3 p-4 text-sm">
        <p>한국사 학습 테이블이 아직 없어요.</p>
        <Link to="/history" className="btn-primary">한국사 홈에서 설정하기</Link>
      </div>
    )
  }
  if (err) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <ErrorText>{err}</ErrorText>
        <Link to="/history" className="btn-outline">
          <ArrowLeft size={15} /> 한국사 홈
        </Link>
      </div>
    )
  }
  const more = () => {
    setSessionId(null)
    setWant(true)
  }
  const session = h.sessions.find((s) => s.id === sessionId)
  if (!session && lastDone && !want) return <SessionSummary session={lastDone} onMore={more} />
  if (!session) return <div className="p-8 text-center text-sm text-zinc-500">오늘의 학습을 준비하는 중…</div>
  if (session.status === 'done') return <SessionSummary session={session} onMore={more} />
  return <Runner key={session.id} session={session} />
}

function Runner({ session }: { session: KhSession }) {
  const h = useHistory()
  const nav = useNavigate()
  const hRef = useRef(h)
  hRef.current = h
  const cur = () => hRef.current.sessions.find((s) => s.id === session.id) ?? session
  const [state, setState] = useState<SessionState>({ ...EMPTY_STATE, ...session.state })
  const stateRef = useRef(state)
  // 공부 시간: 화면이 보이고 조작이 있을 때만 · 30초마다 저장
  const base = useRef(session.seconds)
  const saved = useRef(session.seconds)
  const liveRef = useRef(0)
  const live = useActiveSeconds(() => {
    const total = base.current + liveRef.current
    if (total <= saved.current) return
    saved.current = total
    hRef.current.setLocalSession({ ...cur(), seconds: total })
    hRef.current.enqueue('공부 시간', () => khApi.updateSession(session.id, { seconds: total }))
  })
  liveRef.current = live
  const plan = session.plan
  const item = plan[state.idx]
  const top = useRef<HTMLDivElement>(null)

  const persist = (next: SessionState, extra?: Partial<KhSession>) => {
    setState(next)
    stateRef.current = next
    hRef.current.setLocalSession({ ...cur(), state: next, ...extra })
    hRef.current.enqueue('학습 진행 저장', () => khApi.updateSession(session.id, { state: next, ...extra }))
  }
  const setStage = (unitKey: string, stage: number) => {
    const prev = hRef.current.unitProg.get(unitKey)
    if ((prev?.stage ?? 0) >= stage) return
    const now = new Date().toISOString()
    const row: KhUnitProgress = { unit_key: unitKey, stage, started_at: prev?.started_at ?? now, completed_at: stage >= 4 ? now : (prev?.completed_at ?? null) }
    hRef.current.setLocalUnitProg(row)
    hRef.current.enqueue('단원 진도', () => khApi.upsertUnitProg(row))
  }
  const advance = () => {
    const st = stateRef.current
    const it = plan[st.idx]
    if (it && it.kind !== 'quiz') setStage(it.unit_key, it.kind === 'story' ? 1 : it.kind === 'keywords' ? 2 : 3)
    if (it?.kind === 'quiz' && it.mode === 'check' && it.unit_key) setStage(it.unit_key, 4)
    const idx = st.idx + 1
    if (idx >= plan.length) {
      const total = base.current + liveRef.current
      saved.current = Math.max(saved.current, total)
      persist({ ...st, idx, qidx: 0 }, { status: 'done', finished_at: new Date().toISOString(), seconds: saved.current })
    } else {
      persist({ ...st, idx, qidx: 0 })
    }
    top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (!item) return null
  const unit = item.kind !== 'quiz' ? h.catalog.unitMap.get(item.unit_key) : item.unit_key ? h.catalog.unitMap.get(item.unit_key) : undefined
  const step = unit ? STEP_MAP.get(unit.step) : undefined
  const color = step?.color ?? '#a16207'
  const totalSec = base.current + live
  const prefix = `${state.idx}:`
  const results: Record<string, Answered> = {}
  for (const [k, v] of Object.entries(state.results)) if (k.startsWith(prefix)) results[k.slice(prefix.length)] = v

  return (
    <div ref={top} className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2">
        <button className="btn-ghost px-2 text-xs" onClick={() => nav('/history')}>
          <Pause size={14} /> 나중에 이어 하기
        </button>
        <div className="flex-1" />
        <span className="flex items-center gap-1 text-xs tabular-nums text-zinc-500">
          <Clock size={13} /> {fmtHM(totalSec)} / 약 {planMinutes(plan)}분
        </span>
      </div>
      <SaveStatus />
      {/* 오늘 순서 */}
      <ol className="flex gap-1">
        {plan.map((p, i) => (
          <li key={i} className={cx('h-1.5 flex-1 rounded-full', i < state.idx ? 'bg-emerald-500' : i === state.idx ? 'bg-amber-500' : 'bg-zinc-200 dark:bg-zinc-800')} title={itemLabel(p, h.catalog.unitMap.get((p as { unit_key?: string }).unit_key ?? '')?.title)} />
        ))}
      </ol>
      <section className="card p-4 sm:p-5">
        <header className="mb-3 flex flex-wrap items-center gap-2">
          {(() => {
            const Icon = itemIcon(item)
            return <Icon size={18} style={{ color }} />
          })()}
          <h1 className="text-base font-bold">{itemLabel(item, unit?.title)}</h1>
          <span className="text-xs text-zinc-500">
            {state.idx + 1}/{plan.length} · 약 {item.minutes}분
          </span>
          {step && <Badge>STEP {step.step} {step.short}</Badge>}
        </header>

        {item.kind === 'story' && unit && <StoryCard unit={unit} />}
        {item.kind === 'keywords' && unit && (
          <div className="space-y-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">카드를 눌러 뜻을 확인하세요. 먼저 떠올려 본 다음 눌러 보면 더 잘 기억나요.</p>
            <KeywordCards items={unit.keywords} />
          </div>
        )}
        {item.kind === 'relations' && unit && (
          <div className="space-y-4">
            <RelationsView items={unit.relations} />
            {unit.timeline.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold text-zinc-500">타임라인</div>
                <Timeline items={unit.timeline} color={color} />
              </div>
            )}
            {unit.summary.length > 0 && (
              <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/30">
                <div className="mb-1 text-xs font-semibold text-amber-800 dark:text-amber-300">한 줄 정리</div>
                <Prose text={unit.summary.map((x) => `- ${x}`).join('\n')} />
              </div>
            )}
          </div>
        )}
        {item.kind === 'quiz' && (
          <QuizRunner
            key={state.idx}
            keys={item.questions}
            extra={state.extra[state.idx] ?? []}
            mode={item.mode}
            sessionId={session.id}
            results={results}
            onResult={(k, r) => persist({ ...stateRef.current, results: { ...stateRef.current.results, [prefix + k]: r } })}
            onAddExtra={(k) => persist({ ...stateRef.current, extra: { ...stateRef.current.extra, [stateRef.current.idx]: [...(stateRef.current.extra[stateRef.current.idx] ?? []), k] } })}
            onDone={advance}
          />
        )}
        {item.kind !== 'quiz' && (
          <button className="mt-5 w-full rounded-xl py-3.5 text-base font-bold text-white shadow-sm hover:opacity-95" style={{ background: color }} onClick={advance}>
            {item.kind === 'story' ? '다 읽었어요 → 키워드' : item.kind === 'keywords' ? '다 익혔어요 → 관계·타임라인' : '이해했어요 → 확인 문제'}
          </button>
        )}
      </section>
    </div>
  )
}

function SessionSummary({ session, onMore }: { session: KhSession; onMore: () => void }) {
  const h = useHistory()
  const nav = useNavigate()
  const rs = Object.entries(session.state?.results ?? {})
  const correct = rs.filter(([, r]) => r.correct).length
  const concepts = useMemo(() => {
    const ks = new Set<string>()
    for (const [k] of rs) {
      const q = h.catalog.qmap.get(k.slice(k.indexOf(':') + 1))
      if (q) ks.add(q.concept_key)
    }
    return [...ks].map((k) => ({ c: h.catalog.conceptMap.get(k)!, p: h.progress.get(k) })).filter((x) => x.c)
  }, [rs, h.catalog, h.progress])
  const wrong = rs.filter(([, r]) => !r.correct).map(([k]) => h.catalog.qmap.get(k.slice(k.indexOf(':') + 1))).filter(Boolean)
  const units = [...new Set(session.plan.filter((p) => p.kind !== 'quiz').map((p) => (p as { unit_key: string }).unit_key))]
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <section className="card border-emerald-300 p-5 dark:border-emerald-800">
        <div className="flex items-center gap-2">
          <Trophy className="text-amber-500" />
          <h1 className="text-lg font-bold">오늘의 한국사를 마쳤어요!</h1>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <div>
            <div className="text-xs text-zinc-500">공부 시간</div>
            <div className="text-xl font-bold">{fmtHM(session.seconds)}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-500">푼 문제</div>
            <div className="text-xl font-bold">{rs.length}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-500">정답률</div>
            <div className="text-xl font-bold">{rs.length ? `${Math.round((correct / rs.length) * 100)}%` : '-'}</div>
          </div>
        </div>
        {units.length > 0 && <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">새로 배운 단원: {units.map((u) => h.catalog.unitMap.get(u)?.title ?? u).join(', ')}</p>}
        <div className="mt-4 space-y-2">
          <NextSubject after="korean_history" />
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-outline" onClick={() => nav('/history')}>한국사 홈</button>
            <button className="btn-outline" onClick={onMore}>조금 더 공부하기</button>
          </div>
        </div>
      </section>
      {concepts.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">오늘 다룬 개념</h2>
          <ul className="space-y-1.5">
            {concepts.map(({ c, p }) => {
              const st = statusOf(p)
              return (
                <li key={c.concept_key} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  <Badge tone={st === 'mastered' ? 'good' : st === 'weak' ? 'bad' : 'neutral'}>{STATUS_LABEL[st]}</Badge>
                  <span className="w-10 text-right text-[11px] text-zinc-500">L{p?.level ?? 1}</span>
                  <MasteryBar value={p?.mastery ?? 0} />
                </li>
              )
            })}
          </ul>
          <p className="mt-2 text-[11px] text-zinc-500">다음 복습: 처음 배운 개념은 내일, 이후 맞힐 때마다 3일 → 7일 → 14일 → 30일 뒤로 늘어나요. 틀린 개념은 내일 다시 나와요.</p>
        </section>
      )}
      {wrong.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-2 text-sm font-semibold">틀린 문제 다시 보기</h2>
          <ul className="space-y-3">
            {wrong.map((q) => (
              <li key={q!.question_key} className="text-sm">
                <div className="flex gap-1.5">
                  <XCircle size={15} className="mt-0.5 shrink-0 text-red-500" />
                  <span className="whitespace-pre-line">{q!.stem}</span>
                </div>
                <div className="ml-5 mt-1 flex items-start gap-1.5 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> {q!.answer}
                </div>
                <p className="ml-5 mt-1 text-xs text-zinc-600 dark:text-zinc-400">{q!.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {session.plan.length > 0 && <Progress value={1} color="#059669" />}
    </div>
  )
}
