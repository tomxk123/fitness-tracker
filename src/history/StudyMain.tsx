// 공부 탭 첫 화면 — 3초 안에 오늘 할 일을 알고 바로 시작
// 순서: 시험까지 남은 날·목표 → 시작 버튼 → 오늘 할 공부 → 진도 → 복습·약점 → 모의고사 → 이번 주
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, ChevronDown, ChevronRight, Copy, Play } from 'lucide-react'
import { cx } from '../components/ui'
import { diffDays, parseYMD, weekdayKo } from '../lib/date'
import { useStudyDays, StudyCheckCard } from '../subjects/StudyCheck'
import { streakOf, thisWeek } from '../subjects/studyDays'
import { EXAM_APPLY, EXAM_SITE, MINUTE_LABEL, MINUTE_MODES, UNIT_DEF_MAP } from './curriculum'
import { buildDailyPrompt, buildUnitPrompt } from './gptPrompt'
import { STATUS_LABEL, UNIT_STATUS_LABEL, dueForecast, type UnitStatus } from './model'
import { examEstimate, gradeName, submitted } from './mock'
import { defaultMinutes, firstUnitOf, nearestMode, planMinutes, planRows, replan } from './plan'
import { ScoreTrend } from './ScoreTrend'
import { SetupCard } from './SetupCard'
import { useTodayPlan } from './useTodayPlan'
import { openSession, useHistory } from './useHistory'
import { EraRuler, LoadingPage, Meter, Panel, PanelHead, Problem, SaveLine } from './ui'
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
  const { plan, pace, advice } = useTodayPlan(minutes)
  const title = (k: string) => model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? k
  const shown = open ? open.plan : plan
  const rows = useMemo(() => planRows(shown, title), [shown, model]) // eslint-disable-line react-hooks/exhaustive-deps
  const doneRows = open ? rows.filter((r) => r.to < open.state.idx).length : 0
  const leftMin = open ? open.plan.slice(open.state.idx).reduce((a, p) => a + p.minutes, 0) : planMinutes(plan)
  const est = examEstimate(h.mockAttempts, today)
  const first = firstUnitOf(open ? open.plan.slice(open.state.idx) : plan)
  const nextKey = first?.key ?? model.nextUnit?.key ?? null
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
  const reviewQ = shown.flatMap((p) => (p.kind === 'quiz' && p.mode === 'review' ? p.questions : []))
  const reviewN = new Set(reviewQ.map((k) => h.catalog.qmap.get(k)?.concept_key).filter(Boolean)).size
  const reviewMock = reviewQ.filter((k) => k.startsWith('mock_')).length
  const reviewNote = [reviewN && reviewN < model.due.length ? `급한 개념 ${reviewN}개` : '', reviewMock ? `모의고사 오답 ${reviewMock}문제` : ''].filter(Boolean)
  const facts: { label: string; value: string; note?: string; to?: string }[] = [
    { label: '오늘의 복습', value: `${model.due.length}개 개념`, note: reviewNote.length ? `이번 학습에는 ${reviewNote.join(', ')}` : undefined, to: '/history/notes' },
    { label: first?.preview ? '다음 학습 (예습)' : '다음 학습', value: nextKey ? title(nextKey) : '새 단원 없음', to: nextKey ? `/history/unit/${nextKey}` : undefined },
  ]

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-6">
      <div className="space-y-4">
        <SaveLine />
        {/* ① ② 시험 · 시작 */}
        <section className="st-hero -mx-4 -mt-4 px-5 pb-6 pt-5 sm:mx-0 sm:mt-0 sm:rounded-3xl sm:px-7 sm:pt-6" style={{ background: 'var(--st-navy)', color: 'var(--st-on)' }}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[15px]" style={{ color: 'var(--st-on2)' }}>
                한국사 심화 {goal.exam_round ?? ''}
                {goal.exam_date ? `, ${md(goal.exam_date)} ${weekdayKo(goal.exam_date)}요일` : ''}
              </p>
              <h1 className="text-[46px] font-extrabold leading-none tracking-tight">{daysLeft == null ? '시험일 미정' : daysLeft === 0 ? '오늘 시험' : `D-${daysLeft}`}</h1>
            </div>
            <div className="pb-0.5 text-right">
              <p className="whitespace-nowrap text-[20px] font-bold leading-tight">목표 {goal.target_score}점</p>
              <p className="whitespace-nowrap text-[14px]" style={{ color: 'var(--st-on2)' }}>
                합격선 60점
              </p>
            </div>
          </div>
          <Link to="/history/roadmap" className="mt-5 block" aria-label="시대 로드맵 열기">
            <EraRuler units={model.units} currentKey={nextKey} />
          </Link>
          {daysLeft === 0 ? (
            <p className="mt-5 text-[17px] leading-relaxed">오늘은 새로 외우지 말고 신분증과 수험표를 챙기세요. 시험장까지 가는 동안 핵심 요약만 가볍게 보면 충분해요.</p>
          ) : null}
          <button onClick={start} disabled={!open && !plan.length} className="mt-5 flex min-h-[64px] w-full items-center gap-3 rounded-2xl px-5 text-left transition-opacity hover:opacity-95 disabled:opacity-50" style={{ background: 'var(--st-go)', color: 'var(--st-ongo)' }}>
            <Play size={24} fill="currentColor" className="shrink-0" />
            <span className="flex-1 whitespace-nowrap text-[19px] font-extrabold tracking-tight min-[350px]:text-[21px]">{open ? '이어서 학습하기' : daysLeft === 0 ? '핵심 요약 보기' : doneToday ? '조금 더 공부하기' : '오늘의 학습 시작'}</span>
            <span className="text-[18px] font-bold tabular-nums">{open ? `${doneRows}/${rows.length}단계` : `${minutes}분`}</span>
          </button>
          <div id="time" className="mt-3 grid grid-cols-3 gap-1.5 min-[350px]:grid-cols-6" role="radiogroup" aria-label="학습 시간">
            {MINUTE_MODES.map((m) => (
              <button key={m} role="radio" aria-checked={minutes === m} onClick={() => pick(m)} className="min-h-[46px] rounded-xl text-[15px] font-semibold tabular-nums tracking-tight" style={minutes === m ? { background: 'var(--st-on)', color: 'var(--st-navy)' } : { background: 'rgba(255,255,255,.12)', color: 'var(--st-on)' }}>
                {m}분
              </button>
            ))}
          </div>
          <p className="mt-2 text-[14px]" style={{ color: 'var(--st-on2)' }}>
            {daysLeft === 0 ? '중요한 단원과 약한 단원부터' : `${MINUTE_LABEL[minutes]} 학습`}
            {open ? `, 남은 분량 약 ${leftMin}분` : plan.length ? (leftMin < minutes * 0.75 ? `. 지금 등록된 자료로는 약 ${leftMin}분이면 끝나요` : `, 내 속도로 약 ${leftMin}분`) : ''}
          </p>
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

        <ApplyNotice examDate={goal.exam_date} today={today} when="open" />

        {/* ③ 오늘 할 공부 + 한눈에 보는 현황 */}
        <Panel>
          {doneToday && !open && (
            <p className="mb-2 flex items-center gap-2 text-[16px] font-bold" style={{ color: 'var(--st-green)' }}>
              <Check size={20} strokeWidth={3} /> 오늘 학습을 마쳤어요
              <Link to="/history/today" className="ml-auto text-[15px] font-semibold underline">
                결과 보기
              </Link>
            </p>
          )}
          <div>
            {facts.map((f) => (
              <Fact key={f.label} {...f} />
            ))}
            <Fact label="전체 진도" value={`${model.learnedUnits} / ${model.units.length}단원`} to="/history/roadmap" />
            <Fact label="기초 학습 정답률" value={model.basic.pct != null ? `${model.basic.pct}%` : '기록 없음'} note={model.basic.n ? `쉬운 기초 문제 ${model.basic.n}개 기준` : undefined} />
            <Fact label="실전 예상 점수" value={est ? `${est.score}점` : '측정 전'} note={est ? (est.n > 1 ? `최근 모의고사 ${est.n}회 평균 (${est.min}~${est.max}점), ${gradeName(est.score)} 수준` : '모의고사 1회 결과') : '50문항 모의고사를 보면 나와요'} to="/history/mock" />
          </div>
          <details className="group mt-1 border-t pt-1" style={{ borderColor: 'var(--st-line)' }}>
            <summary className="flex min-h-[48px] items-center gap-2 text-[16px] font-semibold">
              오늘 순서
              <span className="st-sub text-[15px] font-normal">
                {rows.length}단계, 약 {planMinutes(shown)}분
              </span>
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
        <MaterialNotice open={!!open} />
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

function Fact({ label, value, note, to }: { label: string; value: string; note?: string; to?: string }) {
  const body = (
    <>
      <span className="min-w-0 flex-1 text-[16px]">
        {label}
        {note && <span className="st-sub block text-[14px] leading-snug">{note}</span>}
      </span>
      <span className="max-w-[58%] text-right text-[18px] font-bold leading-snug">{value}</span>
      {to && <ChevronRight size={18} className="shrink-0" style={{ color: 'var(--st-sub)' }} aria-hidden />}
    </>
  )
  return to ? (
    <Link to={to} className="st-row">
      {body}
    </Link>
  ) : (
    <div className="st-row pr-[26px]">{body}</div>
  )
}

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

/** 자료가 모자랄 때만: 공부는 계속할 수 있고, 요청문 한 번이면 채워짐 */
function MaterialNotice({ open }: { open: boolean }) {
  const h = useHistory()
  const { copied, copy } = useCopy()
  const ready = h.model.readyUnits.length
  if (ready >= 2 || open) return null
  return (
    <Panel>
      <PanelHead title={ready ? '다음에 배울 자료가 1단원 남았어요' : '다음 단원 자료를 기다리는 중이에요'} />
      <p className="st-sub text-[15px] leading-relaxed">
        {ready ? '끊기지 않게 미리 채워 두세요.' : '그동안은 사이트에 들어 있는 핵심 요약으로 예습해요. ChatGPT에 요청문을 보내면 이야기와 문제가 바로 채워져요.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="st-btn" onClick={() => copy('unit', buildUnitPrompt(h.catalog, h.model, h.today, 3))}>
          <Copy size={17} /> {copied === 'unit' ? '복사했어요. ChatGPT에 붙여 넣으세요' : 'ChatGPT 요청문 복사'}
        </button>
      </div>
    </Panel>
  )
}

function ProgressPanel({ pace }: { pace: ReturnType<typeof useTodayPlan>['pace'] }) {
  const { model, minutesOf } = useHistory()
  const total = model.units.length
  const counts = model.units.reduce<Record<UnitStatus, number>>((a, u) => ({ ...a, [u.status]: a[u.status] + 1 }), { done: 0, review: 0, learning: 0, todo: 0, preparing: 0 })
  return (
    <Panel>
      <PanelHead title="전체 커리큘럼 진도" right={<Link to="/history/roadmap" className="st-link min-h-0">로드맵</Link>} />
      <Meter
        className="h-3.5"
        label={`전체 ${total}단원 중 배운 단원 ${model.learnedUnits}, 숙달한 단원 ${model.masteredUnits}`}
        parts={[
          { value: model.masteredUnits / total, color: 'var(--st-mastered)' },
          { value: (model.learnedUnits - model.masteredUnits) / total, color: 'var(--st-learned)' },
        ]}
      />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['배운 단원', model.learnedUnits, 'var(--st-learned)'],
          ['숙달한 단원', model.masteredUnits, 'var(--st-mastered)'],
          ['남은 단원', total - model.learnedUnits, 'var(--st-soft)'],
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
        {pace.phase === 'final'
          ? '시험 일주일 전이라 새 단원 대신 복습과 심화 문제, 핵심 요약으로 마무리해요.'
          : pace.remaining === 0
            ? '모든 단원을 마쳤어요. 이제 복습과 실전 문제로 점수를 올려요.'
            : pace.finishOn && pace.perDay != null
              ? pace.behind
                ? `평일 ${minutesOf.weekday}분, 주말 ${minutesOf.weekend}분으로는 시험 전에 다 배우기 빠듯해요. 하루 시간을 조금 늘리거나, 남은 단원은 핵심 요약으로 압축해서 볼게요.`
                : `하루 평균 ${pace.perDay.toFixed(1)}단원씩, ${md(pace.finishOn)}까지 모두 배우고 ${pace.reserve}일 동안 총정리해요. 하루 쉬어도 밀리지 않게 매일 다시 나눠요.`
              : '시험일을 정하면 하루 분량을 나눠 드려요.'}
      </p>
      <p className="st-sub mt-2 text-[14px]">
        {(Object.keys(counts) as UnitStatus[])
          .filter((k) => counts[k] > 0)
          .map((k) => `${UNIT_STATUS_LABEL[k]} ${counts[k]}`)
          .join(', ')}
      </p>
    </Panel>
  )
}

function ReviewPanel() {
  const { model } = useHistory()
  const fc = dueForecast(model)
  const max = Math.max(1, ...fc.map((d) => d.n))
  const weak = model.weak.slice(0, 3)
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
          이번 주 모의고사 보러 가기
        </Link>
      ) : advice.startOn ? (
        <p className="st-sub mt-3 text-[15px]">{rows.length ? `다음 모의고사는 ${md(advice.startOn)}쯤이 좋아요.` : `진도가 쌓이는 ${md(advice.startOn)}부터 일주일에 한 번 보면 좋아요. 지금 실력이 궁금하면 언제든 볼 수 있어요.`}</p>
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
          <button className="st-btn w-full" onClick={() => copy('unit', buildUnitPrompt(h.catalog, model, h.today, 3))}>
            <Copy size={17} /> {copied === 'unit' ? '복사했어요' : '다음 단원 3개 만들기'}
          </button>
        </div>
        <div className="st-row !block">
          <p className="text-[16px] font-semibold">자세한 통계</p>
          <dl className="st-sub mt-1 space-y-1 text-[15px]">
            {(
              [
                ['익힌 개념', `${model.studied}개 (숙달 ${model.mastered}개)`],
                ['심화 수준 학습 문제', model.deep.pct != null ? `${model.deep.n}개 중 ${model.deep.correct}개 정답` : '아직 풀지 않음'],
                ['등록된 자료', `${h.catalog.units.length}단원, 문제 ${h.catalog.questions.length}개`],
                ['아직 안 푼 문제', `${model.list.reduce((a, m) => a + m.unseen[1] + m.unseen[2] + m.unseen[3] + m.unseen[4], 0)}개`],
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
