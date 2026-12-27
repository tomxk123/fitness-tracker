import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Lightbulb, X, XCircle, BookOpen, RotateCcw, TrendingUp, TrendingDown, EyeOff, Scale } from 'lucide-react'
import { addDays, fmtMD, todayKST } from '../lib/date'
import { Badge, Progress, cx } from '../components/ui'
import { CARDS, CARD_MAP, CONCEPT_MAP, LEVEL_LABEL, QUESTION_MAP, markAnswered } from './content'
import { MODE_INFO, advance, analyze, applyAnswer, blankProgress, cardKey, getP, queueRemedy, recordInSession, skillKey, type AnswerEffect } from './engine'
import { CAUSE_LABEL, CONFIDENCE_LABEL, WRONG_CAUSES, causeOf, remedyFor, type Confidence, type ErrorCause, type Evidence } from '../learn/core'
import { afterAnswer } from './model'
import { COMPARE, confusedWith } from './confusions'
import { newId } from './attemptMeta'
import { studyApi, useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { isMockState, type SessionState, type Step, type StudyProgress, type StudySessionRow } from './types'

const IDLE_MS = 90_000
const MODE_BADGE: Record<string, string> = { learn: '개념 학습', review: '간격 복습', weak: '재학습', practice: '유형 숨긴 혼합', mock: '모의고사', card: '암기 카드' }
const QUICK_KEY = 'study-quick-answer'
const readQuick = () => {
  try {
    return localStorage.getItem(QUICK_KEY) === '1'
  } catch {
    return false
  }
}

export default function StudySession() {
  const { id } = useParams()
  const st = useStudy()
  const row = st.sessions.find((s) => s.id === id)
  if (!row) {
    return (
      <div className="p-8 text-center text-sm text-zinc-500">
        {st.loading ? '불러오는 중…' : <>세션을 찾을 수 없습니다. <Link to="/study/english" className="underline">돌아가기</Link></>}
      </div>
    )
  }
  if (isMockState(row.state)) return <Navigate to={`/study/mock/${row.id}`} replace />
  return <Runner key={row.id} row={row} />
}

function Runner({ row }: { row: StudySessionRow }) {
  const st = useStudy()
  const nav = useNavigate()
  const [state, setState] = useState<SessionState>(() => structuredClone(row.state as SessionState))
  const [hintShown, setHintShown] = useState(false)
  const [effect, setEffect] = useState<AnswerEffect | null>(null)
  const [quick, setQuickState] = useState(readQuick)
  const setQuick = (v: boolean) => {
    setQuickState(v)
    try {
      localStorage.setItem(QUICK_KEY, v ? '1' : '0')
    } catch {
      /* 무시 */
    }
  }
  const levelOf = (skill: string) => st.model.skills.get(skill)?.level ?? getP(st.progress, skillKey(skill), 'skill').level
  const active = useRef(row.active_seconds)
  const lastInput = useRef(Date.now())
  const qStart = useRef(Date.now())
  const answered = useRef(row.answered)
  const correctN = useRef(row.correct)
  const today = todayKST()

  const persist = useCallback(
    (s: SessionState, extra: Partial<StudySessionRow> = {}) => {
      const patch: Partial<StudySessionRow> = {
        state: s,
        active_seconds: active.current,
        answered: answered.current,
        correct: correctN.current,
        last_active_at: new Date().toISOString(),
        ...extra,
      }
      st.setLocalSession({ ...row, ...patch } as StudySessionRow)
      st.enqueue('진행 상태', () => studyApi.updateSession(row.id, patch))
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row.id],
  )

  // 첫 진입: 맨 위에서 시작, 현재 단계가 없으면 다음 단계 결정
  useEffect(() => {
    window.scrollTo({ top: 0 })
    if (!state.current && !state.finished) {
      const s = structuredClone(state)
      advance(s, st.progress, levelOf)
      setState(s)
      persist(s)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 실제 공부 시간: 화면이 보이고 최근 90초 안에 조작이 있을 때만 집계
  useEffect(() => {
    const bump = () => (lastInput.current = Date.now())
    window.addEventListener('pointerdown', bump)
    window.addEventListener('keydown', bump)
    const t = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastInput.current < IDLE_MS && !state.finished) {
        active.current += 1
      }
    }, 1000)
    const save = setInterval(() => {
      if (!state.finished) st.enqueue('공부 시간', () => studyApi.updateSession(row.id, { active_seconds: active.current, last_active_at: new Date().toISOString() }))
    }, 30_000)
    return () => {
      window.removeEventListener('pointerdown', bump)
      window.removeEventListener('keydown', bump)
      clearInterval(t)
      clearInterval(save)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.finished])

  const step = state.current

  function next() {
    const s = structuredClone(state)
    if (s.current && (s.current.t === 'concept' || s.current.t === 'recap' || s.current.t === 'compare')) s.doneSteps += 1
    // 오답 원인별 보완 학습 예약 (학습자가 고른 원인 우선)
    if (s.current?.t === 'q' && s.answeredStep) queueRemedy(s, s.current, s.answeredStep.cause ?? null, { needRecap: !!effect?.needRecap, confusedWith: s.answeredStep.confusedWith ?? null })
    const n = advance(s, st.progress, levelOf)
    setHintShown(false)
    setEffect(null)
    qStart.current = Date.now()
    if (!n) {
      persist(s, { status: 'completed', ended_at: new Date().toISOString() })
      if (s.planTaskId) completePlanTask(s)
    } else persist(s)
    setState(s)
    window.scrollTo({ top: 0 })
  }

  /** selected = null: 시간 제한이 끝나 빈칸으로 제출 */
  function answer(selected: string | null, confidence: Confidence | null = null) {
    if (!step || (step.t !== 'q' && step.t !== 'card') || state.answeredStep) return
    if (selected == null && step.t !== 'q') return
    const s = structuredClone(state)
    const nowIso = new Date().toISOString()
    const id = newId()
    const timeMs = Date.now() - qStart.current
    const updates: StudyProgress[] = []
    let correct: boolean
    let eff: AnswerEffect | null
    let attempt
    if (step.t === 'q') {
      const q = QUESTION_MAP.get(step.qid)!
      correct = selected === q.answer
      const key = skillKey(step.skill)
      const sm = st.model.skills.get(step.skill)
      // 사이트 기록이 없어도 실전에서 확인된 유형은 모델의 레벨에서 시작
      const prev = st.progress.has(key) ? getP(st.progress, key, 'skill') : { ...getP(st.progress, key, 'skill'), level: sm?.level ?? 1 }
      const fresh = !st.model.answered.has(step.qid)
      const confused = correct || selected == null ? null : confusedWith(step.skill, selected, q.answer)
      const autoCause = causeOf({ correct, hint: hintShown, confidence, timeMs, timeLimitMs: step.timeLimitMs ?? null, confusedWith: confused, strongConcept: (sm?.score ?? 0) >= 80 || (sm?.fresh.rate ?? 0) >= 0.85 })
      const ev: Evidence = { concept: step.skill, qid: step.qid, at: nowIso, date: today, correct, answered: selected != null, hint: hintShown, confidence, level: q.level, kind: fresh ? 'new' : 'repeat', mixed: step.mode === 'practice', timeMs, timeLimitMs: step.timeLimitMs ?? null, cause: autoCause, src: 'site', selected }
      const aft = afterAnswer(st.model, step.skill, ev, prev.level)
      const due = !!sm?.dueOn && sm.dueOn <= today
      eff = applyAnswer(
        prev,
        { correct, usedHint: hintShown, mode: step.mode, firstReviewToday: due && !s.reviewed.includes(step.skill), confidence, fresh, check: aft.check, effLevel: aft.level, weak: aft.weak, score: aft.score, examDate: st.gtelpExamDate },
        today,
        nowIso,
      )
      updates.push(eff.next)
      // 문제와 연결된 암기 카드: 틀리면 내일 다시 우선 복습
      if (q.card && CARD_MAP.has(q.card)) {
        const ck = cardKey(q.card)
        const cp = st.progress.get(ck)
        if (!correct && cp) updates.push({ ...cp, weak: true, next_review_on: addDays(today, 1) < (cp.next_review_on ?? '9999') ? addDays(today, 1) : cp.next_review_on, last_seen_at: nowIso })
      }
      // 처음 익힌 유형 → 해당 유형의 암기 카드를 내일부터 복습 목록에 추가
      if (eff.scheduledFirstReview) {
        for (const c of CARDS.filter((c) => c.skill === step.skill && !st.progress.has(cardKey(c.key)))) {
          updates.push({ ...blankProgress(cardKey(c.key), 'card'), review_stage: 1, next_review_on: addDays(today, 1), status: 'reviewing', introduced_at: nowIso })
        }
      }
      markAnswered(step.qid)
      attempt = { id, session_id: row.id, study_date: today, subject: 'english', skill_key: step.skill, question_id: step.qid, card_key: q.card ?? null, mode: step.mode, level: q.level, choice_count: q.choices.length, selected, correct, used_hint: hintShown, time_ms: timeMs, confidence, error_cause: autoCause, time_limit_ms: step.timeLimitMs ?? null }
      s.answeredStep = { selected: selected ?? '', correct, usedHint: hintShown, confidence, cause: autoCause, autoCause, confusedWith: confused, attemptId: id }
    } else {
      const card = CARD_MAP.get(step.card)!
      if (selected == null) return
      correct = selected === card.answer
      const key = cardKey(step.card)
      const cp = getP(st.progress, key, 'card')
      eff = applyAnswer(cp, { correct, usedHint: false, mode: 'card', firstReviewToday: !s.reviewed.includes(key) && (cp.next_review_on ?? '9999') <= today, confidence, examDate: st.gtelpExamDate }, today, nowIso)
      updates.push(eff.next)
      attempt = { id, session_id: row.id, study_date: today, subject: 'english', skill_key: card.skill, question_id: key, card_key: step.card, mode: 'card' as const, level: 1, choice_count: 2, selected, correct, used_hint: false, time_ms: timeMs, confidence }
      s.answeredStep = { selected, correct, usedHint: false, confidence, attemptId: id }
    }
    recordInSession(s, step, correct)
    answered.current += 1
    if (correct) correctN.current += 1
    st.setLocalProgress(updates)
    st.addLocalAttempts([{ ...attempt, answered_at: nowIso }]) // 오늘의 학습 정답률·완료 판정에 바로 반영
    st.enqueue('답안', () => studyApi.insertAttempt(attempt))
    st.enqueue('학습 상태', () => studyApi.upsertProgress(updates))
    persist(s)
    setEffect(eff)
    setState(s)
  }

  /** 오답 원인을 학습자가 직접 고침 → 보완 학습과 기록에 반영 */
  function setCause(cause: ErrorCause) {
    if (!state.answeredStep?.attemptId) return
    const s = structuredClone(state)
    s.answeredStep!.cause = cause
    setState(s)
    persist(s)
    st.setAttemptMeta(state.answeredStep.attemptId, { error_cause: cause })
  }

  /** 오늘의 학습 항목 완료: 실제 정답률·공부 시간을 계획 항목에 저장 (남은 일정 재계산은 자동) */
  function completePlanTask(s: SessionState) {
    const task = st.planTasks.find((t) => t.id === s.planTaskId)
    if (!task || task.status === 'done') return
    const graded = s.log
    const planned = task.planned_count ?? graded.length
    const result = { correct: graded.filter((l) => l.correct).length, total: graded.length, seconds: active.current, session_id: row.id, planned, shortage: Math.max(0, planned - graded.length) }
    const patch = { status: 'done' as const, done_at: new Date().toISOString(), done_source: 'auto' as const, result }
    st.setLocalTask({ ...task, ...patch })
    st.enqueue('오늘의 학습 항목', () => studyApi.updateTask(task.id, patch))
  }

  function exit() {
    persist(state)
    nav(state.planTaskId ? '/study/today' : '/study/english')
  }

  const pct = state.totalSteps ? Math.min(1, state.doneSteps / state.totalSteps) : 0

  return (
    <div className="mx-auto max-w-2xl">
      <div className="sticky top-[49px] z-20 -mx-4 mb-4 border-b border-zinc-200 bg-zinc-50/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex items-center gap-3">
          <button className="btn-ghost p-1.5" onClick={exit} aria-label="나가기 (이어서 할 수 있어요)" title="나가기 — 다음에 이어서 할 수 있어요">
            <X size={18} />
          </button>
          <Progress value={state.finished ? 1 : pct} className="flex-1" />
          <span className="w-12 text-right text-xs tabular-nums text-zinc-500">{Math.round((state.finished ? 1 : pct) * 100)}%</span>
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
          <span className="truncate">{state.title ?? MODE_INFO[row.mode].label} · {state.doneSteps}/{state.totalSteps}</span>
          <span>{st.pendingWrites > 0 ? '저장 중…' : st.writeError ? <button className="text-red-600 underline" onClick={st.retryWrites}>저장 실패 · 다시 시도</button> : '저장됨'}</span>
        </div>
      </div>

      {state.finished || !step ? (
        state.planTaskId ? <FlowNext state={state} /> : <Summary state={state} />
      ) : step.t === 'concept' ? (
        <ConceptView skill={step.skill} onNext={next} />
      ) : step.t === 'recap' ? (
        <RecapView skill={step.skill} onNext={next} />
      ) : step.t === 'compare' ? (
        <CompareView skill={step.skill} other={step.other} onNext={next} />
      ) : step.t === 'q' ? (
        <QuestionView key={`${step.qid}-${state.doneSteps}`} step={step} state={state} hintShown={hintShown} onHint={() => setHintShown(true)} onAnswer={answer} onNext={next} effect={effect} quick={quick} setQuick={setQuick} onCause={setCause} />
      ) : (
        <CardView step={step} state={state} onAnswer={(c) => answer(c, null)} onNext={next} />
      )}
    </div>
  )
}

function ConceptView({ skill, onNext }: { skill: string; onNext: () => void }) {
  const c = CONCEPT_MAP.get(skill)!
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400">
        <BookOpen size={15} /> 새 개념
      </div>
      <h1 className="text-2xl font-bold leading-tight">{c.title}</h1>
      <div className="space-y-3 text-[16px] leading-relaxed">
        {c.explain.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/40">
        <div className="mb-2 text-xs font-semibold text-blue-700 dark:text-blue-300">핵심 공식</div>
        <ul className="space-y-1.5 text-[15px] font-medium">
          {c.formula.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500">쉬운 예문</div>
        {c.examples.map((e, i) => (
          <div key={i} className="card p-3">
            <div className="text-[16px] font-medium">{e.en}</div>
            <div className="mt-0.5 text-sm text-zinc-500">{e.ko}</div>
          </div>
        ))}
      </div>
      <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        <Lightbulb size={16} className="mt-0.5 shrink-0" />
        {c.tip}
      </p>
      <button className="btn-primary w-full py-3 text-base" onClick={onNext}>
        이해했어요, 문제 풀기 <ArrowRight size={18} />
      </button>
    </div>
  )
}

function RecapView({ skill, onNext }: { skill: string; onNext: () => void }) {
  const c = CONCEPT_MAP.get(skill)!
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
        <RotateCcw size={15} /> 다시 쉽게 설명할게요
      </div>
      <h1 className="text-xl font-bold">{c.title}</h1>
      <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-4 text-[16px] leading-relaxed dark:border-amber-900 dark:bg-amber-950/40">
        {c.recap.map((l, i) => (
          <p key={i} className={i === 0 ? 'font-semibold' : ''}>{l}</p>
        ))}
      </div>
      <div className="card p-3">
        <div className="text-[16px] font-medium">{c.examples[0].en}</div>
        <div className="mt-0.5 text-sm text-zinc-500">{c.examples[0].ko}</div>
      </div>
      <p className="text-sm text-zinc-500">이번에는 조금 더 쉬운 문제로 다시 연습해요.</p>
      <button className="btn-primary w-full py-3 text-base" onClick={onNext}>
        다시 풀어볼게요 <ArrowRight size={18} />
      </button>
    </div>
  )
}

const LETTERS = ['a', 'b', 'c', 'd']

function Sentence({ text, fill, ok }: { text: string; fill?: string; ok?: boolean }) {
  const [a, b] = text.split('___')
  return (
    <p className="text-[18px] leading-relaxed">
      {a}
      <span
        className={cx(
          'mx-0.5 inline-block min-w-[4rem] border-b-2 px-1 text-center font-semibold',
          fill == null ? 'border-zinc-400' : ok ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400' : 'border-red-500 text-red-600 dark:text-red-400',
        )}
      >
        {fill ?? ' '}
      </span>
      {b}
    </p>
  )
}

function Choices({ order, answer, picked, pending, onPick }: { order: string[]; answer: string; picked: string | null; pending?: string | null; onPick: (c: string) => void }) {
  return (
    <div className="space-y-2">
      {order.map((c, i) => {
        const isAns = c === answer
        const isPicked = c === picked
        const isPending = picked == null && c === pending
        return (
          <button
            key={c}
            disabled={picked != null}
            onClick={() => onPick(c)}
            aria-pressed={isPending}
            className={cx(
              'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-[16px] transition-colors',
              picked == null && !isPending && 'border-zinc-200 bg-white hover:border-blue-400 active:bg-blue-50 dark:border-zinc-700 dark:bg-zinc-900',
              isPending && 'border-blue-500 bg-blue-50 dark:bg-blue-950/40',
              picked != null && isAns && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
              picked != null && isPicked && !isAns && 'border-red-500 bg-red-50 dark:bg-red-950/40',
              picked != null && !isAns && !isPicked && 'border-zinc-200 opacity-60 dark:border-zinc-800',
            )}
          >
            <span className="w-5 shrink-0 text-sm font-semibold text-zinc-400">({LETTERS[i]})</span>
            <span className="flex-1 font-medium">{c}</span>
            {picked != null && isAns && <CheckCircle2 size={20} className="shrink-0 text-emerald-600" />}
            {picked != null && isPicked && !isAns && <XCircle size={20} className="shrink-0 text-red-600" />}
          </button>
        )
      })}
    </div>
  )
}

const CONF_BTN: { c: Confidence; label: string; cls: string }[] = [
  { c: 'sure', label: '확실해요', cls: 'btn-primary' },
  { c: 'unsure', label: '헷갈려요', cls: 'btn-outline' },
  { c: 'guess', label: '찍었어요', cls: 'btn-outline' },
]

function QuestionView({
  step,
  state,
  hintShown,
  onHint,
  onAnswer,
  onNext,
  effect,
  quick,
  setQuick,
  onCause,
}: {
  step: Extract<Step, { t: 'q' }>
  state: SessionState
  hintShown: boolean
  onHint: () => void
  onAnswer: (c: string | null, confidence: Confidence | null) => void
  onNext: () => void
  effect: AnswerEffect | null
  quick: boolean
  setQuick: (v: boolean) => void
  onCause: (c: ErrorCause) => void
}) {
  const q = QUESTION_MAP.get(step.qid)!
  const c = CONCEPT_MAP.get(step.skill)!
  const ans = state.answeredStep
  const [pending, setPending] = useState<string | null>(null)
  const hidden = !!step.hideType && !ans
  const timed = !!step.timeLimitMs
  const instant = quick || timed // 시간 제한 문제는 확신도를 묻지 않고 바로 채점
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone="info">{step.exam ? '실전형 세트' : MODE_BADGE[step.mode]}</Badge>
        {hidden ? (
          <Badge>
            <EyeOff size={12} className="mr-1 inline" />
            유형 숨김 — 어떤 문법인지 스스로 판단
          </Badge>
        ) : (
          <Badge>{c.title}</Badge>
        )}
        <Badge>{LEVEL_LABEL[q.level]}</Badge>
        {step.why && <Badge tone="warn">보완 · {step.why}</Badge>}
      </div>
      {timed && !ans && <Countdown ms={step.timeLimitMs!} onEnd={() => onAnswer(null, null)} />}
      <Sentence text={q.text} fill={ans ? ans.selected || '(시간 종료)' : undefined} ok={ans?.correct} />
      {ans && q.ko && <p className="text-sm text-zinc-500">{q.ko}</p>}
      {!ans && step.hintAllowed && (
        hintShown ? (
          <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <Lightbulb size={16} className="mt-0.5 shrink-0" /> {q.hint}
          </p>
        ) : (
          <button className="btn-ghost px-2 py-1 text-xs text-amber-700 dark:text-amber-400" onClick={onHint}>
            <Lightbulb size={14} /> 힌트 보기 <span className="text-zinc-400">(사용하면 실력 근거로 세지 않아요)</span>
          </button>
        )
      )}
      <Choices order={step.order} answer={q.answer} picked={ans ? ans.selected : null} pending={pending} onPick={(x) => (instant ? onAnswer(x, null) : setPending(x))} />
      {!ans && !instant && (
        <div className="space-y-2">
          <div className="text-xs text-zinc-500">{pending ? '이 답, 얼마나 확신해요? 누르면 채점돼요' : '답을 고른 뒤 확신 정도를 눌러 주세요'}</div>
          <div className="grid grid-cols-3 gap-2">
            {CONF_BTN.map((b) => (
              <button key={b.c} className={cx(b.cls, 'py-3')} disabled={!pending} onClick={() => pending && onAnswer(pending, b.c)}>
                {b.label}
              </button>
            ))}
          </div>
          <button className="text-[11px] text-zinc-400 underline" onClick={() => setQuick(true)}>
            확신도 묻지 않고 바로 채점하기
          </button>
        </div>
      )}
      {!ans && quick && !timed && (
        <button className="text-[11px] text-zinc-400 underline" onClick={() => setQuick(false)}>
          확신도 묻기 다시 켜기 (찍어서 맞힌 문제를 실력에서 빼려면 켜 두세요)
        </button>
      )}
      {ans && <Feedback ans={ans} answer={q.answer} why={q.why} effect={effect} onNext={onNext} onCause={onCause} exam={!!step.exam} title={c.title} />}
    </div>
  )
}

/** 문제당 제한 시간 (실전 타임어택) — 끝나면 빈칸으로 제출 */
function Countdown({ ms, onEnd }: { ms: number; onEnd: () => void }) {
  const [left, setLeft] = useState(ms)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    const t0 = performance.now()
    const t = setInterval(() => {
      const l = Math.max(0, ms - (performance.now() - t0))
      setLeft(l)
      if (l <= 0) {
        clearInterval(t)
        end.current()
      }
    }, 200)
    return () => clearInterval(t)
  }, [ms])
  const sec = Math.ceil(left / 1000)
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-zinc-500">실전 속도 · 문제당 {Math.round(ms / 1000)}초</span>
        <span className={cx('font-semibold tabular-nums', sec <= 10 ? 'text-red-600' : 'text-zinc-700 dark:text-zinc-300')}>{sec}초</span>
      </div>
      <Progress value={left / ms} color={sec <= 10 ? 'var(--c-4)' : 'var(--c-run)'} />
    </div>
  )
}

function Feedback({ ans, answer, why, effect, onNext, onCause, exam, title }: { ans: NonNullable<SessionState['answeredStep']>; answer: string; why: string; effect: AnswerEffect | null; onNext: () => void; onCause: (c: ErrorCause) => void; exam: boolean; title: string }) {
  const correct = ans.correct
  const cause = ans.cause ?? null
  const rem = !exam && cause ? remedyFor(cause) : null
  const head = correct ? (ans.usedHint ? '정답! (힌트 사용)' : ans.confidence === 'guess' ? '정답 — 하지만 찍었어요' : ans.confidence === 'unsure' ? '정답 — 헷갈렸어요' : '정답!') : ans.selected ? `오답 — 정답은 "${answer}"` : `시간 종료 — 정답은 "${answer}"`
  return (
    <div className={cx('space-y-3 rounded-xl border-2 p-4', correct ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30' : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30')}>
      <div className="flex items-center gap-2 text-lg font-bold">
        {correct ? <CheckCircle2 className="text-emerald-600" /> : <XCircle className="text-red-600" />}
        {head}
      </div>
      <div className="text-xs text-zinc-500">유형: {title}{ans.confidence ? ` · 확신도 ${CONFIDENCE_LABEL[ans.confidence]}` : ''}</div>
      <p className="text-[15px] leading-relaxed">{why}</p>
      {!correct && (
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">왜 틀렸나요? (자동으로 고른 원인을 바꿀 수 있어요)</div>
          <div className="flex flex-wrap gap-1.5">
            {WRONG_CAUSES.map((k) => (
              <button key={k} onClick={() => onCause(k)} className={cx('rounded-full border px-2.5 py-1 text-xs', cause === k ? 'border-red-500 bg-red-100 font-semibold text-red-800 dark:bg-red-950 dark:text-red-200' : 'border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300')}>
                {CAUSE_LABEL[k]}
              </button>
            ))}
          </div>
        </div>
      )}
      {effect?.levelUp && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <TrendingUp size={16} /> 처음 보는 문제를 꾸준히 맞혀서 레벨 업! 이제 {LEVEL_LABEL[effect.next.level]} 문제로 올라가요.
        </p>
      )}
      {effect?.levelDown && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400">
          <TrendingDown size={16} /> 최근 새 문제 정답률이 절반 이하라 한 단계 낮추고 개념을 다시 볼게요.
        </p>
      )}
      {rem && <p className="text-sm text-zinc-600 dark:text-zinc-400">다음: {rem.label}</p>}
      {exam && !correct && <p className="text-sm text-zinc-600 dark:text-zinc-400">실전형 세트라 바로 보완하지 않고, 끝난 뒤 오답노트와 다음 계획에 반영해요.</p>}
      {effect?.reviewDays != null && <p className="text-xs text-zinc-500">다음 복습: {effect.reviewDays === 0 ? '오늘' : `${effect.reviewDays}일 뒤`}</p>}
      <button className="btn-primary w-full py-3 text-base" onClick={onNext} autoFocus>
        다음 <ArrowRight size={18} />
      </button>
    </div>
  )
}

function CompareView({ skill, other, onNext }: { skill: string; other: string | null; onNext: () => void }) {
  const n = COMPARE[skill]
  if (!n) {
    return (
      <button className="btn-primary w-full py-3 text-base" onClick={onNext}>
        다음 <ArrowRight size={18} />
      </button>
    )
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-violet-600 dark:text-violet-400">
        <Scale size={15} /> 헷갈린 문법과 나란히 비교
      </div>
      <h1 className="text-xl font-bold">{n.title}</h1>
      {other && <p className="text-sm text-zinc-500">방금 고른 답은 {CONCEPT_MAP.get(other)?.title} 쪽 형태였어요.</p>}
      <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-xs text-zinc-500 dark:bg-zinc-900">
            <tr>
              <th className="p-2 text-left"> </th>
              <th className="p-2 text-left">{n.a}</th>
              <th className="p-2 text-left">{n.b}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {n.rows.map((r) => (
              <tr key={r.label}>
                <td className="whitespace-nowrap p-2 text-xs font-semibold text-zinc-500">{r.label}</td>
                <td className="p-2 align-top">{r.a}</td>
                <td className="p-2 align-top">{r.b}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex gap-2 rounded-lg bg-violet-50 p-3 text-sm text-violet-900 dark:bg-violet-950/40 dark:text-violet-200">
        <Lightbulb size={16} className="mt-0.5 shrink-0" />
        {n.clue}
      </p>
      <div className="space-y-2">
        {n.examples.map((e) => (
          <div key={e.en} className="card p-3">
            <div className="text-xs text-zinc-500">{e.tag}</div>
            <div className="text-[16px] font-medium">{e.en}</div>
            <div className="mt-0.5 text-sm text-zinc-500">{e.ko}</div>
          </div>
        ))}
      </div>
      <button className="btn-primary w-full py-3 text-base" onClick={onNext}>
        구별할 수 있어요, 새 문제로 확인 <ArrowRight size={18} />
      </button>
    </div>
  )
}

function CardView({ step, state, onAnswer, onNext }: { step: Extract<Step, { t: 'card' }>; state: SessionState; onAnswer: (c: string) => void; onNext: () => void }) {
  const card = CARD_MAP.get(step.card)!
  const ans = state.answeredStep
  return (
    <div className="space-y-4">
      <Badge tone="info">암기 카드</Badge>
      <div className="card px-4 py-8 text-center">
        <div className="text-3xl font-bold">{card.word}</div>
        <div className="mt-1 text-sm text-zinc-500">{card.ko}</div>
        <div className="mt-4 text-[16px]">{card.prompt}</div>
      </div>
      <Choices order={step.order} answer={card.answer} picked={ans?.selected ?? null} onPick={onAnswer} />
      {ans && (
        <div className={cx('space-y-2 rounded-xl border-2 p-4', ans.correct ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30' : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30')}>
          <div className="font-bold">{ans.correct ? '정답!' : `오답 — 정답은 "${card.answer}"`}</div>
          <div className="text-[16px] font-medium">{card.example}</div>
          <button className="btn-primary mt-2 w-full py-3 text-base" onClick={onNext} autoFocus>
            다음 <ArrowRight size={18} />
          </button>
        </div>
      )}
    </div>
  )
}

/** 오늘의 학습: 항목 결과를 보여 주고 다음 항목으로 자동 이동 */
function FlowNext({ state }: { state: SessionState }) {
  const nav = useNavigate()
  const st = useStudy()
  const [left, setLeft] = useState(5)
  const [paused, setPaused] = useState(false)
  const task = st.planTasks.find((t) => t.id === state.planTaskId)
  const graded = state.log
  const correct = graded.filter((l) => l.correct).length
  useEffect(() => {
    if (paused) return
    if (left <= 0) {
      nav('/study/today?auto=1')
      return
    }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000)
    return () => clearTimeout(t)
  }, [left, paused, nav])
  const wrongSkills = [...new Set(graded.filter((l) => !l.correct).map((l) => l.skill))].filter((k) => CONCEPT_MAP.has(k))
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={22} />
        <h1 className="text-xl font-bold">{task?.title ?? state.title} 완료</h1>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3">
          <div className="text-xs text-zinc-500">푼 문제</div>
          <div className="text-2xl font-semibold">{graded.length}</div>
          {task?.planned_count != null && graded.length < task.planned_count && <div className="text-[11px] text-amber-600">계획 {task.planned_count}</div>}
        </div>
        <div className="card p-3">
          <div className="text-xs text-zinc-500">정답률</div>
          <div className="text-2xl font-semibold">{graded.length ? Math.round((correct / graded.length) * 100) : 0}%</div>
        </div>
        <div className="card p-3">
          <div className="text-xs text-zinc-500">오늘 공부</div>
          <div className="text-2xl font-semibold text-emerald-600">✓</div>
        </div>
      </div>
      {wrongSkills.length > 0 && <p className="text-sm text-zinc-600 dark:text-zinc-400">틀린 유형: {wrongSkills.map((k) => CONCEPT_MAP.get(k)!.title).join(', ')} — 남은 일정에 더 배정돼요.</p>}
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-primary py-3" onClick={() => nav('/study/today?auto=1')}>
          다음 학습 <ArrowRight size={16} /> {!paused && <span className="tabular-nums opacity-80">({left})</span>}
        </button>
        <button className="btn-outline py-3" onClick={() => (paused ? nav('/study/today') : setPaused(true))}>
          {paused ? '오늘의 학습 목록' : '잠깐 멈추기'}
        </button>
      </div>
    </div>
  )
}

function Summary({ state }: { state: SessionState }) {
  const st = useStudy()
  const { start, startSkill, busy } = useStartStudy()
  const graded = state.log
  const correct = graded.filter((l) => l.correct).length
  const skills = [...new Set(graded.map((l) => l.skill))].filter((s) => CONCEPT_MAP.has(s))
  const tomorrow = useMemo(() => analyze(st.model, st.progress, addDays(todayKST(), 1)), [st.model, st.progress])
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">수고했어요!</h1>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3">
          <div className="text-xs text-zinc-500">푼 문제</div>
          <div className="text-2xl font-semibold">{graded.length}</div>
        </div>
        <div className="card p-3">
          <div className="text-xs text-zinc-500">정답률</div>
          <div className="text-2xl font-semibold">{graded.length ? Math.round((correct / graded.length) * 100) : 0}%</div>
        </div>
        <div className="card p-3">
          <div className="text-xs text-zinc-500">오늘 공부</div>
          <div className="text-2xl font-semibold text-emerald-600">✓</div>
        </div>
      </div>
      {skills.length > 0 && (
        <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
          <div className="p-3 text-xs text-zinc-500">실전 숙련도 변화 — 처음 보는 문제와 실전 모의고사 결과로만 계산 (다시 푼 문제·찍은 정답은 제외)</div>
          {skills.map((s) => {
            const p = st.progress.get(skillKey(s))
            const b = state.before[s]
            const after = st.model.skills.get(s)?.score ?? null
            return (
              <div key={s} className="flex items-center gap-3 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{CONCEPT_MAP.get(s)!.title}</div>
                  <div className="text-xs text-zinc-500">
                    {LEVEL_LABEL[p?.level ?? 1]}
                    {p?.next_review_on && ` · 다음 복습 ${fmtMD(p.next_review_on)}`}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-zinc-400">{b && b.score >= 0 ? b.score : '미측정'}</span> → <span className="font-semibold">{after ?? '미측정'}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div className="card p-4 text-sm">
        <div className="mb-1 font-semibold">내일 추천</div>
        <ul className="list-disc space-y-0.5 pl-5 text-zinc-600 dark:text-zinc-400">
          {tomorrow.dueCards.length + tomorrow.dueSkills.length > 0 && <li>복습: 카드 {tomorrow.dueCards.length}개 · 유형 {tomorrow.dueSkills.length}개</li>}
          {tomorrow.learnSkill && <li>개념: {CONCEPT_MAP.get(tomorrow.learnSkill)?.title}</li>}
          {tomorrow.weakSkills[0] && <li>약점: {CONCEPT_MAP.get(tomorrow.weakSkills[0])?.title}</li>}
        </ul>
      </div>
      <div className="space-y-2">
        <div className="text-sm font-semibold">계속 공부하기</div>
        <div className="grid grid-cols-2 gap-2">
          {state.focusSkill ? (
            <button className="btn-primary py-3" disabled={busy} onClick={() => startSkill(state.focusSkill!)}>같은 유형 더 하기</button>
          ) : (
            <button className="btn-primary py-3" disabled={busy} onClick={() => start('daily')}>추천 학습 더 하기</button>
          )}
          <button className="btn-outline py-3" disabled={busy} onClick={() => start('m5')}>약점 5분</button>
          <Link to="/study#skills" className="btn-outline py-3">다른 유형 고르기</Link>
          <Link to="/study/english" className="btn-ghost py-3">영어 학습</Link>
        </div>
      </div>
    </div>
  )
}
