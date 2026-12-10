import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Lightbulb, X, XCircle, BookOpen, RotateCcw, TrendingUp, TrendingDown } from 'lucide-react'
import { addDays, fmtMD, todayKST } from '../lib/date'
import { Badge, Progress, cx } from '../components/ui'
import { CARDS, CARD_MAP, CONCEPT_MAP, LEVEL_LABEL, QUESTION_MAP, markAnswered } from './content'
import { MODE_INFO, advance, analyze, applyAnswer, blankProgress, cardKey, getP, recordInSession, skillKey, skillScore, type AnswerEffect } from './engine'
import { studyApi, useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { isMockState, type SessionState, type Step, type StudyProgress, type StudySessionRow } from './types'
import { fmtHM } from './stats'

const IDLE_MS = 90_000
const MODE_BADGE: Record<string, string> = { learn: '개념 학습', review: '간격 복습', weak: '약점 보강', practice: '실전 혼합', mock: '모의고사', card: '암기 카드' }

export default function StudySession() {
  const { id } = useParams()
  const st = useStudy()
  const row = st.sessions.find((s) => s.id === id)
  if (!row) {
    return (
      <div className="p-8 text-center text-sm text-zinc-500">
        {st.loading ? '불러오는 중…' : <>세션을 찾을 수 없습니다. <Link to="/study" className="underline">돌아가기</Link></>}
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
  const active = useRef(row.active_seconds)
  const [seconds, setSeconds] = useState(row.active_seconds)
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
      advance(s, st.progress)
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
        setSeconds(active.current)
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
    if (s.current && (s.current.t === 'concept' || s.current.t === 'recap')) s.doneSteps += 1
    const n = advance(s, st.progress)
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

  function answer(selected: string) {
    if (!step || (step.t !== 'q' && step.t !== 'card') || state.answeredStep) return
    const s = structuredClone(state)
    const nowIso = new Date().toISOString()
    const updates: StudyProgress[] = []
    let correct: boolean
    let eff: AnswerEffect | null
    let attempt
    if (step.t === 'q') {
      const q = QUESTION_MAP.get(step.qid)!
      correct = selected === q.answer
      const key = skillKey(step.skill)
      eff = applyAnswer(getP(st.progress, key, 'skill'), { correct, usedHint: hintShown, mode: step.mode, firstReviewToday: step.mode === 'review' && !s.reviewed.includes(step.skill) }, today, nowIso)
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
      attempt = { session_id: row.id, study_date: today, subject: 'english', skill_key: step.skill, question_id: step.qid, card_key: q.card ?? null, mode: step.mode, level: q.level, choice_count: q.choices.length, selected, correct, used_hint: hintShown, time_ms: Date.now() - qStart.current }
    } else {
      const card = CARD_MAP.get(step.card)!
      correct = selected === card.answer
      const key = cardKey(step.card)
      eff = applyAnswer(getP(st.progress, key, 'card'), { correct, usedHint: false, mode: 'card', firstReviewToday: !s.reviewed.includes(key) }, today, nowIso)
      updates.push(eff.next)
      attempt = { session_id: row.id, study_date: today, subject: 'english', skill_key: card.skill, question_id: key, card_key: step.card, mode: 'card' as const, level: 1, choice_count: 2, selected, correct, used_hint: false, time_ms: Date.now() - qStart.current }
    }
    recordInSession(s, step, correct, eff)
    s.answeredStep = { selected, correct, usedHint: hintShown }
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
    nav(state.planTaskId ? '/study/today' : '/study')
  }

  const pct = state.totalSteps ? Math.min(1, state.doneSteps / state.totalSteps) : 0
  const mm = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

  return (
    <div className="mx-auto max-w-2xl">
      <div className="sticky top-[49px] z-20 -mx-4 mb-4 border-b border-zinc-200 bg-zinc-50/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex items-center gap-3">
          <button className="btn-ghost p-1.5" onClick={exit} aria-label="나가기 (이어서 할 수 있어요)" title="나가기 — 다음에 이어서 할 수 있어요">
            <X size={18} />
          </button>
          <Progress value={state.finished ? 1 : pct} className="flex-1" />
          <span className="w-12 text-right text-xs tabular-nums text-zinc-500">{mm}</span>
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
          <span className="truncate">{state.title ?? MODE_INFO[row.mode].label} · {state.doneSteps}/{state.totalSteps}</span>
          <span>{st.pendingWrites > 0 ? '저장 중…' : st.writeError ? <button className="text-red-600 underline" onClick={st.retryWrites}>저장 실패 · 다시 시도</button> : '저장됨'}</span>
        </div>
      </div>

      {state.finished || !step ? (
        state.planTaskId ? <FlowNext state={state} seconds={seconds} /> : <Summary state={state} seconds={seconds} />
      ) : step.t === 'concept' ? (
        <ConceptView skill={step.skill} onNext={next} />
      ) : step.t === 'recap' ? (
        <RecapView skill={step.skill} onNext={next} />
      ) : step.t === 'q' ? (
        <QuestionView step={step} state={state} hintShown={hintShown} onHint={() => setHintShown(true)} onAnswer={answer} onNext={next} effect={effect} />
      ) : (
        <CardView step={step} state={state} onAnswer={answer} onNext={next} />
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

function Choices({ order, answer, picked, onPick }: { order: string[]; answer: string; picked: string | null; onPick: (c: string) => void }) {
  return (
    <div className="space-y-2">
      {order.map((c, i) => {
        const isAns = c === answer
        const isPicked = c === picked
        return (
          <button
            key={c}
            disabled={picked != null}
            onClick={() => onPick(c)}
            className={cx(
              'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-[16px] transition-colors',
              picked == null && 'border-zinc-200 bg-white hover:border-blue-400 active:bg-blue-50 dark:border-zinc-700 dark:bg-zinc-900',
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

function QuestionView({
  step,
  state,
  hintShown,
  onHint,
  onAnswer,
  onNext,
  effect,
}: {
  step: Extract<Step, { t: 'q' }>
  state: SessionState
  hintShown: boolean
  onHint: () => void
  onAnswer: (c: string) => void
  onNext: () => void
  effect: AnswerEffect | null
}) {
  const q = QUESTION_MAP.get(step.qid)!
  const c = CONCEPT_MAP.get(step.skill)!
  const ans = state.answeredStep
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone="info">{MODE_BADGE[step.mode]}</Badge>
        <Badge>{c.title}</Badge>
        <Badge>{LEVEL_LABEL[q.level]}</Badge>
        {q.source === 'gpt' && <Badge tone="warn">ChatGPT 생성</Badge>}
      </div>
      <Sentence text={q.text} fill={ans?.selected} ok={ans?.correct} />
      {ans && q.ko && <p className="text-sm text-zinc-500">{q.ko}</p>}
      {!ans && step.hintAllowed && (
        hintShown ? (
          <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <Lightbulb size={16} className="mt-0.5 shrink-0" /> {q.hint}
          </p>
        ) : (
          <button className="btn-ghost px-2 py-1 text-xs text-amber-700 dark:text-amber-400" onClick={onHint}>
            <Lightbulb size={14} /> 힌트 보기 <span className="text-zinc-400">(사용하면 레벨업에 반영되지 않아요)</span>
          </button>
        )
      )}
      <Choices order={step.order} answer={q.answer} picked={ans?.selected ?? null} onPick={onAnswer} />
      {ans && (
        <Feedback correct={ans.correct} answer={q.answer} why={q.why} effect={effect} onNext={onNext} usedHint={ans.usedHint} />
      )}
    </div>
  )
}

function Feedback({ correct, answer, why, effect, onNext, usedHint }: { correct: boolean; answer: string; why: string; effect: AnswerEffect | null; onNext: () => void; usedHint: boolean }) {
  return (
    <div className={cx('space-y-3 rounded-xl border-2 p-4', correct ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30' : 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30')}>
      <div className="flex items-center gap-2 text-lg font-bold">
        {correct ? <CheckCircle2 className="text-emerald-600" /> : <XCircle className="text-red-600" />}
        {correct ? (usedHint ? '정답! (힌트 사용)' : '정답!') : `오답 — 정답은 "${answer}"`}
      </div>
      <p className="text-[15px] leading-relaxed">{why}</p>
      {effect?.levelUp && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
          <TrendingUp size={16} /> 레벨 업! 이제 {LEVEL_LABEL[effect.next.level]} 문제로 올라가요.
        </p>
      )}
      {effect?.levelDown && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700 dark:text-amber-400">
          <TrendingDown size={16} /> 연속으로 틀려서 난이도를 낮추고 개념을 다시 볼게요.
        </p>
      )}
      {!correct && !effect?.levelDown && <p className="text-sm text-zinc-600 dark:text-zinc-400">곧 더 쉬운 문제로 한 번 더 연습해요.</p>}
      <button className="btn-primary w-full py-3 text-base" onClick={onNext} autoFocus>
        다음 <ArrowRight size={18} />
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
function FlowNext({ state, seconds }: { state: SessionState; seconds: number }) {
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
          <div className="text-xs text-zinc-500">공부 시간</div>
          <div className="text-2xl font-semibold">{fmtHM(seconds)}</div>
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

function Summary({ state, seconds }: { state: SessionState; seconds: number }) {
  const st = useStudy()
  const { start, startSkill, busy } = useStartStudy()
  const graded = state.log
  const correct = graded.filter((l) => l.correct).length
  const skills = [...new Set(graded.map((l) => l.skill))].filter((s) => CONCEPT_MAP.has(s))
  const tomorrow = useMemo(() => analyze(st.progress, addDays(todayKST(), 1)), [st.progress])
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
          <div className="text-xs text-zinc-500">공부 시간</div>
          <div className="text-2xl font-semibold">{fmtHM(seconds)}</div>
        </div>
      </div>
      {skills.length > 0 && (
        <div className="card divide-y divide-zinc-100 dark:divide-zinc-800">
          {skills.map((s) => {
            const p = st.progress.get(skillKey(s))
            const b = state.before[s]
            const after = skillScore(p)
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
                  <span className="text-zinc-400">{b?.score ?? 0}</span> → <span className="font-semibold">{after}</span>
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
          <Link to="/study" className="btn-ghost py-3">대시보드</Link>
        </div>
      </div>
    </div>
  )
}
