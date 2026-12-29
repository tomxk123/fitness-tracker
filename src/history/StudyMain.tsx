// 공부 탭 첫 화면 — 3초 안에 오늘 할 일을 알고 바로 시작
// 휴대폰 첫 화면: 시험까지 남은 날 · 전 범위 진도 · 시작 버튼 · 내 실력(외운 개념, 확신·찍음) · 1회독 예상일 · 복습 예정 · 약한 곳 · 예상 점수
// 그 아래: 오늘 할 공부 → 진도 계획 → 복습·약점 → 모의고사 → 이번 주
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronRight, Copy, Play } from 'lucide-react'
import { cx } from '../components/ui'
import { addDays, diffDays, parseYMD, weekdayKo } from '../lib/date'
import { useStudyDays, StudyCheckCard } from '../subjects/StudyCheck'
import { streakOf, thisWeek } from '../subjects/studyDays'
import { EXAM_APPLY, EXAM_SITE, MINUTE_LABEL, MINUTE_MODES, STEP_MAP, UNIT_DEF_MAP } from './curriculum'
import { buildDailyPrompt, buildNeedPrompt } from './gptPrompt'
import { STATUS_LABEL, dueForecast, type HistoryModel } from './model'
import { EST_ROUNDS, countedMocks, examEstimate, submitted } from './mock'
import { FINAL_DAYS, LEARN_END, PART_LABEL, PHASE_LABEL, defaultMinutes, firstNewOf, nearestMode, partMinutes, planMinutes, planRows, replan, weakSteps, type Pace } from './plan'
import { AutoSheet } from './AutoSheet'
import { ScoreTrend } from './ScoreTrend'
import { SetupCard } from './SetupCard'
import { useTodayPlan } from './useTodayPlan'
import { openSession, useHistory } from './useHistory'
import { EraRuler, LoadingPage, Meter, Panel, PanelHead, Problem, SaveLine, SkillBar } from './ui'
import { useCopy } from './useCopy'

const md = (d: string) => {
  const x = parseYMD(d)
  return `${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일`
}

export default function StudyMain() {
  const h = useHistory()
  if (h.loading) return <LoadingPage />
  if (!h.ready && h.error)
    return (
      <Problem
        title="학습 기록을 불러오지 못했어요"
        action={
          <button className="st-btn" onClick={() => h.reload(true)}>
            다시 불러오기
          </button>
        }
      >
        인터넷 연결을 확인한 뒤 다시 불러와 주세요.
      </Problem>
    )
  if (!h.ready) return <SetupCard />
  return <Main />
}

function Main() {
  const h = useHistory()
  const nav = useNavigate()
  const loc = useLocation()
  const { model, goal, today, minutesOf } = h
  const base = nearestMode(defaultMinutes(today, minutesOf, goal.exam_date))
  const [picked, setPicked] = useState<{ day: string; m: number } | null>(() => {
    try {
      const v = JSON.parse(localStorage.getItem('study-minutes') ?? 'null')
      return v?.day ? v : null
    } catch {
      return null
    }
  })
  const todays = h.sessions.filter((s) => s.study_date === today)
  const doneToday = todays.some((s) => s.status === 'done')
  const open = openSession(h.sessions, today)
  const minutes = picked?.day === today ? picked.m : open ? nearestMode(open.minutes) : doneToday ? 15 : base
  const pick = (m: number) => {
    setPicked({ day: today, m })
    try {
      localStorage.setItem('study-minutes', JSON.stringify({ day: today, m }))
    } catch {
      /* 무시 */
    }
  }
  const [sheet, setSheet] = useState(false)
  const { plan, pace, advice, mix } = useTodayPlan(minutes)
  const title = (k: string) => model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? k
  const concept = (k: string) => h.catalog.conceptMap.get(k)?.title ?? ''
  const shown = open ? open.plan : plan
  const rows = useMemo(() => planRows(shown, title, concept), [shown, model]) // eslint-disable-line react-hooks/exhaustive-deps
  const doneRows = open ? rows.filter((r) => r.to < open.state.idx).length : 0
  const leftMin = planMinutes(open ? open.plan.slice(open.state.idx) : plan)
  const first = firstNewOf(open ? open.plan.slice(open.state.idx) : plan)
  const nextKey = first?.unit ?? model.nextUnit?.key ?? null
  const lessonsLeft = (open ? open.plan.slice(open.state.idx) : plan).filter((p) => p.kind === 'learn')
  const newN = lessonsLeft.filter((p) => !('again' in p && p.again)).length
  const againN = lessonsLeft.length - newN
  const daysLeft = goal.exam_date ? diffDays(goal.exam_date, today) : null

  // 시작 버튼을 누르면 바로 열리게 학습 화면을 미리 받아 둠
  useEffect(() => {
    import('./TodayRun').catch(() => {})
  }, [])
  useEffect(() => {
    if (loc.hash === '#time') document.getElementById('time')?.scrollIntoView({ block: 'center' })
  }, [loc.hash])

  if (daysLeft != null && daysLeft < 0) return <AfterExam />

  const changeOpen = open && minutes !== nearestMode(open.minutes)
  const start = () => nav(open ? '/history/today' : `/history/today?start=1&m=${minutes}`)
  const parts = partMinutes(shown)
  const total = model.units.length
  const brief =
    daysLeft === 0
      ? ['중요한 단원과 약한 단원부터']
      : [open ? `남은 분량 약 ${leftMin}분` : '', newN ? `새 개념 ${newN}개` : '', againN ? `다시 배우는 개념 ${againN}개` : '', !newN && !againN && !open ? (minutes <= 15 || pace.phase === 'learn' || pace.phase === 'free' ? `${MINUTE_LABEL[minutes]} 학습, 복습 위주` : PHASE_LABEL[pace.phase]) : ''].filter(Boolean)

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
      <div className="space-y-4">
        <SaveLine />
        {/* 시험 · 진도 · 시작 */}
        <section className="st-hero -mx-4 -mt-4 px-5 pb-5 pt-4 sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-7 sm:pt-6" style={{ background: 'var(--st-navy)', color: 'var(--st-on)' }}>
          <div className="flex items-end justify-between gap-3">
            <h1 className={cx('whitespace-nowrap font-extrabold leading-none tracking-tight', daysLeft ? 'text-[46px]' : 'text-[34px]')}>{daysLeft == null ? '시험일 미정' : daysLeft === 0 ? '오늘 시험' : `D-${daysLeft}`}</h1>
            <p className="pb-0.5 text-right text-[14px] leading-snug" style={{ color: 'var(--st-on2)' }}>
              한국사 심화 {goal.exam_round ?? ''}
              <span className="block text-[16px] font-bold" style={{ color: 'var(--st-on)' }}>
                {goal.exam_date ? `${md(goal.exam_date)}(${weekdayKo(goal.exam_date)}), ` : ''}목표 {goal.target_score}점
              </span>
            </p>
          </div>
          <Link to="/history/roadmap" className="mt-4 block" aria-label="시대 로드맵 열기">
            <p className="mb-2 flex items-baseline justify-between text-[15px]">
              <span>전체 진도</span>
              <span className="font-bold tabular-nums">
                {model.learnedUnits} / {total}단원, {Math.round((model.learnedUnits / Math.max(1, total)) * 100)}%
              </span>
            </p>
            <EraRuler units={model.units} currentKey={nextKey} />
          </Link>
          {daysLeft === 0 ? (
            <p className="mt-5 text-[17px] leading-relaxed">오늘은 새로 외우지 말고 신분증과 수험표를 챙기세요. 시험장까지 가는 동안 핵심 요약만 가볍게 보면 충분해요.</p>
          ) : null}
          <button onClick={start} disabled={!open && !plan.length} className="mt-4 flex min-h-[64px] w-full items-center gap-3 rounded-2xl px-5 text-left transition-opacity hover:opacity-95 disabled:opacity-50" style={{ background: 'var(--st-go)', color: 'var(--st-ongo)' }}>
            <Play size={24} fill="currentColor" className="shrink-0" />
            <span className="flex-1 whitespace-nowrap text-[19px] font-extrabold tracking-tight min-[350px]:text-[21px]">{open ? '이어서 학습하기' : daysLeft === 0 ? '핵심 요약 보기' : doneToday ? '조금 더 공부하기' : '오늘의 학습 시작'}</span>
            <span className="text-[18px] font-bold tabular-nums">{open ? `${doneRows}/${rows.length}단계` : `${minutes}분`}</span>
          </button>
          <div id="time" className="mt-2.5 grid grid-cols-4 gap-1.5 min-[350px]:grid-cols-7" role="radiogroup" aria-label="학습 시간">
            {MINUTE_MODES.map((m) => (
              <button key={m} role="radio" aria-checked={minutes === m} onClick={() => pick(m)} className="min-h-[44px] rounded-xl text-[15px] font-semibold tabular-nums tracking-tight" style={minutes === m ? { background: 'var(--st-on)', color: 'var(--st-navy)' } : { background: 'rgba(255,255,255,.12)', color: 'var(--st-on)' }}>
                {m}분
              </button>
            ))}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <p className="min-w-0 text-[14px] leading-snug" style={{ color: 'var(--st-on2)' }}>
              {brief.map((x, i) => (
                <span key={x} className="whitespace-nowrap">
                  {x}
                  {i < brief.length - 1 && ', '}
                </span>
              ))}
            </p>
            {daysLeft !== 0 && (
              <button className="-mr-1 inline-flex min-h-[44px] shrink-0 items-center gap-1 text-[14px] font-semibold" onClick={() => setSheet(true)}>
                <span className="h-2 w-2 rounded-full" style={{ background: h.auto.on ? 'var(--st-go)' : 'var(--st-on2)' }} aria-hidden />
                자동 암기 모드 {h.auto.on ? '켜짐' : '꺼짐'}
                <ChevronRight size={16} style={{ color: 'var(--st-on2)' }} aria-hidden />
              </button>
            )}
          </div>
          {changeOpen && (
            <button
              className="mt-2 min-h-[44px] w-full rounded-xl border text-[16px] font-semibold"
              style={{ borderColor: 'var(--st-on2)' }}
              onClick={() => {
                h.patchSession(open.id, replan(open, plan, minutes))
                pick(minutes)
              }}
            >
              남은 학습을 {minutes}분으로 다시 짜기
            </button>
          )}
        </section>

        {sheet && <AutoSheet onClose={() => setSheet(false)} />}
        <ApplyNotice examDate={goal.exam_date} today={today} when="open" />
        <AbilityPanel pace={pace} />

        {/* 오늘 할 공부 */}
        <Panel>
          {doneToday && !open && (
            <p className="mb-3 flex items-center gap-2 text-[16px] font-bold" style={{ color: 'var(--st-green)' }}>
              <Check size={20} strokeWidth={3} /> 오늘 학습을 마쳤어요
              <Link to="/history/today" className="ml-auto text-[15px] font-semibold underline">
                결과 보기
              </Link>
            </p>
          )}
          <PanelHead title={doneToday && !open ? '더 하고 싶다면' : '오늘 할 공부'} right={<span className="st-sub text-[15px] tabular-nums">약 {planMinutes(shown)}분</span>} />
          <p className="text-[16px] leading-relaxed">
            {(Object.keys(PART_LABEL) as (keyof typeof PART_LABEL)[])
              .filter((k) => parts[k] > 0)
              .map((k) => `${PART_LABEL[k]} ${parts[k]}분`)
              .join(', ') || '지금 새로 풀 학습이 없어요'}
          </p>
          {mix.why && !open && <p className="st-sub mt-1 text-[15px] leading-relaxed">{mix.why}</p>}
          {/* 배운 개념이 적은 초반처럼 풀 거리가 모자라면 억지로 채우지 않고 일찍 마침 */}
          {!open && !doneToday && minutes >= 30 && plan.length > 0 && planMinutes(plan) < minutes * 0.88 && <p className="st-sub mt-1 text-[15px] leading-relaxed">지금 필요한 분량은 여기까지예요. 같은 문제를 되풀이해서 {minutes}분을 채우지는 않아요.</p>}
          <details className="group mt-2 border-t pt-1" style={{ borderColor: 'var(--st-line)' }}>
            <summary className="flex min-h-[48px] items-center gap-2 text-[16px] font-semibold">
              순서 보기
              <span className="st-sub text-[15px] font-normal">{rows.length}단계</span>
              <ChevronDown size={18} className="ml-auto transition-transform group-open:rotate-180" style={{ color: 'var(--st-sub)' }} />
            </summary>
            <ol className="pb-1">
              {rows.map((r, i) => {
                const done = open ? r.to < open.state.idx : false
                return (
                  <li key={r.key + i} className="flex items-baseline gap-3 py-2 text-[16px]">
                    <span className="w-5 shrink-0 text-right font-bold tabular-nums" style={{ color: 'var(--st-green)' }}>
                      {done ? <Check size={17} strokeWidth={3} className="inline" aria-label="완료" /> : i + 1}
                    </span>
                    <span className={cx('min-w-0 flex-1', done && 'st-sub')}>
                      {r.label}
                      <span className="st-sub block text-[15px]">{r.value}</span>
                    </span>
                    <span className="st-sub shrink-0 text-[15px] tabular-nums">{r.minutes}분</span>
                  </li>
                )
              })}
              <li className="flex items-baseline gap-3 py-2 text-[16px]">
                <span className="w-5 shrink-0 text-right font-bold tabular-nums" style={{ color: 'var(--st-green)' }}>
                  {rows.length + 1}
                </span>
                <span>오늘 결과 정리</span>
              </li>
            </ol>
          </details>
        </Panel>

        <ApplyNotice examDate={goal.exam_date} today={today} when="soon" />
        <GptSetup />
      </div>

      <div className="mt-4 space-y-4 lg:mt-0">
        <ProgressPanel pace={pace} />
        <ReviewPanel />
        <MockPanel advice={advice} />
        <WeekPanel />
        <MorePanel />
      </div>
    </div>
  )
}

/** 약한 시대와 그 안의 약한 개념 */
function weakSpot(model: HistoryModel): { era: string; names: string[] } | null {
  const era = weakSteps(model).find((x) => x.weak > 0 || (x.n >= 2 && x.rate >= 0.5))
  if (!era) return null
  const shaky = model.list.filter((m) => m.c.step === era.step && (m.weak || m.verify)).sort((a, b) => Number(b.weak) - Number(a.weak) || a.mastery - b.mastery)
  return { era: STEP_MAP.get(era.step)?.short ?? '', names: shaky.slice(0, 2).map((m) => m.c.title) }
}

/** 내 실력: 정답률이 아니라 정말 아는 것 */
function AbilityPanel({ pace }: { pace: Pace }) {
  const h = useHistory()
  const { model, today } = h
  const est = examEstimate(h.mockAttempts, today)
  const counted = countedMocks(h.mockAttempts, today).length
  const week = dueForecast(model).reduce((a, d) => a + d.n, 0)
  const spot = weakSpot(model)
  const late = pace.targetOn && pace.finishOn ? diffDays(pace.finishOn, pace.targetOn) : 0
  const cells: { label: string; value: string; note: string; to: string }[] = [
    {
      label: '1회독 예상 완료',
      value: !pace.conceptsLeft ? '마쳤어요' : pace.actualOn ? md(pace.actualOn) : pace.finishOn ? md(pace.finishOn) : '시험일 뒤',
      note: !pace.conceptsLeft ? '이제 실전 훈련이에요' : pace.actualOn ? '최근 일주일 속도 기준' : !pace.targetOn ? '매일 하루 몫을 채울 때' : late > 0 ? `목표보다 ${late}일 늦어요` : late < 0 ? `목표보다 ${-late}일 빨라요` : '목표일에 딱 맞아요',
      to: '/history/roadmap',
    },
    { label: '복습 예정', value: `오늘 ${model.due.length}개`, note: `7일 동안 ${week}개`, to: '/history/notes' },
    { label: '약한 곳', value: spot ? spot.era : model.studied ? '없음' : '아직 몰라요', note: spot?.names[0] ? short(spot.names[0]) : '틀린 개념이 여기에 보여요', to: '/history/notes' },
    { label: '실전 예상 점수', value: est ? `${est.score}점` : '측정 전', note: est ? `최근 ${est.n}회 평균, 찍은 답 빼면 ${est.sure}점` : `50문항 시험 ${counted}/${EST_ROUNDS}회`, to: '/history/mock' },
  ]
  return (
    <Panel className="!pb-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="st-h">외운 개념</h2>
        <p className="tabular-nums">
          <b className="text-[26px] font-extrabold leading-none tracking-tight">{model.memorized}</b>
          <span className="st-sub text-[16px]"> / {pace.concepts}개</span>
        </p>
      </div>
      <div className="mt-2.5">
        {model.skill.n ? <SkillBar skill={model.skill} big /> : <p className="st-sub text-[15px] leading-relaxed">문제를 풀 때 확신도를 고르면 정말 아는 문제와 찍은 문제를 나눠서 보여 드려요.</p>}
      </div>
      <div className="mt-2.5 grid grid-cols-2 border-t" style={{ borderColor: 'var(--st-line)' }}>
        {cells.map((c, i) => (
          <Link key={c.label} to={c.to} className={cx('min-w-0 py-2.5', i % 2 ? 'border-l pl-4' : 'pr-4', i >= 2 && 'border-t')} style={{ borderColor: 'var(--st-line)' }}>
            <span className="st-sub block text-[14px]">{c.label}</span>
            <span className="block truncate text-[19px] font-bold leading-snug tabular-nums">{c.value}</span>
            <span className="st-sub block truncate text-[14px] leading-snug">{c.note}</span>
          </Link>
        ))}
      </div>
      <p className="st-sub border-t py-2.5 text-[13px] leading-relaxed" style={{ borderColor: 'var(--st-line)' }}>
        외운 개념은 배운 날이 아닌 날에도 확신하고 맞힌 개념이에요.{model.skill.n ? ` 막대는 최근 ${model.skill.n}문제 기준이에요.` : ''}
      </p>
    </Panel>
  )
}
/** 좁은 칸에 쓸 짧은 제목: '신석기 시대의 생활 — 농경과 정착' → '신석기 시대의 생활' */
const short = (t: string) => t.split(/ — |: /)[0]

/** 원서 접수 안내 — 접수 3주 전부터는 아래쪽에, 접수 기간에는 시작 버튼 바로 아래에 */
function ApplyNotice({ examDate, today, when }: { examDate: string | null; today: string; when: 'open' | 'soon' }) {
  const a = examDate ? EXAM_APPLY[examDate] : undefined
  const key = `kh-applied:${examDate}`
  const [done, setDone] = useState(() => {
    try {
      return localStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  if (!a || done || today > a.to || diffDays(a.from, today) > 21) return null
  const on = today >= a.from
  if (on !== (when === 'open')) return null
  return (
    <div className="flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] leading-relaxed" style={{ background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
      <p className="min-w-0 flex-1">
        <b className="block">{on ? `원서 접수 기간이에요. ${md(a.to)} 오후 5시까지` : `원서 접수는 ${md(a.from)}부터 ${md(a.to)}까지예요`}</b>
        <a href={EXAM_SITE} target="_blank" rel="noreferrer" className="underline">
          시험 누리집에서 접수하기
        </a>
      </p>
      <button
        className="min-h-[44px] shrink-0 font-bold underline"
        onClick={() => {
          setDone(true)
          try {
            localStorage.setItem(key, '1')
          } catch {
            /* 무시 */
          }
        }}
      >
        접수했어요
      </button>
    </div>
  )
}

/** 시험까지 세 구간과 오늘의 몫 */
function ProgressPanel({ pace }: { pace: Pace }) {
  const { model, minutesOf, goal, today } = useHistory()
  const total = model.units.length
  const exam = goal.exam_date
  const stages = exam
    ? [
        { key: 'learn', label: '전 범위 1회독', to: addDays(exam, -LEARN_END) },
        { key: 'drill', label: '기출과 시대별 혼합', to: addDays(exam, -(FINAL_DAYS + 1)) },
        { key: 'final', label: '실전 모의고사와 약점', to: addDays(exam, -1) },
      ]
    : []
  const at = stages.findIndex((x) => today <= x.to)
  const slash = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`
  return (
    <Panel>
      <PanelHead title="시험까지의 계획" right={<Link to="/history/roadmap" className="st-link min-h-0">로드맵</Link>} />
      {stages.length > 0 && (
        <ol className="mb-4">
          {stages.map((x, i) => {
            const from = i ? addDays(stages[i - 1].to, 1) : null
            return (
              <li key={x.key} className="flex items-center gap-3 py-1.5 text-[16px]" aria-current={i === at ? 'step' : undefined}>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full" style={i < at ? { background: 'var(--st-green)', color: 'var(--st-ongreen)' } : i === at ? { boxShadow: 'inset 0 0 0 7px var(--st-green)' } : { boxShadow: 'inset 0 0 0 2px var(--st-line)' }} aria-hidden>
                  {i < at && <Check size={15} strokeWidth={3.4} />}
                </span>
                <span className={cx('min-w-0 flex-1', i === at ? 'font-bold' : 'st-sub')}>{x.label}</span>
                <span className="st-sub text-[15px] tabular-nums">{from ? `${slash(from)}~${slash(x.to)}` : `${slash(x.to)}까지`}</span>
              </li>
            )
          })}
        </ol>
      )}
      <Meter
        className="h-3.5"
        label={`전체 개념 ${pace.concepts}개 중 배운 개념 ${pace.conceptsDone}, 외운 개념 ${model.memorized}`}
        parts={[
          { value: model.memorized / Math.max(1, pace.concepts), color: 'var(--st-mastered)' },
          { value: Math.max(0, pace.conceptsDone - model.memorized) / Math.max(1, pace.concepts), color: 'var(--st-learned)' },
        ]}
      />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['외운 개념', model.memorized, 'var(--st-mastered)'],
          ['배운 개념', pace.conceptsDone, 'var(--st-learned)'],
          ['남은 개념', pace.conceptsLeft, 'var(--st-soft)'],
        ].map(([l, v, c]) => (
          <div key={l as string}>
            <p className="st-sub flex items-center gap-1.5 text-[14px]">
              <span className="h-2.5 w-2.5 rounded-full border" style={{ background: c as string, borderColor: 'var(--st-line)' }} />
              {l}
            </p>
            <p className="text-[22px] font-bold tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      <p className="st-sub mt-3 text-[15px] leading-relaxed">
        {!pace.conceptsLeft
          ? '전 범위를 한 번 다 배웠어요. 이제 복습과 실전 문제로 점수를 올려요.'
          : pace.phase === 'free'
            ? '시험일을 정하면 하루 분량을 나눠 드려요.'
            : pace.behind
              ? `평일 ${minutesOf.weekday}분, 주말 ${minutesOf.weekend}분으로는 ${pace.targetOn ? md(pace.targetOn) : '목표일'}까지 빠듯해요. 새 개념 비중을 높이고 개념마다 핵심만 빠르게 나가요. 하루 10분만 더하면 한결 여유로워져요.`
              : `오늘 몫은 새 개념 ${pace.quota}개예요${pace.newToday ? `. 지금까지 ${pace.newToday}개를 배웠어요` : ''}. 하루 쉬어도 남은 날에 자동으로 다시 나눠요.`}
      </p>
      <p className="st-sub mt-2 text-[14px]">
        {total}단원 중 {model.learnedUnits}단원을 마쳤고, 그중 {model.masteredUnits}단원을 숙달했어요.
      </p>
    </Panel>
  )
}

function ReviewPanel() {
  const { model } = useHistory()
  const fc = dueForecast(model)
  const max = Math.max(1, ...fc.map((d) => d.n))
  const weak = model.weak.slice(0, 3)
  const mix = model.mixups[0]
  const any = fc.some((d) => d.n > 0)
  return (
    <Panel>
      <PanelHead title="복습과 약한 개념" right={<Link to="/history/notes" className="st-link min-h-0">복습 노트</Link>} />
      {any ? (
        <div>
          <p className="st-sub mb-2 text-[14px]">앞으로 7일 동안 복습할 개념</p>
          <ol className="grid grid-cols-7 items-end gap-1.5" aria-label="날짜별 복습 예정 개념 수">
            {fc.map((d, i) => (
              <li key={d.date} className="text-center">
                <span className="block text-[14px] font-bold tabular-nums">{d.n || ''}</span>
                <span className="mx-auto block w-full max-w-[30px] rounded-t-[4px]" style={{ height: d.n ? Math.max(5, (d.n / max) * 56) : 2, background: i === 0 ? 'var(--st-mastered)' : d.n ? 'var(--st-learned)' : 'var(--st-line)' }} />
                <span className="st-sub mt-1 block text-[13px]">{i === 0 ? '오늘' : weekdayKo(d.date)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="st-sub text-[15px] leading-relaxed">첫 단원을 배우면 잊을 때쯤 다시 볼 복습이 여기에 잡혀요.</p>
      )}
      {mix && (
        <p className="mt-4 rounded-xl px-4 py-3 text-[15px] leading-relaxed" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
          <b>
            {mix.a}, {mix.b}
          </b>
          <span className="block">바꿔 고른 적이 있어서 다음 학습에서 나란히 비교해요</span>
        </p>
      )}
      {weak.length > 0 ? (
        <div className="mt-4 border-t pt-2" style={{ borderColor: 'var(--st-line)' }}>
          <ul>
            {weak.map((m) => (
              <li key={m.key}>
                <Link to={`/history/practice?concept=${m.key}`} className="st-row">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{m.c.title}</span>
                    <span className="st-sub block text-[14px]">{m.reasons[0] ?? STATUS_LABEL[m.status]}</span>
                  </span>
                  <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <Link to="/history/practice?weak=1" className="st-btn mt-2 w-full">
            약한 개념 {model.weak.length}개만 풀기
          </Link>
        </div>
      ) : (
        model.studied > 0 && <p className="st-sub mt-3 text-[15px]">지금 표시된 약한 개념은 없어요.</p>
      )}
    </Panel>
  )
}

function MockPanel({ advice }: { advice: ReturnType<typeof useTodayPlan>['advice'] }) {
  const h = useHistory()
  const rows = submitted(h.mockAttempts)
  const running = h.mockAttempts.find((m) => m.status === 'in_progress')
  return (
    <Panel>
      <PanelHead title="실전 모의고사" right={<Link to="/history/mock" className="st-link min-h-0">전체 보기</Link>} />
      {rows.some((r) => r.result?.score != null) ? <ScoreTrend rows={rows} target={h.goal.target_score} /> : <p className="st-sub text-[15px] leading-relaxed">아직 본 모의고사가 없어요. 50문항을 80분 동안 풀면 실제 점수가 여기에 쌓여요.</p>}
      {running ? (
        <Link to={`/history/mock/${running.id}`} className="st-btn-main mt-3 w-full">
          보던 모의고사 이어서 풀기
        </Link>
      ) : advice.due ? (
        <Link to="/history/mock" className="st-btn mt-3 w-full">
          시험 보러 가기
        </Link>
      ) : advice.startOn ? (
        <p className="st-sub mt-3 text-[15px]">{rows.length ? `다음 시험은 ${md(advice.startOn)}부터가 좋아요.` : `전 범위를 한 번 배우는 ${md(advice.startOn)}부터 기출과 모의고사를 풀어요. 지금 실력이 궁금하면 언제든 볼 수 있어요.`}</p>
      ) : null}
    </Panel>
  )
}

function WeekPanel() {
  const { days, today } = useStudyDays()
  const week = thisWeek(today)
  const all = new Set(days.keys())
  const streak = streakOf(all, today)
  const n = week.filter((d) => all.has(d)).length
  return (
    <Panel>
      <PanelHead title="이번 주 공부" right={<span className="text-[16px] font-bold">{streak > 0 ? `${streak}일 연속` : ''}</span>} />
      <ol className="grid grid-cols-7 gap-1.5 text-center" aria-label={`이번 주 ${n}일 공부`}>
        {week.map((d) => {
          const on = all.has(d)
          const isToday = d === today
          return (
            <li key={d}>
              <span className={cx('block text-[14px]', isToday ? 'font-bold' : 'st-sub')}>{weekdayKo(d)}</span>
              <span className="mx-auto mt-1 grid aspect-square w-full max-w-[42px] place-items-center rounded-full text-[15px] tabular-nums" style={on ? { background: 'var(--st-green)', color: 'var(--st-ongreen)' } : isToday ? { boxShadow: 'inset 0 0 0 2px var(--st-green)' } : { background: 'var(--st-soft)', color: 'var(--st-sub)' }}>
                {on ? <Check size={20} strokeWidth={3} aria-label="공부함" /> : Number(d.slice(8))}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="st-sub mt-3 text-[15px]">{streak > 0 ? `이번 주 ${n}일 공부했어요.` : '오늘 5분만 공부해도 다시 1일째가 시작돼요.'}</p>
    </Panel>
  )
}

/** ChatGPT 보충 기준(16 SQL)을 아직 맞추지 않았을 때만: SQL 한 번 → 요청문 바꾸기 */
function GptSetup() {
  const h = useHistory()
  const { copied, copy } = useCopy()
  const [sql, setSql] = useState<string | null>(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!h.stockReady) import('../../supabase/16_kh_beginner.sql?raw').then((m) => setSql(m.default)).catch(() => {})
  }, [h.stockReady])
  if (h.stockReady) return null
  return (
    <Panel>
      <PanelHead title="ChatGPT의 문제 보충을 새 기준에 맞춰 주세요" sub="학습은 지금도 그대로 할 수 있어요. 맞추고 나면 ChatGPT가 사료·유물 문제와 약한 개념에 집중해요" />
      <ol className="space-y-3 text-[16px] leading-relaxed">
        <li>
          <b>1. SQL 한 번 실행</b>
          <span className="st-sub block text-[15px]">Supabase의 SQL Editor에 붙여 넣거나 ChatGPT에 실행을 부탁하세요. 기존 문제와 기록은 지우거나 바꾸지 않아요.</span>
          <button className="st-btn mt-2 w-full" disabled={!sql} onClick={async () => (await copy('sql16', sql ?? '')) || setShow(true)}>
            <Copy size={17} /> {copied === 'sql16' ? '복사했어요' : 'SQL 복사'}
          </button>
          {show && sql && (
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre rounded-xl p-3 text-[12px]" style={{ background: 'var(--st-soft)' }}>
              {sql}
            </pre>
          )}
        </li>
        <li>
          <b>2. 매일 요청문 바꾸기</b>
          <span className="st-sub block text-[15px]">ChatGPT의 매일 오전 8시 예약 작업에 있는 글을 새 요청문으로 바꾸세요.</span>
          <button className="st-btn mt-2 w-full" onClick={() => copy('daily16', buildDailyPrompt())}>
            <Copy size={17} /> {copied === 'daily16' ? '복사했어요' : '매일 요청문 복사'}
          </button>
        </li>
      </ol>
    </Panel>
  )
}

function MorePanel() {
  const h = useHistory()
  const { copied, copy } = useCopy()
  const { model } = h
  const link = (to: string, label: string, note: string) => (
    <Link to={to} className="st-row">
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold">{label}</span>
        <span className="st-sub block text-[14px]">{note}</span>
      </span>
      <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
    </Link>
  )
  return (
    <details className="st-panel group">
      <summary className="flex min-h-[32px] items-center text-[17px] font-bold">
        더 보기
        <ChevronDown size={20} className="ml-auto transition-transform group-open:rotate-180" style={{ color: 'var(--st-sub)' }} />
      </summary>
      <div className="mt-2">
        {link('/history/timeline', '연표', '시대가 어떻게 이어지는지 한 줄로 보기')}
        {link('/study/subjects', '과목과 시험 목표', '학습 시간, 지텔프 보관함, 다음 과목')}
        {link('/ai', 'AI 개발 공부', '원할 때 직접 시작')}
        <div className="st-row flex-col !items-stretch gap-2">
          <span className="text-[16px] font-semibold">ChatGPT에 보낼 요청문</span>
          <button className="st-btn w-full" onClick={() => copy('daily', buildDailyPrompt())}>
            <Copy size={17} /> {copied === 'daily' ? '복사했어요' : '매일 자동으로 문제 채우기'}
          </button>
          <button className="st-btn w-full" onClick={() => copy('need', buildNeedPrompt(model, h.today, (c) => h.stockReady || c.source !== 'site'))}>
            <Copy size={17} /> {copied === 'need' ? '복사했어요' : '지금 약한 개념 문제 20개 만들기'}
          </button>
          <span className="st-sub text-[14px] leading-relaxed">매일 요청문은 처음 한 번만 예약해 두면 돼요. 그날 만들 개념과 문제 수는 남은 날짜와 약점으로 자동 계산돼요.</span>
        </div>
        <div className="st-row !block">
          <p className="text-[16px] font-semibold">자세한 통계</p>
          <dl className="st-sub mt-1 space-y-1 text-[15px]">
            {(
              [
                ['공부한 개념', `${model.studied}개 (숙달 ${model.mastered}개)`],
                ['기초 문제 정답률', model.basic.pct != null ? `${model.basic.pct}% (${model.basic.n}개)` : '기록 없음'],
                ['실전 수준 학습 문제', model.deep.pct != null ? `${model.deep.n}개 중 ${model.deep.correct}개 정답` : '아직 풀지 않음'],
                ['ChatGPT가 등록한 문제', `${h.catalog.questions.filter((q) => q.source !== 'builtin' && !q.question_key.startsWith('mock_')).length}개`],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt>{k}</dt>
                <dd className="text-right" style={{ color: 'var(--st-ink)' }}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          {h.catalog.invalid.length > 0 && (
            <p className="mt-2 text-[14px]" style={{ color: 'var(--st-red)' }}>
              형식이 맞지 않아 숨긴 문제 {h.catalog.invalid.length}개: {h.catalog.invalid.slice(0, 3).map((x) => `${x.key} (${x.reason})`).join(', ')}
            </p>
          )}
        </div>
        <div className="mt-3">
          <StudyCheckCard />
        </div>
      </div>
    </details>
  )
}

/** 시험이 끝난 뒤: 결과를 남기고 다음 과목으로 */
function AfterExam() {
  const h = useHistory()
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <SaveLine />
      <Panel>
        <h1 className="text-[24px] font-bold leading-snug">{h.goal.exam_round ?? '한국사'} 시험이 끝났어요. 수고했어요</h1>
        <p className="st-body mt-3">그동안 배운 {h.model.learnedUnits}단원과 기록은 그대로 남아 있어요. 다시 볼 계획이면 다음 시험일로 바꾸고, 아니면 다음 과목으로 넘어가세요.</p>
        <div className="mt-4 grid gap-2">
          <Link to="/study/subjects" className="st-btn-main">
            다음 과목 정하기
          </Link>
          <Link to="/history/roadmap" className="st-btn">
            배운 내용 다시 보기
          </Link>
        </div>
      </Panel>
    </div>
  )
}
