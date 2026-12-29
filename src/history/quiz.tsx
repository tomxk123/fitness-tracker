// 문제 풀이 화면 — 한 손으로: 위에는 문제, 아래 고정 줄에 확신도 → 다음 문제
//  · 자동 암기 모드: 정해진 시간이 지나면 정답을 보여 주고 저절로 다음 문제로. 고른 답을 한 번 더 누르면 ‘확실해요’
//    (4단계와 모의고사 오답은 생각할 시간에 제한이 없고 해설만 저절로 넘어감. 시간을 재는 실전 문제는 직접 넘김)
//  · 2단계부터는 선택지를 보기 전에 답을 먼저 떠올림 (끌 수 있음)
//  · 정답을 보여 줄 때는 외울 것부터 짧게: 정답 · 내가 고른 답 · 비슷한 것을 나란히 → 쉬운 말로 왜 → 자세한 설명은 펼쳐서
//  · 모른 문제는 몇 문제 뒤에 다른 방향으로 다시 물음 (drill.ts)
//  · QuizRunner = 문제 순서, Ask = 문제 하나. 문제가 바뀌면 Ask를 새로 만들어서 앞 문제의 시계나 선택이 남지 않음
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown, Lightbulb, Pause, X } from 'lucide-react'
import { cx } from '../components/ui'
import { WRONG_CAUSES, type Confidence, type ErrorCause } from '../learn/core'
import { idleAfterTimeout, introSeen, limitOf, markIntro, useAwake, useClock, useOnScreen } from './auto'
import { AutoSheet } from './AutoSheet'
import { coreOf, easyWhy, readMs, storyPart, type Core, type CoreLine } from './core'
import { LEVEL_LABEL } from './curriculum'
import { MAX_PER_FACT, chainsOf, insertAfter, missedResult, servedOf, sureResult, type Served } from './drill'
import { confusedConcept, lessonFor, mixOf } from './engine'
import { rootOf, similar } from './gen'
import { LessonAgain, SideBySide, Tip, diffText } from './learn'
import { LIMIT_MS, type CM } from './model'
import { useHistory, type AnswerResult } from './useHistory'
import { ImageFigure } from './lesson'
import { Focus, LoadingPage, SaveLine } from './ui'
import type { KhMode, KhQuestion, OutKind, QResult } from './types'

export const LETTER = ['①', '②', '③', '④', '⑤']
const CAUSE_ASK: Record<string, string> = { concept: '몰랐어요', confusion: '비슷한 것과 헷갈렸어요', careless: '잘못 읽었어요', time: '시간이 부족했어요' }

/** 선택지 순서: 문제를 볼 때마다 달라지는 무작위 순서 (정답 위치를 외우지 않도록) */
export function seededShuffle<T>(xs: T[], seed: string): T[] {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const a = xs.map((x, i) => ({ x, k: (h = Math.imul(h ^ (i + 1), 2654435761)) >>> 0 }))
  return a.sort((p, q) => p.k - q.k).map((p) => p.x)
}

/** 화면을 보고 있던 시간(ms)만 잼. stop이면 그동안은 세지 않음 (멈춰 둔 시간) */
export function useVisibleMs(stop = false): { get: () => number; tick: number } {
  const acc = useRef(0)
  const from = useRef<number | null>(null)
  const halt = useRef(stop)
  const [tick, setTick] = useState(0)
  const settle = useCallback(() => {
    const go = document.visibilityState === 'visible' && !halt.current
    if (go) from.current ??= Date.now()
    else if (from.current != null) {
      acc.current += Date.now() - from.current
      from.current = null
    }
  }, [])
  useEffect(() => {
    halt.current = stop
    settle()
  }, [stop, settle])
  useEffect(() => {
    settle()
    document.addEventListener('visibilitychange', settle)
    const t = setInterval(() => setTick((n) => n + 1), 1000)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', settle)
    }
  }, [settle])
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
const isMock = (q: KhQuestion) => q.question_key.startsWith('mock_')

const NONE: Served[] = []
export function QuizRunner({
  base,
  order,
  results,
  mode,
  sessionId,
  reserved,
  past = NONE,
  recheck = false,
  closing = false,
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
  past?: Served[] // 이번 학습에서 앞 단계까지 푼 문제
  recheck?: boolean // 학습 끝에 다시 확인하는 단계가 남아 있음
  closing?: boolean // 이 묶음이 그 다시 확인하는 단계임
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
  const [resting, setResting] = useState(false)
  useAwake(h.auto.on && mode !== 'real' && !resting)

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

  const atEnd = pos + 1 >= list.length
  // 다음 문제를 고르는 묶음: 방금 답한 결과까지 반영해 다음 문제를 정함
  const upcoming = useMemo(() => (pickNext && ans && atEnd ? pickNext(list, results) : undefined), [pickNext, ans, atEnd, list, results])

  const moved = useRef<string | null>(null) // 저절로 넘어가는 것과 누르는 것이 겹쳐도 한 번만
  const next = useCallback(() => {
    if (!key || moved.current === key) return
    moved.current = key
    if (!atEnd) return setPos(pos + 1)
    if (!pickNext || !upcoming) return onDone()
    onOrder([...list, upcoming])
    setPos(pos + 1)
  }, [key, atEnd, pickNext, upcoming, list, onOrder, pos, onDone])

  /** 채점 결과를 적고, 모른 문제면 다시 물을 문제를 바로 끼워 넣음 (해설을 보다가 새로고침해도 빠지지 않게) */
  const grade = useCallback(
    (r: QResult, after: CM | null) => {
      if (!key) return
      onResult(key, r)
      if (pickNext) return
      const now = after ? { ...model, byKey: new Map(model.byKey).set(after.key, after) } : model
      const ins = insertAfter(list, { ...results, [key]: r }, pos, base, { cat: catalog, model: now, avoid: reserved, past }, recheck)
      if (!ins) return
      const ord = [...list]
      ord.splice(ins.at, 0, ins.key)
      onOrder(ord)
    },
    [key, onResult, pickNext, model, list, results, pos, base, catalog, reserved, past, recheck, onOrder],
  )

  // 이 사실을 오늘 앞에서 몰랐는지, 뒤에 언제 다시 묻는지
  const again = useMemo(() => {
    if (!q || !key) return { retry: false, back: false, text: null as string | null }
    const same = (s: Served) => s.q.concept_key === q.concept_key && rootOf(s.q) === rootOf(q)
    const before = [...past, ...servedOf(list.slice(0, pos), results, catalog)]
    const retry = !isMock(q) && (closing || (!pickNext && !base.includes(key)) || before.some((s) => same(s) && missedResult(s.r)))
    if (!ans) return { retry, back: false, text: null }
    const miss = missedResult(ans)
    if (isMock(q)) return { retry, back: false, text: miss ? '며칠 뒤에 이 문제를 다시 풀어요.' : null }
    const chain = chainsOf([...before, { q, r: ans }]).find((c) => c.concept === q.concept_key && c.root === rootOf(q))!
    const back = chain.misses > 0 && !miss
    const i = pickNext ? -1 : list.findIndex((k, j) => j > pos && !results[k] && !base.includes(k) && catalog.qmap.get(k)?.concept_key === q.concept_key)
    const last = closing ? '내일 복습에 새 문제로 다시 나와요.' : recheck ? '학습 끝에 한 번 더 확인할게요.' : miss ? '다음 복습 때 새 문제로 다시 확인해요.' : null
    if (!miss) return { retry, back, text: back && chain.run >= 2 ? '두 번 이어서 맞혔어요. 내일 한 번 더 확인해요.' : back && !closing ? (i >= 0 ? '조금 뒤에 방향을 바꿔서 한 번 더 물어볼게요.' : last) : null }
    if (i >= 0) return { retry, back, text: i - pos - 1 > 0 ? `${i - pos - 1}문제 뒤에 다른 방식으로 다시 물어볼게요.` : '바로 이어서 다른 방식으로 다시 물어볼게요.' }
    return { retry, back, text: upcoming && !closing && chain.again < MAX_PER_FACT ? '조금 뒤에 다른 방식으로 다시 물어볼게요.' : last }
  }, [q, key, ans, past, list, pos, results, catalog, closing, pickNext, base, recheck, upcoming])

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
  const last = pickNext ? atEnd && upcoming === null : atEnd
  return <Ask key={key} q={q} ans={ans} mode={mode} sessionId={sessionId} header={header(pos + 1, list.length)} again={again} nextLabel={last ? doneLabel : '다음 문제'} onGrade={grade} onFix={(r) => onResult(key, r)} onNext={next} onRest={setResting} />
}

// ───────── 문제 하나 ─────────
const CONFIRM_MS = 4000 // 답을 고르고 가만히 두면 ‘헷갈려요’로 채점하기까지
const MORE_MS = 5000 // ‘5초 더’
const MORE_MAX = 3
const EXTRA_MS = 15000 // 3단계에서 시간이 다 됐을 때 더 주는 시간
const ASK_MS = 8000 // 더 생각할지 묻고 기다리는 시간
const SHOW_MAX = 18000 // 해설을 저절로 넘기기까지 가장 긴 시간

/** 화면이 저절로 바뀐 바로 그때 누른 손가락이 엉뚱한 버튼을 누르지 않게 잠깐 막음 */
let slipUntil = 0
const settle = (ms: number) => {
  slipUntil = Math.max(slipUntil, performance.now() + ms)
}

type Hold = 'intro' | 'user' | 'away'
type Stay = 'touch' | 'away' | 'idle'

function Ask({
  q,
  ans,
  mode,
  sessionId,
  header,
  again,
  nextLabel,
  onGrade,
  onFix,
  onNext,
  onRest,
}: {
  q: KhQuestion
  ans: QResult | null
  mode: KhMode
  sessionId: string | null
  header: ReactNode
  again: { retry: boolean; back: boolean; text: string | null }
  nextLabel: string
  onGrade: (r: QResult, after: CM | null) => void
  onFix: (r: QResult) => void
  onNext: () => void
  onRest: (resting: boolean) => void
}) {
  const h = useHistory()
  const { catalog, model, auto: cfg } = h
  const fromMock = isMock(q)
  const ox = isOX(q)
  const hands = cfg.on && mode !== 'real' // 자동 암기 모드로 푸는 중
  const auto = hands && !fromMock && q.level <= 3 // 그중 생각할 시간을 재는 문제
  const slipped = () => hands && performance.now() < slipUntil
  const [sel, setSel] = useState<string | null>(null)
  const [hint, setHint] = useState(false)
  const [recalled, setRecalled] = useState<boolean | null>(null) // 떠올렸는지 (null = 아직 선택지를 열지 않음)
  const [recallOn, setRecallOn] = useRecallFirst()
  const [gain, setGain] = useState<string | null>(null) // 이번 답으로 달라진 것 (단계 통과 · 외운 개념)
  const isStuck = (cm: CM | null | undefined) => (cm?.miss ?? 0) >= 2 && cm!.miss % 2 === 0
  const [stuck, setStuck] = useState(() => !!ans && missedResult(ans) && isStuck(model.byKey.get(q.concept_key))) // 이 개념을 두 번 이어서 모름
  const [hold, setHold] = useState<Hold | null>(() => (!ans && !introSeen() ? 'intro' : null))
  const [stay, setStay] = useState<Stay | null>(null) // 해설에서 저절로 넘어가기를 멈춤
  const [round, setRound] = useState(0) // 생각할 시간: 0 처음, 1부터 ‘15초 더’
  const [grace, setGrace] = useState(false) // 3단계에서 시간이 다 돼 더 생각할지 묻는 중
  const [more, setMore] = useState(0) // ‘5초 더’를 누른 횟수
  const [sheet, setSheet] = useState(false)
  const held = auto && !ans ? hold : null
  const timer = useVisibleMs(!!held || sheet)
  const seen = useOnScreen(() => {
    if (hands && ans) setStay((s) => s ?? 'away')
    else if (auto) setHold((x) => x ?? 'away')
  })
  const rest = !!held || stay === 'idle' || stay === 'away'
  useEffect(() => {
    onRest(rest)
  }, [rest, onRest])

  useEffect(() => {
    // 앞 문제의 해설로 부드럽게 내려가던 중이었어도 새 문제는 맨 위에서 시작
    window.scrollTo(0, 0)
    const r = requestAnimationFrame(() => window.scrollTo(0, 0))
    return () => cancelAnimationFrame(r)
  }, [])

  const recall = recallOf(q, mode)
  const asking = !!recall && recallOn && !ans && recalled == null
  const limit = useMemo(() => limitOf(q, cfg, h.pace), [q, cfg, h.pace])
  const recallMs = Math.min(limit * 0.45, Math.max(3000, readMs(q.stem) + 2500))

  // ───── 채점 ─────
  const done = useRef(!!ans) // 시간이 다 되는 것과 누르는 것이 겹쳐도 한 번만 채점·저장
  const allowed = useRef(0) // 지나간 ‘생각할 시간’ (15초를 더 받았으면 합친 값)
  const picked = useRef(0) // 답을 고르기까지 걸린 시간
  const grade = (chosen: string | null, confidence: Confidence, out?: OutKind) => {
    if (ans || done.current) return
    done.current = true
    const given = allowed.current + (phase === 'think' ? clock.total() : 0)
    const ms = !auto ? timer.get() : out === 'time' ? Math.max(given, timer.get()) : chosen != null ? picked.current || timer.get() : timer.get()
    const r: AnswerResult = h.answer(q, chosen, { hint, confidence, mode, sessionId, ms, limit: auto ? given : null, out })
    const up = r.after && r.before && r.after.verified > r.before.verified ? r.after.verified : 0
    setGain(r.after?.memorized && !r.before?.memorized ? '날짜를 두고 다시 맞혀서 외운 개념이 하나 늘었어요' : up && up < 4 ? `이 개념은 ${up}단계를 통과했어요. 이제 ${up + 1}단계 문제가 나와요` : up === 4 ? '이 개념은 실전 단계까지 통과했어요' : null)
    setStuck(isStuck(r.after))
    settle(out === 'time' ? 700 : 300)
    onGrade({ chosen, correct: r.correct, hint, confidence, cause: r.cause, first: r.first, id: r.id, ...(out ? { out } : {}) }, r.after)
  }
  const pick = (c: string) => {
    if (ans || held || slipped()) return
    if (hands && sel === c) {
      if (timer.get() - picked.current > 150) grade(c, 'sure') // 같은 답을 한 번 더 누르면 확실한 것
      return
    }
    picked.current = Math.max(1, timer.get())
    if (phase === 'think' && q.level <= 2) allowed.current += clock.total()
    if (grace) {
      setGrace(false)
      setRound((n) => n + 1)
    }
    setSel(c)
  }

  // ───── 보여 줄 해설 ─────
  const core = useMemo(() => (ans ? coreOf(q, ans.chosen, catalog) : null), [q, ans, catalog])
  const sure = !!ans && sureResult(ans)
  const part = useMemo(() => (core && stuck ? storyPart(q, catalog, core) : null), [q, stuck, catalog, core])
  const why = useMemo(() => (!ans || !core || sure || part ? null : easyWhy(q, ans.chosen, catalog, core)), [q, ans, sure, part, catalog, core])
  const showMs = useMemo(() => {
    if (!core) return 0
    if (sure) return cfg.ok * 1000 + (gain ? 1500 : 0)
    const text = [...core.main, ...(core.mine ? [core.mine] : []), ...core.near].map((x) => `${x.who}${x.key}`).join('') + (core.line ?? '') + (part ?? why ?? '')
    return Math.max(cfg.miss * 1000, cfg.fit ? Math.min(SHOW_MAX, readMs(text) + 1000) : 0)
    // 채점할 때 한 번만 정함
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [core, part, why, gain, sure])

  // ───── 시계 (화면에 하나) ─────
  const phase = !hands ? null : ans ? 'show' : !auto ? null : grace ? 'ask' : sel && q.level <= 2 ? 'confirm' : 'think'
  const bar = useRef<HTMLSpanElement>(null)
  const clock = useClock({
    id: phase && `${phase}:${phase === 'think' ? `${round}:${cfg.at}` : phase === 'confirm' ? sel : ''}`,
    ms: phase === 'think' ? (round ? EXTRA_MS : limit) : phase === 'ask' ? ASK_MS : phase === 'confirm' ? CONFIRM_MS : showMs,
    run: seen && !held && !sheet && !(phase === 'show' && stay),
    onTick: (spent, total) => {
      if (bar.current) bar.current.style.transform = `scaleX(${total ? Math.max(0, 1 - spent / total) : 0})`
      if (asking && phase === 'think' && spent >= recallMs) {
        settle(500)
        setRecalled(false)
      }
    },
    onLate: () => (ans ? setStay((s) => s ?? 'away') : setHold('away')),
    onEnd: () => {
      if (phase === 'show') {
        settle(500)
        return onNext()
      }
      if (phase === 'confirm') return grade(sel, 'unsure')
      if (phase === 'think') {
        if (sel) return grade(sel, 'unsure') // 3단계: 골라 두고 시간이 다 됨
        if (q.level === 3) {
          allowed.current += clock.total()
          settle(500)
          return setGrace(true)
        }
      }
      if (idleAfterTimeout()) setStay('idle')
      grade(null, 'guess', 'time')
    },
  })

  const resume = () => {
    if (hold === 'intro') markIntro()
    // 멈춘 사이에 문제를 잊었을 수 있으니 다시 읽을 시간은 줌
    else if (phase === 'think') clock.atLeast(Math.min(limit, readMs(`${q.stem}${q.body ?? ''}`) + 4000))
    settle(300)
    setHold(null)
  }
  const go = () => {
    if (slipped()) return
    settle(250)
    onNext()
  }
  const unknown = () => {
    if (!slipped()) grade(null, 'guess', 'unknown')
  }

  // 해설을 만지거나 넘겨 보면 읽는 중 → 저절로 넘어가지 않음
  const running = phase === 'show' && !stay
  useEffect(() => {
    if (!running) return
    const read = () => setStay('touch')
    window.addEventListener('wheel', read, { passive: true })
    window.addEventListener('touchmove', read, { passive: true })
    return () => {
      window.removeEventListener('wheel', read)
      window.removeEventListener('touchmove', read)
    }
  }, [running])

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
  }, [graded])

  // 볼 때마다 선택지 순서가 달라짐 (이번 답을 뺀, 전에 본 횟수까지 넣어 섞음). 답한 뒤나 새로고침한 뒤에도 그대로
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const seed = useMemo(() => `${q.question_key}|${Math.max(0, (model.seen.get(q.question_key) || 0) - (ans ? 1 : 0))}`, [])
  const choices = useMemo(() => {
    const xs = q.choices.map((c, i) => ({ c, note: q.choice_notes[i] ?? '' }))
    return ox ? xs.sort((a, b) => a.c.localeCompare(b.c)) : seededShuffle(xs, seed)
  }, [q, ox, seed])

  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e) => {
    const tag = (e.target as HTMLElement)?.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || sheet) return
    const n = Number(e.key)
    if (held) {
      if (e.key !== 'Enter') return
      resume()
    } else if (ans) {
      if (e.key === ' ' && running) setStay('touch')
      else if (e.key === 'Enter') go()
      else return
    } else if (e.key === 'p' && auto) setHold('user')
    else if (e.key === '0' && (hands || !asking)) unknown()
    else if (asking) {
      if (e.key !== 'Enter') return
      setRecalled(true)
    } else if (n >= 1 && n <= choices.length) pick(choices[n - 1].c)
    else if (e.key === 'Enter' && sel) grade(sel, 'sure')
    else return
    e.preventDefault()
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  const sec = Math.floor(timer.get() / 1000)
  const guide = sel
    ? hands
      ? phase === 'confirm'
        ? '한 번 더 누르면 확실해요, 그냥 두면 헷갈려요'
        : '한 번 더 누르면 확실해요'
      : recalled === false
        ? '선택지를 보고 고른 답이면 헷갈려요, 짐작이면 찍었어요'
        : '얼마나 확신해요? 누르면 채점돼요'
    : grace
      ? '시간이 다 됐어요. 조금 더 생각할까요?'
      : ox
        ? '맞으면 O, 틀리면 X를 고르세요'
        : '답을 고르세요'

  const bottom = held ? (
    <button className="st-btn-main w-full" onClick={resume} autoFocus>
      {held === 'intro' ? '시작하기' : '이어서 하기'}
    </button>
  ) : ans ? (
    <div>
      {hands && <p className="st-sub mb-2 text-center text-[14px]">{running ? '더 읽고 싶으면 화면을 누르세요' : stay === 'idle' ? '두 문제 동안 움직임이 없어서 멈췄어요' : '멈췄어요. 다 읽으면 눌러 주세요'}</p>}
      <div className={cx('grid gap-2', running && 'grid-cols-[1fr_1.9fr]')}>
        {running && (
          <button className="st-btn min-h-[52px]" onClick={() => setStay('touch')}>
            멈추기
          </button>
        )}
        <button className="st-btn-main w-full px-2" onClick={go} autoFocus>
          {stay === 'idle' ? '계속하기' : nextLabel}
        </button>
      </div>
    </div>
  ) : asking ? (
    hands ? (
      <div>
        <p className="st-sub mb-2 text-center text-[14px]">{auto ? '선택지는 곧 저절로 나와요' : '시간 제한은 없어요. 천천히 읽으세요'}</p>
        <div className="grid grid-cols-[1fr_1.6fr] gap-2">
          <button className="st-btn min-h-[52px] px-1" onClick={unknown}>
            모르겠어요
          </button>
          <button
            className="st-btn min-h-[52px] px-1"
            onClick={() => {
              if (slipped()) return
              settle(300)
              setRecalled(true)
            }}
          >
            선택지 보기
          </button>
        </div>
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-2">
        <button className="st-btn min-h-[52px]" onClick={() => setRecalled(false)}>
          안 떠올라요
        </button>
        <button className="st-btn-main" onClick={() => setRecalled(true)}>
          떠올렸어요
        </button>
      </div>
    )
  ) : (
    <div>
      <p className="st-sub mb-2 text-center text-[14px]" aria-live="polite">
        {guide}
      </p>
      {sel ? (
        <div className="grid grid-cols-[1fr_1fr_1.35fr] gap-2">
          <button className="st-btn min-h-[52px] px-1" onClick={() => !slipped() && grade(sel, 'guess')}>
            찍었어요
          </button>
          <button className="st-btn min-h-[52px] px-1" onClick={() => !slipped() && grade(sel, 'unsure')}>
            헷갈려요
          </button>
          <button className="st-btn-main px-1" onClick={() => !slipped() && grade(sel, 'sure')}>
            확실해요
          </button>
        </div>
      ) : grace ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            className="st-btn min-h-[52px] px-1"
            onClick={() => {
              if (slipped()) return
              setRound((n) => n + 1)
              setGrace(false)
            }}
          >
            15초 더 생각하기
          </button>
          <button className="st-btn min-h-[52px] px-1" onClick={() => !slipped() && grade(null, 'guess', 'time')}>
            정답 보기
          </button>
        </div>
      ) : (
        <div className={cx('grid gap-2', auto && 'grid-cols-[1fr_1.6fr]')}>
          {auto && (
            <button
              className="st-btn min-h-[52px] px-1"
              disabled={more >= MORE_MAX}
              onClick={() => {
                setMore((n) => n + 1)
                clock.add(MORE_MS)
              }}
            >
              5초 더
            </button>
          )}
          <button className="st-btn min-h-[52px]" onClick={unknown}>
            모르겠어요
          </button>
        </div>
      )}
    </div>
  )

  return (
    <Focus
      top={
        <>
          {header}
          {(auto || (hands && ans)) && (
            <div className="-mb-1.5 mt-1 flex items-center gap-1">
              <div role="timer" aria-label={phase === 'show' ? '다음 문제로 넘어가기까지 남은 시간' : '생각할 시간'} className={cx('h-[7px] flex-1 overflow-hidden rounded-full', phase === 'show' && stay && 'invisible')} style={{ background: 'var(--st-soft)' }}>
                <span ref={bar} className="block h-full w-full origin-left rounded-full" style={{ background: phase === 'show' ? 'var(--st-learned2)' : phase === 'confirm' ? 'var(--st-ambermark)' : 'var(--st-time)', transition: 'transform .2s linear' }} />
              </div>
              <button className={cx('-mr-2 grid h-10 w-11 shrink-0 place-items-center rounded-xl', (held || ans) && 'invisible')} style={{ color: 'var(--st-sub)' }} aria-label="잠시 멈추기" onClick={() => setHold('user')}>
                <Pause size={20} fill="currentColor" strokeWidth={0} />
              </button>
            </div>
          )}
        </>
      }
      bottom={bottom}
    >
      <SaveLine />
      {held ? (
        <Held why={held} onSettings={() => setSheet(true)} onOff={() => h.setAuto({ on: false })} />
      ) : (
        <div onPointerDown={running ? () => setStay('touch') : undefined}>
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="st-tag">{LEVEL_LABEL[q.level]}</span>
            {again.retry && <span className="st-tag st-tag-blue">다시 확인하는 새 문제</span>}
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
              <OXChoices choices={choices.map((c) => c.c)} answer={q.answer} chosen={ans ? ans.chosen : sel} graded={!!ans} onPick={pick} />
            ) : (
              <Choices choices={choices.map((c) => c.c)} answer={q.answer} chosen={ans ? ans.chosen : sel} graded={!!ans} onPick={pick} />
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
                {!cfg.on && mode !== 'real' && !fromMock && q.level <= 3 && (
                  <button
                    className="st-link text-[14px]"
                    style={{ color: 'var(--st-sub)' }}
                    onClick={() => {
                      setHold(introSeen() ? 'user' : 'intro')
                      h.setAuto({ on: true })
                    }}
                  >
                    자동 암기 모드 켜기
                  </button>
                )}
                {hint && (
                  <p className="w-full rounded-xl px-4 py-3 text-[16px] leading-relaxed" style={{ background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
                    {q.hint}
                  </p>
                )}
              </div>
            )}

            {ans && core && (
              <div ref={feedback}>
                <Feedback
                  q={q}
                  ans={ans}
                  core={core}
                  why={why}
                  part={part}
                  back={again.back}
                  gain={gain}
                  again={again.text}
                  auto={hands}
                  note={choices.find((c) => c.c === ans.chosen)?.note ?? ''}
                  notes={ox || choices.length <= 2 ? [] : choices.map((c, i) => ({ no: LETTER[i], ...c }))}
                  onCause={(c) => {
                    if (ans.id) h.setCause(ans.id, c)
                    onFix({ ...ans, cause: c })
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
      {sheet && <AutoSheet onClose={() => setSheet(false)} />}
    </Focus>
  )
}

/** 멈춘 동안에는 문제를 가림 (시간을 세지 않으면서 계속 고민하지 않게) */
function Held({ why, onSettings, onOff }: { why: Hold; onSettings: () => void; onOff: () => void }) {
  if (why === 'intro')
    return (
      <div className="py-2">
        <h1 className="text-[24px] font-bold leading-snug">자동 암기 모드로 풀어요</h1>
        <p className="st-sub mt-1.5 text-[16px]">손을 거의 쓰지 않아도 문제가 이어져요</p>
        <ul className="mt-5 space-y-4 text-[17px] leading-relaxed">
          {[
            ['모르면 바로 넘어가기', '‘모르겠어요’를 누르거나 기다리면 정답이 나와요. 몇 문제 뒤에 다른 방식으로 다시 물어봐요.'],
            ['고른 답을 한 번 더 누르면 확실해요', '그냥 두면 잠시 뒤 헷갈려요로 채점해요.'],
            ['해설을 더 읽고 싶으면 화면 누르기', '저절로 넘어가지 않고 멈춰요.'],
          ].map(([t, d]) => (
            <li key={t} className="border-l-4 pl-4" style={{ borderColor: 'var(--st-green)' }}>
              <b className="block">{t}</b>
              <span className="st-sub text-[16px]">{d}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-x-6">
          <button className="st-link" onClick={onSettings}>
            시간 바꾸기
          </button>
          <button className="st-link" style={{ color: 'var(--st-sub)' }} onClick={onOff}>
            끄고 직접 넘기기
          </button>
        </div>
      </div>
    )
  return (
    <div className="grid min-h-[44dvh] place-items-center text-center">
      <div>
        <h1 className="text-[24px] font-bold leading-snug">{why === 'away' ? '화면을 벗어나서 멈췄어요' : '잠시 멈췄어요'}</h1>
        <p className="st-sub mt-2 text-[16px] leading-relaxed">문제는 가려 두었어요. 준비되면 남은 시간부터 이어져요.</p>
        <button className="st-link mt-3" onClick={onSettings}>
          자동 암기 모드 설정
        </button>
      </div>
    </div>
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

/** 선택지. 채점한 뒤에는 정답과 내가 고른 답만 남겨서 외울 것이 바로 보이게 (나머지는 자세한 설명에) */
function Choices({ choices, answer, chosen, graded, onPick }: { choices: string[]; answer: string; chosen: string | null; graded: boolean; onPick: (c: string) => void }) {
  return (
    <div role="radiogroup" aria-label="선택지" className="grid gap-2.5">
      {choices.map((c, i) => {
        const isAns = graded && c === answer
        const isMine = chosen === c
        const bad = graded && isMine && !isAns
        if (graded && !isAns && !isMine) return null
        return (
          <button
            key={c}
            role="radio"
            aria-checked={isMine}
            disabled={graded}
            onClick={() => onPick(c)}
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
        )
      })}
    </div>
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
            className={cx('grid place-items-center rounded-2xl border-2', graded ? 'min-h-[76px]' : 'min-h-[116px]')}
            style={{ borderColor: ok || bad || mine ? tone : 'var(--st-line)', background: ok ? 'var(--st-greenbg)' : bad ? 'var(--st-redbg)' : mine ? 'var(--st-bluebg)' : 'var(--st-card)', color: tone }}
          >
            <span className={cx('grid place-items-center', graded ? 'grid-flow-col gap-2.5' : 'gap-1.5')}>
              <svg width={graded ? 30 : 46} height={graded ? 30 : 46} viewBox="0 0 46 46" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" aria-hidden>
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

// ───────── 채점 뒤 ─────────
/** 부여 → 12월 → 영고 : 화살표는 옅게 */
function Chain({ text }: { text: string }) {
  const xs = text.split(' → ')
  return (
    <>
      {xs.map((x, i) => (
        <span key={i}>
          {i > 0 && (
            <span className="mx-1 font-normal opacity-50" aria-hidden>
              →
            </span>
          )}
          {x}
        </span>
      ))}
    </>
  )
}
interface Row extends CoreLine {
  tag?: string
  tone?: 'red' | 'sub'
}
/** 가장 먼저 외울 것: 정답을 크게, 그 아래에 내가 고른 답과 비슷한 것을 같은 모양으로 */
export function CoreCard({ core, rows }: { core: Core; rows?: Row[] }) {
  const main: Row[] = core.main
  const others: Row[] = rows ?? []
  const line = core.line ? /^([\s\S]*?)\{([^}]+)\}([\s\S]*)$/.exec(core.line) : null
  // 이름 칸은 가장 긴 이름에 맞춰서 (줄끼리 세로로 맞아 바로 비교되게)
  const width = Math.min(134, Math.max(...[...main, ...others].map((r) => Math.max(r.who.length * 18, (r.tag?.length ?? 0) * 13)), 0) + 6)
  const row = (r: Row, big: boolean, i: number, below = false) => (
    <div key={`${r.who}${r.key}${i}`} className={cx('grid items-baseline gap-x-2 px-4', big ? 'py-3' : 'py-2.5', !big && (i > 0 || below) && 'border-t')} style={{ gridTemplateColumns: `min(${r.who || r.tag ? width : 0}px, 40%) minmax(0, 1fr)`, borderColor: 'var(--st-line)' }}>
      <dt className={cx('font-bold leading-snug', big ? 'text-[18px]' : 'text-[16px]')} style={{ wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>
        {r.who}
        {r.tag && (
          <span className="block text-[13px] font-semibold" style={{ color: r.tone === 'red' ? 'var(--st-red)' : 'var(--st-sub)' }}>
            {r.tag}
          </span>
        )}
      </dt>
      <dd className={cx('flex leading-snug', big ? 'text-[20px] font-bold' : 'text-[16px]')} style={{ wordBreak: 'keep-all' }}>
        {r.who && (
          <span className="mr-1.5 font-normal opacity-50" aria-hidden>
            →
          </span>
        )}
        <span className="min-w-0" style={{ overflowWrap: 'anywhere' }}>
          <Chain text={r.key} />
        </span>
      </dd>
    </div>
  )
  return (
    <dl className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--st-line)' }}>
      <div style={{ background: 'var(--st-greenbg)', color: 'var(--st-greenink)' }} className={cx(main.length > 1 && 'py-1 [&>div]:py-1.5')}>
        {core.line && (
          <p className="px-4 py-3 text-[18px] font-semibold leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
            {line ? (
              <>
                {line[1]}
                <b className="text-[20px] underline decoration-2 underline-offset-4">{line[2]}</b>
                {line[3]}
              </>
            ) : (
              core.line
            )}
          </p>
        )}
        {main.map((r, i) => row(r, main.length === 1, i))}
      </div>
      {others.map((r, i) => row(r, false, i, true))}
    </dl>
  )
}
/** **굵게** 표시가 든 문장 */
function Bold({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((s, i) =>
        s.startsWith('**') ? (
          <b key={i} className="font-bold">
            {s.slice(2, -2)}
          </b>
        ) : (
          s
        ),
      )}
    </>
  )
}

/** 외울 것 → 쉬운 말로 왜 → 다시 물어볼 때 → 자세한 설명(접힘). 확신하고 맞혔으면 외울 것만 */
function Feedback({ q, ans, core, why, part, back, gain, again, auto, note, notes, onCause }: { q: KhQuestion; ans: QResult; core: Core; why: string | null; part: string | null; back: boolean; gain: string | null; again: string | null; auto: boolean; note: string; notes: { no: string; c: string; note: string }[]; onCause: (c: ErrorCause) => void }) {
  const { catalog: cat, model } = useHistory()
  const missed = missedResult(ans)
  const sure = sureResult(ans)
  const lesson = useMemo(() => lessonFor(q, cat), [q, cat])
  const cm = model.byKey.get(q.concept_key)
  const mix = useMemo(() => (ans.correct || !cat.ix ? null : mixOf(q, ans.chosen, cat)), [q, ans.correct, ans.chosen, cat])
  const other = useMemo(() => (ans.correct || mix ? null : confusedConcept(q, ans.chosen, cat)), [q, ans.correct, ans.chosen, cat, mix])
  // 정답 설명과 같은 말이면 '내 답이 틀린 이유'를 되풀이하지 않음
  const mine = !ans.correct && note && q.form !== 'order' && similar(note, q.explanation) < 0.75 ? note : null
  const rows: Row[] = []
  if (!ans.correct && ans.chosen != null) {
    const label = core.mineLabel ?? '내가 고른 답'
    if (core.mine) rows.push({ ...core.mine, tag: label, tone: 'red' })
    else if (mine && ans.chosen.length <= 16 && !['O', 'X'].includes(ans.chosen) && !q.form) rows.push({ who: ans.chosen, key: note, tag: '내가 고른 답', tone: 'red' })
  }
  if (!sure) for (const x of core.near) rows.push({ ...x, tag: core.nearLabel ?? '비슷한 것', tone: 'sub' })
  const verdict = ans.correct
    ? ans.confidence === 'guess'
      ? '맞았지만 찍은 답이에요'
      : back
        ? '이번엔 떠올렸어요'
        : ans.confidence === 'unsure'
          ? '맞았어요. 헷갈린 만큼 곧 다시 볼게요'
          : ans.hint
            ? '힌트를 보고 맞혔어요'
            : '정답이에요'
    : ans.out === 'time'
      ? '시간이 다 됐어요. 이것만 외우고 가요'
      : ans.out === 'unknown'
        ? '괜찮아요. 이것만 외우고 가요'
        : '다른 답이었어요. 이렇게 외워요'
  const chips = !ans.correct && !ans.out && !isMock(q)
  const cause = chips && (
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
  )
  return (
    <div className="space-y-3.5 border-t pt-4" style={{ borderColor: 'var(--st-line)' }} aria-live="polite">
      <div>
        <p className="text-[19px] font-bold leading-snug" style={{ color: ans.correct ? (missed ? 'var(--st-amber)' : 'var(--st-green)') : ans.out ? 'var(--st-ink)' : 'var(--st-red)' }}>
          {verdict}
          <span className="sr-only">. 정답은 {q.answer}</span>
        </p>
        {gain && (
          <p className="mt-1 text-[15px] font-semibold" style={{ color: 'var(--st-green)' }}>
            {gain}
          </p>
        )}
      </div>
      <CoreCard core={core} rows={rows} />
      {part ? (
        <div className="rounded-xl px-4 py-3.5" style={{ background: 'var(--st-soft)' }}>
          <p className="text-[15px] font-bold" style={{ color: 'var(--st-greenink)' }}>
            두 번 이어서 막혔어요. 이야기로 다시 볼게요
          </p>
          <p className="mt-1 text-[17px] leading-[1.75]" style={{ wordBreak: 'keep-all' }}>
            <Bold text={part} />
          </p>
        </div>
      ) : (
        why && (
          <p className="text-[17px] leading-[1.7]" style={{ wordBreak: 'keep-all' }}>
            <Bold text={why} />
          </p>
        )
      )}
      {again && <p className="st-sub text-[15px] leading-relaxed">{again}</p>}
      {!auto && cause}
      <details className="group border-t" style={{ borderColor: 'var(--st-line)' }}>
        <summary className="flex min-h-[48px] items-center gap-2 text-[16px] font-semibold" style={{ color: 'var(--st-sub)' }}>
          자세한 설명 보기
          <ChevronDown size={18} className="ml-auto transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="space-y-4 pb-2">
          <dl className="space-y-3.5">
            <Why label="정답인 이유">{q.explanation}</Why>
            {mine && <Why label="내가 고른 답이 틀린 이유">{mine}</Why>}
            {mix && (
              <Why label="헷갈린 둘의 차이">
                {diffText(cat, mix) && <span className="mb-2 block">{diffText(cat, mix)}</span>}
                <SideBySide cat={cat} mix={mix} />
              </Why>
            )}
            {other && !mix && (
              <Why label="헷갈린 개념">
                <b>{other.title}</b> {other.summary}
              </Why>
            )}
            {notes.some((x) => x.note) && (
              <Why label="선택지별 해설">
                <ul className="space-y-2">
                  {notes.map((x) => (
                    <li key={x.c} className="flex gap-2">
                      <span className="st-sub font-semibold">{x.no}</span>
                      <span>
                        {x.c}
                        <span className="st-sub block text-[15px]">{x.c === q.answer ? '정답이에요.' : x.note}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Why>
            )}
          </dl>
          {lesson && <Tip text={lesson.tip} />}
          {lesson ? (
            <LessonAgain lesson={lesson} />
          ) : cm ? (
            <div className="rounded-xl p-4 text-[16px] leading-relaxed" style={{ background: 'var(--st-soft)' }}>
              <b className="block">{cm.c.title}</b>
              {cm.c.summary}
            </div>
          ) : null}
          {auto && cause}
          <p className="st-sub text-[13px]">출처: {q.source_ref}</p>
        </div>
      </details>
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
