import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Play, RotateCw, Sparkles, ChevronRight, Copy, CheckCircle2, AlertTriangle, CalendarRange, ClipboardCheck, Target, Timer, Zap } from 'lucide-react'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { Badge, Card, ErrorText, Field, Hint, Input, PageTitle, Progress, cx } from '../components/ui'
import { LineSeries } from '../components/charts'
import { diffDays, fmtFull, fmtMD, todayKST } from '../lib/date'
import { CONCEPT_MAP, FRESH_GPT } from './content'
import { MODE_INFO, analyze, buildPlan, describePlan, remedialBlocks, timedBlocks } from './engine'
import type { SessionState } from './types'
import SETUP_SQL from '../../supabase/study_setup_all.sql?raw'
import { buildGptPrompt } from './gptPrompt'
import SkillPicker from './SkillPicker'
import { usePlan } from './planHooks'
import { PHASE_LABEL, activeExam, isOpenExam } from './goals'
import { useTodayStatus } from './TodayFlow'
import { SubjectHub } from '../subjects/SubjectHub'
import { StudiedToday, StudyCheckCard } from '../subjects/StudyCheck'
import { gtelpDates } from '../subjects/studyDays'
import { SKILL_STATE_LABEL, STATE_TONE, mockHistory, overallScore, type MockHistoryRow } from './model'

export default function StudyHome() {
  const st = useStudy()
  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!st.ready) return <SetupNeeded />
  return <Home />
}

function Home() {
  const st = useStudy()
  const today = todayKST()
  const hasPlan = st.planReady && !!activeExam(st.exams, today)
  return (
    <div className="space-y-4">
      <PageTitle title="경찰공무원 준비" sub={`${st.profile.exam_name} · ${fmtFull(today)}`} />
      <CoachCard />
      <SubjectHub />
      {hasPlan ? <TodayHero /> : <DailyHero />}
      {!hasPlan && <PlanEntry />}
      <ReadinessCard />
      <MockEntry />
      <SkillPicker />
      <StudyCheckCard />
      <GptCard />
      <MoreSettings hasPlan={hasPlan} />
      <Hint>모든 기록은 Supabase에 계정별로 저장되어 휴대폰·PC 어디서 접속해도 이어집니다. 숙련도는 처음 보는 문제와 실전 모의고사 결과로만 계산하고, 합격 확률이나 예상 점수는 만들지 않아요.</Hint>
    </div>
  )
}

/** 맨 위 요약: 시험까지 남은 날 · 오늘 복습 · 지금 가장 약한 개념 (바로 보완) */
function CoachCard() {
  const st = useStudy()
  const today = todayKST()
  const { startBlocks, start, busy, err } = useStartStudy()
  const a = useMemo(() => analyze(st.model, st.progress, today), [st.model, st.progress, today])
  // 배운 유형 + 아직 안 배웠지만 실전에서 틀린 유형 (실전에서 확인된 유형 제외)
  const weakest = useMemo(() => st.model.list.filter((s) => (s.introduced || (s.mock.n > 0 && (s.mock.rate ?? 1) < 0.7)) && s.state !== 'confirmed').sort((x, y) => y.priority - x.priority).slice(0, 2), [st.model])
  const dd = (d: string | null | undefined) => (d ? diffDays(d, today) : null)
  const open = st.exams.filter((g) => isOpenExam(g, today))
  const police = open.find((g) => g.exam_type === 'police')?.exam_date ?? st.profile.exam_date
  const kh = open.find((g) => g.exam_type === 'korean_history')?.exam_date ?? null
  const chips = [
    { label: '경찰 필기', d: dd(police) },
    { label: '지텔프', d: dd(st.gtelpExamDate) },
    { label: '한국사', d: dd(kh) },
  ].filter((x) => x.d != null && x.d >= 0)
  const due = a.dueSkills.length + a.dueCards.length
  const timed = useMemo(() => timedBlocks(st.model), [st.model])
  return (
    <section className="card p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <Target size={16} className="text-blue-600" />
        {chips.length ? (
          chips.map((c) => (
            <span key={c.label} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold tabular-nums dark:bg-zinc-800">
              {c.label} D-{c.d}
            </span>
          ))
        ) : (
          <span className="text-xs text-zinc-500">시험일을 등록하면 남은 날짜가 보여요</span>
        )}
        <span className={cx('ml-auto rounded-full px-2.5 py-1 text-xs font-semibold', due ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800')}>
          오늘 복습 {a.dueSkills.length}개 유형{a.dueCards.length ? ` · 카드 ${a.dueCards.length}` : ''}
        </span>
      </div>
      {weakest.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="text-xs font-semibold text-zinc-500">지금 가장 먼저 보완할 개념</div>
          {weakest.map((s) => (
            <div key={s.skill} className={cx('flex items-center gap-3 rounded-xl border p-3', s.weak ? 'border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/20' : 'border-zinc-200 dark:border-zinc-800')}>
              <AlertTriangle size={18} className={cx('shrink-0', s.weak ? 'text-red-500' : 'text-zinc-300')} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{s.title}</span>
                  <Badge tone={STATE_TONE[s.state]}>{SKILL_STATE_LABEL[s.state]}</Badge>
                </div>
                <div className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  실전 숙련도 {s.score ?? '미측정'}
                  {s.reasons[0] ? ` · ${s.reasons[0]}` : ''}
                </div>
                <div className="text-[11px] text-zinc-500">다음: {s.nextAction}</div>
              </div>
              <button className="btn-primary shrink-0 px-3" disabled={busy} onClick={() => startBlocks(remedialBlocks(st.model, s.skill), `집중 보완 · ${s.title}`, 15)}>
                <Zap size={14} /> 보완
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button className="btn-outline py-2 text-xs" disabled={busy || !due} onClick={() => start('m3')}>
          3분 복습
        </button>
        <button className="btn-outline py-2 text-xs" disabled={busy} onClick={() => start('m5')}>
          5분 재학습
        </button>
        <button className="btn-outline py-2 text-xs" disabled={busy} onClick={() => start('m30')}>
          30분 집중
        </button>
        <button className="btn-outline py-2 text-xs" disabled={busy || !timed.length} onClick={() => startBlocks(timed, '실전 타임어택 · 문제당 45초', 8)} title="유형을 숨긴 실전형 새 문제 10개를 문제당 45초 안에">
          <Timer size={13} /> 실전 타임어택
        </button>
      </div>
      <ErrorText>{err}</ErrorText>
    </section>
  )
}

/** 오늘의 학습 시작 — 버튼 하나로 오늘 계획을 순서대로 진행 */
function TodayHero() {
  const nav = useNavigate()
  const st = useStudy()
  const { plan, active, done, started, next } = useTodayStatus()
  const { exam, todayPlan, today } = plan
  const studied = gtelpDates(st.sessions, st.attempts, st.mockAttempts).has(today)
  const all = active.length > 0 && done.length === active.length
  const left = active.filter((t) => !done.includes(t) && t.kind !== 'ai').reduce((a, t) => a + t.planned_minutes, 0)
  const label = !todayPlan ? '오늘 계획 만드는 중…' : all ? '오늘 학습 완료 · 결과 보기' : started ? '오늘의 학습 이어서 하기' : '오늘의 학습 시작'
  return (
    <section className="card overflow-hidden">
      <div className="bg-blue-600 p-5 text-white dark:bg-blue-700">
        <div className="text-sm opacity-90">
          {exam?.exam_name} · D-{exam ? diffDays(exam.exam_date, today) : '-'}
          {todayPlan && ` · ${PHASE_LABEL[todayPlan.phase] ?? todayPlan.phase}`}
        </div>
        {todayPlan?.goal_text && <div className="mt-1 text-[15px] font-semibold leading-snug">{todayPlan.goal_text}</div>}
        <div className="mt-2 text-sm opacity-90">
          {todayPlan ? (all ? `${active.length}개 항목 모두 완료` : `남은 학습 약 ${left}분 · ${active.length - done.length}개 항목`) : ''}
          {next && !all && ` · 다음: ${next.title}`}
        </div>
        <button
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-4 text-lg font-bold text-blue-700 shadow-sm hover:bg-blue-50 disabled:opacity-60"
          disabled={!todayPlan}
          onClick={() => nav(all ? '/study/today' : '/study/today?auto=1')}
        >
          <Play size={22} /> {label}
        </button>
      </div>
      <div className="space-y-1.5 p-4">
        <div className="flex justify-between text-xs text-zinc-500">
          <span>
            완료 {done.length}/{active.length} · <StudiedToday done={done.length > 0 || studied} />
          </span>
          <Link to="/study/plan" className="underline">
            캘린더 · 계획
          </Link>
        </div>
        <Progress value={active.length ? done.length / active.length : 0} color="var(--c-run)" />
      </div>
    </section>
  )
}

/** 계획(시험 목표)이 없을 때: 오늘의 공부 묶음 */
function DailyHero() {
  const st = useStudy()
  const today = todayKST()
  const { start, busy, err, active, resume } = useStartStudy()
  const dailyPlan = useMemo(() => buildPlan('daily', st.profile.daily_goal_minutes, st.model, st.progress, today), [st.model, st.progress, st.profile.daily_goal_minutes, today])
  const studied = gtelpDates(st.sessions, st.attempts, st.mockAttempts).has(today)
  const dailyDone = st.sessions.some((s) => s.study_date === today && s.mode === 'daily' && s.status === 'completed')
  const as = active?.state as SessionState | undefined
  return (
    <section className="card overflow-hidden">
      <div className="bg-blue-600 p-5 text-white dark:bg-blue-700">
        <div className="text-sm opacity-90">{dailyDone ? '추가로 하면 좋은 공부' : `오늘 해야 할 공부 · 약 ${st.profile.daily_goal_minutes}분`}</div>
        <ul className="mt-2 space-y-1 text-[15px]">
          {describePlan(dailyPlan).map((l) => (
            <li key={l} className="flex gap-2">
              <span className="opacity-70">•</span>
              {l}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {active ? (
            <>
              <button className="btn flex-1 bg-white py-3 text-base font-semibold text-blue-700 hover:bg-blue-50" onClick={resume}>
                <Play size={18} /> 이어서 하기 ({as?.doneSteps}/{as?.totalSteps})
              </button>
              <button className="btn border border-white/40 py-3 text-white hover:bg-white/10" disabled={busy} onClick={() => start('daily')}>
                <RotateCw size={16} /> 새로 시작
              </button>
            </>
          ) : (
            <button className="btn flex-1 bg-white py-3.5 text-base font-semibold text-blue-700 hover:bg-blue-50" disabled={busy} onClick={() => start('daily')}>
              <Play size={18} /> {dailyDone ? '추가 학습 계속하기' : '오늘의 공부 시작'}
            </button>
          )}
        </div>
        {active && <div className="mt-2 text-xs opacity-80">{MODE_INFO[active.mode].label} · {fmtMD(active.study_date)}에 시작한 학습을 그대로 이어서 해요.</div>}
      </div>
      <div className="p-4 text-sm">
        <StudiedToday done={studied} />
        <ErrorText>{err}</ErrorText>
      </div>
    </section>
  )
}

const sectionLabel = (r: MockHistoryRow) => [r.grammar && `문법 ${r.grammar.score}`, r.listening && `청취 ${r.listening.score}`, r.reading && `독해 ${r.reading.score}`].filter(Boolean).join(' · ')

/** 목표 대비 현재 실력 — 예측이 아니라 실제로 잰 값만 */
function ReadinessCard() {
  const st = useStudy()
  const plan = usePlan()
  const hist = useMemo(() => mockHistory(st.mockAttempts, st.sessions, st.records), [st.mockAttempts, st.sessions, st.records])
  const ov = overallScore(st.model)
  const target = plan.exam?.exam_type === 'gtelp' ? plan.exam.target_score ?? st.profile.gtelp_target_score : st.profile.gtelp_target_score
  const last = (k: 'grammar' | 'reading' | 'listening') => [...hist].reverse().find((r) => r[k])
  const lg = last('grammar')
  const lr = last('reading')
  const ll = last('listening')
  const rows = hist.slice(-12)
  const dayN = new Map<string, number>()
  const data = rows.map((r) => {
    const n = (dayN.get(r.date) ?? 0) + 1
    dayN.set(r.date, n)
    return { x: `${fmtMD(r.date)}${n > 1 ? `(${n})` : ''}`, grammar: r.grammar?.score ?? null, reading: r.reading?.score ?? null, listening: r.listening?.score ?? null }
  })
  const hasL = rows.some((r) => r.listening)
  const box = (label: string, v: string, sub: string, tone?: 'bad' | 'good') => (
    <div className="rounded-lg bg-zinc-50 p-2.5 dark:bg-zinc-800/60">
      <div className="text-[11px] text-zinc-500">{label}</div>
      <div className={cx('text-lg font-semibold tabular-nums', tone === 'bad' && 'text-red-600 dark:text-red-400', tone === 'good' && 'text-emerald-700 dark:text-emerald-400')}>{v}</div>
      <div className="truncate text-[10px] text-zinc-500">{sub}</div>
    </div>
  )
  const tone = (s: number | undefined) => (s == null ? undefined : s >= target ? 'good' : 'bad')
  return (
    <Card title="목표 대비 현재 실력" sub={`지텔프 목표 ${target}점 · 최근에 실제로 잰 결과만 표시 (예상 점수 아님)`}>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {box('문법 실전 숙련도', ov.score != null ? `${ov.score}` : '미측정', ov.score != null ? `${ov.measured}/${ov.total}개 유형 측정` : `측정된 유형 ${ov.measured}/${ov.total}`)}
        {box('최근 문법', lg?.grammar ? `${lg.grammar.score}점` : '미측정', lg ? `${fmtMD(lg.date)} ${lg.title}` : '모의고사 기록 없음', tone(lg?.grammar?.score))}
        {box('최근 독해', lr?.reading ? `${lr.reading.score}점` : '미측정', lr ? `${fmtMD(lr.date)} ${lr.title}` : '모의고사 기록 없음', tone(lr?.reading?.score))}
        {box('최근 청취', ll?.listening ? `${ll.listening.score}점` : '미측정', ll ? `${fmtMD(ll.date)} ${ll.title}` : '교재·기출 결과 입력 필요', tone(ll?.listening?.score))}
      </div>
      {data.length >= 2 ? (
        <div className="mt-3">
          <div className="mb-1 text-xs font-semibold text-zinc-500">최근 실전 추이 (영역별 점수 · 같은 날 여러 번이면 (2)…)</div>
          <LineSeries
            data={data}
            x="x"
            height={190}
            yDomain={[0, 100]}
            reference={{ y: target, label: `목표 ${target}` }}
            series={[
              { key: 'grammar', label: '문법', color: 'var(--c-strength)' },
              { key: 'reading', label: '독해', color: 'var(--c-run)' },
              ...(hasL ? [{ key: 'listening', label: '청취', color: 'var(--c-4)' }] : []),
            ]}
            valueFormat={(v) => `${v}점`}
          />
        </div>
      ) : (
        <p className="mt-3 text-xs text-zinc-500">모의고사를 두 번 이상 보면 영역별 추이가 그려져요.</p>
      )}
      <ul className="mt-3 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
        <li className="flex items-center gap-2 py-2">
          <span className="flex-1">한국사능력검정 (심화 3급 이상)</span>
          <Link to="/history" className="text-xs text-blue-600 underline dark:text-blue-400">
            준비도 보기
          </Link>
        </li>
        <li className="flex items-center gap-2 py-2">
          <span className="flex-1">헌법 · 형사법 · 경찰학</span>
          <span className="text-xs text-zinc-500">문제은행 연결 전 — 미측정</span>
        </li>
      </ul>
      {rows.length > 0 && <div className="mt-1 text-[11px] text-zinc-500">마지막 기록: {sectionLabel(rows[rows.length - 1])}</div>}
    </Card>
  )
}

function PlanEntry() {
  const st = useStudy()
  if (st.planReady) {
    return (
      <Link to="/study/plan" className="card flex items-center gap-3 p-4 hover:border-zinc-400 dark:hover:border-zinc-600">
        <CalendarRange size={26} className="shrink-0 text-blue-600" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">시험 목표 · 학습 캘린더</div>
          <div className="text-xs text-zinc-500">시험 목표를 추가하면 날짜별 계획이 자동으로 만들어져요</div>
        </div>
        <span className="btn-primary pointer-events-none shrink-0">설정</span>
      </Link>
    )
  }
  return (
    <Link to="/study/plan" className="card flex items-center gap-3 p-4 hover:border-zinc-400 dark:hover:border-zinc-600">
      <CalendarRange size={26} className="shrink-0 text-blue-600" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">시험 목표 · 학습 캘린더</div>
        <div className="text-xs text-zinc-500">시험일까지 날짜별 계획을 자동으로 만들어요 — 처음 한 번 설정이 필요해요</div>
      </div>
      <span className="btn-outline pointer-events-none shrink-0">설정</span>
    </Link>
  )
}

function MockEntry() {
  const st = useStudy()
  const hist = useMemo(() => mockHistory(st.mockAttempts, st.sessions, st.records), [st.mockAttempts, st.sessions, st.records])
  const last = [...hist].reverse().find((r) => r.source !== 'external')
  const openRound = st.mockAttempts.find((a) => a.status === 'in_progress')
  const untaken = st.rounds.filter((r) => r.grammarOk && !r.attempts.length).length
  return (
    <Link to={openRound ? `/study/exam/${openRound.id}` : '/study/mock'} className="card flex items-center gap-3 p-4 transition-colors hover:border-zinc-400 dark:hover:border-zinc-600">
      <ClipboardCheck size={26} className="shrink-0 text-zinc-700 dark:text-zinc-300" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">G-TELP 실전 모의고사</div>
        <div className="truncate text-xs text-zinc-500">
          {openRound ? '진행 중인 모의고사가 있어요 — 이어서 풀기' : `회차 ${st.rounds.length}개${untaken ? ` (미응시 ${untaken})` : ''} · 응시 ${hist.filter((r) => r.source !== 'external').length}회`}
          {last && ` · 최근 ${sectionLabel(last)}`}
        </div>
      </div>
      <span className="btn-primary pointer-events-none shrink-0">{openRound ? '이어서' : '보기'}</span>
    </Link>
  )
}

function GptCard() {
  const st = useStudy()
  const { start, busy } = useStartStudy()
  const [copied, setCopied] = useState(false)
  const [show, setShow] = useState(false)
  const today = todayKST()
  const prompt = useMemo(() => buildGptPrompt(st.model, today), [st.model, today])
  const ex = st.extra
  const fresh = FRESH_GPT.length
  const need = st.model.list.filter((s) => s.introduced && s.needNew)
  return (
    <Card
      title={
        <span className="flex items-center gap-1.5">
          <Sparkles size={15} className="text-amber-500" />새 문제 (ChatGPT · Claude)
        </span>
      }
      sub="ChatGPT가 매일 아침 부족한 유형의 새 문제를 DB에 넣으면 자동으로 출제돼요 (API 비용 없음)"
    >
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60">
          <div className="text-zinc-500">오늘 받은 문제</div>
          <div className="text-lg font-semibold">{ex?.today ?? 0}</div>
        </div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60">
          <div className="text-zinc-500">아직 안 푼 문제</div>
          <div className="text-lg font-semibold">{fresh}</div>
        </div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60">
          <div className="text-zinc-500">새 문제 부족 유형</div>
          <div className={cx('text-lg font-semibold', need.length > 0 && 'text-amber-600')}>{need.length}</div>
        </div>
      </div>
      {need.length > 0 && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">새 문제 부족: {need.map((s) => CONCEPT_MAP.get(s.skill)?.title).join(', ')} — 같은 문제를 다시 풀면 실력을 잴 수 없어서 새 문제가 필요해요.</p>}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button className="btn-primary" disabled={busy || fresh === 0} onClick={() => start('gpt')}>
          <Play size={15} /> 새 문제 풀기 ({fresh})
        </button>
        <button
          className="btn-outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            } catch {
              setShow(true)
            }
          }}
        >
          {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? '복사됨 — ChatGPT에 붙여넣기' : '지금 바로 요청문 복사'}
        </button>
      </div>
      <button className="mt-2 text-xs text-zinc-500 underline" onClick={() => setShow((v) => !v)}>
        {show ? '요청문 닫기' : '요청문 보기'}
      </button>
      {show && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>}
      {ex && ex.invalid.length > 0 && (
        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="mb-1 font-semibold">형식이 맞지 않아 출제하지 않은 문제 {ex.invalid.length}개</div>
          <ul className="space-y-0.5">
            {ex.invalid.slice(0, 5).map((x) => (
              <li key={x.id} className="truncate">
                · {x.reason} — {x.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

/** 자주 쓰지 않는 것: 초기 기록 · 시험일(계획이 없을 때) */
function MoreSettings({ hasPlan }: { hasPlan: boolean }) {
  const st = useStudy()
  return (
    <details className="card p-4" open={!hasPlan && !st.profile.exam_date}>
      <summary className="cursor-pointer text-sm font-semibold">
        기타 설정 · 초기 기록 <ChevronRight size={14} className="inline" />
      </summary>
      <div className="mt-3 space-y-4">
        {hasPlan ? (
          <p className="text-xs text-zinc-500">
            시험일·목표 점수·하루 공부 시간은{' '}
            <Link to="/study/plan" className="underline">
              시험 목표 · 학습 캘린더
            </Link>
            에서 관리해요.
          </p>
        ) : (
          <ProfileForm key={JSON.stringify(st.profile)} />
        )}
        {st.records.length > 0 && (
          <div>
            <div className="mb-1 text-xs font-semibold text-zinc-500">사이트 밖에서 진행한 기록 (자체 제작 문제 기준 · 실제 시험 예상 점수 아님)</div>
            <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {st.records.map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2">
                  <span className="flex-1">{r.label ?? r.category}</span>
                  <span className="tabular-nums text-zinc-500">{r.attempts != null ? `${r.correct}/${r.attempts} (${Math.round(((r.correct ?? 0) / r.attempts) * 100)}%)` : r.notes}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  )
}

function ProfileForm() {
  const st = useStudy()
  const p = st.profile
  const [exam, setExam] = useState(p.exam_date ?? '')
  const [gtelp, setGtelp] = useState(p.gtelp_exam_date ?? '')
  const [target, setTarget] = useState(String(p.gtelp_target_score))
  const [daily, setDaily] = useState(String(p.daily_goal_minutes))
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    try {
      await st.saveProfile({ exam_date: exam || null, gtelp_exam_date: gtelp || null, gtelp_target_score: Number(target) || 50, daily_goal_minutes: Math.max(3, Number(daily) || 20) })
      setMsg('저장했어요.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="경찰 필기 시험일">
          <Input type="date" value={exam} onChange={(e) => setExam(e.target.value)} />
        </Field>
        <Field label="지텔프 응시일">
          <Input type="date" value={gtelp} onChange={(e) => setGtelp(e.target.value)} />
        </Field>
        <Field label="지텔프 목표 점수">
          <Input inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
        <Field label="하루 목표(분)">
          <Input inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-outline px-2 py-1 text-xs" onClick={() => setExam('2027-03-13')}>
          2027년 1차 예상일(3/13) 넣기
        </button>
        <span className="text-[11px] text-zinc-500">2027년 순경 일정은 아직 공고 전이라 예상일이에요. 공고가 나오면 바꿔 주세요.</span>
      </div>
      <ErrorText>{err}</ErrorText>
      <div className="flex items-center justify-end gap-2">
        {msg && <span className="text-xs text-[color:var(--good)]">{msg}</span>}
        <button className="btn-primary">저장</button>
      </div>
    </form>
  )
}

function SetupNeeded() {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-4">
      <PageTitle title="경찰공무원 준비" />
      <Card title="학습 데이터베이스 설정이 한 번 필요해요" sub="기존 운동 테이블·데이터는 건드리지 않고 학습용 테이블 5개만 추가합니다.">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            아래 <b>SQL 복사</b>를 누르세요.
          </li>
          <li>
            <a className="text-blue-600 underline dark:text-blue-400" href="https://supabase.com/dashboard/project/toseliqoagxelfdbveoy/sql/new" target="_blank" rel="noreferrer">
              Supabase SQL Editor
            </a>
            를 열고 붙여넣은 뒤 <b>Run</b>을 누르세요. (경고 창이 뜨면 Run query)
          </li>
          <li>이 페이지로 돌아와 새로고침하면 학습 대시보드가 나타나요.</li>
        </ol>
        <button
          className="btn-primary mt-3"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(SETUP_SQL)
              setCopied(true)
            } catch {
              setCopied(false)
            }
          }}
        >
          {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? '복사됨' : 'SQL 복사'}
        </button>
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-zinc-500">SQL 내용 보기</summary>
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{SETUP_SQL}</pre>
        </details>
      </Card>
    </div>
  )
}
