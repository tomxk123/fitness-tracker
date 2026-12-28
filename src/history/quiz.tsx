// 문제 풀이 화면 — 한 손으로: 위에는 문제, 아래 고정 줄에 확신도 → 다음 문제
//  · 2단계부터는 선택지를 보기 전에 답을 먼저 떠올림 (끌 수 있음)
//  · 틀리거나 찍으면 짧은 설명 네 가지(정답인 이유 · 내 답이 틀린 이유 · 둘의 차이 · 기억할 한 줄)를 보고,
//    같은 내용을 다르게 묻는 새 문제를 몇 문제 뒤에 다시 풂
//  · 순서가 정해진 묶음(복습·섞어 풀기)과, 답한 결과를 보고 다음 문제를 고르는 묶음(기초 문제)을 함께 처리
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Lightbulb, X } from 'lucide-react'
import { cx } from '../components/ui'
import { WRONG_CAUSES, type Confidence, type ErrorCause } from '../learn/core'
import { LEVEL_LABEL } from './curriculum'
import { RETRY_GAP, missedResult, variantFor } from './drill'
import { confusedConcept, lessonFor, mixOf } from './engine'
import { similar } from './gen'
import { LessonAgain, SideBySide, Tip, diffText } from './learn'
import { LIMIT_MS } from './model'
import { useHistory } from './useHistory'
import { ImageFigure } from './lesson'
import { Focus, LoadingPage, SaveLine } from './ui'
import type { KhMode, KhQuestion, QResult } from './types'

export const LETTER = ['①', '②', '③', '④', '⑤']
const CAUSE_ASK: Record<string, string> = { concept: '몰랐어요', confusion: '비슷한 것과 헷갈렸어요', careless: '잘못 읽었어요', time: '시간이 부족했어요' }

/** 선택지 순서: 문제를 볼 때마다 달라지는 무작위 순서 (정답 위치를 외우지 않도록) */
export function seededShuffle<T>(xs: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const a = xs.map((x, i) => ({ x, k: (h = Math.imul(h ^ (i + 1), 2654435761)) >>> 0 }))
  return a.sort((p, q) => p.k - q.k).map((p) => p.x)
}

/** 화면을 보고 있던 시간(ms)만 재는 타이머 */
export function useVisibleMs(key: string): { get: () => number; tick: number } {
  const acc = useRef(0)
  const from = useRef<number | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    acc.current = 0
    from.current = document.visibilityState === 'visible' ? Date.now() : null
    setTick(0)
    const vis = () => {
      if (document.visibilityState === 'visible') from.current ??= Date.now()
      else if (from.current != null) {
        acc.current += Date.now() - from.current
        from.current = null
      }
    }
    document.addEventListener('visibilitychange', vis)
    const t = setInterval(() => setTick((n) => n + 1), 1000)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [key])
  const get = useCallback(() => acc.current + (from.current != null ? Date.now() - from.current : 0), [])
  return { get, tick }
}

export function SourceBox({ text }: { text: string }) {
  return (
    <div className="whitespace-pre-line rounded-xl border px-4 py-3.5 text-[16px] leading-[1.8]" style={{ borderColor: 'var(--st-line)', background: 'var(--st-soft)' }}>
      {text}
    </div>
  )
}

// ───────── 먼저 떠올리기 ─────────
const RECALL_KEY = 'kh-recall-first'
/** 선택지를 보기 전에 답을 떠올리는 단계를 쓸지 (이 기기에 기억) */
function useRecallFirst(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(RECALL_KEY) !== '0'
    } catch {
      return true
    }
  })
  return [
    on,
    (v) => {
      setOn(v)
      try {
        localStorage.setItem(RECALL_KEY, v ? '1' : '0')
      } catch {
        /* 무시 */
      }
    },
  ]
}
/** 떠올릴 것 (선택지를 봐야만 풀 수 있는 문제와 기초 1단계, 시간을 재는 실전 문제는 null) */
export function recallOf(q: KhQuestion, mode: KhMode): string | null {
  if (q.level < 2 || mode === 'real' || q.question_key.startsWith('mock_')) return null
  if (q.form) return q.form === 'first' || q.form === 'bogi' ? null : (q.recall ?? null)
  if (/않은|아닌|다음 중|가장 먼저|연결|보기|고른 것|나열|순서/.test(q.stem)) return null
  return '답이 될 만한 내용'
}
const isOX = (q: KhQuestion) => q.choices.length === 2 && q.choices.includes('O') && q.choices.includes('X')

export function QuizRunner({
  base,
  order,
  results,
  mode,
  sessionId,
  reserved,
  header,
  onResult,
  onOrder,
  onDone,
  doneLabel,
  pickNext,
}: {
  base: string[]
  order: string[]
  results: Record<string, QResult>
  mode: KhMode
  sessionId: string | null
  reserved: Set<string> // 오늘 계획의 다른 묶음에 있는 문제 (변형 문제로 미리 쓰지 않음)
  header: (pos: number, total: number) => ReactNode
  onResult: (key: string, r: QResult) => void
  onOrder: (order: string[]) => void
  onDone: () => void
  doneLabel: string
  pickNext?: (order: string[], results: Record<string, QResult>) => string | null // 답한 결과를 보고 다음 문제를 고름 (끝이면 null)
}) {
  const h = useHistory()
  const { catalog, model } = h
  const list = useMemo(() => order.filter((k) => catalog.qmap.has(k)), [order, catalog])
  const firstOpen = list.findIndex((k) => !results[k])
  const [pos, setPos] = useState(firstOpen < 0 ? Math.max(0, list.length - 1) : firstOpen)
  const key = list[Math.min(pos, list.length - 1)]
  const q = key ? catalog.qmap.get(key) : undefined
  const ans = key ? (results[key] ?? null) : null
  const [sel, setSel] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [allNotes, setAllNotes] = useState(false)
  const [recalled, setRecalled] = useState<boolean | null>(null) // 떠올렸는지 (null = 아직 선택지를 열지 않음)
  const [recallOn, setRecallOn] = useRecallFirst()
  const [gain, setGain] = useState<string | null>(null) // 이번 답으로 달라진 것 (단계 통과 · 외운 개념)
  const timer = useVisibleMs(key ?? '')
  useEffect(() => {
    setSel(null)
    setHint(false)
    setAllNotes(false)
    setRecalled(null)
    setGain(null)
    // 앞 문제의 해설로 부드럽게 내려가던 중이었어도 새 문제는 맨 위에서 시작
    window.scrollTo(0, 0)
    const r = requestAnimationFrame(() => window.scrollTo(0, 0))
    return () => cancelAnimationFrame(r)
  }, [key])

  // 다음 문제를 고르는 묶음: 첫 문제
  const started = useRef(false)
  const empty = !!pickNext && !list.length
  useEffect(() => {
    if (!empty || started.current) return
    started.current = true
    const k = pickNext!([], {})
    if (k) onOrder([k])
    else onDone()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empty])

  // 채점하면 해설이 화면 아래로 숨지 않게 살짝 올려 줌
  const feedback = useRef<HTMLDivElement>(null)
  const graded = !!ans
  useEffect(() => {
    const el = feedback.current
    if (!graded || !el) return
    const top = el.getBoundingClientRect().top
    if (top < window.innerHeight * 0.55) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: window.scrollY + top - window.innerHeight * 0.4, behavior: calm ? 'auto' : 'smooth' })
  }, [graded, key])

  const fromMock = !!q && q.question_key.startsWith('mock_')
  // 순서가 정해진 묶음: 틀리거나 찍은 문제의 변형을 3문제 뒤에 끼워 넣음 (개념마다 2개, 묶음 전체의 40%까지)
  const variant = useMemo(() => {
    if (pickNext || !ans || !q || fromMock || !missedResult(ans)) return null
    const added = list.filter((k) => !base.includes(k))
    if (added.length >= Math.max(2, Math.ceil(base.length * 0.4))) return null
    if (added.filter((k) => catalog.qmap.get(k)?.concept_key === q.concept_key).length >= 2) return null
    const v = variantFor(q, ans, { cat: catalog, model, avoid: reserved }, new Set(list))
    return v ? { key: v.question_key, at: Math.min(list.length, pos + 1 + RETRY_GAP) } : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ans?.id, ans?.correct, key])
  const atEnd = pos + 1 >= list.length
  // 다음 문제를 고르는 묶음: 방금 답한 결과까지 반영해 다음 문제를 정함
  const upcoming = useMemo(() => (pickNext && ans && atEnd ? pickNext(list, results) : undefined), [pickNext, ans, atEnd, list, results])

  const next = useCallback(() => {
    if (pickNext) {
      if (!atEnd) return setPos(pos + 1)
      if (!upcoming) return onDone()
      onOrder([...list, upcoming])
      return setPos(pos + 1)
    }
    let ord = list
    if (variant) {
      ord = [...list]
      ord.splice(variant.at, 0, variant.key)
      onOrder(ord)
    }
    if (pos + 1 < ord.length) setPos(pos + 1)
    else onDone()
  }, [pickNext, atEnd, upcoming, list, variant, onOrder, pos, onDone])

  const recall = q ? recallOf(q, mode) : null
  const asking = !!recall && recallOn && !ans && recalled == null
  const graded1 = useRef<string | null>(null) // 빠르게 두 번 눌러도 한 번만 채점
  const submit = useCallback(
    (confidence: Confidence) => {
      if (!q || !sel || ans || graded1.current === q.question_key) return
      graded1.current = q.question_key
      const r = h.answer(q, sel, { hint, confidence, mode, sessionId, ms: timer.get() })
      const up = r.after && r.before && r.after.verified > r.before.verified ? r.after.verified : 0
      setGain(r.after?.memorized && !r.before?.memorized ? '날짜를 두고 다시 맞혀서 외운 개념이 하나 늘었어요' : up && up < 4 ? `이 개념은 ${up}단계를 통과했어요. 이제 ${up + 1}단계 문제가 나와요` : up === 4 ? '이 개념은 실전 단계까지 통과했어요' : null)
      onResult(q.question_key, { chosen: sel, correct: r.correct, hint, confidence, cause: r.cause, first: r.first, id: r.id })
      setAllNotes(false)
    },
    [q, sel, ans, h, hint, mode, sessionId, timer, onResult],
  )

  // 볼 때마다 선택지 순서가 달라짐 (본 횟수까지 넣어 섞음). 답한 뒤에는 그대로
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const seed = useMemo(() => `${key}|${(key && model.seen.get(key)) || 0}`, [key])
  const ox = !!q && isOX(q)
  const choices = useMemo(() => {
    if (!q) return []
    const xs = q.choices.map((c, i) => ({ c, note: q.choice_notes[i] ?? '' }))
    return isOX(q) ? xs.sort((a, b) => a.c.localeCompare(b.c)) : seededShuffle(xs, seed)
  }, [q, seed])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (asking) {
        if (e.key !== 'Enter') return
        setRecalled(true)
      } else if (!ans && n >= 1 && n <= choices.length) setSel(choices[n - 1].c)
      else if (e.key === 'Enter' && ans) next()
      else if (e.key === 'Enter' && sel) submit('sure')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ans, asking, choices, next, sel, submit])

  if (empty) return <LoadingPage />
  if (!q || !key)
    return (
      <Focus
        top={header(0, 0)}
        bottom={
          <button className="st-btn-main w-full" onClick={onDone}>
            {doneLabel}
          </button>
        }
      >
        <p className="st-body">이 묶음의 문제가 삭제되어 풀 수 없어요. 다음으로 넘어가 주세요.</p>
      </Focus>
    )

  const last = pickNext ? atEnd && upcoming === null : atEnd && !variant
  const isExtra = !pickNext && !base.includes(key)
  const sec = Math.floor(timer.get() / 1000)

  return (
    <Focus
      top={header(pos + 1, list.length)}
      bottom={
        ans ? (
          <button className="st-btn-main w-full" onClick={next} autoFocus>
            {last ? doneLabel : '다음 문제'}
          </button>
        ) : asking ? (
          <div className="grid grid-cols-2 gap-2">
            <button className="st-btn min-h-[52px]" onClick={() => setRecalled(false)}>
              안 떠올라요
            </button>
            <button className="st-btn-main" onClick={() => setRecalled(true)}>
              떠올렸어요
            </button>
          </div>
        ) : (
          <div>
            <p className="st-sub mb-2 text-center text-[14px]">{!sel ? (ox ? '맞으면 O, 틀리면 X를 고르세요' : '답을 고르세요') : recalled === false ? '선택지를 보고 고른 답이면 헷갈려요, 짐작이면 찍었어요' : '얼마나 확신해요? 누르면 채점돼요'}</p>
            <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-2">
              <button className="st-btn min-h-[52px] px-1" disabled={!sel} onClick={() => submit('guess')}>
                찍었어요
              </button>
              <button className="st-btn min-h-[52px] px-1" disabled={!sel} onClick={() => submit('unsure')}>
                헷갈려요
              </button>
              <button className="st-btn-main px-1" disabled={!sel} onClick={() => submit('sure')}>
                확실해요
              </button>
            </div>
          </div>
        )
      }
    >
      <div>
        <SaveLine />
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="st-tag">{LEVEL_LABEL[q.level]}</span>
          {isExtra && <span className="st-tag st-tag-blue">다시 확인하는 새 문제</span>}
          {fromMock && <span className="st-tag st-tag-amber">모의고사 오답</span>}
          {mode === 'real' && !ans && (
            <span className={cx('ml-auto text-[14px] tabular-nums', sec * 1000 > LIMIT_MS[4] ? 'font-bold' : 'st-sub')} style={sec * 1000 > LIMIT_MS[4] ? { color: 'var(--st-amber)' } : undefined} title="실제 시험은 한 문제에 평균 1분 36초예요">
              {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')} / 1:36
            </span>
          )}
        </div>
        {ox && q.body ? (
          <h1 className="mb-4 leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
            <span className="block text-[17px] font-bold" style={{ color: 'var(--st-green)' }}>
              {q.subject}
            </span>
            <span className="mt-1 block text-[21px] font-bold">{q.body}</span>
          </h1>
        ) : (
          <Stem text={q.stem} />
        )}
        <div className="space-y-3">
          {q.source_text && <SourceBox text={q.source_text} />}
          {q.image_url && q.image_credit && q.image_source_url && <ImageFigure img={{ url: q.image_url, alt: q.image_alt ?? '', credit: q.image_credit, license: q.image_license ?? '', source_url: q.image_source_url }} />}
          {asking ? (
            <div className="rounded-xl border-2 border-dashed px-5 py-7 text-center" style={{ borderColor: 'var(--st-line)' }}>
              <p className="st-sub text-[15px]">선택지를 보기 전에 먼저 떠올려 보세요</p>
              <p className="mt-1.5 text-[20px] font-bold">{recall}</p>
              <button className="st-link mt-2 text-[14px]" style={{ color: 'var(--st-sub)' }} onClick={() => setRecallOn(false)}>
                이 단계 끄기
              </button>
            </div>
          ) : ox ? (
            <OXChoices choices={choices.map((c) => c.c)} answer={q.answer} chosen={ans?.chosen ?? sel} graded={!!ans} onPick={setSel} />
          ) : (
            <div role="radiogroup" aria-label="선택지" className="grid gap-2.5">
              {choices.map(({ c, note }, i) => {
                const isAns = !!ans && c === q.answer
                const isMine = ans ? ans.chosen === c : sel === c
                const bad = !!ans && isMine && !isAns
                return (
                  <div key={c}>
                    <button
                      role="radio"
                      aria-checked={isMine}
                      disabled={!!ans}
                      onClick={() => setSel(c)}
                      className="flex min-h-[54px] w-full items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left text-[17px] leading-snug"
                      style={{
                        borderColor: isAns ? 'var(--st-green)' : bad ? 'var(--st-red)' : isMine ? 'var(--st-blue)' : 'var(--st-line)',
                        background: isAns ? 'var(--st-greenbg)' : bad ? 'var(--st-redbg)' : isMine ? 'var(--st-bluebg)' : 'var(--st-card)',
                        color: 'var(--st-ink)',
                      }}
                    >
                      <span className="st-sub text-[18px] font-semibold">{LETTER[i]}</span>
                      <span className="flex-1" style={{ wordBreak: 'keep-all' }}>
                        {c}
                      </span>
                      {isAns && <Check size={20} strokeWidth={3} className="shrink-0" style={{ color: 'var(--st-green)' }} aria-label="정답" />}
                      {bad && <X size={20} strokeWidth={3} className="shrink-0" style={{ color: 'var(--st-red)' }} aria-label="내가 고른 오답" />}
                    </button>
                    {ans && allNotes && note && <p className="st-sub mb-1 ml-9 mt-1 text-[15px] leading-relaxed">{note}</p>}
                  </div>
                )
              })}
            </div>
          )}

          {!ans && !asking && (
            <div className="flex flex-wrap items-center gap-x-5">
              {q.hint && !hint && (
                <button className="st-link" style={{ color: 'var(--st-sub)' }} onClick={() => setHint(true)}>
                  <Lightbulb size={17} /> 힌트 보기
                </button>
              )}
              {recall && !recallOn && (
                <button className="st-link text-[14px]" style={{ color: 'var(--st-sub)' }} onClick={() => setRecallOn(true)}>
                  먼저 떠올리기 켜기
                </button>
              )}
              {hint && (
                <p className="w-full rounded-xl px-4 py-3 text-[16px] leading-relaxed" style={{ background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
                  {q.hint}
                </p>
              )}
            </div>
          )}

          {ans && (
            <div ref={feedback}>
              <Feedback
                q={q}
                ans={ans}
                note={choices.find((c) => c.c === ans.chosen)?.note ?? ''}
                answerNo={ox ? '' : (LETTER[choices.findIndex((c) => c.c === q.answer)] ?? '')}
                gain={gain}
                again={missedResult(ans) ? (pickNext ? (upcoming ? '같은 내용을 곧 다른 문제로 다시 물어볼게요.' : '내일 복습에 새 문제로 다시 나와요.') : fromMock ? '며칠 뒤에 이 문제를 다시 풀어요.' : variant ? `${Math.min(RETRY_GAP, Math.max(1, variant.at - pos - 1)) === RETRY_GAP ? `${RETRY_GAP}문제 뒤에` : '조금 뒤에'} 같은 내용을 새 문제로 다시 확인해요.` : '다음 복습 때 새 문제로 다시 확인해요.') : null}
                notes={!ox && choices.length > 2 && choices.some((c) => c.note) ? { open: allNotes, toggle: () => setAllNotes((v) => !v) } : null}
                onCause={(c) => {
                  if (ans.id) h.setCause(ans.id, c)
                  onResult(q.question_key, { ...ans, cause: c })
                }}
              />
            </div>
          )}
        </div>
      </div>
    </Focus>
  )
}

/** 문제 글. 인용한 설명이나 빈칸 문장이 있으면 그것을 크게, 묻는 말을 아래에 */
function Stem({ text }: { text: string }) {
  const quote = /^“([^”]+)”\n([\s\S]+)$/.exec(text)
  const blank = /^(빈칸에 들어갈 말은\?)\n([\s\S]+)$/.exec(text)
  const [box, ask] = quote ? [quote[1], quote[2]] : blank ? [blank[2], blank[1]] : [null, text]
  if (box == null)
    return (
      <h1 className="mb-3 whitespace-pre-line text-[19px] font-bold leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
        {text}
      </h1>
    )
  return (
    <h1 className="mb-4 leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
      <span className="block rounded-xl px-4 py-3.5 text-[18px] font-semibold" style={{ background: 'var(--st-soft)' }}>
        {box}
      </span>
      <span className="mt-3 block text-[19px] font-bold">{ask}</span>
    </h1>
  )
}

function OXChoices({ choices, answer, chosen, graded, onPick }: { choices: string[]; answer: string; chosen: string | null; graded: boolean; onPick: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="맞으면 O, 틀리면 X" className="grid grid-cols-2 gap-3">
      {choices.map((c) => {
        const mine = chosen === c
        const ok = graded && c === answer
        const bad = graded && mine && !ok
        const tone = ok ? 'var(--st-green)' : bad ? 'var(--st-red)' : mine ? 'var(--st-blue)' : 'var(--st-sub)'
        return (
          <button
            key={c}
            role="radio"
            aria-checked={mine}
            aria-label={c === 'O' ? '맞아요, O' : '틀려요, X'}
            disabled={graded}
            onClick={() => onPick(c)}
            className="grid min-h-[116px] place-items-center rounded-2xl border-2"
            style={{ borderColor: ok || bad || mine ? tone : 'var(--st-line)', background: ok ? 'var(--st-greenbg)' : bad ? 'var(--st-redbg)' : mine ? 'var(--st-bluebg)' : 'var(--st-card)', color: tone }}
          >
            <span className="grid place-items-center gap-1.5">
              <svg width="46" height="46" viewBox="0 0 46 46" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden>
                {c === 'O' ? <circle cx="23" cy="23" r="17" /> : <path d="M9 9l28 28M37 9L9 37" />}
              </svg>
              <span className="text-[14px] font-semibold">{ok ? '정답' : bad ? '내가 고른 답' : c === 'O' ? '맞아요' : '틀려요'}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** 채점 뒤 설명. 확신하고 맞혔으면 한 줄, 틀리거나 찍었으면 네 가지를 짧게 */
function Feedback({ q, ans, note, answerNo, gain, again, notes, onCause }: { q: KhQuestion; ans: QResult; note: string; answerNo: string; gain: string | null; again: string | null; notes: { open: boolean; toggle: () => void } | null; onCause: (c: ErrorCause) => void }) {
  const { catalog: cat, model } = useHistory()
  const missed = missedResult(ans)
  const lesson = useMemo(() => lessonFor(q, cat), [q, cat])
  const cm = model.byKey.get(q.concept_key)
  const mix = useMemo(() => (ans.correct || !cat.ix ? null : mixOf(q, ans.chosen, cat)), [q, ans.correct, ans.chosen, cat])
  const diff = mix ? diffText(cat, mix) : null
  const other = useMemo(() => (ans.correct || mix ? null : confusedConcept(q, ans.chosen, cat)), [q, ans.correct, ans.chosen, cat, mix])
  // 정답 설명과 같은 말이면 '내 답이 틀린 이유'를 되풀이하지 않음
  const mine = !ans.correct && note && q.form !== 'order' && similar(note, q.explanation) < 0.75 ? note : null
  const again2 = missed && (cm?.miss ?? 0) >= 2 // 이 개념을 두 번 이어서 틀리거나 찍음
  return (
    <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--st-line)' }} aria-live="polite">
      <div>
        <p className="text-[19px] font-bold" style={{ color: ans.correct ? (missed ? 'var(--st-amber)' : 'var(--st-green)') : 'var(--st-red)' }}>
          {ans.correct ? (ans.confidence === 'guess' ? '맞았지만 찍은 답이에요' : ans.confidence === 'unsure' ? '맞았어요. 헷갈린 만큼 곧 다시 볼게요' : ans.hint ? '힌트를 보고 맞혔어요' : '정답이에요') : `정답은 ${answerNo ? `${answerNo} ` : ''}${q.answer}`}
        </p>
        {gain && (
          <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--st-green)' }}>
            {gain}
          </p>
        )}
      </div>
      {missed ? (
        <dl className="space-y-3.5">
          <Why label="정답인 이유">{q.explanation}</Why>
          {mine && <Why label="내가 고른 답이 틀린 이유">{mine}</Why>}
          {mix && (
            <Why label="헷갈린 둘의 차이">
              {diff && <span className="mb-2 block">{diff}</span>}
              <SideBySide cat={cat} mix={mix} />
            </Why>
          )}
          {other && !mix && (
            <Why label="헷갈린 개념">
              <b>{other.title}</b> {other.summary}
            </Why>
          )}
        </dl>
      ) : (
        <p className="text-[16px] leading-[1.75]">{q.explanation}</p>
      )}
      {lesson && (missed || ans.confidence === 'unsure') && <Tip text={lesson.tip} />}
      {missed && lesson && (
        <div>
          {again2 && <p className="mb-2 text-[15px] font-semibold">두 번 이어서 막혔어요. 쉬운 설명을 다시 읽고 가볍게 다시 풀어요.</p>}
          <LessonAgain lesson={lesson} open={again2} />
        </div>
      )}
      {!missed || lesson || !cm ? null : (
        <div className="rounded-xl p-4 text-[16px] leading-relaxed" style={{ background: 'var(--st-soft)' }}>
          <b className="block">{cm.c.title}</b>
          {cm.c.summary}
        </div>
      )}
      {again && <p className="st-sub text-[15px] leading-relaxed">{again}</p>}
      {!ans.correct && !q.question_key.startsWith('mock_') && (
        <div>
          <p className="text-[15px] font-bold">왜 틀렸나요?</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="오답 원인">
            {WRONG_CAUSES.map((c) => {
              const on = ans.cause === c
              return (
                <button
                  key={c}
                  role="radio"
                  aria-checked={on}
                  className="min-h-[42px] rounded-full border-2 px-3.5 text-[15px]"
                  style={{ borderColor: on ? 'var(--st-green)' : 'var(--st-line)', background: on ? 'var(--st-greenbg)' : 'var(--st-card)', color: on ? 'var(--st-greenink)' : 'var(--st-ink)', fontWeight: on ? 700 : 500 }}
                  onClick={() => !on && onCause(c)}
                >
                  {CAUSE_ASK[c]}
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <span className="st-sub text-[13px]">출처: {q.source_ref}</span>
        {notes && (
          <button className="st-link text-[15px]" style={{ color: 'var(--st-sub)' }} aria-expanded={notes.open} onClick={notes.toggle}>
            <ChevronDown size={16} className={cx(notes.open && 'rotate-180')} /> 선택지별 해설 {notes.open ? '접기' : '보기'}
          </button>
        )}
      </div>
    </div>
  )
}
function Why({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[14px] font-bold" style={{ color: 'var(--st-sub)' }}>
        {label}
      </dt>
      <dd className="mt-0.5 text-[16px] leading-[1.7]">{children}</dd>
    </div>
  )
}
