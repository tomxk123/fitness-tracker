import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CalendarClock, CheckCircle2, ExternalLink, PartyPopper, PenLine, Terminal } from 'lucide-react'
import { Badge, Progress, cx } from '../components/ui'
import { addDays, fmtMD, todayKST } from '../lib/date'
import { useAi, aiApi } from './useAi'
import { alternativeFor, ck, emptyProgress, lk, reviewForLesson, seenCounts } from './engine'
import { CodeBlock, OutputBox, QuestionView, SaveStatus, TryRun, useRecorder, useStudyClock } from './parts'
import { Checklist, CommandLine, ExplainView, parseExplanation, TermCards } from './explain'
import { LessonReference, Sandbox } from './reference'
import { detectLang, shellCommands } from './lang'
import { CODE_WRITING_LABEL, isOptionalLesson, stepInfo } from './curriculum'
import type { AiLesson, AiQuestion, AttemptMode } from './types'

// 진행 위치(lesson_stage 0~7)는 예전과 같은 8단계 — 이름과 내용만 쉬운 방식으로
const SECTIONS = ['개념 설명', '비유로 이해하기', '예제 보기', '한 줄씩 이해하기', '확인 문제', '실습', '핵심 정리', '다음날 복습']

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
  useStudyClock('lesson', lessonKey)
  const qs = ai.catalog.byLesson.get(lessonKey) ?? []
  const checks = qs.filter((q) => q.purpose === 'check' && q.kind !== 'code').sort((a, b) => a.level - b.level)
  const codes = qs.filter((q) => q.kind === 'code') // 선택: 직접 작성
  const lang = detectLang(lesson.example_code)
  const parsed = useMemo(() => parseExplanation(lesson.explanation), [lesson.explanation])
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
          <p className="mt-1 text-sm text-zinc-500">복습 {rv?.status === 'pending' ? `${fmtMD(rv.due_on)}에 예정` : '예정 없음'}</p>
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
              STEP {lesson.step} · {sameStep.findIndex((l) => l.lesson_key === lessonKey) + 1}/{sameStep.length}단원 · {stage + 1}/8 {SECTIONS[stage]}
            </div>
          </div>
          {isOptionalLesson(lesson) && <Badge>선택</Badge>}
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
          <ExplainView text={lesson.explanation} />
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

      {stage === 2 && <ExampleView lesson={lesson} />}

      {stage === 3 && <LineByLine key={lessonKey} notes={lesson.line_notes} shell={lang === 'shell'} />}

      {stage === 4 && (
        <div className="space-y-3">
          <LessonReference lesson={lesson} />
          <CheckRunner key={`${lessonKey}-check`} checks={checks} onDone={() => go(5)} />
        </div>
      )}

      {stage === 5 && <PracticeStage key={`${lessonKey}-practice`} lesson={lesson} checklist={parsed.checklist} codes={codes} onDone={() => go(6)} />}

      {stage === 6 && (
        <div className="space-y-4">
          {parsed.terms.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">용어 다시 보기 — 뜻을 떠올린 뒤 눌러 보세요</h3>
              <TermCards terms={parsed.terms} quiz />
            </div>
          )}
        <ul className="space-y-2">
          {lesson.summary.map((s, i) => (
            <li key={i} className="flex gap-2 rounded-xl border border-zinc-200 bg-white p-3 text-[15px] dark:border-zinc-800 dark:bg-zinc-900">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
              <span>{s}</span>
            </li>
          ))}
        </ul>
        </div>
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

function LineByLine({ notes, shell }: { notes: { code: string; note: string }[]; shell: boolean }) {
  const [n, setN] = useState(1)
  return (
    <div className="space-y-2">
      {notes.slice(0, n).map((x, i) =>
        shell && !x.code.includes('\n') ? (
          <CommandLine key={i} cmd={x.code.replace(/^\$\s+/, '')} note={x.note} />
        ) : (
          <div key={i} className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
            <CodeBlock code={x.code} />
            <p className="mt-2 text-[14px] leading-relaxed">{x.note}</p>
          </div>
        ),
      )}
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

/** 예제 보기: 파이썬은 실행·고쳐 보기, 터미널 명령어는 복사해서 내 컴퓨터에서 */
function ExampleView({ lesson }: { lesson: AiLesson }) {
  const lang = detectLang(lesson.example_code)
  if (lang === 'shell') {
    const notes = new Map(lesson.line_notes.map((x) => [x.code.replace(/^\$\s+/, '').trim(), x.note]))
    return (
      <div className="space-y-3">
        <p className="flex items-start gap-1.5 rounded-lg bg-zinc-100 px-3 py-2 text-[13px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          <Terminal size={15} className="mt-0.5 shrink-0" />이 명령어들은 내 컴퓨터의 터미널에서 실행해요. 사이트 안에서는 실행되지 않아요. 복사 버튼을 눌러 붙여 넣으세요.
        </p>
        {shellCommands(lesson.example_code).map((c, i) => (
          <CommandLine key={i} cmd={c} note={notes.get(c)} />
        ))}
        {lesson.example_output && <OutputBox text={lesson.example_output} title="터미널에 이렇게 나와요 (예시)" />}
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <CodeBlock code={lesson.example_code} />
      {lesson.example_output && <OutputBox text={lesson.example_output} title={lang === 'python' ? '실행하면 이렇게 나와요' : '결과 예시'} />}
      {lang === 'python' && (
        <>
          <TryRun code={lesson.example_code} />
          <Sandbox code={lesson.example_code} title="예제를 조금 바꿔서 실행해 보기 (선택)" hint="값이나 문장을 하나만 바꿔 보고, 결과가 어떻게 달라질지 먼저 예측한 다음 실행해 보세요." />
        </>
      )}
    </div>
  )
}

/** 실습: 체크리스트(도구 실습) · 고쳐서 실행해 보기(파이썬) · 직접 작성은 선택 */
function PracticeStage({ lesson, checklist, codes, onDone }: { lesson: AiLesson; checklist: string[]; codes: AiQuestion[]; onDone: () => void }) {
  const lang = detectLang(lesson.example_code)
  const tool = lang !== 'python' || stepInfo(lesson.step).practice === 'tools'
  const items = useMemo(() => {
    if (checklist.length) return checklist
    if (lang === 'shell') return [...shellCommands(lesson.example_code).map((c) => `\`${c}\` 실행하고 결과 확인`), '결과가 예시와 다르면 무엇이 다른지 적어 보기 (모르면 에이전트나 ChatGPT에 물어보기)']
    return []
  }, [checklist, lang, lesson.example_code])
  const [allDone, setAllDone] = useState(false)
  const [openCode, setOpenCode] = useState(false)
  return (
    <div className="space-y-4">
      <LessonReference lesson={lesson} defaultOpen />
      {items.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
            <Terminal size={15} /> {tool ? '도구 실습 체크리스트' : '실습 체크리스트'}
          </h3>
          <p className="mb-2 text-xs text-zinc-500">예제와 참고 자료를 보면서 해도 돼요. 내 컴퓨터에서 해 보고 하나씩 체크하세요. (체크는 이 기기에 저장돼요)</p>
          <Checklist items={items} storageKey={`ai-checklist:${lesson.lesson_key}`} onAllDone={setAllDone} />
        </section>
      )}
      {lang === 'python' && (
        <Sandbox code={lesson.example_code} title="예제 고쳐서 실행해 보기" hint="빈 화면에서 새로 쓰지 않아도 돼요. 예제를 조금씩 고쳐 보며 결과가 어떻게 바뀌는지 확인하는 게 목표예요." />
      )}
      {codes.length > 0 && (
        <section className="rounded-xl border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
          <button className="flex w-full items-center gap-2 text-left text-sm font-semibold" onClick={() => setOpenCode((v) => !v)}>
            <PenLine size={15} /> {CODE_WRITING_LABEL} 문제 {codes.length}개
            <span className="ml-auto text-xs font-normal text-zinc-500">{openCode ? '접기' : '도전해 보기'}</span>
          </button>
          {openCode ? (
            <div className="mt-3">
              <CodePractice codes={codes} example={lesson.example_code} onDone={() => setOpenCode(false)} />
            </div>
          ) : (
            <p className="mt-1 text-xs text-zinc-500">안 해도 단원을 마칠 수 있어요. 시작 코드와 예제를 불러와서 고치는 방식으로 풀 수 있어요.</p>
          )}
        </section>
      )}
      {!items.length && lang !== 'python' && !codes.length && <p className="text-sm text-zinc-500">이 단원은 따로 할 실습이 없어요.</p>}
      <button className="btn-primary w-full py-3" onClick={onDone}>
        {items.length && !allDone ? '나중에 마저 할게요 · 핵심 정리로' : '핵심 정리로'} <ArrowRight size={16} />
      </button>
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
        <p className="text-sm text-zinc-500">{score.c === score.t ? '모두 맞혔어요. 이제 직접 해 봐요.' : '틀린 개념은 다른 예시로 한 번 더 풀었고, 내일 복습에도 나와요.'}</p>
        <button className="btn-primary w-full py-3" onClick={onDone}>
          실습으로 <ArrowRight size={16} />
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

function CodePractice({ codes, example, onDone }: { codes: AiQuestion[]; example: string; onDone: () => void }) {
  const record = useRecorder()
  const [i, setI] = useState(0)
  if (i >= codes.length)
    return (
      <button className="btn-outline w-full" onClick={onDone}>
        직접 작성 문제 접기
      </button>
    )
  const q = codes[i]
  return (
    <div className="space-y-3">
      <QuestionView
        key={q.question_key}
        q={q}
        example={example}
        onResult={(r) => record(q, r, 'lesson')}
        onNext={() => setI(i + 1)}
        nextLabel={i + 1 < codes.length ? '다음 문제' : '끝'}
      />
      <button className="btn-ghost w-full text-xs" onClick={() => setI(i + 1)}>
        건너뛰기 (기록하지 않아요)
      </button>
    </div>
  )
}
