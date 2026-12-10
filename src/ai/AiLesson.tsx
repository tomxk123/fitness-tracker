import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CalendarClock, CheckCircle2, ExternalLink, PartyPopper } from 'lucide-react'
import { Badge, Progress, cx } from '../components/ui'
import { addDays, fmtMD, todayKST } from '../lib/date'
import { useAi, aiApi } from './useAi'
import { alternativeFor, ck, emptyProgress, lk, reviewForLesson, seenCounts } from './engine'
import { CodeBlock, OutputBox, Prose, QuestionView, SaveStatus, TryRun, fmtMin, useRecorder, useStudyClock } from './parts'
import type { AiQuestion, AttemptMode } from './types'

const SECTIONS = ['개념 설명', '실생활 비유', '코드 예제', '한 줄씩 설명', '확인 문제', '코드 실습', '핵심 요약', '다음날 복습']

export default function AiLesson() {
  const { key } = useParams()
  const ai = useAi()
  const lesson = key ? ai.catalog.lessonMap.get(key) : undefined
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!lesson)
    return (
      <div className="p-8 text-center text-sm text-zinc-500">
        단원을 찾을 수 없어요. <Link to="/ai" className="underline">AI 공부 홈</Link>
      </div>
    )
  return <Runner key={lesson.lesson_key} lessonKey={lesson.lesson_key} />
}

function Runner({ lessonKey }: { lessonKey: string }) {
  const ai = useAi()
  const nav = useNavigate()
  const lesson = ai.catalog.lessonMap.get(lessonKey)!
  const lp = ai.progress.get(lk(lessonKey))
  const completed = lp?.status === 'completed'
  const [stage, setStage] = useState(() => (completed ? 0 : Math.min(lp?.lesson_stage ?? 0, 7)))
  const [maxSeen, setMaxSeen] = useState(() => (completed ? 7 : Math.min(lp?.lesson_stage ?? 0, 7)))
  const [finished, setFinished] = useState(false)
  const sec = useStudyClock('lesson', lessonKey)
  const qs = ai.catalog.byLesson.get(lessonKey) ?? []
  const checks = qs.filter((q) => q.purpose === 'check' && q.kind !== 'code').sort((a, b) => a.level - b.level)
  const codes = qs.filter((q) => q.kind === 'code')
  const reviews = qs.filter((q) => q.purpose === 'review')
  const sameStep = ai.catalog.lessons.filter((l) => l.step === lesson.step)
  const nextL = ai.catalog.lessons[ai.catalog.lessons.findIndex((l) => l.lesson_key === lessonKey) + 1]

  const go = (n: number) => {
    const s = Math.max(0, Math.min(7, n))
    setStage(s)
    setMaxSeen((m) => Math.max(m, s))
    window.scrollTo({ top: 0 })
    if (!completed && s > (lp?.lesson_stage ?? 0)) {
      const row = { ...(lp ?? emptyProgress(lk(lessonKey), 'lesson', lesson.step)), status: 'learning' as const, lesson_stage: s, last_studied_at: new Date().toISOString() }
      ai.setLocalProgress([row])
      ai.enqueue('단원 진행 위치', () => aiApi.upsertProgress([row]))
    }
  }

  const complete = () => {
    const today = todayKST()
    const nowIso = new Date().toISOString()
    const lessonRow = { ...(lp ?? emptyProgress(lk(lessonKey), 'lesson', lesson.step)), status: 'completed' as const, lesson_stage: 7, completed_at: lp?.completed_at ?? nowIso, last_studied_at: nowIso }
    const cp = ai.progress.get(ck(lesson.concept_key)) ?? emptyProgress(ck(lesson.concept_key), 'concept', lesson.step)
    const conceptRow = { ...cp, status: cp.status === 'new' ? ('learning' as const) : cp.status, last_studied_at: nowIso }
    const rv = reviewForLesson(ai.reviews.find((r) => r.item_key === ck(lesson.concept_key)), lesson.concept_key, lessonKey, today)
    ai.setLocalProgress([lessonRow, conceptRow])
    ai.enqueue('단원 완료', () => aiApi.upsertProgress([lessonRow, conceptRow]))
    if (rv) {
      ai.setLocalReviews([rv])
      ai.enqueue('복습 일정', () => aiApi.upsertReviews([rv]))
    }
    setFinished(true)
    window.scrollTo({ top: 0 })
  }

  if (finished) {
    const rv = ai.reviews.find((r) => r.item_key === ck(lesson.concept_key))
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <section className="card p-6 text-center">
          <PartyPopper className="mx-auto text-amber-500" size={36} />
          <h1 className="mt-2 text-xl font-bold">{lesson.title} 완료!</h1>
          <p className="mt-1 text-sm text-zinc-500">이번 학습 {fmtMin(sec)} · 복습 {rv?.status === 'pending' ? `${fmtMD(rv.due_on)}에 예정` : '예정 없음'}</p>
          <SaveStatus />
        </section>
        <div className="grid gap-2 sm:grid-cols-2">
          {nextL ? (
            <button className="btn-primary py-3" onClick={() => nav(`/ai/lesson/${nextL.lesson_key}`)}>
              다음 단원: {nextL.title} <ArrowRight size={16} />
            </button>
          ) : (
            <Link to={`/ai/step/${lesson.step}`} className="btn-primary py-3">
              STEP {lesson.step} 보기
            </Link>
          )}
          <Link to="/ai" className="btn-outline py-3">
            AI 공부 홈
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="sticky top-[49px] z-20 -mx-4 mb-4 border-b border-zinc-200 bg-zinc-50/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex items-center gap-2">
          <Link to={`/ai/step/${lesson.step}`} className="btn-ghost p-1.5" aria-label="단계로 돌아가기">
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{lesson.title}</div>
            <div className="text-[11px] text-zinc-500">
              STEP {lesson.step} · {sameStep.findIndex((l) => l.lesson_key === lessonKey) + 1}/{sameStep.length}단원 · {stage + 1}/8 {SECTIONS[stage]} · {fmtMin(sec)}
            </div>
          </div>
          {completed && <Badge tone="good">완료한 단원</Badge>}
        </div>
        <div className="mt-2 grid grid-cols-8 gap-1">
          {SECTIONS.map((s, i) => (
            <button
              key={s}
              disabled={i > maxSeen}
              onClick={() => go(i)}
              title={s}
              aria-label={`${i + 1}. ${s}`}
              className={cx('h-1.5 rounded-full', i === stage ? 'bg-blue-600' : i <= maxSeen ? 'bg-blue-300 dark:bg-blue-800' : 'bg-zinc-200 dark:bg-zinc-800')}
            />
          ))}
        </div>
      </div>

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-sm text-white">{stage + 1}</span>
        {SECTIONS[stage]}
      </h2>

      {stage === 0 && (
        <div className="space-y-4">
          <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
            <b>이 단원의 목표</b> · {lesson.goal}
          </div>
          <Prose text={lesson.explanation} />
          {lesson.ref_docs.length > 0 && (
            <div className="text-xs text-zinc-500">
              참고한 공식 문서:{' '}
              {lesson.ref_docs.map((r, i) => (
                <a key={i} href={r.url} target="_blank" rel="noreferrer" className="mr-2 inline-flex items-center gap-0.5 underline">
                  {r.title}
                  <ExternalLink size={11} />
                  {r.checked_on && <span className="no-underline">({r.checked_on} 확인)</span>}
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {stage === 1 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-[15px] leading-relaxed dark:border-amber-900 dark:bg-amber-950/30">
          <BookOpen className="mb-2 text-amber-600" size={20} />
          {lesson.analogy}
        </div>
      )}

      {stage === 2 && (
        <div className="space-y-3">
          <CodeBlock code={lesson.example_code} />
          {lesson.example_output && <OutputBox text={lesson.example_output} title="실행하면 이렇게 나와요" />}
          <TryRun code={lesson.example_code} />
        </div>
      )}

      {stage === 3 && <LineByLine key={lessonKey} notes={lesson.line_notes} />}

      {stage === 4 && <CheckRunner key={`${lessonKey}-check`} checks={checks} onDone={() => go(5)} />}

      {stage === 5 &&
        (codes.length ? (
          <CodePractice key={`${lessonKey}-code`} codes={codes} onDone={() => go(6)} />
        ) : (
          <p className="text-sm text-zinc-500">이 단원에는 코드 실습 문제가 없어요.</p>
        ))}

      {stage === 6 && (
        <ul className="space-y-2">
          {lesson.summary.map((s, i) => (
            <li key={i} className="flex gap-2 rounded-xl border border-zinc-200 bg-white p-3 text-[15px] dark:border-zinc-800 dark:bg-zinc-900">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}

      {stage === 7 && (
        <div className="space-y-3">
          <div className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <CalendarClock className="shrink-0 text-blue-600" />
            <div className="text-sm">
              <p className="font-semibold">내일({fmtMD(addDays(todayKST(), 1))}) 복습 문제가 나와요</p>
              <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                오늘 배운 내용을 다른 예시 문제 {reviews.length}개 중심으로 다시 확인해요. 맞히면 3일 → 7일 → 14일 뒤로 간격이 늘어나고, 틀리면 다음날 다시 나와요.
              </p>
            </div>
          </div>
          <button className="btn-primary w-full py-3" onClick={complete}>
            <CheckCircle2 size={17} /> {completed ? '다시 완료하기' : '단원 완료'}
          </button>
        </div>
      )}

      {stage !== 4 && stage !== 5 && stage !== 7 && (
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button className="btn-outline py-3" disabled={stage === 0} onClick={() => go(stage - 1)}>
            <ArrowLeft size={16} /> 이전
          </button>
          <button className="btn-primary py-3" onClick={() => go(stage + 1)}>
            {SECTIONS[stage + 1]} <ArrowRight size={16} />
          </button>
        </div>
      )}
      {(stage === 4 || stage === 5 || stage === 7) && (
        <div className="mt-6">
          <button className="btn-ghost text-sm" onClick={() => go(stage - 1)}>
            <ArrowLeft size={15} /> 이전 단계
          </button>
        </div>
      )}
      <div className="mt-3">
        <SaveStatus />
      </div>
    </div>
  )
}

function LineByLine({ notes }: { notes: { code: string; note: string }[] }) {
  const [n, setN] = useState(1)
  return (
    <div className="space-y-2">
      {notes.slice(0, n).map((x, i) => (
        <div key={i} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <pre className="overflow-x-auto rounded-lg bg-zinc-950 px-3 py-2 font-mono text-[13px] text-zinc-100">{x.code}</pre>
          <p className="mt-2 text-[14px] leading-relaxed">{x.note}</p>
        </div>
      ))}
      {n < notes.length ? (
        <div className="flex gap-2">
          <button className="btn-outline flex-1" onClick={() => setN(n + 1)}>
            다음 줄 설명 ({n}/{notes.length})
          </button>
          <button className="btn-ghost text-xs" onClick={() => setN(notes.length)}>
            모두 펼치기
          </button>
        </div>
      ) : (
        <p className="text-center text-xs text-zinc-500">모든 줄을 확인했어요.</p>
      )}
    </div>
  )
}

interface Item {
  q: AiQuestion
  mode: AttemptMode
  label?: string
}

function CheckRunner({ checks, onDone }: { checks: AiQuestion[]; onDone: () => void }) {
  const ai = useAi()
  const record = useRecorder()
  const [items, setItems] = useState<Item[]>(() => checks.map((q) => ({ q, mode: 'lesson' as const })))
  const [i, setI] = useState(0)
  const [score, setScore] = useState({ c: 0, t: 0 })
  const seen = useMemo(() => seenCounts(ai.attempts), [ai.attempts])
  if (!checks.length) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-zinc-500">이 단원에는 확인 문제가 없어요.</p>
        <button className="btn-primary w-full py-3" onClick={onDone}>
          다음 <ArrowRight size={16} />
        </button>
      </div>
    )
  }
  if (i >= items.length) {
    return (
      <div className="space-y-3 text-center">
        <p className="text-lg font-semibold">
          확인 문제 {score.c}/{score.t} 정답
        </p>
        <p className="text-sm text-zinc-500">{score.c === score.t ? '모두 맞혔어요. 이제 직접 코드를 써 봐요.' : '틀린 개념은 다른 예시로 한 번 더 풀었고, 내일 복습에도 나와요.'}</p>
        <button className="btn-primary w-full py-3" onClick={onDone}>
          코드 실습으로 <ArrowRight size={16} />
        </button>
      </div>
    )
  }
  const it = items[i]
  const mainCount = items.filter((x) => x.mode === 'lesson').length
  const mainIdx = items.slice(0, i + 1).filter((x) => x.mode === 'lesson').length
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <span>
          문제 {mainIdx}/{mainCount}
        </span>
        <Progress value={(mainIdx - (it.mode === 'lesson' ? 1 : 0)) / mainCount} className="flex-1" />
      </div>
      <QuestionView
        key={`${i}-${it.q.question_key}`}
        q={it.q}
        label={it.label}
        onResult={(r) => {
          record(it.q, r, it.mode)
          if (it.mode === 'lesson') setScore((s) => ({ c: s.c + (r.correct ? 1 : 0), t: s.t + 1 }))
          if (!r.correct && it.mode === 'lesson') {
            const used = new Set(items.map((x) => x.q.question_key))
            const alt = alternativeFor(ai.catalog, it.q, used, seen)
            if (alt) setItems((xs) => [...xs.slice(0, i + 1), { q: alt, mode: 'retry', label: '다른 예시로 다시' }, ...xs.slice(i + 1)])
          }
        }}
        onNext={() => {
          setI(i + 1)
          window.scrollTo({ top: 0 })
        }}
      />
    </div>
  )
}

function CodePractice({ codes, onDone }: { codes: AiQuestion[]; onDone: () => void }) {
  const record = useRecorder()
  const [i, setI] = useState(0)
  const [answered, setAnswered] = useState(-1)
  if (i >= codes.length)
    return (
      <button className="btn-primary w-full py-3" onClick={onDone}>
        핵심 요약으로 <ArrowRight size={16} />
      </button>
    )
  const q = codes[i]
  return (
    <div className="space-y-3">
      <QuestionView key={q.question_key} q={q} onResult={(r) => {
          record(q, r, 'lesson')
          setAnswered(i)
        }} onNext={() => (i + 1 < codes.length ? setI(i + 1) : onDone())} nextLabel={i + 1 < codes.length ? '다음 실습' : '핵심 요약으로'} />
      {answered !== i && (
        <button className="btn-ghost w-full text-xs" onClick={onDone}>
          나중에 할게요 (기록하지 않고 넘어가기)
        </button>
      )}
    </div>
  )
}
