import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, BookOpenCheck, BrainCircuit, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Check, Copy, Flame, Hammer, Lock, Play, Repeat, Target } from 'lucide-react'
import { Badge, Card, Empty, PageTitle, Progress, Stat, cx } from '../components/ui'
import { addMonths, fmtMD, monthGrid, monthStart, todayKST } from '../lib/date'
import SETUP_SQL from '../../supabase/ai_setup_all.sql?raw'
import { useAi } from './useAi'
import { CODE_WRITING_LABEL, LEVELS, PROJECTS, TRACKS } from './curriculum'
import { dueReviews } from './engine'
import { currentStep, levelAccuracy, nextLesson, projectRate, requiredProgress, secondsByDate, stepProgress, streakDays } from './stats'
import { buildLessonPrompt, buildWeakPrompt, READ_PROMPT } from './gptPrompt'
import { SaveStatus } from './parts'
import { aiDates } from '../subjects/studyDays'

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')
  return (
    <button
      className={cx('btn-outline', className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setState('ok')
        } catch {
          setState('fail')
        }
        setTimeout(() => setState('idle'), 2000)
      }}
    >
      {state === 'ok' ? <CheckCircle2 size={15} /> : <Copy size={15} />} {state === 'ok' ? '복사됨 — ChatGPT에 붙여넣기' : state === 'fail' ? '복사 실패 — 아래에서 직접 복사' : label}
    </button>
  )
}

export default function AiHome() {
  const ai = useAi()
  const today = todayKST()
  const steps = useMemo(() => stepProgress(ai.catalog, ai.progress), [ai.catalog, ai.progress])
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!ai.ready) return <AiSetup />

  const next = nextLesson(ai.catalog, ai.progress)
  const cur = currentStep(ai.catalog, ai.progress)
  const due = dueReviews(ai.reviews, today)
  const upcoming = ai.reviews.filter((r) => r.status === 'pending' && r.due_on > today).sort((a, b) => a.due_on.localeCompare(b.due_on))
  const byDate = secondsByDate(ai.logs)
  const aiDays = aiDates(ai.logs, ai.attempts)
  const studiedDays = [...aiDays].filter((d) => d <= today).length
  const streak = streakDays(ai.logs, ai.attempts)
  const req = requiredProgress(ai.catalog, ai.progress)
  // 로드맵: 단계 순서대로, 트랙이 바뀌는 곳마다 묶음 제목 (선택 1 · 필수 2~5 · 선택 6 · 에이전트 7~12)
  const groups = steps.reduce<{ track: (typeof steps)[number]['track']; items: typeof steps }[]>((g, s) => {
    const t = s.optional ? 'optional' : s.track
    if (g.length && g[g.length - 1].track === t) g[g.length - 1].items.push(s)
    else g.push({ track: t, items: [s] })
    return g
  }, [])
  const concepts = [...ai.progress.values()].filter((p) => p.kind === 'concept' && p.attempts > 0).sort((a, b) => a.mastery - b.mastery)
  const weak = concepts.filter((p) => p.weak)
  const acc = levelAccuracy(ai.attempts, ai.projects)
  const todayAttempts = ai.attempts.filter((a) => a.study_date === today)
  const cTitle = (key: string) => ai.catalog.concepts.get(key)?.title ?? key

  return (
    <div className="space-y-4">
      <PageTitle title="AI 개발 공부" sub="외우기보다 이해하기 — AI와 개발 도구를 실제 프로젝트에 활용하는 힘 기르기" />
      <SaveStatus />
      {ai.error && <p className="text-sm text-red-600">불러오기 오류: {ai.error}</p>}

      {/* 오늘의 추천 학습 */}
      <section className="card overflow-hidden">
        <div className="bg-zinc-900 p-5 text-white dark:bg-zinc-800">
          <div className="flex items-center gap-2 text-sm opacity-80">
            <Target size={15} /> 오늘의 추천 학습
          </div>
          <div className="mt-1 text-sm opacity-80">
            {aiDays.has(today) ? '오늘 공부 ✓' : '오늘은 아직이에요'} · 문제 {todayAttempts.length}개 ({todayAttempts.filter((a) => a.correct).length} 정답)
          </div>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {due.length > 0 && (
            <RecRow to="/ai/practice?mode=review" icon={<Repeat size={18} className="text-blue-600" />} title={`복습 ${due.length}개 먼저`} sub={due.map((r) => cTitle(r.concept_key)).join(', ')} cta="복습 시작" />
          )}
          {next ? (
            <RecRow
              to={`/ai/lesson/${next.lesson.lesson_key}`}
              icon={<Play size={18} className="text-emerald-600" />}
              title={`${next.resume ? '이어서: ' : ''}STEP ${next.lesson.step} · ${next.lesson.title}`}
              sub={`${next.lesson.goal} · 약 ${next.lesson.est_minutes}분`}
              cta={next.resume ? '이어서' : '시작'}
            />
          ) : (
            <div className="p-4 text-sm text-zinc-600 dark:text-zinc-400">
              준비된 단원을 모두 마쳤어요. STEP {cur}의 다음 단원을 ChatGPT로 만들어 추가하세요 (아래 'ChatGPT 연동').
            </div>
          )}
          {weak.length > 0 && <RecRow to="/ai/practice?mode=weak" icon={<AlertTriangle size={18} className="text-amber-600" />} title={`취약 개념 ${weak.length}개 다시 연습`} sub={weak.map((p) => cTitle(p.key.slice(8))).join(', ')} cta="연습" />}
          {concepts.length > 0 && due.length === 0 && <RecRow to="/ai/practice?mode=mixed" icon={<BrainCircuit size={18} className="text-violet-600" />} title="맞춤 연습" sub="이해도가 낮은 개념부터 레벨에 맞는 문제" cta="연습" />}
          <RecRow to="/ai/terms" icon={<BookOpenCheck size={18} className="text-amber-600" />} title="AI 핵심 용어 모아 보기" sub="단원별 용어 풀이를 한곳에서 — 뜻을 가리고 떠올려 보기" cta="보기" />
        </div>
      </section>

      {/* 핵심 지표 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="현재 학습 단계" value={`STEP ${cur}`} hint={steps[cur - 1]?.title} />
        <Stat label="필수 진도율" value={Math.round(req.rate * 100)} unit="%" hint={`필수 단원 ${req.done}/${req.total} · 선택 ${req.optDone}/${req.optTotal}`} />
        <Stat label="공부한 날" value={studiedDays} unit="일" hint={aiDays.has(today) ? '오늘 완료' : '오늘 아직'} />
        <Stat label="연속 학습" value={streak} unit="일" hint={streak ? <span className="inline-flex items-center gap-1"><Flame size={12} className="text-orange-500" />계속 이어가요</span> : '오늘 시작해 보세요'} />
      </div>

      {/* 로드맵 */}
      <Card title="전체 로드맵" sub="필수는 STEP 2부터 · 선택 학습(STEP 1 Python 문법, STEP 6 LangChain)은 건너뛰어도 다음 단계로 가요">
        <div className="space-y-4">
          {groups.map((g, gi) => {
            const t = TRACKS.find((x) => x.track === g.track)!
            const list = g.items
            return (
              <div key={gi}>
                <div className="mb-1 flex items-baseline gap-2 px-2">
                  <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">{t.title}</span>
                  <span className="truncate text-[11px] text-zinc-500">{t.desc}</span>
                </div>
                <ol className="space-y-1">
                  {list.map((s) => (
                    <li key={s.step}>
                      <Link to={`/ai/step/${s.step}`} className={cx('flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50', s.step === cur && 'bg-blue-50 dark:bg-blue-950/30')}>
                        <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold', stepDone(s) ? 'bg-emerald-600 text-white' : s.step === cur ? 'bg-blue-600 text-white' : s.optional ? 'border border-dashed border-zinc-300 text-zinc-500 dark:border-zinc-600' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800')}>
                          {stepDone(s) ? <CheckCircle2 size={15} /> : s.step}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-medium">{s.title}</span>
                            {s.optional && <Badge>선택</Badge>}
                            {!s.optional && s.total > s.reqTotal && <Badge>선택 단원 {s.total - s.reqTotal}개</Badge>}
                            {s.practice === 'tools' && <Badge tone="info">도구 실습</Badge>}
                          </div>
                          {s.total ? <Progress value={s.optional || !s.reqTotal ? s.rate : s.reqDone / s.reqTotal} className="mt-1 h-1.5" color={s.optional ? 'var(--c-4)' : 'var(--c-run)'} /> : <div className="text-[11px] text-zinc-400">단원 준비 전 · ChatGPT로 추가</div>}
                        </div>
                        <span className="w-12 text-right text-xs tabular-nums text-zinc-500">{s.total ? (s.optional ? `${s.done}/${s.total}` : `${s.reqDone}/${s.reqTotal}`) : <Lock size={12} className="ml-auto" />}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            )
          })}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="유형별 이해도" sub="레벨별 정답률 (문제 풀이 기록 기준)">
          <ul className="space-y-3">
            {acc.questions.map((x) => (
              <li key={x.level} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-5 text-xs font-bold text-zinc-400">L{x.level}</span>
                  <span className="flex-1">{LEVELS[x.level - 1].label}</span>
                  <span className="tabular-nums text-zinc-500">{x.total ? `${x.correct}/${x.total}` : '기록 없음'}</span>
                  <span className="w-10 text-right font-semibold tabular-nums">{x.total ? `${Math.round((x.correct / x.total) * 100)}%` : '-'}</span>
                </div>
                <Progress value={x.total ? x.correct / x.total : 0} className="mt-1" />
              </li>
            ))}
            {acc.code.total > 0 && (
              <li className="text-sm text-zinc-500">
                <div className="flex items-center gap-2">
                  <span className="w-5 text-xs font-bold text-zinc-400">+</span>
                  <span className="flex-1">{CODE_WRITING_LABEL}</span>
                  <span className="tabular-nums">
                    {acc.code.correct}/{acc.code.total}
                  </span>
                </div>
              </li>
            )}
            <li className="text-sm">
              <div className="flex items-center gap-2">
                <span className="w-5 text-xs font-bold text-zinc-400">L5</span>
                <span className="flex-1">{LEVELS[4].label}</span>
                <span className="tabular-nums text-zinc-500">
                  마일스톤 {acc.project.done}/{acc.project.total}
                </span>
              </div>
              <Progress value={acc.project.done / acc.project.total} className="mt-1" color="var(--c-4)" />
            </li>
          </ul>
        </Card>

        <Card title="개념별 이해도 · 취약 개념" sub="숙련도 = 최근 풀이 결과 가중 평균">
          {concepts.length === 0 ? (
            <Empty>아직 푼 문제가 없어요. 첫 단원의 확인 문제를 풀면 여기에 나타나요.</Empty>
          ) : (
            <ul className="space-y-2.5">
              {concepts.map((p) => {
                const key = p.key.slice(8)
                return (
                  <li key={p.key} className="text-sm">
                    <div className="flex items-center gap-2">
                      <Link to={`/ai/practice?mode=concept&concept=${key}`} className="min-w-0 flex-1 truncate hover:underline">
                        {cTitle(key)}
                      </Link>
                      {p.weak && <Badge tone="bad">취약</Badge>}
                      <Badge>L{p.level}</Badge>
                      <span className="w-10 text-right font-semibold tabular-nums">{Math.round(p.mastery * 100)}%</span>
                    </div>
                    <Progress value={p.mastery} className="mt-1" color={p.weak ? 'var(--c-4)' : 'var(--c-strength)'} />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="오늘 복습할 내용" sub="1일 → 3일 → 7일 → 14일 간격, 틀리면 다음날 다시">
          {due.length === 0 ? (
            <p className="text-sm text-zinc-500">오늘 복습할 내용이 없어요.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {due.map((r) => (
                <li key={r.item_key} className="flex items-center gap-2">
                  <CalendarClock size={15} className="text-blue-600" />
                  <span className="flex-1">{cTitle(r.concept_key)}</span>
                  <Badge tone={r.due_on < today ? 'bad' : 'info'}>{r.due_on < today ? `${fmtMD(r.due_on)}부터 밀림` : '오늘'}</Badge>
                  <span className="text-xs text-zinc-500">{r.stage}차</span>
                </li>
              ))}
            </ul>
          )}
          {due.length > 0 && (
            <Link to="/ai/practice?mode=review" className="btn-primary mt-3 w-full">
              복습 시작 <ArrowRight size={15} />
            </Link>
          )}
          {upcoming.length > 0 && (
            <div className="mt-3 border-t border-zinc-100 pt-2 text-xs text-zinc-500 dark:border-zinc-800">
              다음 복습: {upcoming.slice(0, 5).map((r) => `${cTitle(r.concept_key)} ${fmtMD(r.due_on)}`).join(' · ')}
            </div>
          )}
        </Card>

        <Card title="실전 프로젝트 진행률" action={<Link to="/ai/projects" className="btn-ghost px-2 py-1 text-xs">전체 보기</Link>}>
          <ul className="space-y-2.5">
            {PROJECTS.map((p) => {
              const r = projectRate(p, ai.projects.get(p.key))
              return (
                <li key={p.key} className="text-sm">
                  <Link to={`/ai/projects#${p.key}`} className="flex items-center gap-2 hover:underline">
                    <Hammer size={14} className="text-zinc-400" />
                    <span className="flex-1">{p.title}</span>
                    <span className="text-xs text-zinc-500">{p.optional ? '선택' : `STEP ${p.steps.join('·')}`}</span>
                    <span className="w-10 text-right tabular-nums">{Math.round(r.rate * 100)}%</span>
                  </Link>
                  <Progress value={r.rate} className="mt-1" color="var(--c-4)" />
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      <StudyCalendar byDate={byDate} attemptsByDate={countBy(ai.attempts.map((a) => a.study_date))} />

      <Card title="ChatGPT 연동" sub="ChatGPT가 Supabase에 단원·문제를 넣고, 오답과 진도를 조회해요. 추가하면 이 화면에 바로 반영돼요.">
        <div className="flex flex-wrap gap-2">
          <CopyButton text={buildLessonPrompt(cur, ai.catalog, today)} label={`STEP ${cur} 다음 단원 만들기 요청문`} />
          <CopyButton text={buildWeakPrompt(today)} label="오답 분석·보강 문제 요청문" />
          <CopyButton text={READ_PROMPT} label="학습 현황 조회 요청문" />
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Supabase에 등록된 단원 {ai.catalog.dbLessons}개 · 문제 {ai.catalog.dbQuestions}개
          {ai.catalog.dbLessons === 0 && ' (STEP 1 기본 콘텐츠는 사이트에도 들어 있어서 바로 공부할 수 있어요)'}
          {ai.catalog.invalid.length > 0 && <span className="text-red-600"> · 형식 오류로 제외된 행 {ai.catalog.invalid.length}개: {ai.catalog.invalid.slice(0, 3).map((x) => `${x.key}(${x.reason})`).join(', ')}</span>}
        </p>
      </Card>
    </div>
  )
}

const stepDone = (s: { optional: boolean; total: number; done: number; reqTotal: number; reqDone: number }) => (s.optional ? s.total > 0 && s.done === s.total : s.reqTotal > 0 && s.reqDone === s.reqTotal)

function countBy(xs: string[]) {
  const m = new Map<string, number>()
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1)
  return m
}

function RecRow({ to, icon, title, sub, cta }: { to: string; icon: React.ReactNode; title: string; sub: string; cta: string }) {
  return (
    <Link to={to} className="flex items-center gap-3 p-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{title}</div>
        <div className="truncate text-xs text-zinc-500">{sub}</div>
      </div>
      <span className="btn-primary pointer-events-none shrink-0 px-3 py-1.5">{cta}</span>
    </Link>
  )
}

function StudyCalendar({ byDate, attemptsByDate }: { byDate: Map<string, number>; attemptsByDate: Map<string, number> }) {
  const today = todayKST()
  const [month, setMonth] = useState(monthStart(today))
  const days = monthGrid(month)
  const monthKey = month.slice(0, 7)
  const studyDays = new Set([...[...byDate].filter(([d, s]) => d.startsWith(monthKey) && s >= 60).map(([d]) => d), ...[...attemptsByDate.keys()].filter((d) => d.startsWith(monthKey))]).size
  return (
    <Card
      title="학습 캘린더"
      sub={`${Number(month.slice(5, 7))}월 · ${studyDays}일 공부`}
      action={
        <div className="flex items-center gap-1">
          <button className="btn-ghost p-1.5" onClick={() => setMonth(addMonths(month, -1))} aria-label="이전 달">
            <ChevronLeft size={16} />
          </button>
          <button className="btn-ghost p-1.5" onClick={() => setMonth(addMonths(month, 1))} aria-label="다음 달" disabled={month >= monthStart(today)}>
            <ChevronRight size={16} />
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-zinc-500">
        {['월', '화', '수', '목', '금', '토', '일'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((d) => {
          const inMonth = d.startsWith(monthKey)
          const sec = byDate.get(d) ?? 0
          const n = attemptsByDate.get(d) ?? 0
          const studied = sec >= 60 || n > 0
          return (
            <div
              key={d}
              title={`${d} · ${studied ? '공부함' : '안 함'}${n ? ` · 문제 ${n}개` : ''}`}
              className={cx('flex h-11 flex-col items-center justify-center rounded-lg text-xs sm:h-12', !inMonth && 'opacity-30', studied && 'bg-emerald-50 dark:bg-emerald-950/40', d === today && 'ring-2 ring-blue-500')}
            >
              <span className="tabular-nums">{Number(d.slice(8))}</span>
              {studied && <Check size={13} strokeWidth={3} className="text-emerald-600" />}
            </div>
          )
        })}
      </div>
      <p className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
        <Check size={11} /> 공부한 날에 표시돼요.
      </p>
    </Card>
  )
}

function AiSetup() {
  return (
    <div className="space-y-4">
      <PageTitle title="AI 개발 공부" />
      <Card title="AI 학습 데이터베이스 설정이 한 번 필요해요" sub="기존 운동·지텔프 테이블과 데이터는 건드리지 않고 ai_ 로 시작하는 테이블 7개와 STEP 1 콘텐츠만 추가합니다.">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            아래 <b>SQL 복사</b>를 누르세요.
          </li>
          <li>
            <a className="text-blue-600 underline dark:text-blue-400" href="https://supabase.com/dashboard/project/toseliqoagxelfdbveoy/sql/new" target="_blank" rel="noreferrer">
              Supabase SQL Editor
            </a>
            에 붙여넣고 <b>Run</b>을 누르세요. (ChatGPT에 "이 SQL을 Supabase에 실행해 줘"라고 붙여넣어도 돼요.)
          </li>
          <li>이 페이지를 새로고침하면 AI 공부 대시보드가 나타나요.</li>
        </ol>
        <CopyButton text={SETUP_SQL} label="SQL 복사" className="mt-3" />
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-zinc-500">SQL 내용 보기</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{SETUP_SQL}</pre>
        </details>
      </Card>
    </div>
  )
}
