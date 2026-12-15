import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Play, RotateCw, Flame, Clock, CalendarClock, Sparkles, ChevronRight, Copy, CheckCircle2, AlertTriangle } from 'lucide-react'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { useData } from '../hooks/useData'
import { Badge, Card, ErrorText, Field, Hint, Input, PageTitle, Progress, Stat } from '../components/ui'
import { BarSeries, LineSeries } from '../components/charts'
import { fmtFull, fmtMD, todayKST } from '../lib/date'
import { weekStats } from '../lib/domain'
import { CARD_MAP, CONCEPT_MAP, CURRICULUM, SUBJECTS } from './content'
import { MODE_INFO, analyze, buildPlan, describePlan, skillKey, skillScore } from './engine'
import { accuracyByDate, activeDates, dday, fmtHM, minutesByDay, monthly, secondsOn, streakDays, totalSeconds, wrongNotes } from './stats'
import type { SessionState, StudyMode } from './types'
import SETUP_SQL from '../../supabase/study_setup_all.sql?raw'
import { buildGptPrompt } from './gptPrompt'
import SkillPicker from './SkillPicker'
import { useMockSessions } from './MockHome'
import { usePlan } from './planHooks'
import { PHASE_LABEL, activeExam } from './goals'
import { useTodayStatus } from './TodayFlow'
import { diffDays } from '../lib/date'
import { CalendarRange } from 'lucide-react'
import { ClipboardCheck } from 'lucide-react'
import { FRESH_GPT } from './content'
import { SubjectHub } from '../subjects/SubjectHub'

export default function StudyHome() {
  const st = useStudy()
  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!st.ready) return <SetupNeeded />
  return <Home />
}

function Home() {
  const st = useStudy()
  const fit = useData()
  const today = todayKST()
  const { start, busy, err, active, resume } = useStartStudy()
  const a = useMemo(() => analyze(st.progress, today), [st.progress, today])
  const dailyPlan = useMemo(() => buildPlan('daily', st.profile.daily_goal_minutes, st.progress, today), [st.progress, st.profile.daily_goal_minutes, today])
  const dates = useMemo(() => activeDates(st.sessions, st.attempts), [st.sessions, st.attempts])
  const streak = streakDays(dates, today)
  const todaySec = secondsOn(st.sessions, today)
  const goalSec = st.profile.daily_goal_minutes * 60
  const notes = useMemo(() => wrongNotes(st.attempts), [st.attempts])
  const openNotes = notes.filter((n) => !n.resolved)
  const acc = accuracyByDate(st.attempts, 14, today)
  const mins = minutesByDay(st.sessions, 28, today)
  const months = monthly(st.sessions, st.attempts, 6, today)
  const baseline = st.records.filter((r) => r.attempts != null).reduce((s, r) => s + (r.category === 'practice_total' || r.category === 'basic_skill' ? r.attempts ?? 0 : 0), 0)
  const examD = dday(st.profile.exam_date, today)
  const gtelpD = dday(st.profile.gtelp_exam_date, today)
  const learned = CURRICULUM.filter((c) => st.progress.get(skillKey(c.key))?.status && st.progress.get(skillKey(c.key))!.status !== 'new')
  const engScore = Math.round(CURRICULUM.reduce((s, c) => s + skillScore(st.progress.get(skillKey(c.key))), 0) / CURRICULUM.length)
  const fitWeek = weekStats(today, fit.plans, fit.sessions, fit.settings, today)
  const activeState = active?.state as SessionState | undefined
  // 오늘의 공부를 끝냈거나 하루 목표 시간을 채웠으면 '완료' 표시 — 그래도 계속 학습 가능
  const dailyDone = st.sessions.some((s) => s.study_date === today && s.mode === 'daily' && s.status === 'completed') || todaySec >= goalSec
  const allExam = [...st.progress.values()].filter((p) => p.kind === 'skill')
  const examTotals = allExam.reduce((s, p) => ({ n: s.n + p.exam_attempts, c: s.c + p.exam_correct }), { n: 0, c: 0 })
  const basicTotals = allExam.reduce((s, p) => ({ n: s.n + p.basic_attempts, c: s.c + p.basic_correct }), { n: 0, c: 0 })

  const hasPlan = st.planReady && !!activeExam(st.exams, today)

  return (
    <div className="space-y-4">
      <PageTitle title="경찰공무원 준비" sub={`${st.profile.exam_name} · ${fmtFull(today)}`} />

      {/* 과목별 오늘의 공부 순서 (지텔프 · 한국사 · AI) */}
      <SubjectHub />

      {/* 시험 목표 기반 계획이 없을 때만 설정 안내 */}
      {!hasPlan && <PlanEntry />}

      {/* 오늘의 공부 */}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        {hasPlan ? (
          <TodayHero />
        ) : (
        <section className="card overflow-hidden">
          <div className="bg-blue-600 p-5 text-white dark:bg-blue-700">
            <div className="text-sm opacity-90">{dailyDone ? '추가로 하면 좋은 공부' : '오늘 해야 할 공부'}</div>
            <ul className="mt-2 space-y-1 text-[15px]">
              {describePlan(dailyPlan).map((l) => (
                <li key={l} className="flex gap-2"><span className="opacity-70">•</span>{l}</li>
              ))}
            </ul>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              {active ? (
                <>
                  <button className="btn flex-1 bg-white py-3 text-base font-semibold text-blue-700 hover:bg-blue-50" onClick={resume}>
                    <Play size={18} /> 이어서 하기 ({activeState?.doneSteps}/{activeState?.totalSteps})
                  </button>
                  <button className="btn border border-white/40 py-3 text-white hover:bg-white/10" disabled={busy} onClick={() => start('daily')}>
                    <RotateCw size={16} /> 새로 시작
                  </button>
                </>
              ) : dailyDone ? (
                <>
                  <div className="flex flex-1 items-center gap-2 rounded-lg bg-white/15 px-3 py-3 font-semibold">
                    <CheckCircle2 size={18} /> 오늘의 공부 완료!
                  </div>
                  <button className="btn bg-white py-3 font-semibold text-blue-700 hover:bg-blue-50" disabled={busy} onClick={() => start('daily')}>
                    <Play size={16} /> 추가 학습 계속하기
                  </button>
                  <a href="#skills" className="btn border border-white/40 py-3 text-white hover:bg-white/10">유형 골라서 하기</a>
                </>
              ) : (
                <button className="btn flex-1 bg-white py-3.5 text-base font-semibold text-blue-700 hover:bg-blue-50" disabled={busy} onClick={() => start('daily')}>
                  <Play size={18} /> 오늘의 공부 시작 · {st.profile.daily_goal_minutes}분
                </button>
              )}
            </div>
            {active && <div className="mt-2 text-xs opacity-80">{MODE_INFO[active.mode].label} · {fmtMD(active.study_date)}에 시작한 학습을 그대로 이어서 해요.</div>}
          </div>
          <div className="p-4">
            <div className="mb-1 flex justify-between text-xs text-zinc-500">
              <span>오늘 공부 {fmtHM(todaySec)} / 목표 {st.profile.daily_goal_minutes}분</span>
              <span>{Math.min(100, Math.round((todaySec / goalSec) * 100))}%</span>
            </div>
            <Progress value={todaySec / goalSec} />
            <ErrorText>{err}</ErrorText>
          </div>
        </section>
        )}

        <Card title="자투리 시간 학습" sub="시간만 고르면 바로 시작">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {(['m3', 'm5', 'm10', 'm30', 'm60'] as StudyMode[]).map((m) => (
              <button key={m} disabled={busy} onClick={() => start(m)} className="rounded-xl border border-zinc-200 p-3 text-left hover:border-blue-400 hover:bg-blue-50/50 dark:border-zinc-700 dark:hover:bg-blue-950/30">
                <div className="text-lg font-bold">{MODE_INFO[m].label}</div>
                <div className="text-xs text-zinc-500">{MODE_INFO[m].desc}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <MockEntry />

      {/* 핵심 지표 */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card><Stat label="연속 공부 일수" value={streak} unit="일" hint={<span className="inline-flex items-center gap-1"><Flame size={12} />{dates.has(today) ? '오늘 완료' : '오늘 아직'}</span>} /></Card>
        <Card><Stat label="누적 공부 시간" value={fmtHM(totalSeconds(st.sessions))} hint={<span className="inline-flex items-center gap-1"><Clock size={12} />사이트에서 측정한 시간</span>} /></Card>
        <Card><Stat label="누적 문제 풀이" value={st.totalAttempts + baseline} unit="문제" hint={`사이트 ${st.totalAttempts} + 초기 기록 ${baseline}`} /></Card>
        <Card>
          <Stat
            label="시험까지"
            value={examD != null ? (examD >= 0 ? `D-${examD}` : '지남') : '-'}
            hint={gtelpD != null ? `지텔프 D-${gtelpD}` : st.profile.exam_date ? fmtMD(st.profile.exam_date) : '아래 설정에서 시험일 입력'}
          />
        </Card>
      </div>

      <GptCard />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="오늘 복습해야 할 개념" sub="1일 → 3일 → 7일 → 14일 → 30일 간격">
          {a.dueSkills.length + a.dueCards.length === 0 ? (
            <p className="text-sm text-zinc-500">오늘 예정된 복습이 없어요.</p>
          ) : (
            <div className="space-y-2">
              {a.dueSkills.map((s) => (
                <div key={s} className="flex items-center gap-2 text-sm">
                  <CalendarClock size={15} className="text-amber-500" />
                  <span className="flex-1 font-medium">{CONCEPT_MAP.get(s)!.title}</span>
                  {st.progress.get(skillKey(s))?.weak && <Badge tone="bad">취약</Badge>}
                </div>
              ))}
              {a.dueCards.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {a.dueCards.map((k) => (
                    <Badge key={k} tone={st.progress.get(`card:${k}`)?.weak ? 'bad' : 'neutral'}>{CARD_MAP.get(k)!.word}</Badge>
                  ))}
                </div>
              )}
              <button className="btn-outline mt-2 w-full" disabled={busy} onClick={() => start('m3')}>3분 복습 바로 하기</button>
            </div>
          )}
        </Card>

        <Card title="취약 유형 · 오답노트" action={<Link to="/study/notes" className="btn-ghost px-2 py-1 text-xs">오답노트 {openNotes.length}<ChevronRight size={14} /></Link>}>
          {a.weakSkills.length === 0 ? (
            <p className="text-sm text-zinc-500">아직 판단할 기록이 부족해요.</p>
          ) : (
            <ul className="space-y-2">
              {a.weakSkills.slice(0, 4).map((s) => {
                const p = st.progress.get(skillKey(s))!
                return (
                  <li key={s} className="flex items-center gap-2 text-sm">
                    <AlertTriangle size={15} className={p.weak ? 'text-red-500' : 'text-zinc-300'} />
                    <span className="flex-1">{CONCEPT_MAP.get(s)!.title}</span>
                    <span className="text-xs tabular-nums text-zinc-500">숙련도 {skillScore(p)}</span>
                    <button className="btn-ghost px-2 py-1 text-xs" disabled={busy} onClick={() => start('retry', s)}>연습</button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <SkillPicker />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="날짜별 정답률 (최근 14일)" sub={`기초 ${basicTotals.n ? Math.round((basicTotals.c / basicTotals.n) * 100) : '-'}% · 실전 ${examTotals.n ? Math.round((examTotals.c / examTotals.n) * 100) : '-'}% — 따로 관리`}>
          {acc.some((x) => x.n) ? (
            <LineSeries
              data={acc}
              x="date"
              xFormat={fmtMD}
              yDomain={[0, 100]}
              series={[
                { key: 'basic', label: '기초 학습', color: 'var(--c-strength)' },
                { key: 'exam', label: '실전 · 모의고사', color: 'var(--c-4)' },
              ]}
              valueFormat={(v) => `${v}%`}
            />
          ) : (
            <p className="text-sm text-zinc-500">문제를 풀면 날짜별 정답률이 표시돼요.</p>
          )}
        </Card>
        <Card title="주간 학습 기록 (최근 4주)" sub="하루 공부 시간(분)">
          <BarSeries data={mins} x="date" xFormat={fmtMD} series={[{ key: 'min', label: '공부 시간', color: 'var(--c-run)' }]} reference={{ y: st.profile.daily_goal_minutes, label: `목표 ${st.profile.daily_goal_minutes}분` }} valueFormat={(v) => `${v}분`} height={200} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="월간 학습 기록">
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[360px]">
              <thead className="border-y border-zinc-100 dark:border-zinc-800">
                <tr>
                  <th className="th pl-4">월</th>
                  <th className="th text-right">공부일</th>
                  <th className="th text-right">시간</th>
                  <th className="th text-right">문제</th>
                  <th className="th pr-4 text-right">정답률</th>
                </tr>
              </thead>
              <tbody>
                {[...months].reverse().map((m) => (
                  <tr key={m.month} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                    <td className="td pl-4">{Number(m.month.slice(5))}월</td>
                    <td className="td text-right tabular-nums">{m.days}일</td>
                    <td className="td text-right tabular-nums">{fmtHM(m.min * 60)}</td>
                    <td className="td text-right tabular-nums">{m.questions}</td>
                    <td className="td pr-4 text-right tabular-nums">{m.rate != null ? `${m.rate}%` : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="과목별 학습 진도" sub="순경 공채: 헌법·형사법·경찰학 필기 + 한국사·영어 검정제 + 체력">
          <ul className="space-y-3">
            {SUBJECTS.map((s) => (
              <li key={s.key} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-medium">{s.name}</span>
                  <Badge>{s.kind}</Badge>
                </div>
                {s.key === 'english' ? (
                  <div className="mt-1">
                    <Progress value={engScore / 100} />
                    <div className="mt-0.5 text-[11px] text-zinc-500">문법 {learned.length}/{CURRICULUM.length}개 유형 시작 · 평균 숙련도 {engScore} · 독해·청취 콘텐츠는 아직 없음</div>
                  </div>
                ) : s.key === 'fitness' ? (
                  <div className="mt-1">
                    <Progress value={fitWeek.rate} color="var(--c-run)" />
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      이번 주 운동 달성률 {Math.round(fitWeek.rate * 100)}% (운동 기록 연동) · <Link to="/" className="underline">운동 대시보드</Link>
                    </div>
                  </div>
                ) : (
                  <div className="mt-0.5 text-[11px] text-zinc-500">학습 콘텐츠 준비 전 — 진도 0%</div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {st.records.length > 0 && (
        <Card title="초기 학습 기록" sub="사이트 밖에서 진행한 기록 (자체 제작 문제 기준 · 실제 시험 예상 점수 아님)">
          <ul className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
            {st.records.map((r) => (
              <li key={r.id} className="flex items-center gap-2 py-2">
                <span className="flex-1">{r.label ?? r.category}</span>
                <span className="tabular-nums text-zinc-500">
                  {r.attempts != null ? `${r.correct}/${r.attempts} (${Math.round(((r.correct ?? 0) / r.attempts) * 100)}%)` : r.notes}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ProfileForm key={JSON.stringify(st.profile)} />
      <Hint>모든 기록은 Supabase에 계정별로 저장되어 휴대폰·PC 어디서 접속해도 이어집니다. 문제와 설명은 사이트에 직접 작성된 문제은행이며, AI가 실시간으로 생성하지 않습니다.</Hint>
    </div>
  )
}

/** 오늘의 학습 시작 — 버튼 하나로 오늘 계획을 순서대로 진행 */
function TodayHero() {
  const nav = useNavigate()
  const st = useStudy()
  const { plan, active, done, started, next } = useTodayStatus()
  const { exam, todayPlan, today } = plan
  const sec = st.sessions.filter((x) => x.study_date === today).reduce((a, x) => a + (x.active_seconds ?? 0), 0)
  const all = active.length > 0 && done.length === active.length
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
          {todayPlan ? `${active.length}개 항목 · ${todayPlan.planned_minutes}분${todayPlan.ai_minutes ? ` + AI ${todayPlan.ai_minutes}분` : ''}` : ''}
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
            완료 {done.length}/{active.length} · 시험 공부 {Math.round(sec / 60)}/{todayPlan?.planned_minutes ?? 0}분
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

function PlanEntry() {
  const st = useStudy()
  const plan = usePlan()
  if (!st.planReady)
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
  const g = plan.exam
  const p = plan.todayPlan
  const tasks = p ? plan.tasksOf(p.id).filter((t) => t.kind !== 'ai' && t.kind !== 'exam') : []
  const done = tasks.filter((t) => plan.evalOf(t).p >= 1).length
  const sec = st.sessions.filter((x) => x.study_date === plan.today).reduce((a, x) => a + (x.active_seconds ?? 0), 0)
  const next = tasks.find((t) => plan.evalOf(t).p < 1)
  return (
    <Link to="/study/plan" className="card block p-4 hover:border-zinc-400 dark:hover:border-zinc-600">
      <div className="flex items-center gap-3">
        <CalendarRange size={26} className="shrink-0 text-blue-600" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold">{g ? `${g.exam_name} · D-${diffDays(g.exam_date, plan.today)}` : '시험 목표 · 학습 캘린더'}</div>
          <div className="truncate text-xs text-zinc-500">
            {g && p ? `${PHASE_LABEL[p.phase] ?? p.phase} · 영어 ${Math.round(sec / 60)}/${p.planned_minutes}분 · 항목 ${done}/${tasks.length}${next ? ` · 다음: ${next.title}` : ''}` : g ? '오늘 계획을 만드는 중…' : '시험 목표를 추가하면 날짜별 계획이 만들어져요'}
          </div>
        </div>
        <span className="btn-primary pointer-events-none shrink-0">계획 보기</span>
      </div>
      {g && p && <Progress value={tasks.length ? done / tasks.length : 0} className="mt-3" color="var(--c-run)" />}
    </Link>
  )
}

function MockEntry() {
  const st = useStudy()
  const mocks = useMockSessions()
  const done = mocks.filter((m) => m.state.submittedAt).sort((a, b) => a.state.submittedAt!.localeCompare(b.state.submittedAt!))
  const last = done.at(-1)?.state.result
  const open = mocks.find((m) => !m.state.submittedAt)
  const batches = st.extra?.mockBatches ?? []
  const untaken = batches.filter((b) => !done.some((m) => m.state.batch === b.batch)).length
  return (
    <Link to={open ? `/study/mock/${open.id}` : '/study/mock'} className="card flex items-center gap-3 p-4 transition-colors hover:border-zinc-400 dark:hover:border-zinc-600">
      <ClipboardCheck size={26} className="shrink-0 text-zinc-700 dark:text-zinc-300" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">G-TELP 실전 모의고사</div>
        <div className="truncate text-xs text-zinc-500">
          {open ? '진행 중인 모의고사가 있어요 — 이어서 풀기' : `문법 26문항 · 20분 · 회차 ${batches.length}개${untaken ? ` (미응시 ${untaken})` : ''}`}
          {last && ` · 최근 ${last.score}점 (${last.correct}/${last.total})`}
        </div>
      </div>
      <span className="btn-primary pointer-events-none shrink-0">{open ? '이어서' : '시작'}</span>
    </Link>
  )
}

function GptCard() {
  const st = useStudy()
  const { start, busy } = useStartStudy()
  const [copied, setCopied] = useState(false)
  const [show, setShow] = useState(false)
  const today = todayKST()
  const prompt = useMemo(() => buildGptPrompt(st.progress, st.attempts, today), [st.progress, st.attempts, today])
  const ex = st.extra
  const fresh = FRESH_GPT.length
  return (
    <Card
      title={<span className="flex items-center gap-1.5"><Sparkles size={15} className="text-amber-500" />추가 문제 (ChatGPT · Claude)</span>}
      sub="Claude가 사이트에 넣어 둔 문제와, ChatGPT에 요청문을 보내 DB에 넣은 문제가 여기서 출제돼요 (API 비용 없음)"
    >
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">오늘 받은 문제</div><div className="text-lg font-semibold">{ex?.today ?? 0}</div></div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">아직 안 푼 문제</div><div className="text-lg font-semibold">{fresh}</div></div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">전체</div><div className="text-lg font-semibold">{ex?.added ?? 0}</div></div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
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
          {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? '복사됨 — ChatGPT에 붙여넣기' : 'ChatGPT 요청문 복사'}
        </button>
        <button className="btn-primary" disabled={busy || fresh === 0} onClick={() => start('gpt')}>
          <Play size={15} /> 새 문제 풀기 ({fresh})
        </button>
      </div>
      <button className="mt-2 text-xs text-zinc-500 underline" onClick={() => setShow((v) => !v)}>{show ? '요청문 닫기' : '요청문 보기'}</button>
      {show && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>}
      {ex && ex.invalid.length > 0 && (
        <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="mb-1 font-semibold">형식이 맞지 않아 출제하지 않은 문제 {ex.invalid.length}개</div>
          <ul className="space-y-0.5">
            {ex.invalid.slice(0, 5).map((x) => (
              <li key={x.id} className="truncate">· {x.reason} — {x.text}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 text-[11px] text-zinc-500">아직 안 푼 ChatGPT 문제는 '오늘의 공부'에도 자동으로 들어가고, 같은 유형 문제를 고를 때 먼저 나와요.</p>
    </Card>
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
    <details className="card p-4" open={!p.exam_date}>
      <summary className="cursor-pointer text-sm font-semibold">시험일 · 목표 설정</summary>
      <form onSubmit={submit} className="mt-3 space-y-3">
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
    </details>
  )
}

function SetupNeeded() {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-4">
      <PageTitle title="경찰공무원 준비" />
      <Card title="학습 데이터베이스 설정이 한 번 필요해요" sub="기존 운동 테이블·데이터는 건드리지 않고 학습용 테이블 5개만 추가합니다.">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">
          <li>아래 <b>SQL 복사</b>를 누르세요.</li>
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
