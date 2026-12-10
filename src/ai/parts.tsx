import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, Copy, Eye, Lightbulb, Loader2, Play, RotateCcw, XCircle } from 'lucide-react'
import { Badge, cx } from '../components/ui'
import { todayKST } from '../lib/date'
import { LEVELS } from './curriculum'
import { gradeShort } from './content'
import { applyAnswer, ck, conceptMaxLevel, reviewForWrong } from './engine'
import { onPyStatus, pyStatus, runPython, type RunResult } from './pyRunner'
import { aiApi, useAi } from './useAi'
import type { Activity, AiAttempt, AiLog, AiQuestion, AttemptMode } from './types'

// ───────── 쉬운 설명 렌더러: 빈 줄 = 문단, "- " = 목록, `코드` = 인라인 코드 ─────────
function Inline({ text }: { text: string }) {
  const parts = text.split('`')
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <code key={i} className={cx(p.length < 28 && 'whitespace-nowrap', 'rounded bg-zinc-100 px-1 py-0.5 font-mono text-[0.9em] text-pink-700 dark:bg-zinc-800 dark:text-pink-300')}>
            {p}
          </code>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  )
}

export function Prose({ text, className }: { text: string; className?: string }) {
  const blocks = text.split(/\n\s*\n/)
  return (
    <div className={cx('space-y-3 text-[15px] leading-relaxed', className)}>
      {blocks.map((b, i) => {
        const lines = b.split('\n')
        const items = lines.filter((l) => l.trim().startsWith('- '))
        const head = lines.filter((l) => !l.trim().startsWith('- '))
        return (
          <div key={i}>
            {head.length > 0 && (
              <p>
                {head.map((l, j) => (
                  <Fragment key={j}>
                    {j > 0 && <br />}
                    <Inline text={l} />
                  </Fragment>
                ))}
              </p>
            )}
            {items.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {items.map((l, j) => (
                  <li key={j}>
                    <Inline text={l.trim().slice(2)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ───────── 코드 블록 (줄 번호, 복사) ─────────
export function CodeBlock({ code, highlight, title, className }: { code: string; highlight?: number | null; title?: ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false)
  const lines = code.replace(/\n$/, '').split('\n')
  return (
    <div className={cx('overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 text-zinc-100 dark:border-zinc-700', className)}>
      <div className="flex items-center justify-between border-b border-zinc-800 px-3 py-1.5 text-[11px] text-zinc-400">
        <span>{title ?? 'Python'}</span>
        <button
          className="flex items-center gap-1 hover:text-white"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {
              /* 복사 불가 */
            }
          }}
        >
          <Copy size={12} /> {copied ? '복사됨' : '복사'}
        </button>
      </div>
      <pre className="overflow-x-auto py-2 font-mono text-[13px] leading-6">
        {lines.map((l, i) => (
          <div key={i} className={cx('flex pr-3', highlight === i + 1 && 'bg-amber-400/20')}>
            <span className="w-9 shrink-0 select-none pr-3 text-right text-zinc-500">{i + 1}</span>
            <span className="whitespace-pre">
              {l.split('___').map((seg, k) => (
                <Fragment key={k}>
                  {k > 0 && <span className="rounded bg-amber-400/30 px-1 text-amber-200">___</span>}
                  {seg}
                </Fragment>
              ))}
              {l === '' ? ' ' : ''}
            </span>
          </div>
        ))}
      </pre>
    </div>
  )
}

export function OutputBox({ text, error, title = '실행 결과' }: { text: string; error?: string | null; title?: string }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900">
      <div className="border-b border-zinc-200 px-3 py-1.5 text-[11px] text-zinc-500 dark:border-zinc-700">{title}</div>
      <pre className="overflow-x-auto whitespace-pre-wrap px-3 py-2 font-mono text-[13px] leading-6">
        {text || (error ? '' : '(출력 없음)')}
        {error && <span className="text-red-600 dark:text-red-400">{text ? '\n' : ''}{error}</span>}
      </pre>
    </div>
  )
}

// ───────── 코드 입력기 (Tab = 공백 4칸) ─────────
export function CodeEditor({ value, onChange, rows = 10, disabled }: { value: string; onChange: (v: string) => void; rows?: number; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  return (
    <textarea
      ref={ref}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Tab' && !e.shiftKey) {
          e.preventDefault()
          const el = e.currentTarget
          const s = el.selectionStart
          const next = value.slice(0, s) + '    ' + value.slice(el.selectionEnd)
          onChange(next)
          requestAnimationFrame(() => {
            el.selectionStart = el.selectionEnd = s + 4
          })
        }
      }}
      rows={Math.max(rows, value.split('\n').length + 1)}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      wrap="off"
      className="w-full overflow-x-auto whitespace-pre rounded-xl border border-zinc-300 bg-zinc-950 p-3 font-mono text-[13px] leading-6 text-zinc-100 outline-none focus:border-blue-500 disabled:opacity-70 dark:border-zinc-700"
      aria-label="코드 입력"
    />
  )
}

export function usePyStatus() {
  const [s, setS] = useState(pyStatus())
  useEffect(() => onPyStatus(() => setS(pyStatus())), [])
  return s
}

export function PyNote() {
  const s = usePyStatus()
  return (
    <p className="text-[11px] text-zinc-500">
      {s === 'loading'
        ? '파이썬 실행 환경을 불러오는 중이에요 (처음 한 번, 약 10MB)…'
        : '코드는 이 브라우저 탭 안의 격리된 파이썬(Pyodide, WebAssembly)에서만 실행돼요. 서버나 내 컴퓨터 파일에는 접근하지 않고, input()은 쓸 수 없어요.'}
    </p>
  )
}

/** 예제 코드 직접 실행 */
export function TryRun({ code }: { code: string }) {
  const [res, setRes] = useState<RunResult | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-2">
      <button
        className="btn-outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setRes(await runPython(code))
          setBusy(false)
        }}
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} 직접 실행해 보기
      </button>
      {res && <OutputBox text={res.stdout} error={res.ok ? null : res.phase === 'load' ? res.error : `${res.line ? `${res.line}번째 줄 · ` : ''}${res.error}`} />}
      {busy && <PyNote />}
    </div>
  )
}

// ───────── 풀이 기록: 이해도·레벨 갱신, 오답이면 내일 복습 등록 ─────────
export interface AnswerResult {
  answer: string
  correct: boolean
  usedHint: boolean
  ms: number
  selfGraded?: boolean
}

export function useRecorder() {
  const ai = useAi()
  return useCallback(
    (q: AiQuestion, r: AnswerResult, mode: AttemptMode) => {
      const today = todayKST()
      const next = applyAnswer(ai.progress.get(ck(q.concept_key)), q, r.correct, r.usedHint, conceptMaxLevel(ai.catalog, q.concept_key))
      const att: AiAttempt = {
        question_key: q.question_key,
        lesson_key: q.lesson_key,
        concept_key: q.concept_key,
        step: q.step,
        level: q.level,
        kind: q.kind,
        mode,
        answer: r.answer.slice(0, 4000),
        correct: r.correct,
        self_graded: !!r.selfGraded,
        used_hint: r.usedHint,
        time_ms: Math.min(r.ms, 3600000),
        study_date: today,
        answered_at: new Date().toISOString(),
      }
      ai.setLocalProgress([next])
      ai.addLocalAttempts([att])
      ai.enqueue('풀이 기록', () => aiApi.insertAttempts([att]))
      ai.enqueue('이해도', () => aiApi.upsertProgress([next]))
      if (!r.correct && mode !== 'review') {
        const rv = reviewForWrong(
          ai.reviews.find((x) => x.item_key === ck(q.concept_key)),
          q.concept_key,
          q.lesson_key,
          today,
        )
        ai.setLocalReviews([rv])
        ai.enqueue('복습 일정', () => aiApi.upsertReviews([rv]))
      }
      return next
    },
    [ai],
  )
}

// ───────── 실제 공부 시간 측정: 화면이 보이고 최근 3분 안에 조작이 있을 때만 ─────────
export function useStudyClock(activity: Activity, refKey: string | null) {
  const ai = useAi()
  const aiRef = useRef(ai)
  aiRef.current = ai
  const acc = useRef(0)
  const started = useRef<string | null>(null)
  const lastInput = useRef(Date.now())
  const [sec, setSec] = useState(0)

  useEffect(() => {
    const flush = () => {
      const s = acc.current
      if (s < 5) return
      const row: AiLog = { study_date: todayKST(), activity, ref_key: refKey, seconds: Math.min(s, 14400), started_at: started.current, ended_at: new Date().toISOString() }
      acc.current = 0
      started.current = null
      aiRef.current.addLocalLog(row)
      aiRef.current.enqueue('공부 시간', () => aiApi.insertLog(row))
    }
    const bump = () => (lastInput.current = Date.now())
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const
    evs.forEach((ev) => window.addEventListener(ev, bump, { passive: true }))
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastInput.current < 180000) {
        if (!started.current) started.current = new Date().toISOString()
        acc.current += 1
        setSec((x) => x + 1)
      }
    }, 1000)
    const periodic = setInterval(flush, 60000)
    const onVis = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', flush)
    return () => {
      evs.forEach((ev) => window.removeEventListener(ev, bump))
      clearInterval(tick)
      clearInterval(periodic)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [activity, refKey])
  return sec
}

export const fmtMin = (sec: number) => {
  if (sec > 0 && sec < 60) return '1분 미만'
  const m = Math.round(sec / 60)
  return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`
}

export function SaveStatus() {
  const ai = useAi()
  if (ai.writeError)
    return (
      <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
        <span className="flex-1">{ai.writeError}</span>
        <button className="btn-outline px-2 py-1 text-xs" onClick={ai.retryWrites}>
          다시 저장
        </button>
      </div>
    )
  return null
}

// ───────── 문제 하나 ─────────
export function QuestionView({
  q,
  conceptTitle,
  label,
  onResult,
  onNext,
  nextLabel = '다음',
}: {
  q: AiQuestion
  conceptTitle?: string
  label?: string
  onResult: (r: AnswerResult) => void
  onNext: () => void
  nextLabel?: string
}) {
  const t0 = useRef(Date.now())
  const [picked, setPicked] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [code, setCode] = useState(q.starter ?? '')
  const [hint, setHint] = useState(false)
  const [done, setDone] = useState<AnswerResult | null>(null)
  const [run, setRun] = useState<RunResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [showSol, setShowSol] = useState(false)

  const finish = (r: Omit<AnswerResult, 'ms' | 'usedHint'> & { usedHint?: boolean }) => {
    if (done) return
    const res = { ...r, usedHint: r.usedHint ?? hint, ms: Date.now() - t0.current }
    setDone(res)
    onResult(res)
  }

  const runCode = async (withTests: boolean) => {
    setBusy(true)
    const r = await runPython(code, withTests ? q.tests : null)
    setRun(r)
    setBusy(false)
    if (withTests && r.ok) finish({ answer: code, correct: true })
  }

  const lv = LEVELS[q.level - 1]
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        {label && <Badge tone="warn">{label}</Badge>}
        <Badge tone="info">
          레벨 {q.level} · {lv?.label}
        </Badge>
        {conceptTitle && <span className="text-zinc-500">{conceptTitle}</span>}
      </div>
      <p className="whitespace-pre-line text-[16px] font-medium leading-relaxed">{q.prompt}</p>
      {q.code && <CodeBlock code={q.code} />}

      {q.kind === 'choice' && (
        <div className="space-y-2">
          {q.choices!.map((c) => {
            const isAns = c === q.answer
            const state = done ? (isAns ? 'right' : c === picked ? 'wrong' : 'idle') : 'idle'
            return (
              <button
                key={c}
                disabled={!!done}
                onClick={() => {
                  setPicked(c)
                  finish({ answer: c, correct: isAns })
                }}
                className={cx(
                  'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[15px]',
                  state === 'right' && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
                  state === 'wrong' && 'border-red-500 bg-red-50 dark:bg-red-950/40',
                  state === 'idle' && 'border-zinc-200 bg-white hover:border-blue-300 disabled:hover:border-zinc-200 dark:border-zinc-700 dark:bg-zinc-900',
                )}
              >
                <span className={cx('flex-1 whitespace-pre-wrap', /[=()"[\]{}]/.test(c) && 'font-mono text-[14px]')}>{c}</span>
                {state === 'right' && <CheckCircle2 size={18} className="text-emerald-600" />}
                {state === 'wrong' && <XCircle size={18} className="text-red-600" />}
              </button>
            )
          })}
        </div>
      )}

      {q.kind === 'short' && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!input.trim()) return
            finish({ answer: input, correct: gradeShort(q, input) })
          }}
        >
          <input
            className="input flex-1 font-mono"
            value={input}
            disabled={!!done}
            onChange={(e) => setInput(e.target.value)}
            placeholder="빈칸에 들어갈 답"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button className="btn-primary" disabled={!!done || !input.trim()}>
            확인
          </button>
        </form>
      )}

      {q.kind === 'code' && (
        <div className="space-y-2">
          <CodeEditor value={code} onChange={setCode} disabled={!!done} />
          {!done && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy || !code.trim()} onClick={() => runCode(true)}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />} 실행하고 채점
              </button>
              <button className="btn-outline" disabled={busy || !code.trim()} onClick={() => runCode(false)}>
                <Play size={15} /> 출력만 보기
              </button>
              <button className="btn-ghost" disabled={busy} onClick={() => setCode(q.starter ?? '')}>
                <RotateCcw size={14} /> 처음 코드로
              </button>
            </div>
          )}
          {run && (
            <OutputBox
              text={run.stdout}
              title={run.ok && done ? '실행 결과 · 모든 테스트 통과' : '실행 결과'}
              error={
                run.ok
                  ? null
                  : run.phase === 'tests'
                    ? `테스트 실패: ${run.error?.replace(/^AssertionError:?\s*/, '') || '조건을 다시 확인하세요'}`
                    : run.phase === 'load' || run.phase === 'timeout'
                      ? run.error
                      : `${run.line ? `${run.line}번째 줄 · ` : ''}${run.error}`
              }
            />
          )}
          <PyNote />
          {!done && run?.phase === 'load' && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/30">
              <p>실행 환경을 쓸 수 없어서 자동 채점을 못 해요. 모범 답안과 비교해 직접 채점할 수 있어요 (스스로 채점한 기록으로 저장).</p>
              <CodeBlock code={q.answer} title="모범 답안" className="mt-2" />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button className="btn-outline" onClick={() => finish({ answer: code, correct: false, selfGraded: true })}>
                  다르게 짰어요
                </button>
                <button className="btn-primary" onClick={() => finish({ answer: code, correct: true, selfGraded: true })}>
                  같은 동작이에요
                </button>
              </div>
            </div>
          )}
          {!done && (
            <button className="text-xs text-zinc-500 underline" onClick={() => setShowSol(true)}>
              모르겠어요 — 모범 답안 보기 (오답 처리)
            </button>
          )}
          {showSol && !done && (
            <div className="space-y-2">
              <CodeBlock code={q.answer} title="모범 답안" />
              <button className="btn-outline" onClick={() => finish({ answer: code, correct: false, usedHint: true })}>
                확인했어요 (오답으로 기록하고 내일 다시)
              </button>
            </div>
          )}
        </div>
      )}

      {!done && q.hint && (
        <div>
          {hint ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <Lightbulb size={15} className="mt-0.5 shrink-0" />
              {q.hint}
            </p>
          ) : (
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setHint(true)}>
              <Eye size={14} /> 힌트 보기
            </button>
          )}
        </div>
      )}

      {done && (
        <div className={cx('rounded-xl border p-4', done.correct ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30' : 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/30')}>
          <div className="flex items-center gap-2 font-semibold">
            {done.correct ? <CheckCircle2 size={18} className="text-emerald-600" /> : <XCircle size={18} className="text-red-600" />}
            {done.correct ? (done.selfGraded ? '맞게 작성했어요 (스스로 채점)' : '정답이에요!') : '아쉬워요'}
          </div>
          {!done.correct && q.kind !== 'code' && (
            <p className="mt-1 text-sm">
              정답: <span className="font-mono font-semibold">{q.answer}</span>
            </p>
          )}
          <p className="mt-2 text-sm">{q.explanation}</p>
          {q.kind === 'code' && done.correct && !done.selfGraded && (
            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-zinc-500">모범 답안과 비교하기</summary>
              <CodeBlock code={q.answer} title="모범 답안" className="mt-2" />
            </details>
          )}
          {!done.correct && <p className="mt-2 text-xs text-zinc-500">이 개념은 내일 복습에 다시 나와요.</p>}
          <button className="btn-primary mt-3 w-full py-2.5" onClick={onNext}>
            {nextLabel}
          </button>
        </div>
      )}
    </div>
  )
}
