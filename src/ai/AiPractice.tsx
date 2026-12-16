import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react'
import { Badge, Progress } from '../components/ui'
import { fmtMD, todayKST } from '../lib/date'
import { useAi, aiApi } from './useAi'
import { alternativeFor, ck, dueReviews, MAX_Q_LEVEL, pickQuestion, reviewAfter, seenCounts } from './engine'
import { QuestionView, SaveStatus, useRecorder, useStudyClock } from './parts'
import { LessonReference } from './reference'
import type { AiQuestion, AiReview, AttemptMode } from './types'

type Mode = 'review' | 'weak' | 'concept' | 'mixed'
const TITLE: Record<Mode, string> = { review: '오늘의 복습', weak: '취약 개념 집중 연습', concept: '개념 연습', mixed: '맞춤 연습' }
const PER: Record<Mode, number> = { review: 2, weak: 3, concept: 6, mixed: 2 }

interface Item {
  q: AiQuestion
  mode: AttemptMode
  label?: string
  main: boolean
}

export default function AiPractice() {
  const [sp] = useSearchParams()
  const ai = useAi()
  const mode = (['review', 'weak', 'concept', 'mixed'].includes(sp.get('mode') ?? '') ? sp.get('mode') : 'mixed') as Mode
  const concept = sp.get('concept')
  const withCode = sp.get('code') === '1' // 선택: 직접 작성 문제도 포함
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  return <Runner key={`${mode}-${concept}-${withCode}`} mode={mode} concept={concept} withCode={withCode} />
}

function Runner({ mode, concept, withCode }: { mode: Mode; concept: string | null; withCode: boolean }) {
  const ai = useAi()
  const record = useRecorder()
  const today = todayKST()
  useStudyClock(mode === 'review' ? 'review' : 'practice', concept)
  const seen = useMemo(() => seenCounts(ai.attempts), []) // eslint-disable-line react-hooks/exhaustive-deps

  // 시작할 때 대상 개념을 고정
  const [plan] = useState<{ concepts: string[]; reviews: Map<string, AiReview> }>(() => {
    const reviews = new Map<string, AiReview>()
    let concepts: string[] = []
    if (mode === 'review') {
      for (const r of dueReviews(ai.reviews, today).slice(0, 6)) {
        if (!ai.catalog.byConcept.get(r.concept_key)?.length) continue
        reviews.set(r.concept_key, r)
        concepts.push(r.concept_key)
      }
    } else if (mode === 'weak') {
      concepts = [...ai.progress.values()].filter((p) => p.kind === 'concept' && p.weak).sort((a, b) => a.mastery - b.mastery).map((p) => p.key.slice(8)).slice(0, 4)
    } else if (mode === 'concept' && concept) {
      concepts = [concept]
    } else {
      concepts = [...ai.progress.values()].filter((p) => p.kind === 'concept' && p.attempts > 0).sort((a, b) => a.mastery - b.mastery).map((p) => p.key.slice(8)).slice(0, 4)
    }
    return { concepts: concepts.filter((c) => ai.catalog.byConcept.get(c)?.length), reviews }
  })

  const used = useRef(new Set<string>())
  const levels = useRef(new Map<string, number>())
  const results = useRef(new Map<string, { c: number; t: number }>())
  const [ci, setCi] = useState(0)
  const [count, setCount] = useState(0)
  const [cur, setCur] = useState<Item | null>(() => pick(0, 0))
  const [queue, setQueue] = useState<Item[]>([])
  const [log, setLog] = useState<{ q: AiQuestion; correct: boolean }[]>([])
  const [done, setDone] = useState(() => !cur)
  const [serial, setSerial] = useState(0)

  function levelOf(c: string) {
    return levels.current.get(c) ?? ai.progress.get(ck(c))?.level ?? 1
  }
  function pick(conceptIdx: number, n: number): Item | null {
    for (let k = conceptIdx; k < plan.concepts.length; k++) {
      if (k !== conceptIdx) n = 0
      if (n >= PER[mode]) continue
      const c = plan.concepts[k]
      // 복습 첫 문제는 '복습용' 다른 예시 문제를 우선
      const purposes: AiQuestion['purpose'][] = mode === 'review' && n === 0 ? ['review', 'practice', 'check'] : ['practice', 'review', 'check']
      const opts = { exclude: used.current, purposes, allowCode: withCode && (mode === 'concept' || mode === 'weak'), seen }
      const lv = Math.min(levelOf(c), MAX_Q_LEVEL)
      const reviewFirst = mode === 'review' && n === 0 ? pickQuestion(ai.catalog, c, lv, { ...opts, only: 'review' }) : undefined
      const q = reviewFirst ?? pickQuestion(ai.catalog, c, lv, opts)
      if (q) {
        used.current.add(q.question_key)
        if (k !== ci) setCi(k)
        return { q, mode: mode === 'review' ? 'review' : 'practice', main: true }
      }
    }
    return null
  }

  function finishConcept(c: string) {
    if (mode !== 'review') return
    const r = plan.reviews.get(c)
    const res = results.current.get(c)
    if (!r || !res) return
    const next = reviewAfter(ai.reviews.find((x) => x.item_key === r.item_key) ?? r, res.c === res.t, today)
    ai.setLocalReviews([next])
    ai.enqueue('복습 일정', () => aiApi.upsertReviews([next]))
    // 14일 간격 복습까지 통과한 개념은 '완전히 익힘'
    const cp = ai.progress.get(ck(c))
    if (next.status === 'done' && cp) {
      const row = { ...cp, status: 'mastered' as const, weak: false }
      ai.setLocalProgress([row])
      ai.enqueue('이해도', () => aiApi.upsertProgress([row]))
    }
  }

  function advance() {
    window.scrollTo({ top: 0 })
    setSerial((n) => n + 1)
    if (queue.length) {
      setCur(queue[0])
      setQueue(queue.slice(1))
      return
    }
    const c = plan.concepts[ci]
    const n = count
    let item = n < PER[mode] ? pick(ci, n) : null
    if (!item) {
      finishConcept(c)
      let k = ci + 1
      item = null
      while (k < plan.concepts.length && !item) {
        item = pick(k, 0)
        if (!item) {
          finishConcept(plan.concepts[k])
          k++
        }
      }
      if (item) {
        setCi(k)
        setCount(0)
      }
    }
    if (!item) {
      setCur(null)
      setDone(true)
    } else setCur(item)
  }

  if (!plan.concepts.length) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <Link to="/ai" className="btn-ghost -ml-2">
          <ArrowLeft size={16} />
          AI 공부 홈
        </Link>
        <div className="card p-6 text-center text-sm text-zinc-500">
          {mode === 'review' ? '오늘 복습할 내용이 없어요. 단원을 완료하면 다음날부터 복습이 생겨요.' : mode === 'weak' ? '지금은 취약 개념이 없어요.' : '아직 푼 문제가 없어요. 첫 단원부터 시작해 보세요.'}
        </div>
      </div>
    )
  }

  if (done) {
    const total = log.length
    const correct = log.filter((x) => x.correct).length
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <section className="card p-5">
          <div className="text-sm text-zinc-500">{TITLE[mode]} 결과</div>
          <div className="mt-1 text-3xl font-bold tabular-nums">
            {correct}/{total}
          </div>
        </section>
        <section className="card divide-y divide-zinc-100 dark:divide-zinc-800">
          {plan.concepts.map((c) => {
            const r = results.current.get(c)
            const rv = ai.reviews.find((x) => x.item_key === ck(c))
            return (
              <div key={c} className="flex items-center gap-2 p-3 text-sm">
                <span className="flex-1 font-medium">{ai.catalog.concepts.get(c)?.title ?? c}</span>
                {r && (
                  <span className="tabular-nums text-zinc-500">
                    {r.c}/{r.t}
                  </span>
                )}
                {mode === 'review' && rv && (
                  <Badge tone={rv.status === 'done' ? 'good' : rv.last_result ? 'info' : 'bad'}>{rv.status === 'done' ? '복습 완료' : `다음 ${fmtMD(rv.due_on)}`}</Badge>
                )}
              </div>
            )
          })}
        </section>
        {log.some((x) => !x.correct) && (
          <section className="card p-4">
            <h3 className="mb-2 text-sm font-semibold">틀린 문제</h3>
            <ul className="space-y-2 text-sm">
              {log
                .filter((x) => !x.correct)
                .map((x, i) => (
                  <li key={i} className="flex gap-2">
                    <XCircle size={15} className="mt-0.5 shrink-0 text-red-500" />
                    <span>
                      {x.q.prompt.split('\n')[0]} <span className="text-zinc-500">— {x.q.explanation}</span>
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        )}
        <SaveStatus />
        <div className="grid grid-cols-2 gap-2">
          <Link to="/ai" className="btn-outline py-3">
            AI 공부 홈
          </Link>
          <Link to="/ai/practice?mode=mixed" reloadDocument className="btn-primary py-3">
            맞춤 연습 더 하기
          </Link>
        </div>
        {(mode === 'concept' || mode === 'weak') && !withCode && (
          <Link to={`/ai/practice?mode=${mode}${concept ? `&concept=${concept}` : ''}&code=1`} reloadDocument className="btn-ghost w-full text-xs">
            선택: 직접 작성 문제도 포함해서 다시 연습하기
          </Link>
        )}
      </div>
    )
  }

  const c = cur!.q.concept_key
  const mainTotal = plan.concepts.length * PER[mode]
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2">
        <Link to="/ai" className="btn-ghost p-1.5" aria-label="AI 공부 홈">
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{TITLE[mode]}</div>
          <div className="text-[11px] text-zinc-500">
            개념 {ci + 1}/{plan.concepts.length} · {ai.catalog.concepts.get(c)?.title}
          </div>
        </div>
        <span className="flex items-center gap-1 text-xs text-zinc-500">
          <CheckCircle2 size={13} />
          {log.filter((x) => x.correct).length}/{log.length}
        </span>
      </div>
      <Progress value={Math.min(1, log.filter((x) => x).length / Math.max(1, mainTotal))} />
      {ai.catalog.lessonMap.get(cur!.q.lesson_key) && <LessonReference key={cur!.q.lesson_key} lesson={ai.catalog.lessonMap.get(cur!.q.lesson_key)!} />}
      <div className="card p-4">
        <QuestionView
          example={ai.catalog.lessonMap.get(cur!.q.lesson_key)?.example_code}
          key={`${serial}-${cur!.q.question_key}`}
          q={cur!.q}
          label={cur!.label}
          conceptTitle={ai.catalog.concepts.get(c)?.title}
          onResult={(r) => {
            const next = record(cur!.q, r, cur!.mode)
            levels.current.set(c, next.level)
            if (cur!.main) {
              const prev = results.current.get(c) ?? { c: 0, t: 0 }
              results.current.set(c, { c: prev.c + (r.correct ? 1 : 0), t: prev.t + 1 })
              setCount((n) => n + 1)
              setLog((l) => [...l, { q: cur!.q, correct: r.correct }])
              if (!r.correct) {
                const alt = alternativeFor(ai.catalog, cur!.q, used.current, seen)
                if (alt) {
                  used.current.add(alt.question_key)
                  setQueue((qq) => [...qq, { q: alt, mode: 'retry', label: '다른 예시로 다시', main: false }])
                }
              }
            }
          }}
          onNext={advance}
        />
      </div>
      <SaveStatus />
    </div>
  )
}
