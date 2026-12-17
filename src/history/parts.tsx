// 한국사 화면 공통 부품: 이야기 본문 · 키워드 · 관계 · 타임라인 · 유물 이미지 · 문제 풀이
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, Lightbulb, Loader2, RotateCcw, Star, XCircle } from 'lucide-react'
import { Badge, cx } from '../components/ui'
import { todayKST } from '../lib/date'
import { applyAnswer, Q_SECONDS, recentAccuracy } from './engine'
import { CAUSE_LABEL, causeOf, type Confidence } from '../learn/core'
import { LEVEL_LABEL, QTYPE_LABEL, fmtYear } from './curriculum'
import { khApi, useHistory } from './useHistory'
import type { KhAttempt, KhImage, KhKeyword, KhMode, KhProgress, KhQuestion, KhRelation, KhTimelineItem, KhUnit } from './types'

// ───────── 본문: 빈 줄 문단 · '- ' 목록 · **굵게** ─────────
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') ? (
          <strong key={i} className="font-semibold text-zinc-900 dark:text-zinc-50">
            {p.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  )
}
export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cx('space-y-3 text-[15px] leading-[1.85]', className)}>
      {text.split(/\n\s*\n/).map((b, i) => {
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
              <ul className="mt-2 space-y-1.5 rounded-lg bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
                {items.map((l, j) => (
                  <li key={j} className="flex gap-1.5">
                    <span className="text-amber-600">▸</span>
                    <span>
                      <Inline text={l.trim().slice(2)} />
                    </span>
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

// ───────── 유물·유적 이미지 (출처·이용 조건이 있는 것만) ─────────
export function ImageFigure({ img, className }: { img: Pick<KhImage, 'url' | 'alt' | 'credit' | 'license' | 'source_url'> & { caption?: string }; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!img.url || !img.credit || !img.source_url || failed) return null
  return (
    <figure className={cx('overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900', className)}>
      <img src={img.url} alt={img.alt} loading="lazy" referrerPolicy="no-referrer" className="mx-auto max-h-72 w-auto object-contain" onError={() => setFailed(true)} />
      <figcaption className="space-y-0.5 px-3 py-2 text-xs text-zinc-500">
        {img.caption && <div className="text-zinc-700 dark:text-zinc-300">{img.caption}</div>}
        <div>
          {img.credit} · {img.license} ·{' '}
          <a href={img.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline">
            출처 <ExternalLink size={11} />
          </a>
        </div>
      </figcaption>
    </figure>
  )
}

// ───────── 핵심 키워드 카드 ─────────
export function KeywordCards({ items }: { items: KhKeyword[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  const all = open.size === items.length
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
        <span>카드를 눌러 뜻을 떠올린 뒤 확인하세요</span>
        <button className="underline" onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))}>
          {all ? '모두 가리기' : '모두 보기'}
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((k, i) => {
          const on = open.has(i)
          return (
            <button
              key={i}
              onClick={() => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set([...s, i])))}
              className={cx('rounded-xl border p-3 text-left transition', on ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30' : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-700')}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {k.term}
                {(k.importance ?? 2) >= 3 && <Star size={13} className="fill-amber-400 text-amber-400" aria-label="시험 빈출" />}
              </div>
              <div className={cx('mt-1 text-sm', on ? 'text-zinc-700 dark:text-zinc-300' : 'select-none text-transparent blur-[3px]')}>{k.desc}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ───────── 인물·사건 관계 ─────────
export function RelationsView({ items }: { items: KhRelation[] }) {
  if (!items.length) return null
  return (
    <ul className="space-y-2">
      {items.map((r, i) => (
        <li key={i} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1.5 text-sm">
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold dark:bg-zinc-800">{r.from}</span>
            <span className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
              <ArrowRight size={13} />
              {r.relation}
            </span>
            <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-semibold dark:bg-zinc-800">{r.to}</span>
          </div>
          {r.desc && <p className="mt-1 text-xs text-zinc-500">{r.desc}</p>}
        </li>
      ))}
    </ul>
  )
}

// ───────── 시대 타임라인 ─────────
export function Timeline({ items, color = '#a16207' }: { items: KhTimelineItem[]; color?: string }) {
  const xs = [...items].sort((a, b) => a.year - b.year)
  return (
    <ol className="relative ml-2 border-l-2 pl-5" style={{ borderColor: color }}>
      {xs.map((t, i) => (
        <li key={i} className="relative pb-4 last:pb-0">
          <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white dark:border-zinc-900" style={{ background: color }} />
          <div className="text-xs font-semibold tabular-nums" style={{ color }}>
            {t.when ?? fmtYear(t.year)}
          </div>
          <div className="text-sm font-semibold">{t.label}</div>
          {t.desc && <div className="text-xs text-zinc-500">{t.desc}</div>}
        </li>
      ))}
    </ol>
  )
}

export function UnitImages({ unit }: { unit: KhUnit }) {
  if (!unit.images.length) return null
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {unit.images.map((img, i) => (
        <ImageFigure key={i} img={img} />
      ))}
    </div>
  )
}

export function MasteryBar({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className={cx('h-full', pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : 'bg-red-400')} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-8 text-right text-[11px] tabular-nums text-zinc-500">{pct}%</span>
    </div>
  )
}

export function SaveStatus() {
  const h = useHistory()
  if (h.writeError)
    return (
      <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/40 dark:text-red-300">
        <span className="flex-1">{h.writeError}</span>
        <button className="underline" onClick={h.retryWrites}>
          다시 저장
        </button>
      </div>
    )
  if (h.pendingWrites > 0)
    return (
      <div className="flex items-center gap-1.5 text-xs text-zinc-500">
        <Loader2 size={12} className="animate-spin" />
        저장 중 {h.pendingWrites}건
      </div>
    )
  return null
}

// ───────── 문제 풀이 기록 (진도 갱신 포함) ─────────
export function useRecordAnswer() {
  const h = useHistory()
  const ref = useRef(h)
  ref.current = h
  return useCallback((q: KhQuestion, chosen: string, hint: boolean, mode: KhMode, sessionId: string | null, timeMs: number, confidence: Confidence | null = null) => {
    const s = ref.current
    const today = todayKST()
    const correct = chosen === q.answer
    const firstTime = !s.attempts.some((a) => a.question_key === q.question_key)
    const prev = s.progress.get(q.concept_key)
    const timeLimitMs = mode === 'real' ? Q_SECONDS[q.level] * 1000 : null
    const cause = causeOf({ correct, hint, confidence, timeMs, timeLimitMs, confusedWith: null, strongConcept: (prev?.mastery ?? 0) >= 0.8 })
    const att: KhAttempt = { question_key: q.question_key, concept_key: q.concept_key, level: q.level, correct, used_hint: hint, chosen, mode, session_id: sessionId, time_ms: Math.min(timeMs, 3600000), study_date: today, answered_at: new Date().toISOString(), confidence, error_cause: cause, time_limit_ms: timeLimitMs }
    const next: KhProgress = applyAnswer(prev, q, { correct, hint, confidence, examDate: s.settings?.exam_date ?? null, mode, today, firstTime, recent: recentAccuracy([...s.attempts, att], q.concept_key), cat: s.catalog })
    s.addLocalAttempts([att])
    s.setLocalProgress([next])
    s.enqueue('문제 풀이 기록', () => khApi.insertAttempts([att]))
    s.enqueue('개념 숙달도', () => khApi.upsertProgress([next]))
    return { correct, prev, next, firstTime, cause }
  }, [])
}

// 선택지 순서: 문제마다 고정된 무작위 순서 (정답 위치를 외우지 않도록)
function seededShuffle<T>(xs: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const a = xs.map((x, i) => ({ x, k: ((h = Math.imul(h ^ (i + 1), 2654435761)) >>> 0) }))
  return a.sort((p, q) => p.k - q.k).map((p) => p.x)
}
const LETTER = ['①', '②', '③', '④', '⑤']

export interface Answered {
  chosen: string
  correct: boolean
  hint: boolean
  confidence?: Confidence | null
  cause?: string | null
}

/** 문제 1개: 선택 → 확인 → 정답·해설·선택지별 해설 */
export function QuestionCard({ q, onSubmit, answered, onNext, nextLabel = '다음 문제', badge }: { q: KhQuestion; onSubmit: (chosen: string, hint: boolean, confidence: Confidence | null) => void; answered: Answered | null; onNext?: () => void; nextLabel?: string; badge?: ReactNode }) {
  const order = useMemo(() => seededShuffle(q.choices.map((c, i) => ({ c, note: q.choice_notes[i] ?? '' })), q.question_key), [q])
  const [sel, setSel] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [showNotes, setShowNotes] = useState(true)
  useEffect(() => {
    setSel(null)
    setHint(false)
  }, [q.question_key])
  const done = !!answered
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey) return
      const n = Number(e.key)
      if (!done && n >= 1 && n <= order.length) setSel(order[n - 1].c)
      else if (e.key === 'Enter') {
        if (!done && sel) onSubmit(sel, hint, 'sure')
        else if (done && onNext) onNext()
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, sel, hint, order, onSubmit, onNext])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <Badge tone={q.level >= 4 ? 'bad' : q.level === 3 ? 'warn' : 'info'}>{LEVEL_LABEL[q.level]}</Badge>
        <Badge>{QTYPE_LABEL[q.qtype] ?? q.qtype}</Badge>
        <span className="text-zinc-500">{q.era} · {q.topic}</span>
        {badge}
      </div>
      <p className="text-[16px] font-semibold leading-relaxed">{q.stem}</p>
      {q.source_text && (
        <div className="whitespace-pre-line rounded-xl border-l-4 border-amber-400 bg-amber-50/70 px-4 py-3 text-[14.5px] leading-7 text-zinc-800 dark:bg-amber-950/30 dark:text-zinc-200">
          {q.source_text}
        </div>
      )}
      {q.image_url && q.image_credit && q.image_source_url && (
        <ImageFigure img={{ url: q.image_url, alt: q.image_alt ?? '', credit: q.image_credit, license: q.image_license ?? '', source_url: q.image_source_url }} />
      )}
      <div className="grid gap-2">
        {order.map(({ c, note }, i) => {
          const isAns = c === q.answer
          const mine = done ? answered!.chosen === c : sel === c
          return (
            <div key={c}>
              <button
                disabled={done}
                onClick={() => setSel(c)}
                className={cx(
                  'flex w-full items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-[15px] transition',
                  !done && (mine ? 'border-blue-600 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/40' : 'border-zinc-200 hover:border-zinc-400 dark:border-zinc-700'),
                  done && isAns && 'border-emerald-500 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/40',
                  done && !isAns && mine && 'border-red-400 bg-red-50 dark:border-red-700 dark:bg-red-950/40',
                  done && !isAns && !mine && 'border-zinc-200 opacity-80 dark:border-zinc-800',
                )}
              >
                <span className="font-semibold text-zinc-500">{LETTER[i]}</span>
                <span className="flex-1">{c}</span>
                {done && isAns && <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />}
                {done && !isAns && mine && <XCircle size={18} className="shrink-0 text-red-500" />}
              </button>
              {done && showNotes && note && <p className={cx('ml-7 mt-1 text-xs', isAns ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-500')}>{note}</p>}
            </div>
          )
        })}
      </div>

      {!done ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full text-xs text-zinc-500">{sel ? '이 답, 얼마나 확신해요? 누르면 채점돼요 (찍어서 맞힌 건 실력으로 세지 않아요)' : '답을 고른 뒤 확신 정도를 눌러 주세요'}</div>
          <div className="grid flex-1 grid-cols-3 gap-2">
            <button className="btn-primary py-2.5" disabled={!sel} onClick={() => sel && onSubmit(sel, hint, 'sure')}>
              확실해요
            </button>
            <button className="btn-outline py-2.5" disabled={!sel} onClick={() => sel && onSubmit(sel, hint, 'unsure')}>
              헷갈려요
            </button>
            <button className="btn-outline py-2.5" disabled={!sel} onClick={() => sel && onSubmit(sel, hint, 'guess')}>
              찍었어요
            </button>
          </div>
          {!hint ? (
            <button className="btn-outline" onClick={() => setHint(true)}>
              <Lightbulb size={15} />
              힌트
            </button>
          ) : null}
          {hint && <p className="w-full rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-900 dark:bg-yellow-950/40 dark:text-yellow-200">💡 {q.hint}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className={cx('rounded-xl p-3 text-sm leading-6', answered!.correct ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100' : 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100')}>
            <div className="mb-1 font-semibold">
              {answered!.correct ? (answered!.hint ? '정답이에요 (힌트 사용)' : answered!.confidence === 'guess' ? '정답 — 하지만 찍었어요 (다른 변형 문제로 다시 확인)' : answered!.confidence === 'unsure' ? '정답 — 헷갈렸어요 (다른 변형 문제로 다시 확인)' : '정답이에요!') : `오답이에요 — 정답: ${q.answer}`}
            </div>
            {answered!.cause && !answered!.correct && <div className="mb-1 text-xs opacity-80">원인 추정: {CAUSE_LABEL[answered!.cause as keyof typeof CAUSE_LABEL] ?? answered!.cause}</div>}
            {q.explanation}
          </div>
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <button className="flex items-center gap-1 underline" onClick={() => setShowNotes((v) => !v)}>
              {showNotes ? <ChevronUp size={13} /> : <ChevronDown size={13} />}선택지별 해설 {showNotes ? '접기' : '보기'}
            </button>
            <span>출처: {q.source_ref}</span>
          </div>
          {onNext && (
            <button className="btn-primary w-full py-2.5" onClick={onNext}>
              {nextLabel}
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** 문제 묶음 풀기: 틀리면 같은 개념의 다른 변형 문제를 한 번 더 (재도전) */
export function QuizRunner({
  keys,
  extra,
  mode,
  sessionId,
  results,
  onResult,
  onAddExtra,
  onDone,
  retry = true,
}: {
  keys: string[]
  extra: string[]
  mode: KhMode
  sessionId: string | null
  results: Record<string, Answered>
  onResult: (key: string, r: Answered) => void
  onAddExtra: (key: string) => void
  onDone: () => void
  retry?: boolean
}) {
  const h = useHistory()
  const record = useRecordAnswer()
  const all = useMemo(() => [...keys, ...extra].filter((k) => h.catalog.qmap.has(k)), [keys, extra, h.catalog])
  const firstOpen = all.findIndex((k) => !results[k])
  const [idx, setIdx] = useState(firstOpen < 0 ? all.length - 1 : firstOpen)
  const started = useRef(Date.now())
  const key = all[idx]
  const q = key ? h.catalog.qmap.get(key) : undefined
  useEffect(() => {
    started.current = Date.now()
  }, [key])
  if (!all.length) {
    return (
      <div className="space-y-2 text-sm text-zinc-500">
        <p>풀 수 있는 문제가 없어요.</p>
        <button className="btn-primary" onClick={onDone}>
          다음으로
        </button>
      </div>
    )
  }
  if (!q) return null
  const ans = results[key] ?? null
  const isExtra = idx >= keys.length

  const submit = (chosen: string, hint: boolean, confidence: Confidence | null) => {
    const r = record(q, chosen, hint, mode, sessionId, Date.now() - started.current, confidence)
    onResult(key, { chosen, correct: r.correct, hint, confidence, cause: r.cause })
    // 재도전: 틀렸거나 찍어서·헷갈려서 맞힌 개념은 아직 안 푼 다른 변형 문제 1개로 다시 확인 (이 묶음에서 그 개념은 한 번만)
    if ((!r.correct || confidence === 'guess' || confidence === 'unsure') && retry && !isExtra) {
      const used = new Set(all)
      const conceptAlready = extra.some((k) => h.catalog.qmap.get(k)?.concept_key === q.concept_key)
      if (!conceptAlready) {
        const alt = (h.catalog.byConcept.get(q.concept_key) ?? [])
          .filter((x) => !used.has(x.question_key) && x.level <= q.level && !h.attempts.some((a) => a.question_key === x.question_key))
          .sort((a, b) => b.level - a.level)[0]
        if (alt) onAddExtra(alt.question_key)
      }
    }
  }
  const next = () => {
    if (idx + 1 < all.length) setIdx(idx + 1)
    else onDone()
  }
  const correctN = all.filter((k) => results[k]?.correct).length
  const answeredN = all.filter((k) => results[k]).length
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span>
          {idx + 1} / {all.length}
          {extra.length > 0 && ` (재도전 ${extra.length})`}
        </span>
        <span>
          정답 {correctN} / {answeredN}
        </span>
      </div>
      <QuestionCard
        q={q}
        answered={ans}
        onSubmit={submit}
        onNext={next}
        nextLabel={idx + 1 < all.length ? '다음 문제' : '이 묶음 끝내기'}
        badge={isExtra ? <Badge tone="warn"><RotateCcw size={11} className="mr-0.5 inline" />재도전 · 다른 변형 문제</Badge> : undefined}
      />
    </div>
  )
}

// ───────── 실제 공부 시간 (화면이 보이고 3분 안에 조작이 있을 때만) ─────────
export function useActiveSeconds(onFlush: (sec: number) => void, active = true) {
  const acc = useRef(0)
  const last = useRef(Date.now())
  const flushRef = useRef(onFlush)
  flushRef.current = onFlush
  const [sec, setSec] = useState(0)
  useEffect(() => {
    if (!active) return
    const bump = () => (last.current = Date.now())
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'] as const
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - last.current < 180000) {
        acc.current += 1
        setSec((x) => x + 1)
      }
    }, 1000)
    const flush = () => {
      if (acc.current >= 5) {
        flushRef.current(acc.current)
        acc.current = 0
      }
    }
    const periodic = setInterval(flush, 30000)
    const onVis = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', flush)
    return () => {
      evs.forEach((e) => window.removeEventListener(e, bump))
      clearInterval(tick)
      clearInterval(periodic)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [active])
  return sec
}

export function StoryCard({ unit }: { unit: KhUnit }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <BookOpen size={14} />
        {unit.era} · {unit.period}
      </div>
      <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">🎯 {unit.goal}</p>
      <Prose text={unit.story} />
      <UnitImages unit={unit} />
    </div>
  )
}
