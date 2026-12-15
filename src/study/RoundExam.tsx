// G-TELP 실전 모의고사 응시·채점 화면 (/study/exam/:id)
// 시험 중: 타이머(나가 있어도 흐름) · 답안 선택 · 나중에 볼 문제 표시 · 답안 자동 저장 → 제출(또는 시간 종료) 시 일괄 채점
// 채점 후: 영역별 점수 · 지문/유형별 정답률 · 오답 해설 · 응시 기록 저장(mock_attempts + study_records)
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp, Flag, Grid3x3, Loader2, Play, RotateCcw, Send, Timer, XCircle } from 'lucide-react'
import { useStudy, studyApi } from './useStudy'
import { Badge, Card, ErrorText, Modal, Segmented, cx } from '../components/ui'
import { fmtMD, todayKST, toKstDate } from '../lib/date'
import { mockApi } from './mockApi'
import {
  LETTERS,
  MODE_LABEL,
  PASSAGE_LABEL,
  canStart,
  cleanChoice,
  gradeRound,
  mmss,
  modeMinutes,
  orderQuestions,
  qkey,
  qtypeLabel,
  remainingOf,
  type MockAttempt,
  type MockKeyRow,
  type MockPassage,
  type MockQuestion,
  type MockRound,
  type RMode,
  type RSection,
  type ResultItem,
  type RoundResult,
  type SectionScore,
} from './mockRound'

interface Loaded {
  attempt: MockAttempt
  round: MockRound | null
  passages: MockPassage[]
  questions: MockQuestion[]
}

export default function RoundExam() {
  const { id } = useParams()
  const st = useStudy()
  const [data, setData] = useState<Loaded | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let alive = true
    ;(async () => {
      try {
        const attempt = await mockApi.getAttempt(id)
        if (!attempt) throw new Error('응시 기록을 찾을 수 없어요.')
        const [round, passages, questions] = await Promise.all([mockApi.getRound(attempt.round_key), mockApi.getPassages(attempt.round_key), mockApi.getQuestions(attempt.round_key)])
        if (alive) setData({ attempt, round, passages, questions: questions.map((q) => ({ ...q, choices: Array.isArray(q.choices) ? q.choices.map(String) : [] })) })
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      alive = false
    }
  }, [id])

  const back = (
    <Link to="/study/mock" className="btn-ghost">
      <ArrowLeft size={16} />
      모의고사 목록
    </Link>
  )
  if (!st.loading && !st.mockReady) return <div className="space-y-3 p-6 text-sm text-zinc-500">{back}<p>실전 모의고사 테이블이 아직 없어요. 모의고사 목록에서 설정 방법을 확인하세요.</p></div>
  if (err) return <div className="space-y-3 p-6">{back}<ErrorText>{err}</ErrorText></div>
  if (!data) return <div className="flex items-center justify-center gap-2 p-10 text-sm text-zinc-500"><Loader2 className="animate-spin" size={16} />불러오는 중…</div>
  if (data.attempt.status === 'submitted') return <ResultView key={data.attempt.id} {...data} />
  if (!data.round || !data.questions.length) return <div className="space-y-3 p-6">{back}<ErrorText>이 회차의 문제가 삭제되어 이어서 풀 수 없어요.</ErrorText></div>
  return <ExamView key={data.attempt.id} {...data} round={data.round} onSubmitted={(a) => setData({ ...data, attempt: a })} />
}

// ───────────────────────── 공통 표시 ─────────────────────────
function Stem({ text, fill }: { text: string; fill?: string | null }) {
  const parts = text.split(/_{3,}/)
  return (
    <p className="whitespace-pre-line text-[15px] leading-7">
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 &&
            (fill ? (
              <span className="mx-1 rounded bg-emerald-100 px-1.5 font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{fill}</span>
            ) : (
              <span className="mx-1 inline-block w-16 border-b-2 border-zinc-500 align-baseline dark:border-zinc-400" aria-label="빈칸" />
            ))}
        </span>
      ))}
    </p>
  )
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function highlight(text: string, word: string): ReactNode {
  const m = new RegExp(`\\b(${esc(word)})\\b`, 'i').exec(text) ?? new RegExp(`(${esc(word)})`, 'i').exec(text)
  if (!m) return text
  return (
    <>
      {text.slice(0, m.index)}
      <mark className="rounded bg-amber-200 px-0.5 font-semibold underline dark:bg-amber-700/60">{m[0]}</mark>
      {text.slice(m.index + m[0].length)}
    </>
  )
}

function PassageView({ p, vocab, paragraph, evidence, translation }: { p: MockPassage; vocab?: string | null; paragraph?: number | null; evidence?: boolean; translation?: boolean }) {
  const paras = p.body.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
  // 어휘 문제: 지정 문단(없으면 처음 나오는 문단)의 단어를 강조
  let vocabAt = -1
  if (vocab) {
    const want = paragraph && paragraph <= paras.length ? paragraph - 1 : -1
    vocabAt = want >= 0 && new RegExp(esc(vocab), 'i').test(paras[want]) ? want : paras.findIndex((x) => new RegExp(esc(vocab), 'i').test(x))
  }
  return (
    <div>
      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">{PASSAGE_LABEL[p.passage_no] ?? `지문 ${p.passage_no}`}</div>
      <h3 className="mt-0.5 text-base font-bold">{p.title}</h3>
      <div className="mt-3 space-y-3 text-[14.5px] leading-7">
        {paras.map((x, i) => (
          <p key={i} className={cx('relative whitespace-pre-line pl-6', evidence && paragraph === i + 1 && 'rounded-md bg-amber-50 py-1 pr-1 dark:bg-amber-950/40')}>
            <span className="absolute left-0 top-0.5 text-[11px] tabular-nums text-zinc-400">{i + 1}</span>
            {i === vocabAt && vocab ? highlight(x, vocab) : x}
          </p>
        ))}
      </div>
      {translation && p.translation && (
        <div className="mt-4 whitespace-pre-line rounded-lg bg-zinc-50 p-3 text-sm leading-6 text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">
          <div className="mb-1 text-xs font-semibold text-zinc-500">해석</div>
          {p.translation}
        </div>
      )}
    </div>
  )
}

// ───────────────────────── 시험 ─────────────────────────
function ExamView({ attempt, round, passages, questions, onSubmitted }: Loaded & { round: MockRound; onSubmitted: (a: MockAttempt) => void }) {
  const st = useStudy()
  const order = useMemo(() => orderQuestions(questions, attempt.mode), [questions, attempt.mode])
  const backupKey = `mock-attempt:${attempt.id}`
  const init = useMemo(() => {
    let local: { answers?: Record<string, string>; flagged?: string[]; current?: string } = {}
    try {
      local = JSON.parse(localStorage.getItem(backupKey) ?? '{}')
    } catch {
      /* 무시 */
    }
    return {
      answers: { ...(attempt.answers ?? {}), ...(local.answers ?? {}) },
      flagged: [...new Set([...(attempt.flagged ?? []), ...(local.flagged ?? [])])],
      current: local.current ?? attempt.current_key ?? null,
    }
  }, [attempt, backupKey])
  const [answers, setAnswers] = useState<Record<string, string>>(init.answers)
  const [flagged, setFlagged] = useState<string[]>(init.flagged)
  const [idx, setIdx] = useState(() => Math.max(0, order.findIndex((q) => qkey(q) === init.current)))
  const [left, setLeft] = useState(() => remainingOf(attempt))
  const [confirm, setConfirm] = useState(false)
  const [phase, setPhase] = useState<'exam' | 'submitting' | 'error'>('exam')
  const [err, setErr] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved')
  const [showNav, setShowNav] = useState(false)
  const [showPassage, setShowPassage] = useState(true)
  const submitted = useRef(false)
  const q = order[idx]
  const cur = q ? qkey(q) : null
  const latest = useRef({ answers, flagged, cur })
  latest.current = { answers, flagged, cur }
  const pmap = useMemo(() => new Map(passages.map((p) => [p.passage_no, p])), [passages])
  const total = order.length
  const answered = order.filter((x) => answers[qkey(x)]).length
  const secCount = (s: RSection) => order.filter((x) => x.section === s).length

  // 답안 저장: 기기에 즉시 백업 + DB에 0.7초 모아서 저장 (나갔다 와도 이어서)
  const saveT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (submitted.current) return
    try {
      localStorage.setItem(backupKey, JSON.stringify({ answers, flagged, current: cur }))
    } catch {
      /* 저장 공간 부족 등 무시 */
    }
    clearTimeout(saveT.current)
    setSaveState('saving')
    saveT.current = setTimeout(async () => {
      try {
        await mockApi.saveProgress(attempt.id, { answers, flagged, current_key: cur })
        setSaveState('saved')
      } catch {
        setSaveState('error')
      }
    }, 700)
    return () => clearTimeout(saveT.current)
  }, [answers, flagged, cur, attempt.id, backupKey])

  const submit = useCallback(
    async (auto: boolean) => {
      if (submitted.current) return
      submitted.current = true
      clearTimeout(saveT.current)
      setConfirm(false)
      setPhase('submitting')
      setErr(null)
      try {
        const { answers: ans, flagged: fl } = latest.current
        const key = await mockApi.getKey(attempt.round_key)
        const res = gradeRound(attempt.mode, questions, ans, key)
        const now = new Date()
        const used = Math.min(attempt.duration_sec, Math.max(0, Math.round((now.getTime() - Date.parse(attempt.started_at)) / 1000)))
        const row = await mockApi.submit(attempt.id, {
          status: 'submitted',
          submitted_at: now.toISOString(),
          auto_submitted: auto,
          used_seconds: used,
          answers: ans,
          flagged: fl,
          current_key: null,
          grammar_correct: res.grammar?.correct ?? null,
          grammar_total: res.grammar?.total ?? null,
          grammar_score: res.grammar?.score ?? null,
          reading_correct: res.reading?.correct ?? null,
          reading_total: res.reading?.total ?? null,
          reading_score: res.reading?.score ?? null,
          total_score: res.total_score,
          result: res,
        })
        localStorage.removeItem(backupKey)
        // 영역 점수 → 학습 계획의 실력 측정(study_records)에도 반영
        const date = todayKST()
        const notes = `mock_attempt:${attempt.id}`
        for (const s of ['grammar', 'reading'] as const) {
          const sc = res[s]
          if (!sc || st.records.some((r) => r.notes === notes && r.category === `mock_${s}`)) continue
          const rec = { recorded_on: date, subject: 'english', category: `mock_${s}`, label: `사이트 모의고사 ${attempt.round_title ?? attempt.round_key}`, attempts: sc.total, correct: sc.correct, score: sc.score, notes }
          st.enqueue('모의고사 영역 기록', async () => st.addLocalRecord(await studyApi.addRecord(rec)))
        }
        // 오늘의 학습 계획에서 시작했다면 그 항목을 완료로
        const task = attempt.plan_task_id ? st.planTasks.find((t) => t.id === attempt.plan_task_id) : undefined
        if (task && task.status !== 'done') {
          const secs = [res.grammar, res.reading].filter((x): x is SectionScore => !!x)
          const tp = {
            status: 'done' as const,
            done_at: now.toISOString(),
            done_source: 'auto' as const,
            result: {
              correct: secs.reduce((a, x) => a + x.correct, 0),
              total: secs.reduce((a, x) => a + x.total, 0),
              seconds: used,
              score: res.total_score,
              planned: task.planned_count ?? undefined,
              attempt_id: attempt.id,
              sections: Object.fromEntries((['grammar', 'reading'] as const).filter((s) => res[s]).map((s) => [s, { correct: res[s]!.correct, total: res[s]!.total }])),
            },
          }
          st.setLocalTask({ ...task, ...tp })
          st.enqueue('오늘의 학습 항목', () => studyApi.updateTask(task.id, tp))
        }
        st.requestRecalc()
        st.setLocalMockAttempt({ ...row, result: null })
        window.scrollTo({ top: 0 })
        onSubmitted(row)
      } catch (e) {
        submitted.current = false
        setPhase('error')
        setErr(e instanceof Error ? e.message : String(e))
      }
    },
    [attempt, questions, backupKey, st, onSubmitted],
  )

  // 남은 시간 (실제 시험처럼 화면을 나가도 흐름) · 0초가 되면 자동 제출
  useEffect(() => {
    const tick = () => {
      const r = remainingOf(attempt)
      setLeft(r)
      if (r <= 0 && !submitted.current && phase === 'exam') submit(true)
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [attempt, submit, phase])

  const select = (letter: string) => {
    if (!cur || phase !== 'exam') return
    setAnswers((a) => ({ ...a, [cur]: letter }))
  }
  const toggleFlag = () => cur && setFlagged((f) => (f.includes(cur) ? f.filter((x) => x !== cur) : [...f, cur]))
  const go = (i: number) => {
    setIdx(Math.max(0, Math.min(total - 1, i)))
    setShowNav(false)
    window.scrollTo({ top: 0 })
  }

  // 키보드: a~d · 1~4 선택, ←/→ 이동, f 표시
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (confirm || phase !== 'exam' || e.ctrlKey || e.metaKey || e.altKey) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      const k = e.key.toLowerCase()
      const n = ['1', '2', '3', '4'].indexOf(k)
      if (LETTERS.includes(k as (typeof LETTERS)[number])) select(k)
      else if (n >= 0) select(LETTERS[n])
      else if (k === 'arrowright') go(idx + 1)
      else if (k === 'arrowleft') go(idx - 1)
      else if (k === 'f') toggleFlag()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!q) return <div className="p-6 text-sm text-zinc-500">이 응시 범위에 문제가 없어요.</div>
  const passage = q.section === 'reading' && q.passage_no ? pmap.get(q.passage_no) : undefined
  const unanswered = order.filter((x) => !answers[qkey(x)])
  const low = left <= 300

  const navBtn = (x: MockQuestion, i: number) => {
    const k = qkey(x)
    return (
      <button
        key={k}
        onClick={() => go(i)}
        className={cx(
          'relative h-8 min-w-8 rounded-md px-1 text-xs font-semibold tabular-nums',
          answers[k] ? 'bg-blue-600 text-white' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
          i === idx && 'ring-2 ring-blue-400 ring-offset-1 dark:ring-offset-zinc-900',
        )}
        aria-label={`${x.section === 'grammar' ? '문법' : '독해'} ${x.number}번${answers[k] ? ' 답함' : ''}${flagged.includes(k) ? ' 표시함' : ''}`}
      >
        {x.number}
        {flagged.includes(k) && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />}
      </button>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      {/* 상단 고정: 타이머 · 진행 · 제출 */}
      <div className="sticky top-12 z-20 -mx-1 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{round.title}</div>
            <div className="truncate text-[11px] text-zinc-500">
              <span className="hidden sm:inline">{MODE_LABEL[attempt.mode]} · </span>
              {answered}/{total} 답함 · {saveState === 'saving' ? '저장 중' : saveState === 'error' ? <span className="text-amber-600">기기에 임시 보관 중</span> : '저장됨'}
            </div>
          </div>
          <div className={cx('flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-lg font-bold tabular-nums', low ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400' : 'bg-zinc-100 dark:bg-zinc-800')} aria-live="off" title="남은 시간">
            <Timer size={16} />
            {mmss(left)}
          </div>
          <button className="btn-ghost px-2 lg:hidden" onClick={() => setShowNav((v) => !v)} aria-label="문항 번호 보기">
            <Grid3x3 size={16} />
          </button>
          <button className="btn-primary" disabled={phase === 'submitting'} onClick={() => setConfirm(true)}>
            <Send size={15} /> 제출
          </button>
        </div>
        {/* 문항 번호판 */}
        <div className={cx('mt-2 space-y-2 border-t border-zinc-100 pt-2 dark:border-zinc-800', showNav ? 'block' : 'hidden lg:block')}>
          {(['grammar', 'reading'] as const)
            .filter((s) => secCount(s))
            .map((s) => (
              <div key={s} className="flex flex-wrap items-start gap-x-3 gap-y-1">
                <div className="w-10 pt-1.5 text-xs font-semibold text-zinc-500">{s === 'grammar' ? '문법' : '독해'}</div>
                {s === 'grammar' ? (
                  <div className="flex flex-1 flex-wrap gap-1">{order.map((x, i) => (x.section === 'grammar' ? navBtn(x, i) : null))}</div>
                ) : (
                  <div className="flex flex-1 flex-wrap gap-x-3 gap-y-1">
                    {[1, 2, 3, 4].map((pn) => (
                      <div key={pn} className="flex flex-wrap items-center gap-1">
                        <span className="text-[10px] text-zinc-400">P{pn}</span>
                        {order.map((x, i) => (x.section === 'reading' && x.passage_no === pn ? navBtn(x, i) : null))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      </div>

      {phase === 'submitting' && (
        <Card>
          <div className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" size={16} />{left <= 0 ? '시간이 끝나 자동으로 제출하고 채점하는 중…' : '채점하는 중…'}</div>
        </Card>
      )}
      {phase === 'error' && (
        <Card>
          <ErrorText>제출하지 못했어요: {err}</ErrorText>
          <p className="mt-1 text-xs text-zinc-500">답안은 이 기기에 보관돼 있어요. 연결을 확인하고 다시 제출하세요.</p>
          <button className="btn-primary mt-2" onClick={() => submit(left <= 0)}><RotateCcw size={15} />다시 제출</button>
        </Card>
      )}

      <div className={cx('grid gap-3', passage && 'lg:grid-cols-2')}>
        {passage && (
          <section className="card p-4 lg:sticky lg:top-44 lg:max-h-[calc(100vh-12rem)] lg:overflow-auto">
            <button className="mb-2 flex w-full items-center justify-between text-xs font-semibold text-zinc-500 lg:hidden" onClick={() => setShowPassage((v) => !v)}>
              <span className="flex items-center gap-1"><BookOpen size={14} />지문 {passage.passage_no}</span>
              {showPassage ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            <div className={cx(showPassage ? 'block max-h-[45vh] overflow-auto lg:max-h-none' : 'hidden', 'lg:block')}>
              <PassageView p={passage} vocab={q.qtype === 'vocabulary' || q.vocab_word ? q.vocab_word : null} paragraph={q.paragraph_no} />
            </div>
          </section>
        )}

        <section className="card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm">
              <span className="font-bold">{q.section === 'grammar' ? '문법' : '독해'} {q.number}</span>
              <span className="text-zinc-500"> / {secCount(q.section)}</span>
              {q.section === 'reading' && q.passage_no && <span className="ml-2 text-xs text-zinc-500">{PASSAGE_LABEL[q.passage_no]}</span>}
            </div>
            <button className={cx('btn-ghost px-2 text-xs', cur && flagged.includes(cur) && 'text-amber-600')} onClick={toggleFlag} title="나중에 다시 보기 (F)">
              <Flag size={14} fill={cur && flagged.includes(cur) ? 'currentColor' : 'none'} /> {cur && flagged.includes(cur) ? '표시됨' : '나중에 보기'}
            </button>
          </div>
          <div className="mt-3">
            <Stem text={q.stem} />
          </div>
          <div className="mt-4 grid gap-2">
            {q.choices.map((c, i) => {
              const L = LETTERS[i]
              const on = cur ? answers[cur] === L : false
              return (
                <button
                  key={L}
                  onClick={() => select(L)}
                  disabled={phase !== 'exam'}
                  className={cx(
                    'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-[15px] transition',
                    on ? 'border-blue-600 bg-blue-50 font-medium dark:border-blue-500 dark:bg-blue-950/50' : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-700 dark:hover:border-zinc-500',
                  )}
                >
                  <span className={cx('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold', on ? 'border-blue-600 bg-blue-600 text-white' : 'border-zinc-400 text-zinc-500')}>{L}</span>
                  <span>{cleanChoice(c)}</span>
                </button>
              )
            })}
          </div>
          <div className="mt-5 flex items-center justify-between gap-2">
            <button className="btn-outline" disabled={idx === 0} onClick={() => go(idx - 1)}><ArrowLeft size={15} />이전</button>
            <span className="text-xs tabular-nums text-zinc-400">{idx + 1} / {total}</span>
            {idx < total - 1 ? (
              <button className="btn-primary" onClick={() => go(idx + 1)}>다음<ArrowRight size={15} /></button>
            ) : (
              <button className="btn-primary" onClick={() => setConfirm(true)}><Send size={15} />제출</button>
            )}
          </div>
          <p className="mt-3 hidden text-[11px] text-zinc-400 sm:block">키보드: a~d(또는 1~4) 선택 · ←/→ 이동 · F 나중에 보기</p>
        </section>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="제출하고 채점할까요?">
        <div className="space-y-3 text-sm">
          <p>제출하면 답을 바꿀 수 없고, 바로 한꺼번에 채점해요. 남은 시간 <b className="tabular-nums">{mmss(left)}</b></p>
          {unanswered.length > 0 ? (
            <div className="rounded-lg bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <div className="flex items-center gap-1.5 font-semibold"><AlertTriangle size={15} />안 푼 문제 {unanswered.length}개 (오답 처리)</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {unanswered.slice(0, 30).map((x) => (
                  <button key={qkey(x)} className="rounded bg-white/70 px-1.5 text-xs dark:bg-black/30" onClick={() => { setConfirm(false); go(order.indexOf(x)) }}>
                    {x.section === 'grammar' ? '문법' : '독해'} {x.number}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"><CheckCircle2 size={15} />모든 문제에 답했어요.</p>
          )}
          {flagged.length > 0 && <p className="text-xs text-zinc-500">나중에 보기로 표시한 문제 {flagged.length}개</p>}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button className="btn-outline" onClick={() => setConfirm(false)}>계속 풀기</button>
            <button className="btn-primary" onClick={() => submit(false)}><Send size={15} />제출하고 채점</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// ───────────────────────── 채점 결과 ─────────────────────────
function ScoreBox({ label, s, sub }: { label: string; s: SectionScore | null; sub?: string }) {
  return (
    <div className="rounded-xl bg-zinc-50 p-3 text-center dark:bg-zinc-800/60">
      <div className="text-xs text-zinc-500">{label}</div>
      {s ? (
        <>
          <div className="mt-0.5 text-2xl font-bold tabular-nums">{s.score}<span className="text-sm font-medium text-zinc-500">점</span></div>
          <div className="text-xs tabular-nums text-zinc-500">{s.correct} / {s.total} 정답</div>
        </>
      ) : (
        <div className="mt-1 text-sm text-zinc-400">{sub ?? '응시 안 함'}</div>
      )}
    </div>
  )
}

function RateRows({ rows }: { rows: { label: string; s: SectionScore }[] }) {
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="flex items-center gap-2 text-sm">
          <span className="min-w-0 flex-1 truncate">{r.label}</span>
          <span className="w-12 text-right text-xs tabular-nums text-zinc-500">{r.s.correct}/{r.s.total}</span>
          <div className="h-2 w-24 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className={cx('h-full', r.s.score >= 80 ? 'bg-emerald-500' : r.s.score >= 50 ? 'bg-amber-500' : 'bg-red-500')} style={{ width: `${r.s.score}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function ResultView({ attempt, round, passages, questions }: Loaded) {
  const st = useStudy()
  const nav = useNavigate()
  const res = attempt.result as RoundResult | null
  const [key, setKey] = useState<MockKeyRow[] | null>(null)
  const [keyErr, setKeyErr] = useState<string | null>(null)
  const [filter, setFilter] = useState<'wrong' | 'flagged' | 'all'>('wrong')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    mockApi
      .getKey(attempt.round_key)
      .then((k) => alive && setKey(k))
      .catch((e) => alive && setKeyErr(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [attempt.round_key])

  const qmap = useMemo(() => new Map(questions.map((q) => [qkey(q), q])), [questions])
  const kmap = useMemo(() => new Map((key ?? []).map((k) => [qkey(k), k])), [key])
  const pmap = useMemo(() => new Map(passages.map((p) => [p.passage_no, p])), [passages])
  const info = st.rounds.find((r) => r.round.round_key === attempt.round_key)

  async function retake(mode: RMode) {
    if (!round) return
    setBusy(true)
    setErr(null)
    try {
      const a = await mockApi.createAttempt(round, mode)
      st.setLocalMockAttempt(a)
      nav(`/study/exam/${a.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  if (!res) return <div className="p-6 text-sm text-zinc-500">채점 결과가 없어요. <Link to="/study/mock" className="underline">목록으로</Link></div>
  const flagged = new Set(attempt.flagged ?? [])
  const items = res.items.filter((i) => (filter === 'wrong' ? !i.correct : filter === 'flagged' ? flagged.has(i.key) : true))
  const wrongN = res.items.filter((i) => !i.correct).length
  const gTypes = Object.entries(res.by_qtype)
    .filter(([k]) => k.startsWith('grammar:'))
    .map(([k, s]) => ({ label: qtypeLabel('grammar', k.slice(8) === '-' ? null : k.slice(8)), s }))
    .sort((a, b) => a.s.score - b.s.score)
  const rTypes = Object.entries(res.by_qtype)
    .filter(([k]) => k.startsWith('reading:'))
    .map(([k, s]) => ({ label: qtypeLabel('reading', k.slice(8) === '-' ? null : k.slice(8)), s }))
    .sort((a, b) => a.s.score - b.s.score)
  const byPassage = Object.entries(res.by_passage)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([pn, s]) => ({ label: `${PASSAGE_LABEL[Number(pn)] ?? `지문 ${pn}`}${pmap.get(Number(pn)) ? ` · ${pmap.get(Number(pn))!.title}` : ''}`, s }))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {attempt.plan_task_id && (
        <button className="btn-primary w-full py-3" onClick={() => nav('/study/today?auto=1')}>오늘의 학습 계속하기 →</button>
      )}
      <div className="flex items-center justify-between gap-2">
        <Link to="/study/mock" className="btn-ghost"><ArrowLeft size={16} />모의고사 목록</Link>
        <span className="text-xs text-zinc-500">{fmtMD(toKstDate(attempt.submitted_at!) ?? attempt.study_date)} 응시</span>
      </div>

      <Card title={attempt.round_title ?? attempt.round_key} sub={<>{MODE_LABEL[attempt.mode]} · 풀이 시간 {mmss(attempt.used_seconds ?? 0)} / {mmss(attempt.duration_sec)}{attempt.auto_submitted && ' · 시간 종료로 자동 제출'}</>}>
        <div className="grid grid-cols-3 gap-2">
          <ScoreBox label="문법" s={res.grammar} />
          <ScoreBox label="독해" s={res.reading} />
          <ScoreBox label={res.grammar && res.reading ? '문법·독해 평균' : '점수'} s={{ score: res.total_score, correct: res.items.filter((i) => i.correct).length, total: res.items.length }} />
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">영역 점수 = 정답 수 ÷ 문항 수 × 100 (반올림). 청취는 포함하지 않아요. 안 푼 문제 {res.items.length - res.answered}개는 오답으로 처리했어요.</p>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {gTypes.length > 0 && (
          <Card title="문법 유형별">
            <RateRows rows={gTypes} />
          </Card>
        )}
        {byPassage.length > 0 && (
          <Card title="독해 지문별">
            <RateRows rows={byPassage} />
            {rTypes.length > 0 && (
              <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <div className="mb-1.5 text-xs font-semibold text-zinc-500">독해 유형별</div>
                <RateRows rows={rTypes} />
              </div>
            )}
          </Card>
        )}
      </div>

      <Card
        title="문제별 해설"
        action={
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'wrong', label: `틀린 문제 ${wrongN}` },
              { value: 'flagged', label: `표시 ${flagged.size}` },
              { value: 'all', label: `전체 ${res.items.length}` },
            ]}
          />
        }
      >
        {keyErr && <ErrorText>해설을 불러오지 못했어요: {keyErr}</ErrorText>}
        {!questions.length && <p className="text-sm text-zinc-500">이 회차 문제가 삭제되어 문항 내용은 볼 수 없고, 정오 기록만 남아 있어요.</p>}
        {items.length === 0 ? (
          <p className="py-4 text-center text-sm text-zinc-500">{filter === 'wrong' ? '틀린 문제가 없어요. 🎉' : '해당하는 문제가 없어요.'}</p>
        ) : (
          <ul className="space-y-3">
            {items.map((it) => (
              <ReviewItem key={it.key} it={it} q={qmap.get(it.key)} k={kmap.get(it.key)} passage={it.passage_no ? pmap.get(it.passage_no) : undefined} flagged={flagged.has(it.key)} />
            ))}
          </ul>
        )}
      </Card>

      <ErrorText>{err}</ErrorText>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className="btn-outline py-2.5" disabled={busy || !round || !info || !canStart(info, attempt.mode) || !!info.open} onClick={() => retake(attempt.mode)} title={info?.open ? '진행 중인 응시가 있어요' : undefined}>
          <Play size={15} />이 회차 다시 응시 ({MODE_LABEL[attempt.mode]} · {round ? modeMinutes(round, attempt.mode) : '-'}분)
        </button>
        <Link to="/study/mock" className="btn-outline py-2.5">다른 회차 · 응시 기록</Link>
      </div>
    </div>
  )
}

function ReviewItem({ it, q, k, passage, flagged }: { it: ResultItem; q?: MockQuestion; k?: MockKeyRow; passage?: MockPassage; flagged: boolean }) {
  const [showP, setShowP] = useState(false)
  const [showT, setShowT] = useState(false)
  const ai = LETTERS.indexOf(it.answer as (typeof LETTERS)[number])
  const correctText = q && ai >= 0 ? cleanChoice(q.choices[ai] ?? '') : null
  return (
    <li className={cx('rounded-xl border p-3', it.correct ? 'border-zinc-200 dark:border-zinc-800' : 'border-red-200 dark:border-red-900/60')}>
      <div className="flex flex-wrap items-center gap-1.5 text-sm">
        {it.correct ? <CheckCircle2 size={16} className="text-emerald-600" /> : <XCircle size={16} className="text-red-500" />}
        <span className="font-semibold">{it.section === 'grammar' ? '문법' : '독해'} {it.number}</span>
        {it.section === 'reading' && it.passage_no && <span className="text-xs text-zinc-500">{PASSAGE_LABEL[it.passage_no]}</span>}
        <Badge tone="neutral">{qtypeLabel(it.section, it.qtype)}</Badge>
        {!it.selected && <Badge tone="warn">안 풂</Badge>}
        {flagged && <Badge tone="info">표시</Badge>}
      </div>
      {q ? (
        <>
          <div className="mt-2">
            <Stem text={q.stem} fill={q.section === 'grammar' ? correctText : null} />
          </div>
          <ul className="mt-2 space-y-1">
            {q.choices.map((c, i) => {
              const L = LETTERS[i]
              const isAns = L === it.answer
              const isMine = L === it.selected
              return (
                <li
                  key={L}
                  className={cx(
                    'flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-sm',
                    isAns ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200' : isMine ? 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200' : 'text-zinc-600 dark:text-zinc-400',
                  )}
                >
                  <span className="font-bold">({L})</span>
                  <span className="flex-1">{cleanChoice(c)}</span>
                  {isAns && <span className="shrink-0 text-xs font-semibold">정답</span>}
                  {isMine && !isAns && <span className="shrink-0 text-xs font-semibold">내 답</span>}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <p className="mt-2 text-xs text-zinc-500">내 답 {it.selected ?? '없음'} · 정답 {it.answer}</p>
      )}
      {k && (
        <div className="mt-2 rounded-lg bg-zinc-50 p-2.5 text-sm leading-6 dark:bg-zinc-800/60">
          <div className="mb-0.5 text-xs font-semibold text-zinc-500">해설</div>
          <p className="whitespace-pre-line">{k.explanation}</p>
          {k.translation && (
            <>
              <button className="mt-1 text-xs text-zinc-500 underline" onClick={() => setShowT((v) => !v)}>{showT ? '해석 닫기' : '문항 해석 보기'}</button>
              {showT && <p className="mt-1 whitespace-pre-line text-zinc-600 dark:text-zinc-400">{k.translation}</p>}
            </>
          )}
        </div>
      )}
      {passage && q && (
        <div className="mt-2">
          <button className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400" onClick={() => setShowP((v) => !v)}>
            <BookOpen size={13} />{showP ? '지문 닫기' : `지문 보기${q.paragraph_no ? ` (근거 ${q.paragraph_no}문단 표시)` : ''}`}
          </button>
          {showP && (
            <div className="mt-2 max-h-96 overflow-auto rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <PassageView p={passage} vocab={q.vocab_word} paragraph={q.paragraph_no} evidence translation />
            </div>
          )}
        </div>
      )}
    </li>
  )
}
