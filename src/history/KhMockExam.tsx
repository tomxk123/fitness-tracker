// 심화 실전 모의고사 응시 · 결과 (/history/mock/:id)
//  시험 중: 80분 타이머(나가 있어도 흐름) · 답 즉시 저장 · 시간이 끝나면 자동 제출 · 시대와 유형은 숨김
//  끝난 뒤: 점수 · 시대별 정답률과 걸린 시간 · 틀린 문제와 찍은 문제는 복습으로
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Flag, LayoutGrid, X } from 'lucide-react'
import { cx } from '../components/ui'
import { fmtFull } from '../lib/date'
import { loadMockQuestions } from './api'
import { normMockQuestion } from './engine'
import { LIMIT_MS } from './model'
import { ImageFigure } from './lesson'
import { LETTER, SourceBox } from './quiz'
import { EXAM_Q, byCategory, byEra, clock, gradeMock, remainingSec, type AreaStat } from './mock'
import { openSession, useHistory } from './useHistory'
import { ExitButton, Focus, LoadingPage, Meter, Panel, PanelHead, Problem, SaveLine, useGate } from './ui'
import type { KhMockAttempt, KhMockQuestion, KhMockRound } from './types'

export default function KhMockExam() {
  const { id = '' } = useParams()
  const h = useHistory()
  const gate = useGate()
  const attempt = h.mockAttempts.find((m) => m.id === id)
  const [qs, setQs] = useState<KhMockQuestion[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const round = attempt?.round_key
  useEffect(() => {
    if (!round) return
    let alive = true
    setErr(null)
    loadMockQuestions(round)
      .then((xs) => alive && setQs(xs.map(normMockQuestion)))
      .catch((e: Error) => alive && setErr(e.message))
    return () => {
      alive = false
    }
  }, [round, retry])
  if (gate) return <>{gate}</>
  if (!attempt)
    return (
      <Problem
        title="시험 기록을 찾을 수 없어요"
        action={
          <Link to="/history/mock" className="st-btn">
            모의고사 목록
          </Link>
        }
      />
    )
  if (err && !qs)
    return (
      <Problem
        title="문제를 불러오지 못했어요"
        action={
          <button className="st-btn" onClick={() => setRetry((n) => n + 1)}>
            다시 불러오기
          </button>
        }
      >
        인터넷 연결을 확인해 주세요. 시험 시간은 계속 흐르고 있어요.
      </Problem>
    )
  if (!qs) return <LoadingPage />
  if (attempt.status === 'submitted') return attempt.result ? <Result attempt={attempt} qs={qs} /> : <KeyForm attempt={attempt} />
  if (attempt.kind === 'original' && qs.length === 0)
    return (
      <Problem
        title="이 회차의 문제가 삭제되어 풀 수 없어요"
        action={
          <Link to="/history/mock" className="st-btn">
            모의고사 목록
          </Link>
        }
      />
    )
  return <Exam key={attempt.id} attempt={attempt} qs={qs} />
}

// ───────────────────────── 시험 ─────────────────────────
function Exam({ attempt, qs }: { attempt: KhMockAttempt; qs: KhMockQuestion[] }) {
  const h = useHistory()
  const nav = useNavigate()
  const sheet = attempt.kind === 'past'
  const nos = useMemo(() => (sheet ? Array.from({ length: EXAM_Q }, (_, i) => i + 1) : qs.map((q) => q.question_no)), [sheet, qs])
  const backupKey = `kh-mock:${attempt.id}`
  const init = useMemo(() => {
    let b: Partial<Pick<KhMockAttempt, 'answers' | 'guessed' | 'flagged' | 'times' | 'current_no'>> = {}
    try {
      b = JSON.parse(localStorage.getItem(backupKey) ?? '{}')
    } catch {
      /* 무시 */
    }
    return { answers: { ...attempt.answers, ...b.answers }, guessed: b.guessed ?? attempt.guessed, flagged: b.flagged ?? attempt.flagged, times: { ...attempt.times, ...b.times }, no: b.current_no ?? attempt.current_no ?? 1 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt.id])
  const [answers, setAnswers] = useState<Record<string, number>>(init.answers)
  const [guessed, setGuessed] = useState<number[]>(init.guessed)
  const [flagged, setFlagged] = useState<number[]>(init.flagged)
  const [no, setNo] = useState(nos.includes(init.no) ? init.no : nos[0])
  const [left, setLeft] = useState(() => remainingSec(attempt))
  const [panel, setPanel] = useState<'none' | 'list' | 'submit'>('none')
  const times = useRef<Record<string, number>>(init.times)
  const since = useRef(Date.now())
  const ended = useRef(false)
  const latest = useRef({ answers, guessed, flagged, no })
  latest.current = { answers, guessed, flagged, no }

  /** 지금 보던 문항에 걸린 시간 더하기 (화면이 보일 때만) */
  const lap = useCallback(() => {
    const now = Date.now()
    if (!sheet && document.visibilityState === 'visible') times.current = { ...times.current, [latest.current.no]: (times.current[latest.current.no] ?? 0) + Math.min(now - since.current, 600000) }
    since.current = now
  }, [sheet])

  const saveT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const hRef = useRef(h)
  hRef.current = h
  const persist = useCallback(() => {
    if (ended.current) return
    const l = latest.current
    const patch = { answers: l.answers, guessed: l.guessed, flagged: l.flagged, times: times.current, current_no: l.no }
    try {
      localStorage.setItem(backupKey, JSON.stringify(patch))
    } catch {
      /* 무시 */
    }
    clearTimeout(saveT.current)
    saveT.current = setTimeout(() => !ended.current && hRef.current.patchMock(attempt.id, patch), 900)
  }, [attempt.id, backupKey])
  useEffect(() => {
    persist()
  }, [answers, guessed, flagged, no, persist])
  useEffect(() => {
    // 화면을 벗어나면 그때까지의 시간을 바로 저장
    const f = () => {
      if (document.visibilityState === 'hidden') {
        const now = Date.now()
        if (!sheet) times.current = { ...times.current, [latest.current.no]: (times.current[latest.current.no] ?? 0) + Math.min(now - since.current, 600000) }
        persist()
      }
      since.current = Date.now()
    }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [persist, sheet])

  const submit = useCallback(
    (auto: boolean) => {
      if (ended.current) return
      lap()
      ended.current = true
      clearTimeout(saveT.current)
      const l = latest.current
      const used = Math.min(attempt.duration_sec, Math.max(0, Math.round((Date.now() - Date.parse(attempt.started_at)) / 1000)))
      const base: KhMockAttempt = { ...attempt, status: 'submitted', submitted_at: new Date().toISOString(), auto_submitted: auto, used_seconds: used, answers: l.answers, guessed: l.guessed, flagged: l.flagged, times: times.current, current_no: null }
      const gradable = qs.length === (sheet ? EXAM_Q : qs.length) && qs.length > 0
      const result = gradable ? gradeMock(qs, base) : null
      hRef.current.finishMock({ ...base, correct: result?.correct ?? null, total: result?.total ?? null, score: result?.score ?? null, result })
      try {
        localStorage.removeItem(backupKey)
      } catch {
        /* 무시 */
      }
      window.scrollTo({ top: 0 })
    },
    [attempt, qs, lap, backupKey, sheet],
  )
  useEffect(() => {
    const tick = () => {
      const r = remainingSec(attempt)
      setLeft(r)
      if (r <= 0) submit(true)
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [attempt, submit])

  const go = useCallback(
    (n: number) => {
      lap()
      setNo(n)
      setPanel('none')
      window.scrollTo({ top: 0 })
    },
    [lap],
  )
  const choose = useCallback((n: number, v: number) => setAnswers((a) => (a[String(n)] === v ? a : { ...a, [String(n)]: v })), [])
  const flip = (set: typeof setGuessed, n: number) => set((xs) => (xs.includes(n) ? xs.filter((x) => x !== n) : [...xs, n]))
  const idx = nos.indexOf(no)
  const q = sheet ? null : qs[idx]
  const answered = nos.filter((n) => answers[String(n)]).length

  useEffect(() => {
    if (sheet) return
    const onKey = (e: KeyboardEvent) => {
      if (panel !== 'none' || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && n <= 5) choose(no, n)
      else if (e.key === 'ArrowRight' && idx < nos.length - 1) go(nos[idx + 1])
      else if (e.key === 'ArrowLeft' && idx > 0) go(nos[idx - 1])
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, panel, no, idx, nos, go, choose])

  const low = left <= 600
  const top = (
    <div>
      <div className="flex items-center gap-2">
        <ExitButton onClick={() => nav('/history/mock')} label="나가기 (시간은 계속 흘러요)" />
        <span role="timer" aria-label={`남은 시간 ${Math.ceil(left / 60)}분`} className="text-[20px] font-extrabold tabular-nums" style={{ color: low ? 'var(--st-red)' : 'var(--st-ink)' }}>
          {clock(left)}
        </span>
        <span className="st-sub flex-1 text-[15px] tabular-nums">
          {answered}/{nos.length} 답함
        </span>
        <button className="st-btn min-h-[40px] px-3" onClick={() => setPanel((p) => (p === 'list' ? 'none' : 'list'))} aria-expanded={panel === 'list'}>
          <LayoutGrid size={17} /> 문항
        </button>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full" style={{ background: 'var(--st-soft)' }} aria-hidden>
        <div className="h-full" style={{ width: `${(left / attempt.duration_sec) * 100}%`, background: low ? 'var(--st-red)' : 'var(--st-green)' }} />
      </div>
      {panel === 'list' && (
        <div className="py-3">
          <div className="grid grid-cols-10 gap-1.5">
            {nos.map((n) => {
              const on = !!answers[String(n)]
              return (
                <button key={n} aria-label={`${n}번${on ? ' 답함' : ' 안 풂'}${flagged.includes(n) ? ', 다시 볼 문제' : ''}`} onClick={() => (sheet ? (setPanel('none'), document.getElementById(`r-${n}`)?.scrollIntoView({ block: 'center' })) : go(n))} className="relative aspect-square min-h-[30px] rounded-md text-[14px] font-semibold tabular-nums" style={{ background: on ? 'var(--st-green)' : 'var(--st-soft)', color: on ? 'var(--st-ongreen)' : 'var(--st-ink)', boxShadow: n === no && !sheet ? '0 0 0 2px var(--st-ink)' : undefined }}>
                  {n}
                  {flagged.includes(n) && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full" style={{ background: 'var(--st-ambermark)' }} />}
                </button>
              )
            })}
          </div>
          <p className="st-sub mt-2 text-[14px]">초록은 답한 문제, 노란 점은 다시 볼 문제예요.</p>
        </div>
      )}
    </div>
  )

  if (panel === 'submit') {
    const blank = nos.filter((n) => !answers[String(n)])
    return (
      <Focus
        wide
        top={top}
        bottom={
          <div className="grid grid-cols-2 gap-2">
            <button className="st-btn min-h-[52px]" onClick={() => setPanel('none')}>
              더 풀기
            </button>
            <button className="st-btn-main" onClick={() => submit(false)}>
              제출하고 채점
            </button>
          </div>
        }
      >
        <h1 className="text-[24px] font-bold">제출할까요?</h1>
        <p className="st-body mt-3">
          {blank.length ? `아직 답하지 않은 문제가 ${blank.length}개 있어요. ` : '모든 문제에 답했어요. '}
          남은 시간은 {Math.floor(left / 60)}분 {left % 60}초예요.
        </p>
        {blank.length > 0 && !sheet && (
          <div className="mt-3 flex flex-wrap gap-2">
            {blank.map((n) => (
              <button key={n} className="st-btn min-w-[52px] px-2" onClick={() => go(n)}>
                {n}번
              </button>
            ))}
          </div>
        )}
      </Focus>
    )
  }

  if (sheet)
    return (
      <Focus
        wide
        top={top}
        bottom={
          <button className="st-btn-main w-full" onClick={() => setPanel('submit')}>
            답안 제출하기
          </button>
        }
      >
        <SaveLine />
        <h1 className="text-[20px] font-bold">{attempt.round_title}</h1>
        <p className="st-sub mb-3 mt-1 text-[15px]">시험지를 보면서 답을 고르세요. 확신이 없으면 ‘찍음’을 눌러 두면 복습할 때 알려 드려요.</p>
        <ul>
          {nos.map((n) => (
            <li key={n} id={`r-${n}`} className="flex items-center gap-1.5 border-t py-1.5 first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
              <span className="w-7 shrink-0 text-right text-[16px] font-bold tabular-nums">{n}</span>
              <span className="flex flex-1 justify-center gap-1.5" role="radiogroup" aria-label={`${n}번 답`}>
                {[1, 2, 3, 4, 5].map((v) => {
                  const on = answers[String(n)] === v
                  return (
                    <button key={v} role="radio" aria-checked={on} aria-label={`${n}번 ${v}`} onClick={() => choose(n, v)} className="grid h-11 w-11 place-items-center rounded-full border-2 text-[16px] font-bold" style={on ? { background: 'var(--st-navy)', borderColor: 'var(--st-navy)', color: 'var(--st-on)' } : { borderColor: 'var(--st-line)' }}>
                      {v}
                    </button>
                  )
                })}
              </span>
              <button aria-pressed={guessed.includes(n)} onClick={() => flip(setGuessed, n)} className="h-11 rounded-lg px-2 text-[14px] font-semibold" style={guessed.includes(n) ? { background: 'var(--st-amberbg)', color: 'var(--st-amber)' } : { color: 'var(--st-sub)' }}>
                찍음
              </button>
            </li>
          ))}
        </ul>
      </Focus>
    )

  if (!q) return null
  return (
    <Focus
      wide
      top={top}
      bottom={
        <div className="grid grid-cols-[1fr_1.6fr] gap-2">
          <button className="st-btn min-h-[52px]" disabled={idx === 0} onClick={() => go(nos[idx - 1])}>
            이전
          </button>
          {idx < nos.length - 1 ? (
            <button className="st-btn-main" onClick={() => go(nos[idx + 1])}>
              다음 문제
            </button>
          ) : (
            <button className="st-btn-main" onClick={() => setPanel('submit')}>
              제출하기
            </button>
          )}
        </div>
      }
    >
      <SaveLine />
      <h1 className="mb-3 whitespace-pre-line text-[19px] font-bold leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
        {q.question_no}. {q.stem} <span className="whitespace-nowrap text-[16px] font-semibold">[{q.points}점]</span>
      </h1>
      <div className="space-y-3">
        {q.source_text && <SourceBox text={q.source_text} />}
        {q.image_url && q.image_credit && q.image_source_url && <ImageFigure img={{ url: q.image_url, alt: q.image_alt ?? '', credit: q.image_credit, license: q.image_license ?? '', source_url: q.image_source_url }} />}
        <div role="radiogroup" aria-label="선택지" className="grid gap-2.5">
          {q.choices.map((c, i) => {
            const on = answers[String(no)] === i + 1
            return (
              <button key={i} role="radio" aria-checked={on} onClick={() => choose(no, i + 1)} className="flex min-h-[54px] w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left text-[17px] leading-snug" style={{ borderColor: on ? 'var(--st-blue)' : 'var(--st-line)', background: on ? 'var(--st-bluebg)' : 'var(--st-card)' }}>
                <span className="st-sub text-[18px] font-semibold">{LETTER[i]}</span>
                <span className="flex-1" style={{ wordBreak: 'keep-all' }}>
                  {c}
                </span>
              </button>
            )
          })}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button aria-pressed={guessed.includes(no)} className="st-btn" style={guessed.includes(no) ? { background: 'var(--st-amberbg)', color: 'var(--st-amber)', borderColor: 'var(--st-amber)' } : undefined} onClick={() => flip(setGuessed, no)}>
            {guessed.includes(no) && <Check size={17} strokeWidth={3} />} 찍었어요
          </button>
          <button aria-pressed={flagged.includes(no)} className="st-btn" style={flagged.includes(no) ? { background: 'var(--st-amberbg)', color: 'var(--st-amber)', borderColor: 'var(--st-amber)' } : undefined} onClick={() => flip(setFlagged, no)}>
            <Flag size={16} /> 다시 볼 문제
          </button>
        </div>
      </div>
    </Focus>
  )
}

// ───────────────────────── 기출 정답표 입력 ─────────────────────────
function KeyForm({ attempt }: { attempt: KhMockAttempt }) {
  const h = useHistory()
  const [ans, setAns] = useState('')
  const [pts, setPts] = useState('')
  const a = (ans.match(/[1-5①②③④⑤]/g) ?? []).map((c) => ('①②③④⑤'.includes(c) ? '①②③④⑤'.indexOf(c) + 1 : Number(c)))
  const p = (pts.match(/[1-3]/g) ?? []).map(Number)
  const sum = p.reduce((x, y) => x + y, 0)
  const ok = a.length === EXAM_Q && p.length === EXAM_Q && sum === 100
  const save = () => {
    const round: KhMockRound = { round_key: attempt.round_key, title: attempt.round_title, kind: 'past', duration_min: Math.round(attempt.duration_sec / 60), total_questions: EXAM_Q, total_points: 100, note: '공식 정답표 직접 입력', source: 'site', active: true }
    const qs: KhMockQuestion[] = a.map((x, i) => ({ round_key: attempt.round_key, question_no: i + 1, points: p[i], step: null, unit_key: null, concept_key: null, category: null, topic: null, qtype: null, stem: null, source_text: null, image_url: null, image_alt: null, image_credit: null, image_license: null, image_source_url: null, choices: [], answer: x, explanation: null, choice_notes: [], source_ref: null, answer_only: true }))
    h.saveMockKey(round, qs)
    const result = gradeMock(qs, attempt)
    h.finishMock({ ...attempt, correct: result.correct, total: result.total, score: result.score, result })
    window.scrollTo({ top: 0 })
  }
  return (
    <div className="st-page mx-auto max-w-2xl">
      <Panel>
        <h1 className="text-[24px] font-bold leading-snug">공식 정답표로 채점해요</h1>
        <p className="st-body mt-2">{attempt.round_title} 답안 {Object.keys(attempt.answers).length}개를 저장했어요. 누리집 정답표의 정답과 배점을 1번부터 순서대로 입력하세요. 띄어쓰기나 줄바꿈은 있어도 돼요.</p>
        <label className="mt-4 block text-[16px] font-semibold">
          정답 50개
          <textarea className="st-input h-28 py-2 leading-relaxed tracking-widest" inputMode="numeric" value={ans} onChange={(e) => setAns(e.target.value)} placeholder="3 1 4 5 2 …" />
          <span className="st-sub text-[14px] font-normal">{a.length}/50개</span>
        </label>
        <label className="mt-3 block text-[16px] font-semibold">
          배점 50개
          <textarea className="st-input h-28 py-2 leading-relaxed tracking-widest" inputMode="numeric" value={pts} onChange={(e) => setPts(e.target.value)} placeholder="1 2 2 3 2 …" />
          <span className="st-sub text-[14px] font-normal">
            {p.length}/50개, 합계 {sum}점{p.length === EXAM_Q && sum !== 100 ? ' (합이 100점이 되어야 해요)' : ''}
          </span>
        </label>
        <button className="st-btn-main mt-4 w-full" disabled={!ok} onClick={save}>
          채점하기
        </button>
        <p className="st-sub mt-3 text-[14px] leading-relaxed">나중에 입력해도 답안은 그대로 있어요. ChatGPT에 이 회차의 시대 분류를 등록해 달라고 하면 시대별 분석도 볼 수 있어요.</p>
      </Panel>
    </div>
  )
}

// ───────────────────────── 결과 ─────────────────────────
function Result({ attempt, qs }: { attempt: KhMockAttempt; qs: KhMockQuestion[] }) {
  const h = useHistory()
  const r = attempt.result!
  const qmap = useMemo(() => new Map(qs.map((q) => [q.question_no, q])), [qs])
  // 나중에 시대 분류가 추가되면 그 값도 반영
  const items = useMemo(() => r.items.map((i) => ({ ...i, step: i.step ?? qmap.get(i.no)?.step ?? null, category: i.category ?? qmap.get(i.no)?.category ?? null, unit_key: i.unit_key ?? qmap.get(i.no)?.unit_key ?? null })), [r, qmap])
  const eras = byEra(items)
  const cats = byCategory(items)
  const wrong = items.filter((i) => !i.correct)
  const lucky = items.filter((i) => i.correct && i.guessed)
  const slow = items.filter((i) => i.ms != null && i.ms > LIMIT_MS[4] * 1.5).sort((a, b) => b.ms! - a.ms!)
  const real = r.score != null ? r.score - lucky.reduce((a, i) => a + i.points, 0) : null
  const hasStem = qs.some((q) => q.stem)
  const target = h.goal.target_score
  const [all, setAll] = useState(false)
  // 오늘의 학습 중에 본 시험이면 남은 학습으로 돌아가는 버튼
  const session = openSession(h.sessions, h.today)
  const inPlan = session?.plan[session.state.idx]
  const backToPlan = !!inPlan && inPlan.kind === 'mock' && inPlan.round_key === attempt.round_key
  return (
    <div className="st-page mx-auto max-w-3xl space-y-4">
      <SaveLine />
      <section className="st-hero -mx-4 -mt-4 px-5 pb-6 pt-6 sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-7" style={{ background: 'var(--st-navy)', color: 'var(--st-on)' }}>
        <p className="text-[15px]" style={{ color: 'var(--st-on2)' }}>
          {attempt.round_title}, {fmtFull(attempt.study_date)}
        </p>
        <h1 className="mt-1 flex items-end gap-3">
          <span className="text-[56px] font-extrabold leading-none tracking-tight tabular-nums">{r.score != null ? r.score : `${r.correct}/${r.total}`}</span>
          <span className="pb-1 text-[20px] font-bold">{r.score != null ? '점' : '문항'}</span>
          {r.grade && <span className="mb-1 ml-auto rounded-xl px-3 py-1.5 text-[18px] font-bold" style={r.score! >= 60 ? { background: 'var(--st-go)', color: 'var(--st-ongo)' } : { background: 'rgba(255,255,255,.16)' }}>{r.score! >= 60 ? `${r.grade} 점수` : `합격까지 ${60 - r.score!}점`}</span>}
        </h1>
        <p className="mt-3 text-[16px] leading-relaxed" style={{ color: 'var(--st-on2)' }}>
          {r.total}문항 중 {r.correct}문항을 맞혔고 {attempt.used_seconds != null ? `${Math.max(1, Math.round(attempt.used_seconds / 60))}분을 썼어요` : '제출했어요'}
          {attempt.auto_submitted ? ' (시간 종료로 자동 제출)' : ''}.{r.score != null && r.score < target ? ` 목표 ${target}점까지 ${target - r.score}점 남았어요.` : r.score != null ? ' 목표를 넘었어요.' : ''}
          {lucky.length > 0 && real != null ? ` 찍어서 맞힌 ${lucky.length}문항을 빼면 ${real}점이에요.` : ''}
        </p>
      </section>

      {backToPlan && (
        <Link to="/history/today" className="st-btn-main w-full">
          오늘의 학습 이어서 하기
        </Link>
      )}

      {(wrong.length > 0 || lucky.length > 0) && (
        <Panel>
          <PanelHead title={`틀린 문제 ${wrong.length}개, 찍어서 맞힌 문제 ${lucky.length}개`} sub={hasStem ? '내일부터 ‘오늘의 학습’ 복습에 자동으로 들어가요' : '문제가 사이트에 없어서 번호만 알려 드려요. 시험지에서 다시 확인하세요'} />
          {hasStem ? (
            <Link to={`/history/practice?mock=${attempt.id}`} className={cx(backToPlan ? 'st-btn' : 'st-btn-main', 'w-full')}>
              지금 바로 다시 풀기
            </Link>
          ) : (
            <p className="text-[17px] font-semibold leading-relaxed tabular-nums">{wrong.map((i) => i.no).join(', ')}</p>
          )}
        </Panel>
      )}

      {eras.length > 0 && (
        <Panel>
          <PanelHead title="시대별 결과" sub="잃은 점수가 많은 시대부터 복습하면 점수가 빨리 올라요" />
          <Areas rows={eras} link />
        </Panel>
      )}
      {cats.length > 0 && (
        <Panel>
          <PanelHead title="분야별 결과" />
          <Areas rows={cats} />
        </Panel>
      )}
      {slow.length > 0 && (
        <Panel>
          <PanelHead title="오래 걸린 문제" sub="한 문제에 평균 1분 36초를 쓸 수 있어요" />
          <ul>
            {slow.slice(0, 5).map((i) => (
              <li key={i.no} className="st-row text-[16px]">
                <span className="w-12 font-bold tabular-nums">{i.no}번</span>
                <span className="st-sub min-w-0 flex-1 truncate">{qmap.get(i.no)?.stem ?? ''}</span>
                <span className="font-semibold tabular-nums">{clock(Math.round(i.ms! / 1000))}</span>
                {i.correct ? <Check size={18} strokeWidth={3} style={{ color: 'var(--st-green)' }} aria-label="맞음" /> : <X size={18} strokeWidth={3} style={{ color: 'var(--st-red)' }} aria-label="틀림" />}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {hasStem && (
        <Panel>
          <PanelHead
            title={all ? '모든 문제 해설' : '틀린 문제 해설'}
            right={
              <button className="st-link min-h-0" onClick={() => setAll((v) => !v)}>
                {all ? '틀린 문제만' : '모두 보기'}
              </button>
            }
          />
          <ul>
            {items
              .filter((i) => all || !i.correct || i.guessed)
              .map((i) => {
                const q = qmap.get(i.no)
                return q ? <Review key={i.no} q={q} selected={i.selected} correct={i.correct} guessed={i.guessed} /> : null
              })}
          </ul>
          {!all && !wrong.length && !lucky.length && <p className="text-[16px]">틀린 문제가 없어요.</p>}
        </Panel>
      )}
      <Link to="/history/mock" className="st-btn w-full">
        모의고사 목록으로
      </Link>
    </div>
  )
}

function Areas({ rows, link }: { rows: AreaStat[]; link?: boolean }) {
  // 점수를 가장 많이 잃은 곳 표시 (3점 이상, 최대 2곳)
  const first = link ? [...rows].filter((s) => s.lost >= 3).sort((a, b) => b.lost - a.lost).slice(0, 2).map((s) => s.key) : []
  return (
    <ul>
      {rows.map((s) => {
        const rate = s.correct / s.n
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3">
              <span className="flex items-center gap-2 text-[16px] font-semibold">
                {s.label}
                {first.includes(s.key) && <span className="st-tag st-tag-red">먼저 복습</span>}
              </span>
              <span className="text-[15px] tabular-nums">
                <b>
                  {s.correct}/{s.n}
                </b>
                <span className="st-sub">
                  {s.lost ? ` 잃은 점수 ${s.lost}점` : ''}
                  {s.avgSec != null ? `, 평균 ${s.avgSec}초` : ''}
                </span>
              </span>
            </span>
            <Meter className="mt-1.5" label={`${s.label} 정답률 ${Math.round(rate * 100)}%`} parts={[{ value: rate, color: rate < 0.6 ? 'var(--st-red)' : 'var(--st-green)' }]} />
          </>
        )
        return (
          <li key={s.key} className="border-t py-3 first:border-t-0 first:pt-0" style={{ borderColor: 'var(--st-line)' }}>
            {link ? (
              <Link to={`/history/roadmap#era-${s.key}`} className="block">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Review({ q, selected, correct, guessed }: { q: KhMockQuestion; selected: number | null; correct: boolean; guessed: boolean }) {
  const [on, setOn] = useState(false)
  return (
    <li className="border-t first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
      <button aria-expanded={on} className="flex w-full items-start gap-3 py-3 text-left" onClick={() => setOn((v) => !v)}>
        <span className="mt-0.5">{correct ? <Check size={19} strokeWidth={3} style={{ color: 'var(--st-green)' }} aria-label="맞음" /> : <X size={19} strokeWidth={3} style={{ color: 'var(--st-red)' }} aria-label="틀림" />}</span>
        <span className="min-w-0 flex-1">
          <span className={cx('block text-[16px] font-semibold leading-relaxed', !on && 'line-clamp-2')}>
            {q.question_no}. {q.stem}
          </span>
          <span className="st-sub block text-[14px]">
            {q.points}점{q.topic ? `, ${q.topic}` : ''}
            {guessed ? ', 찍음' : ''}
            {selected == null ? ', 답하지 않음' : ''}
          </span>
        </span>
        <ChevronDown size={18} className={cx('mt-1 shrink-0', on && 'rotate-180')} style={{ color: 'var(--st-sub)' }} aria-hidden />
      </button>
      {on && (
        <div className="space-y-3 pb-4 text-[16px] leading-relaxed">
          {q.source_text && <SourceBox text={q.source_text} />}
          <ol className="space-y-1.5">
            {q.choices.map((c, i) => {
              const isAns = i + 1 === q.answer
              const mine = selected === i + 1
              return (
                <li key={i} className="flex gap-2">
                  <span className="font-semibold" style={{ color: isAns ? 'var(--st-green)' : mine ? 'var(--st-red)' : 'var(--st-sub)' }}>
                    {LETTER[i]}
                  </span>
                  <span>
                    <span style={{ fontWeight: isAns || mine ? 700 : 400, color: isAns ? 'var(--st-green)' : mine ? 'var(--st-red)' : undefined }}>
                      {c}
                      {isAns ? ' (정답)' : mine ? ' (내 답)' : ''}
                    </span>
                    {q.choice_notes[i] && <span className="st-sub block text-[14px]">{q.choice_notes[i]}</span>}
                  </span>
                </li>
              )
            })}
          </ol>
          {q.explanation && <p>{q.explanation}</p>}
          {q.source_ref && <p className="st-sub text-[13px]">출처: {q.source_ref}</p>}
        </div>
      )}
    </li>
  )
}
