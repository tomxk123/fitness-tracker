// 문제 풀이 화면 — 한 손으로: 위에는 문제, 아래 고정 줄에 확신도 → 다음 문제
// 틀리거나 찍은 문제는 원인에 맞는 설명을 보여 주고, 같은 개념의 '새 변형 문제'를 몇 문제 뒤에 끼워 넣어 확인
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Lightbulb, X } from 'lucide-react'
import { cx } from '../components/ui'
import { WRONG_CAUSES, remedyFor, type Confidence, type ErrorCause } from '../learn/core'
import { LEVEL_LABEL } from './curriculum'
import { confusedConcept } from './engine'
import { LIMIT_MS } from './model'
import { makePicker, pickFor } from './plan'
import { useHistory } from './useHistory'
import { ImageFigure } from './lesson'
import { Focus, SaveLine } from './ui'
import type { KhConcept, KhMode, QResult } from './types'

export const LETTER = ['①', '②', '③', '④', '⑤']
const CAUSE_ASK: Record<string, string> = { concept: '개념을 몰랐어요', confusion: '비슷한 것과 헷갈렸어요', careless: '잘못 읽었어요', time: '시간이 부족했어요' }

/** 선택지 순서: 문제마다 고정된 무작위 순서 (정답 위치를 외우지 않도록) */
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

function ConceptCard({ c, title }: { c: KhConcept; title?: string }) {
  return (
    <div className="min-w-0">
      {title && <div className="st-sub text-[13px] font-semibold">{title}</div>}
      <div className="text-[16px] font-bold">{c.title}</div>
      <p className="mt-1 text-[15px] leading-relaxed">{c.summary}</p>
      {c.keywords.length > 0 && <p className="st-sub mt-1.5 text-[14px]">떠올릴 말: {c.keywords.slice(0, 6).join(', ')}</p>}
    </div>
  )
}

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
}: {
  base: string[]
  order: string[]
  results: Record<string, QResult>
  mode: KhMode
  sessionId: string | null
  reserved: Set<string> // 오늘 계획의 다른 묶음에 있는 문제 (보완 문제로 미리 쓰지 않음)
  header: (pos: number, total: number) => ReactNode
  onResult: (key: string, r: QResult) => void
  onOrder: (order: string[]) => void
  onDone: () => void
  doneLabel: string
}) {
  const h = useHistory()
  const list = useMemo(() => order.filter((k) => h.catalog.qmap.has(k)), [order, h.catalog])
  const firstOpen = list.findIndex((k) => !results[k])
  const [pos, setPos] = useState(firstOpen < 0 ? Math.max(0, list.length - 1) : firstOpen)
  const key = list[Math.min(pos, list.length - 1)]
  const q = key ? h.catalog.qmap.get(key) : undefined
  const ans = key ? (results[key] ?? null) : null
  const [sel, setSel] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [allNotes, setAllNotes] = useState(false)
  const timer = useVisibleMs(key ?? '')
  useEffect(() => {
    setSel(null)
    setHint(false)
    setAllNotes(false)
    window.scrollTo({ top: 0 })
  }, [key])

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

  // 오답 원인별 보완: 같은 개념의 처음 보는 문제를 뒤에 끼워 넣음 (개념마다 최대 2개, 묶음 전체의 60%까지)
  const remedy = useMemo(() => {
    if (!ans || !q || q.question_key.startsWith('mock_')) return null
    const cause: ErrorCause | null = ans.correct ? (ans.confidence === 'guess' ? 'guess_correct' : ans.confidence === 'unsure' || ans.hint ? 'unsure_correct' : null) : ((ans.cause as ErrorCause) ?? 'concept')
    if (!cause) return null
    const cm = h.model.byKey.get(q.concept_key)
    const plan = remedyFor(cause)
    const already = list.filter((k) => !base.includes(k))
    const sameConcept = already.filter((k) => h.catalog.qmap.get(k)?.concept_key === q.concept_key).length
    const out: { key: string; at: number }[] = []
    if (cm && sameConcept < 2) {
      const pick = makePicker(h.model, h.attempts)
      for (const k of [...list, ...reserved]) pick.used.add(k)
      for (const it of plan.items.slice(0, 2 - sameConcept)) {
        if (already.length + out.length >= Math.max(3, Math.ceil(base.length * 0.6))) break
        const n = pickFor(cm, h.catalog, pick, { level: Math.max(1, q.level + it.delta), unseenOnly: true })
        if (!n) continue
        pick.used.add(n.question_key)
        out.push({ key: n.question_key, at: pos + 1 + it.after })
      }
    }
    return { cause, plan, insert: out }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ans, key])

  const next = useCallback(() => {
    let ord = list
    if (remedy?.insert.length) {
      ord = [...list]
      remedy.insert.forEach((x, i) => ord.splice(Math.min(ord.length, x.at + i), 0, x.key))
      onOrder(ord)
    }
    if (pos + 1 < ord.length) setPos(pos + 1)
    else onDone()
  }, [list, remedy, onOrder, pos, onDone])

  const submit = useCallback(
    (confidence: Confidence) => {
      if (!q || !sel || ans) return
      const r = h.answer(q, sel, { hint, confidence, mode, sessionId, ms: timer.get() })
      onResult(q.question_key, { chosen: sel, correct: r.correct, hint, confidence, cause: r.cause, first: r.first, id: r.id })
      setAllNotes(false)
    },
    [q, sel, ans, h, hint, mode, sessionId, timer, onResult],
  )

  const choices = useMemo(() => (q ? seededShuffle(q.choices.map((c, i) => ({ c, note: q.choice_notes[i] ?? '' })), q.question_key) : []), [q])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (!ans && n >= 1 && n <= choices.length) setSel(choices[n - 1].c)
      else if (e.key === 'Enter' && ans) next()
      else if (e.key === 'Enter' && sel) submit('sure')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ans, choices, next, sel, submit])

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

  const isExtra = !base.includes(key)
  const own = h.catalog.conceptMap.get(q.concept_key)
  const mine = ans ? choices.find((c) => c.c === ans.chosen) : null
  const rightNo = choices.findIndex((c) => c.c === q.answer)
  const confused = ans && !ans.correct && ans.cause === 'confusion' ? confusedConcept(q, ans.chosen, h.catalog) : null
  const last = pos + 1 >= list.length && !remedy?.insert.length
  const sec = Math.floor(timer.get() / 1000)

  return (
    <Focus
      top={header(pos + 1, list.length)}
      bottom={
        ans ? (
          <button className="st-btn-main w-full" onClick={next} autoFocus>
            {last ? doneLabel : '다음 문제'}
          </button>
        ) : (
          <div>
            <p className="st-sub mb-2 text-center text-[14px]">{sel ? '얼마나 확신해요? 누르면 채점돼요' : '답을 고르세요'}</p>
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
          {q.question_key.startsWith('mock_') && <span className="st-tag st-tag-amber">모의고사 오답</span>}
          {mode === 'check' && <span className="st-sub text-[14px]">{h.model.unitMap.get(q.unit_key)?.title}</span>}
          {ans && mode !== 'check' && <span className="st-sub text-[14px]">{[q.era, q.topic].filter(Boolean).join(', ')}</span>}
          {mode === 'real' && !ans && (
            <span className={cx('ml-auto text-[14px] tabular-nums', sec * 1000 > LIMIT_MS[4] ? 'font-bold' : 'st-sub')} style={sec * 1000 > LIMIT_MS[4] ? { color: 'var(--st-amber)' } : undefined} title="실제 시험은 한 문제에 평균 1분 36초예요">
              {Math.floor(sec / 60)}:{String(sec % 60).padStart(2, '0')} / 1:36
            </span>
          )}
        </div>
        <h1 className="mb-3 whitespace-pre-line text-[19px] font-bold leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
          {q.stem}
        </h1>
        <div className="space-y-3">
          {q.source_text && <SourceBox text={q.source_text} />}
          {q.image_url && q.image_credit && q.image_source_url && <ImageFigure img={{ url: q.image_url, alt: q.image_alt ?? '', credit: q.image_credit, license: q.image_license ?? '', source_url: q.image_source_url }} />}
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

          {!ans && q.hint && (
            <div>
              {hint ? (
                <p className="rounded-xl px-4 py-3 text-[16px] leading-relaxed" style={{ background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
                  {q.hint}
                </p>
              ) : (
                <button className="st-link" style={{ color: 'var(--st-sub)' }} onClick={() => setHint(true)}>
                  <Lightbulb size={17} /> 힌트 보기
                </button>
              )}
            </div>
          )}

          {ans && (
            <div ref={feedback} className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--st-line)' }} aria-live="polite">
              <div>
                <p className="text-[18px] font-bold" style={{ color: ans.correct ? 'var(--st-green)' : 'var(--st-red)' }}>
                  {ans.correct ? (ans.confidence === 'guess' ? '맞았지만 찍은 답이에요' : ans.confidence === 'unsure' ? '맞았어요. 헷갈린 만큼 한 번 더 볼게요' : ans.hint ? '힌트를 보고 맞혔어요' : '정답이에요') : `정답은 ${LETTER[rightNo] ?? ''} ${q.answer}`}
                </p>
                <p className="mt-1.5 text-[16px] leading-[1.75]">{q.explanation}</p>
              </div>
              {!ans.correct && mine?.note && (
                <div className="text-[15px] leading-relaxed">
                  <span className="font-bold">내가 고른 답</span> <span className="st-sub">{mine.note}</span>
                </div>
              )}
              {(allNotes || choices.some((c) => c.note)) && (
                <button className="st-link text-[15px]" style={{ color: 'var(--st-sub)' }} aria-expanded={allNotes} onClick={() => setAllNotes((v) => !v)}>
                  <ChevronDown size={16} className={cx(allNotes && 'rotate-180')} /> 선택지별 해설 {allNotes ? '접기' : '모두 보기'}
                </button>
              )}
              {!ans.correct && !q.question_key.startsWith('mock_') && (
                <div>
                  <p className="text-[15px] font-bold">왜 틀렸나요? 고르면 복습 방법이 달라져요</p>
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
                          onClick={() => {
                            if (on) return
                            if (ans.id) h.setCause(ans.id, c)
                            onResult(q.question_key, { ...ans, cause: c })
                          }}
                        >
                          {CAUSE_ASK[c]}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
              {!ans.correct && own && ans.cause === 'confusion' && confused && (
                <div className="grid gap-4 rounded-xl p-4 sm:grid-cols-2" style={{ background: 'var(--st-soft)' }}>
                  <ConceptCard c={own} title="이 문제의 개념" />
                  <ConceptCard c={confused} title="헷갈린 개념" />
                </div>
              )}
              {!ans.correct && own && (ans.cause === 'concept' || (ans.cause === 'confusion' && !confused)) && (
                <div className="rounded-xl p-4" style={{ background: 'var(--st-soft)' }}>
                  <ConceptCard c={own} title="다시 보는 핵심" />
                </div>
              )}
              {remedy && (
                <p className="st-sub text-[15px] leading-relaxed">
                  {remedy.insert.length > 0
                    ? remedy.cause === 'time'
                      ? '조금 뒤에 새 문제로 시간 안에 풀어 볼게요.'
                      : `조금 뒤에 처음 보는 문제 ${remedy.insert.length}개로 다시 확인해요.`
                    : '이 개념의 새 문제를 다 풀어서, 복습일에 다시 확인할게요.'}
                </p>
              )}
              <p className="st-sub text-[13px]">출처: {q.source_ref}</p>
            </div>
          )}
        </div>
      </div>
    </Focus>
  )
}
