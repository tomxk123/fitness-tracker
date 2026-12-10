import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, BrainCircuit, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardCheck, Copy, Headphones, Lock, LockOpen, Pencil, Play, Plus, RefreshCw, Repeat, Target, Trash2, Trophy, XCircle } from 'lucide-react'
import { Badge, Card, ErrorText, Field, Hint, Input, Modal, PageTitle, Progress, Segmented, Select, Textarea, cx } from '../components/ui'
import { addDays, addMonths, diffDays, fmtDateTimeKST, fmtFull, fmtMD, monthGrid, monthStart, weekDays, weekStart, weekdayKo } from '../lib/date'
import PLAN_SQL from '../../supabase/07_study_plan.sql?raw'
import { studyApi, useStudy, normExam } from './useStudy'
import { usePlan, useRecalc, useStartTask } from './planHooks'
import { SECTION_LABEL, SECTION_TOTAL, SKILL_STATE_LABEL, dayAttempts, daySeconds, defaultStrategy, grammarNeeded, phasesOf, type Section } from './planner'
import { AREA_LABEL, EXAM_TYPE_LABEL, KIND_LABEL, PHASE_LABEL, PREP_LABEL, PRIORITY_LABEL, isOpenExam, type Area, type DailyPlan, type ExamType, type PlanTask, type PrepStatus, type StudyExam, type TaskKind } from './goals'
import { CONCEPT_MAP, CURRICULUM } from './content'
import { fmtHM } from './stats'

type Plan = ReturnType<typeof usePlan>

const PHASE_COLOR: Record<string, string> = {
  foundation: 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200',
  practice: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
  mock: 'bg-orange-100 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200',
  eve: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
  exam: 'bg-red-600 text-white',
  general: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
}
const ICON: Partial<Record<TaskKind, typeof Play>> = { review: Repeat, wrong: XCircle, learn: BookOpen, focus: Target, mixed_review: Repeat, grammar_set: ClipboardCheck, mock: ClipboardCheck, full_mock: ClipboardCheck, listening: Headphones, reading: BookOpen, ai: BrainCircuit, exam: Trophy, formula: Repeat }

export default function StudyPlan() {
  const st = useStudy()
  const [examId, setExamId] = useState<string | null>(null)
  const [editExam, setEditExam] = useState<Partial<StudyExam> | null>(null)
  const plan = usePlan(examId)
  const back = (
    <Link to="/study" className="btn-ghost">
      <ArrowLeft size={16} />
      공부 탭
    </Link>
  )
  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!st.planReady) return <Setup back={back} />
  const { exam, today } = plan
  const open = st.exams.filter((g) => isOpenExam(g, today))

  return (
    <div className="space-y-4">
      <PageTitle title="시험 목표 · 학습 캘린더" sub="가장 가까운 시험에 맞춰 실제 학습 기록으로 날짜별 계획을 만들고 매일 다시 맞춰요" action={back} />
      <div className="flex flex-wrap items-center gap-2">
        {open.map((g) => (
          <button key={g.id} onClick={() => setExamId(g.id)} className={cx('rounded-full border px-3 py-1.5 text-sm', exam?.id === g.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-zinc-300 dark:border-zinc-700')}>
            {g.exam_name} · D-{diffDays(g.exam_date, today)}
          </button>
        ))}
        <button className="btn-outline px-3 py-1.5" onClick={() => setEditExam({})}>
          <Plus size={15} /> 시험 목표 추가
        </button>
      </div>

      {!exam ? (
        <Card>
          <p className="text-sm text-zinc-500">진행 중인 시험 목표가 없어요. 시험 목표를 추가하면 날짜별 계획이 자동으로 만들어져요.</p>
        </Card>
      ) : (
        <>
          <Dashboard plan={plan} onEdit={() => setEditExam(exam)} />
          <CalendarView plan={plan} />
          <SkillTable plan={plan} />
          <StrategyCard plan={plan} />
        </>
      )}

      <Card title="모든 시험 목표" sub="완료되지 않은 미래 시험 중 날짜가 가장 가까운 시험이 기본 학습 목표가 돼요">
        {st.exams.length === 0 ? (
          <p className="text-sm text-zinc-500">등록된 시험이 없어요.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {st.exams.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <b>{g.exam_name}</b> <span className="text-zinc-500">{fmtFull(g.exam_date)} · 중요도 {PRIORITY_LABEL[g.priority]}</span>
                </span>
                <Badge tone={g.prep_status === 'taken' ? 'good' : g.prep_status === 'cancelled' ? 'neutral' : 'info'}>{PREP_LABEL[g.prep_status]}</Badge>
                {g.result_score != null && <Badge tone={g.result_passed ? 'good' : g.result_passed === false ? 'bad' : 'neutral'}>결과 {g.result_score}점</Badge>}
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditExam(g)}>
                  <Pencil size={13} /> 수정
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ExamForm value={editExam} onClose={() => setEditExam(null)} />
    </div>
  )
}

// ───────────── 시험 준비 대시보드 ─────────────

function Dashboard({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const exam = plan.exam!
  const { ready, today } = plan
  const recalc = useRecalc()
  const startTask = useStartTask()
  const dd = diffDays(exam.exam_date, today)
  const full = ready.latestFull
  const target = exam.target_score
  const stretch = exam.stretch_score
  // 남은 학습량: 오늘~시험 전날 미완료 항목
  const remain = plan.tasks.filter((t) => t.plan_date >= today && t.plan_date < exam.exam_date && t.status === 'todo' && plan.evalOf(t).p < 1)
  const remainMin = remain.filter((t) => t.kind !== 'ai').reduce((a, t) => a + t.planned_minutes, 0)
  const byArea = (a: Area) => remain.filter((t) => t.area === a).length
  // 주간 달성률 (이번 주 월~오늘)
  const ws = weekStart(today)
  const weekTasks = plan.tasks.filter((t) => t.plan_date >= ws && t.plan_date <= today && t.kind !== 'ai' && t.status !== 'skipped')
  const weekDone = weekTasks.filter((t) => plan.evalOf(t).p >= 1).length
  const weekPlans = plan.plans.filter((p) => p.plan_date >= ws && p.plan_date <= today)
  const weekPlanned = weekPlans.reduce((a, p) => a + p.planned_minutes, 0)
  const weekActual = weekPlans.reduce((a, p) => a + daySeconds(plan.dayData, p.plan_date), 0)
  const todayTasks = plan.todayPlan ? plan.tasksOf(plan.todayPlan.id) : []
  const rec = todayTasks.find((t) => t.kind !== 'ai' && plan.evalOf(t).p < 1)
  const area = (s: Section) => ready[s]
  return (
    <section className="card overflow-hidden">
      <div className="bg-zinc-900 p-5 text-white dark:bg-zinc-800">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm opacity-80">
              기본 학습 목표 · {EXAM_TYPE_LABEL[exam.exam_type]} · 중요도 {PRIORITY_LABEL[exam.priority]} · {PREP_LABEL[exam.prep_status]}
            </div>
            <div className="mt-1 text-2xl font-bold">
              {exam.exam_name} <span className="text-amber-300">{dd === 0 ? 'D-Day' : `D-${dd}`}</span>
            </div>
            <div className="mt-1 text-sm opacity-90">
              {fmtFull(exam.exam_date)} · 목표 {target ?? '-'}점 이상{stretch != null && ` · 안정 ${stretch}점`} · 하루 {exam.daily_min_minutes}~{exam.daily_max_minutes}분
              {exam.ai_daily_minutes > 0 && ` + AI ${exam.ai_daily_minutes}분`}
            </div>
          </div>
          <button className="btn-ghost px-2 py-1 text-xs text-white hover:bg-white/10" onClick={onEdit}>
            <Pencil size={14} /> 수정
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 border-b border-zinc-100 p-4 text-sm dark:border-zinc-800 lg:grid-cols-4">
        <Metric label="최근 전 영역 모의고사" value={full ? `${full.total}점` : '미측정'} sub={full ? `${fmtMD(full.date)} · 문법 ${full.sections.grammar.score} / 청취 ${full.sections.listening.score} / 독해 ${full.sections.reading.score}` : '세 영역 결과를 입력하면 계산돼요'} />
        <Metric
          label="목표 대비"
          value={full && target != null ? `${full.total - target >= 0 ? '+' : ''}${full.total - target}점` : '미측정'}
          sub={full && stretch != null ? `안정 목표 대비 ${full.total - stretch >= 0 ? '+' : ''}${full.total - stretch}점` : '예상 점수는 임의로 만들지 않아요'}
          tone={full && target != null ? (full.total >= target ? 'good' : 'bad') : undefined}
        />
        <Metric label="시험일까지 남은 학습량" value={fmtHM(remainMin * 60)} sub={`문법 ${byArea('grammar')} · 청취 ${byArea('listening')} · 독해 ${byArea('reading')} · 전 영역 ${byArea('all')}개 항목`} />
        <Metric label="이번 주 계획 달성률" value={weekTasks.length ? `${Math.round((weekDone / weekTasks.length) * 100)}%` : '-'} sub={`항목 ${weekDone}/${weekTasks.length} · 시간 ${Math.round(weekActual / 60)}/${weekPlanned}분`} />
      </div>

      <div className="grid gap-3 border-b border-zinc-100 p-4 text-sm dark:border-zinc-800 sm:grid-cols-3">
        {(['grammar', 'listening', 'reading'] as Section[]).map((s) => {
          const a = area(s)
          return (
            <div key={s} className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/50">
              <div className="flex items-center justify-between">
                <span className="font-medium">{SECTION_LABEL[s]}</span>
                {a.measured ? <Badge tone="info">측정됨</Badge> : <Badge>미측정</Badge>}
              </div>
              <div className="mt-1 text-lg font-semibold tabular-nums">{a.measured && a.last ? `${a.last.score}점` : '미측정'}</div>
              <div className="text-[11px] text-zinc-500">
                {a.measured && a.last
                  ? `${fmtMD(a.last.date)} ${a.last.correct}/${a.last.total} · ${a.last.source}`
                  : a.n
                    ? `기록 ${a.n}문항뿐이라 판단하기 어려워요${s !== 'grammar' ? ' — 계획에 진단을 넣었어요' : ''}`
                    : s === 'grammar'
                      ? '문법 모의고사·실전형 26문제 기록 없음'
                      : '기록이 없어 계획에 진단을 먼저 넣었어요'}
              </div>
            </div>
          )
        })}
      </div>

      {exam.exam_type === 'gtelp' && target != null && (
        <div className="border-b border-zinc-100 p-4 text-sm dark:border-zinc-800">
          <div className="font-medium">G-TELP 총점 = 문법·청취·독해 점수의 평균</div>
          <table className="mt-2 w-full text-center text-xs tabular-nums">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-1 text-left font-normal">청취·독해 평균이</th>
                {[20, 30, 40].map((x) => (
                  <th key={x} className="font-normal">
                    {x}점이면
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[target, stretch].filter((t): t is number => t != null).map((t) => (
                <tr key={t} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="py-1.5 text-left">총점 {t}점에 필요한 문법</td>
                  {[20, 30, 40].map((x) => {
                    const need = grammarNeeded(t, x)
                    return (
                      <td key={x} className="font-semibold">
                        {need > 100 ? '불가' : `${Math.max(0, need)}점`}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs text-zinc-500">오늘의 추천 학습</div>
          <div className="font-semibold">{rec ? rec.title : todayTasks.length ? '오늘 계획을 모두 마쳤어요' : '오늘 계획 생성 중…'}</div>
          {rec?.note && <div className="text-xs text-zinc-500">{rec.note}</div>}
        </div>
        {rec && startTask.startable(rec) && (
          <button className="btn-primary" disabled={startTask.busy} onClick={() => startTask.start(rec)}>
            <Play size={15} /> 시작
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-4 py-2 text-[11px] text-zinc-500 dark:border-zinc-800">
        <RefreshCw size={12} />
        <span className="flex-1">
          자동 재계산: 사이트 접속 시(한국시간 날짜 기준 하루 1회) + 학습 세션 종료 후 · 마지막 {plan.settings?.last_recalc_at ? `${fmtDateTimeKST(plan.settings.last_recalc_at)} (${plan.settings.last_recalc_reason ?? ''})` : '없음'}
          {plan.settings?.auto_recalc === false && ' · 자동 재계산 꺼짐'}
          {recalc.msg && ` · ${recalc.msg}`}
        </span>
        <button className="btn-ghost px-2 py-1 text-xs" disabled={recalc.busy} onClick={() => recalc.run(exam, 'manual')}>
          {recalc.busy ? '계산 중…' : '지금 다시 계산'}
        </button>
      </div>
      <ErrorText>{startTask.err}</ErrorText>
    </section>
  )
}

function Metric({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div>
      <div className="text-xs text-zinc-500">{label}</div>
      <div className={cx('text-lg font-semibold tabular-nums', tone === 'good' && 'text-emerald-600', tone === 'bad' && 'text-red-600')}>{value}</div>
      {sub && <div className="text-[11px] text-zinc-500">{sub}</div>}
    </div>
  )
}

// ───────────── 월간·주간 캘린더 + 날짜 상세 ─────────────

function CalendarView({ plan }: { plan: Plan }) {
  const exam = plan.exam!
  const today = plan.today
  const [mode, setMode] = useState<'month' | 'week'>('week')
  const [cursor, setCursor] = useState(today)
  const [sel, setSel] = useState(today)
  const byDate = useMemo(() => new Map(plan.plans.map((p) => [p.plan_date, p])), [plan.plans])
  const days = mode === 'month' ? monthGrid(cursor) : weekDays(cursor)
  const mk = cursor.slice(0, 7)
  const move = (n: number) => setCursor(mode === 'month' ? addMonths(monthStart(cursor), n) : addDays(cursor, 7 * n))

  return (
    <Card
      title="학습 캘린더"
      sub={mode === 'month' ? `${Number(cursor.slice(5, 7))}월` : `${fmtMD(weekStart(cursor))} ~ ${fmtMD(addDays(weekStart(cursor), 6))}`}
      action={
        <div className="flex items-center gap-1">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'week', label: '주간' }, { value: 'month', label: '월간' }]} />
          <button className="btn-ghost p-1.5" onClick={() => move(-1)} aria-label="이전">
            <ChevronLeft size={16} />
          </button>
          <button className="btn-ghost p-1.5" onClick={() => move(1)} aria-label="다음">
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
          const p = byDate.get(d)
          const tasks = p ? plan.tasksOf(p.id).filter((t) => t.kind !== 'ai') : []
          const done = tasks.filter((t) => plan.evalOf(t).p >= 1).length
          const past = d < today
          const mark = p && past ? p.status : p && d === today && done && done === tasks.length ? 'done' : null
          return (
            <button
              key={d}
              onClick={() => setSel(d)}
              className={cx(
                'flex flex-col items-center justify-start rounded-lg px-0.5 pt-1 text-xs',
                mode === 'month' ? 'h-14 sm:h-16' : 'h-24 sm:h-28',
                mode === 'month' && !d.startsWith(mk) && 'opacity-30',
                p ? (past ? 'bg-zinc-100 dark:bg-zinc-800/70' : PHASE_COLOR[p.phase] ?? PHASE_COLOR.general) : '',
                d === today && 'ring-2 ring-blue-500',
                d === sel && 'outline outline-2 outline-zinc-900 dark:outline-white',
              )}
            >
              <span className="tabular-nums">{mode === 'week' ? `${fmtMD(d)}` : Number(d.slice(8))}</span>
              {d === exam.exam_date ? <span className="text-[10px] font-bold">시험</span> : p ? <span className="text-[10px] leading-tight opacity-80">{p.planned_minutes}분</span> : null}
              {p && tasks.length > 0 && d !== exam.exam_date && (
                <span className="text-[10px] leading-tight opacity-80">
                  {done}/{tasks.length}
                </span>
              )}
              {mode === 'week' && p && (
                <span className="mt-0.5 line-clamp-2 px-0.5 text-[9px] leading-tight opacity-80">{tasks.filter((t) => t.area !== 'grammar').map((t) => AREA_LABEL[t.area]).join('·') || '문법'}</span>
              )}
              {mark && mark !== 'planned' && <span className={cx('text-[10px]', mark === 'done' ? 'text-emerald-600' : mark === 'partial' ? 'text-amber-600' : 'text-red-500')}>{mark === 'done' ? '✓' : mark === 'partial' ? '△' : '✗'}</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        {['foundation', 'practice', 'mock', 'eve', 'exam'].map((k) => (
          <span key={k} className={cx('rounded px-1.5 py-0.5', PHASE_COLOR[k])}>
            {PHASE_LABEL[k]}
          </span>
        ))}
        <span className="text-zinc-500">· 지난날 ✓완료 △일부 ✗못 함</span>
      </div>
      <DayDetail plan={plan} date={sel} />
    </Card>
  )
}

function DayDetail({ plan, date }: { plan: Plan; date: string }) {
  const st = useStudy()
  const exam = plan.exam!
  const p = plan.plans.find((x) => x.plan_date === date)
  const tasks = p ? plan.tasksOf(p.id) : []
  const startTask = useStartTask()
  const [edit, setEdit] = useState<{ task: Partial<PlanTask>; plan: DailyPlan } | null>(null)
  const [result, setResult] = useState<PlanTask | null>(null)
  const isToday = date === plan.today
  const at = dayAttempts(plan.dayData, date).filter((a) => a.mode !== 'card')
  const sec = daySeconds(plan.dayData, date)
  const ai = plan.aiByDate.get(date) ?? 0
  const grammarSkills = [...new Set(tasks.flatMap((t) => t.skills))]
  const grammarCount = tasks.filter((t) => t.area === 'grammar').reduce((a, t) => a + (t.planned_count ?? 0), 0)
  const lr = tasks.filter((t) => t.area === 'listening' || t.area === 'reading' || t.area === 'all')
  const study = tasks.filter((t) => t.kind !== 'ai')
  const done = study.filter((t) => plan.evalOf(t).p >= 1).length

  const toggleLock = () => {
    if (!p) return
    const locked = !p.locked
    st.enqueue('계획 고정', async () => {
      await studyApi.updatePlan(p.id, { locked })
      await st.reloadPlan()
    })
  }

  return (
    <div className="mt-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-semibold">
          {fmtMD(date)} ({weekdayKo(date)})
        </span>
        {p && <Badge tone="info">{PHASE_LABEL[p.phase] ?? p.phase}</Badge>}
        {p?.locked && <Badge tone="warn">고정됨</Badge>}
        {p && date < plan.today && <Badge tone={p.status === 'done' ? 'good' : p.status === 'missed' ? 'bad' : 'warn'}>{p.status === 'done' ? '완료' : p.status === 'partial' ? '일부 완료' : p.status === 'missed' ? '못 함' : '마감 전'}</Badge>}
        <span className="flex-1" />
        {p && date >= plan.today && (
          <button className="btn-ghost px-2 py-1 text-xs" onClick={toggleLock} title="고정하면 자동 재계산이 이 날을 바꾸지 않아요">
            {p.locked ? <LockOpen size={13} /> : <Lock size={13} />} {p.locked ? '고정 해제' : '이 날 고정'}
          </button>
        )}
      </div>
      {!p ? (
        <p className="mt-2 text-sm text-zinc-500">{date > exam.exam_date ? '시험 이후예요.' : date < plan.today ? '이날은 계획이 없었어요.' : '아직 계획이 없어요. 잠시 후 자동으로 만들어져요.'}</p>
      ) : (
        <>
          {p.goal_text && (
            <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
              <b>학습 목표</b> · {p.goal_text}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <Info label="예상 공부 시간" value={`${p.planned_minutes}분`} />
            <Info label="실제 공부 시간" value={date > plan.today ? '-' : `${Math.round(sec / 60)}분`} />
            <Info label="완료" value={`${done}/${study.length} 항목`} />
            <Info label="정답률" value={at.length ? `${Math.round((at.filter((a) => a.correct).length / at.length) * 100)}% (${at.length}문제)` : '-'} />
            <Info label="문법 유형" value={grammarSkills.length ? grammarSkills.map((s) => CONCEPT_MAP.get(s)?.title ?? s).join(', ') : '혼합·실전'} wide />
            <Info label="예정 문제 수" value={grammarCount ? `문법 ${grammarCount}문제` : '-'} />
            <Info label="AI 공부" value={p.ai_minutes ? `${p.ai_minutes}분 계획${date <= plan.today ? ` · 실제 ${Math.round(ai / 60)}분` : ''}` : '없음'} />
            <Info label="청취·독해 계획" value={lr.length ? lr.map((t) => `${AREA_LABEL[t.area]} ${t.planned_count ?? ''}문항${t.target_correct ? `(목표 ${t.target_correct})` : ''}`).join(', ') : '없음'} wide />
          </div>
          <ul className="mt-3 space-y-2">
            {tasks.map((t) => {
              const e = plan.evalOf(t)
              const Icon = ICON[t.kind] ?? Circle
              const needsResult = ['listening', 'reading', 'full_mock'].includes(t.kind) && e.p < 1 && date <= plan.today
              return (
                <li key={t.id} className={cx('rounded-xl border p-3', e.p >= 1 ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20' : 'border-zinc-200 dark:border-zinc-800')}>
                  <div className="flex items-start gap-3">
                    {e.p >= 1 ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" /> : <Icon size={20} className="mt-0.5 shrink-0 text-zinc-400" />}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium">{t.title}</span>
                        {t.planned_minutes > 0 && <Badge>{t.planned_minutes}분</Badge>}
                        {t.source === 'manual' && <Badge tone="info">직접 추가</Badge>}
                        {t.locked && t.source !== 'manual' && <Badge tone="warn">고정</Badge>}
                      </div>
                      {t.note && <div className="mt-0.5 text-xs text-zinc-500">{t.note}</div>}
                      {e.detail && <div className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">{e.detail}</div>}
                      {e.p > 0 && e.p < 1 && <Progress value={e.p} className="mt-1.5 h-1.5" />}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {e.p < 1 && isToday && startTask.startable(t) && (
                        <button className="btn-primary px-3 py-1.5" disabled={startTask.busy} onClick={() => startTask.start(t)}>
                          <Play size={14} /> 시작
                        </button>
                      )}
                      {needsResult && (
                        <button className="btn-outline px-3 py-1.5" onClick={() => setResult(t)}>
                          결과 입력
                        </button>
                      )}
                      {t.kind === 'exam' && (
                        <Link to="#" onClick={(ev) => ev.preventDefault()} className="text-xs text-zinc-500">
                          시험 후 목표 수정에서 결과 입력
                        </Link>
                      )}
                      {date >= plan.today && (
                        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit({ task: t, plan: p })}>
                          <Pencil size={12} /> 수정
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          {date >= plan.today && (
            <button className="btn-ghost mt-2 text-xs" onClick={() => setEdit({ task: {}, plan: p })}>
              <Plus size={13} /> 항목 직접 추가
            </button>
          )}
          {date > plan.today && <p className="mt-2 text-[11px] text-zinc-500">미리 보기 — 고정하지 않은 자동 항목은 그날까지의 학습 결과로 다시 계산돼요.</p>}
        </>
      )}
      <TaskForm value={edit} onClose={() => setEdit(null)} />
      <ResultForm task={result} onClose={() => setResult(null)} />
    </div>
  )
}

function Info({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={cx('rounded-lg bg-zinc-50 px-2.5 py-2 dark:bg-zinc-800/50', wide && 'col-span-2')}>
      <div className="text-zinc-500">{label}</div>
      <div className="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">{value}</div>
    </div>
  )
}

// ───────────── 항목 수정·추가 (수정하면 고정되어 재계산에서 유지) ─────────────

function TaskForm({ value, onClose }: { value: { task: Partial<PlanTask>; plan: DailyPlan } | null; onClose: () => void }) {
  return (
    <Modal open={!!value} onClose={onClose} title={value?.task.id ? '학습 항목 수정' : '학습 항목 추가'}>
      {value && <TaskFields key={value.task.id ?? 'new'} init={value.task} plan={value.plan} onClose={onClose} />}
    </Modal>
  )
}

function TaskFields({ init, plan, onClose }: { init: Partial<PlanTask>; plan: DailyPlan; onClose: () => void }) {
  const st = useStudy()
  const [kind, setKind] = useState<TaskKind>(init.kind ?? 'focus')
  const [titleText, setTitle] = useState(init.title ?? '')
  const [minutes, setMinutes] = useState(String(init.planned_minutes ?? 15))
  const [count, setCount] = useState(init.planned_count?.toString() ?? '')
  const [target, setTarget] = useState(init.target_correct?.toString() ?? '')
  const [skills, setSkills] = useState<string[]>(init.skills ?? [])
  const [note, setNote] = useState(init.note ?? '')
  const [lockedFlag, setLocked] = useState(init.id ? true : true)
  const [err, setErr] = useState<string | null>(null)
  const areaOf = (k: TaskKind): Area => (k === 'listening' ? 'listening' : k === 'reading' ? 'reading' : k === 'full_mock' || k === 'exam' ? 'all' : k === 'ai' ? 'ai' : k === 'custom' ? 'other' : 'grammar')
  const save = () => {
    const m = Number(minutes)
    if (!(m >= 0 && m <= 300)) return setErr('시간을 0~300분으로 입력하세요.')
    const patch = {
      kind,
      area: areaOf(kind),
      title: titleText.trim() || KIND_LABEL[kind],
      planned_minutes: m,
      planned_count: count ? Number(count) : null,
      target_correct: target ? Number(target) : null,
      skills,
      note: note.trim() || null,
      locked: lockedFlag,
    }
    st.enqueue('학습 항목', async () => {
      if (init.id) await studyApi.updateTask(init.id, patch)
      else {
        const seq = st.planTasks.filter((t) => t.plan_id === plan.id).reduce((a, t) => Math.max(a, t.seq), 0) + 1
        await studyApi.insertTask({ ...patch, plan_id: plan.id, exam_id: plan.exam_id, plan_date: plan.plan_date, seq, status: 'todo', done_at: null, done_source: null, result: null, source: 'manual' })
      }
      await st.reloadPlan()
    })
    onClose()
  }
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="종류">
          <Select value={kind} onChange={(e) => setKind(e.target.value as TaskKind)}>
            {(Object.keys(KIND_LABEL) as TaskKind[]).filter((k) => k !== 'exam').map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="제목">
          <Input value={titleText} onChange={(e) => setTitle(e.target.value)} placeholder={KIND_LABEL[kind]} />
        </Field>
        <Field label="예상 시간 (분)">
          <Input type="number" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
        <Field label="예정 문제 수">
          <Input type="number" value={count} onChange={(e) => setCount(e.target.value)} />
        </Field>
        <Field label="목표 정답 수 (선택)">
          <Input type="number" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Field>
      </div>
      {['focus', 'learn', 'review'].includes(kind) && (
        <Field label="문법 유형">
          <div className="flex flex-wrap gap-1.5">
            {CURRICULUM.map((c) => (
              <button key={c.key} type="button" onClick={() => setSkills((xs) => (xs.includes(c.key) ? xs.filter((x) => x !== c.key) : [...xs, c.key]))} className={cx('rounded-full border px-2.5 py-1 text-xs', skills.includes(c.key) ? 'border-blue-600 bg-blue-600 text-white' : 'border-zinc-300 dark:border-zinc-700')}>
                {c.title}
              </button>
            ))}
          </div>
        </Field>
      )}
      <Field label="메모">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={lockedFlag} onChange={(e) => setLocked(e.target.checked)} /> 고정 (자동 재계산이 바꾸지 않음)
      </label>
      <ErrorText>{err}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={save}>
          저장
        </button>
        {init.id && init.status !== 'done' && (
          <button
            className="btn-outline"
            onClick={() => {
              st.enqueue('완료 표시', async () => {
                await studyApi.updateTask(init.id!, { status: 'done', done_at: new Date().toISOString(), done_source: 'manual' })
                await st.reloadPlan()
              })
              onClose()
            }}
          >
            <CheckCircle2 size={14} /> 완료로 표시
          </button>
        )}
        {init.id && init.status === 'todo' && (
          <button
            className="btn-outline"
            onClick={() => {
              st.enqueue('건너뛰기', async () => {
                await studyApi.updateTask(init.id!, { status: 'skipped', locked: true })
                await st.reloadPlan()
              })
              onClose()
            }}
          >
            건너뛰기
          </button>
        )}
        {init.id && (
          <button
            className="btn-danger ml-auto"
            onClick={() => {
              st.enqueue('항목 삭제', async () => {
                await studyApi.deleteTask(init.id!)
                await st.reloadPlan()
              })
              onClose()
            }}
          >
            <Trash2 size={14} /> 삭제
          </button>
        )}
      </div>
      <Hint>자동으로 만든 항목도 수정하면 '고정'되어 이후 재계산에서 그대로 남아요. 삭제한 자동 항목은 다음 재계산 때 다시 생길 수 있으니, 원하지 않으면 '건너뛰기'를 쓰세요.</Hint>
    </div>
  )
}

// ───────────── 청취·독해·전 영역 결과 입력 → study_records ─────────────

function ResultForm({ task, onClose }: { task: PlanTask | null; onClose: () => void }) {
  return (
    <Modal open={!!task} onClose={onClose} title="결과 입력">
      {task && <ResultFields key={task.id} task={task} onClose={onClose} />}
    </Modal>
  )
}

function ResultFields({ task, onClose }: { task: PlanTask; onClose: () => void }) {
  const st = useStudy()
  const sections: Section[] = task.kind === 'full_mock' ? ['grammar', 'listening', 'reading'] : [task.kind as Section]
  const [vals, setVals] = useState<Record<string, { c: string; t: string }>>(Object.fromEntries(sections.map((s) => [s, { c: '', t: String(SECTION_TOTAL[s]) }])))
  const [label, setLabel] = useState(task.kind === 'full_mock' ? `전 영역 모의고사 ${fmtMD(task.plan_date)}` : `${SECTION_LABEL[sections[0]]} ${task.title.includes('진단') ? '진단' : '실전'}`)
  const [err, setErr] = useState<string | null>(null)
  const save = () => {
    const rows: Omit<import('./types').StudyRecord, 'id'>[] = []
    const res: Record<string, { correct: number; total: number }> = {}
    for (const s of sections) {
      const c = Number(vals[s].c)
      const t = Number(vals[s].t)
      if (!(t > 0 && c >= 0 && c <= t)) return setErr(`${SECTION_LABEL[s]}: 맞힌 수와 전체 문항 수를 확인하세요.`)
      res[s] = { correct: c, total: t }
      rows.push({ recorded_on: task.plan_date, subject: 'english', category: task.kind === 'full_mock' ? `mock_${s}` : `practice_${s}`, label, attempts: t, correct: c, score: Math.round((c / t) * 100), notes: `학습 계획에서 입력 · ${task.title}` })
    }
    const one = sections.length === 1 ? res[sections[0]] : null
    st.enqueue('결과 저장', async () => {
      for (const r of rows) st.addLocalRecord(await studyApi.addRecord(r))
      await studyApi.updateTask(task.id, { status: 'done', done_at: new Date().toISOString(), done_source: 'manual', result: one ? one : { sections: res } })
      await st.reloadPlan()
      st.requestRecalc() // 결과에 맞춰 남은 계획 재계산
    })
    onClose()
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-500">교재·기출로 푼 결과를 입력하면 영역별 실력(청취·독해 측정)과 이후 계획에 반영돼요.</p>
      <Field label="이름">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} />
      </Field>
      {sections.map((s) => (
        <div key={s} className="grid grid-cols-3 items-end gap-2">
          <div className="pb-2 text-sm font-medium">{SECTION_LABEL[s]}</div>
          <Field label="맞힌 수">
            <Input type="number" inputMode="numeric" value={vals[s].c} onChange={(e) => setVals({ ...vals, [s]: { ...vals[s], c: e.target.value } })} />
          </Field>
          <Field label="전체 문항">
            <Input type="number" inputMode="numeric" value={vals[s].t} onChange={(e) => setVals({ ...vals, [s]: { ...vals[s], t: e.target.value } })} />
          </Field>
        </div>
      ))}
      {task.target_correct != null && sections.length === 1 && <Hint>목표: {task.target_correct}개 이상</Hint>}
      <ErrorText>{err}</ErrorText>
      <button className="btn-primary w-full" onClick={save}>
        저장하고 계획에 반영
      </button>
    </div>
  )
}

// ───────────── 유형별 학습 상태 ─────────────

function SkillTable({ plan }: { plan: Plan }) {
  const rows = [...plan.stats].sort((a, b) => Number(b.introduced) - Number(a.introduced) || b.priority - a.priority)
  const tone = (s: string) => (s === 'weak' ? 'bad' : s === 'confirmed' ? 'good' : s === 'site_high' ? 'warn' : 'neutral')
  return (
    <Card title="유형별 학습 상태" sub="사이트 숙련도(기초 학습)와 실전 정답률(실전형·모의고사)을 따로 봐요 — 숙련도만 높으면 '실전 미확인'">
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs text-zinc-500">
            <tr>
              <th className="py-1 font-normal">유형</th>
              <th className="font-normal">상태</th>
              <th className="font-normal">사이트 숙련도</th>
              <th className="font-normal">최근 14일</th>
              <th className="font-normal">실전 30일</th>
              <th className="font-normal">힌트</th>
              <th className="font-normal">반복 오답</th>
              <th className="font-normal">다음 복습</th>
              <th className="text-right font-normal">배정 우선</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((s) => (
              <tr key={s.skill} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="py-1.5">{s.title}</td>
                <td>
                  <Badge tone={tone(s.state) as 'bad'}>{SKILL_STATE_LABEL[s.state]}</Badge>
                </td>
                <td>{s.introduced ? `${Math.round(s.mastery * 100)}% · L${s.level}` : '-'}</td>
                <td>{s.recentRate != null ? `${Math.round(s.recentRate * 100)}% (${s.recentN})` : '-'}</td>
                <td>{s.practiceRate != null ? `${Math.round(s.practiceRate * 100)}% (${s.practiceN})` : '미측정'}</td>
                <td>{s.hintRate != null ? `${Math.round(s.hintRate * 100)}%` : '-'}</td>
                <td>{s.openWrong ? `${s.repeatWrong}/${s.openWrong}` : '-'}</td>
                <td>{s.nextReview ? fmtMD(s.nextReview) : '-'}</td>
                <td className="text-right font-semibold">{Math.round(s.priority * 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">실전에서 확인됨 = 최근 30일 실전 8문제 이상 · 정답률 85% 이상 · 힌트 20% 미만 · 반복 오답 없음. 확인된 유형은 간격 복습만, 취약·오답 많은 유형은 더 자주 배정돼요.</p>
    </Card>
  )
}

// ───────────── 전략 · 자동 계획 설정 ─────────────

function targetText(t: Record<string, number>) {
  const parts: string[] = []
  if (t.grammar_correct != null) parts.push(`문법 ${t.grammar_correct}/${t.grammar_total ?? 26}개 이상`)
  if (t.listening_correct != null) parts.push(`청취 ${t.listening_correct}/${t.listening_total ?? 26}개 이상`)
  if (t.reading_correct != null) parts.push(`독해 ${t.reading_correct}/${t.reading_total ?? 28}개 이상`)
  if (t.total_score != null) parts.push(`총점 ${t.total_score}점 이상`)
  return parts.join(' · ')
}

function StrategyCard({ plan }: { plan: Plan }) {
  const st = useStudy()
  const exam = plan.exam!
  const s = plan.settings
  const phases = phasesOf(exam, s, plan.today)
  const [wd, setWd] = useState(String(s?.weekday_minutes ?? exam.daily_min_minutes))
  const [we, setWe] = useState(String(s?.weekend_minutes ?? exam.daily_max_minutes))
  const [rest, setRest] = useState<number[]>(s?.rest_weekdays ?? [])
  const [auto, setAuto] = useState(s?.auto_recalc !== false)
  const save = (extra: Record<string, unknown> = {}) => {
    st.enqueue('계획 설정', async () => {
      await studyApi.saveSettings({ exam_id: exam.id, weekday_minutes: Number(wd), weekend_minutes: Number(we), rest_weekdays: rest, auto_recalc: auto, ...extra })
      await st.reloadPlan()
      st.requestRecalc()
    })
  }
  return (
    <Card title="학습 전략 · 자동 계획 설정" sub={s?.strategy?.phases?.length ? '저장된 단계별 전략 (실제 학습 결과에 따라 항목은 자동 조정)' : '시험일 기준 기본 전략'}>
      <ol className="space-y-2 text-sm">
        {phases.map((p) => (
          <li key={p.key + p.from} className="flex gap-2">
            <span className={cx('h-fit shrink-0 rounded px-1.5 py-0.5 text-[11px]', PHASE_COLOR[p.key] ?? PHASE_COLOR.general)}>{p.from === p.to ? fmtMD(p.from) : `${fmtMD(p.from)}~${fmtMD(p.to)}`}</span>
            <span>
              {p.title}
              {p.focus_skills?.length ? <span className="block text-xs text-zinc-500">집중: {p.focus_skills.map((k) => CONCEPT_MAP.get(k)?.title ?? k).join(', ')} (실전에서 확인되면 자동으로 다른 취약 유형으로 교체)</span> : null}
              {p.targets && <span className="block text-xs text-zinc-500">목표: {targetText(p.targets)}</span>}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 grid gap-3 border-t border-zinc-100 pt-3 sm:grid-cols-3 dark:border-zinc-800">
        <Field label="평일 공부 시간 (분)">
          <Input type="number" value={wd} onChange={(e) => setWd(e.target.value)} />
        </Field>
        <Field label="주말 공부 시간 (분)">
          <Input type="number" value={we} onChange={(e) => setWe(e.target.value)} />
        </Field>
        <Field label="쉬는 요일">
          <div className="flex gap-1">
            {['일', '월', '화', '수', '목', '금', '토'].map((d, i) => (
              <button key={d} type="button" onClick={() => setRest((r) => (r.includes(i) ? r.filter((x) => x !== i) : [...r, i]))} className={cx('h-8 w-8 rounded-full border text-xs', rest.includes(i) ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900' : 'border-zinc-300 dark:border-zinc-700')}>
                {d}
              </button>
            ))}
          </div>
        </Field>
      </div>
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> 자동 재계산 (매일 접속 시 · 학습 세션 종료 후)
      </label>
      <p className="mt-1 text-[11px] text-zinc-500">하루 시간은 시험 목표의 최소~최대({exam.daily_min_minutes}~{exam.daily_max_minutes}분) 안에서만 쓰여요.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => save()}>
          설정 저장 · 재계산
        </button>
        {s?.strategy?.phases?.length ? (
          <button className="btn-outline" onClick={() => save({ strategy: { version: 1, phases: defaultStrategy(exam, plan.today) } })}>
            시험일 기준 기본 전략으로 다시 맞추기
          </button>
        ) : null}
      </div>
    </Card>
  )
}

// ───────────── 시험 목표 추가·수정 ─────────────

function ExamForm({ value, onClose }: { value: Partial<StudyExam> | null; onClose: () => void }) {
  return (
    <Modal open={!!value} onClose={onClose} title={value?.id ? '시험 목표 수정' : '시험 목표 추가'} wide>
      {value && <ExamFields key={value.id ?? 'new'} init={value} onClose={onClose} />}
    </Modal>
  )
}

function ExamFields({ init, onClose }: { init: Partial<StudyExam>; onClose: () => void }) {
  const st = useStudy()
  const [f, setF] = useState({
    exam_name: init.exam_name ?? '',
    exam_type: (init.exam_type ?? 'gtelp') as ExamType,
    exam_date: init.exam_date ?? '',
    target_score: init.target_score?.toString() ?? '',
    stretch_score: init.stretch_score?.toString() ?? '',
    max_score: (init.max_score ?? 100).toString(),
    daily_min_minutes: (init.daily_min_minutes ?? 60).toString(),
    daily_max_minutes: (init.daily_max_minutes ?? 90).toString(),
    ai_daily_minutes: (init.ai_daily_minutes ?? 0).toString(),
    priority: (init.priority ?? 3).toString(),
    prep_status: (init.prep_status ?? 'preparing') as PrepStatus,
    result_score: init.result_score?.toString() ?? '',
    rg: init.result_sections?.grammar?.toString() ?? '',
    rl: init.result_sections?.listening?.toString() ?? '',
    rr: init.result_sections?.reading?.toString() ?? '',
    result_passed: init.result_passed == null ? '' : init.result_passed ? 'yes' : 'no',
    result_note: init.result_note ?? '',
    notes: init.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const num = (v: string) => (v.trim() === '' ? null : Number(v))
  const save = async () => {
    setErr(null)
    if (!f.exam_name.trim() || !f.exam_date) return setErr('시험 이름과 날짜를 입력하세요.')
    const min = Number(f.daily_min_minutes)
    const max = Number(f.daily_max_minutes)
    if (!(min >= 5 && max >= min && max <= 720)) return setErr('하루 공부 시간은 5분 이상, 최대가 최소 이상이어야 해요.')
    setBusy(true)
    try {
      const sections: Record<string, number> = {}
      if (f.rg) sections.grammar = Number(f.rg)
      if (f.rl) sections.listening = Number(f.rl)
      if (f.rr) sections.reading = Number(f.rr)
      const row = await studyApi.saveExam({
        id: init.id,
        exam_name: f.exam_name.trim(),
        exam_type: f.exam_type,
        exam_date: f.exam_date,
        target_score: num(f.target_score),
        stretch_score: num(f.stretch_score),
        max_score: Number(f.max_score) || 100,
        daily_min_minutes: min,
        daily_max_minutes: max,
        ai_daily_minutes: Number(f.ai_daily_minutes) || 0,
        priority: Number(f.priority),
        prep_status: f.prep_status,
        result_score: num(f.result_score),
        result_sections: sections,
        result_passed: f.result_passed === '' ? null : f.result_passed === 'yes',
        result_note: f.result_note.trim() || null,
        notes: f.notes.trim() || null,
      })
      st.setLocalExam(normExam(row))
      await st.reloadPlan()
      st.requestRecalc()
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="시험 이름">
          <Input value={f.exam_name} onChange={set('exam_name')} placeholder="G-TELP Level 2" />
        </Field>
        <Field label="시험 종류">
          <Select value={f.exam_type} onChange={set('exam_type')}>
            {Object.entries(EXAM_TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="시험 날짜">
          <Input type="date" value={f.exam_date} onChange={set('exam_date')} />
        </Field>
        <Field label="시험 중요도">
          <Select value={f.priority} onChange={set('priority')}>
            {[5, 4, 3, 2, 1].map((p) => (
              <option key={p} value={p}>
                {p} · {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="목표 점수 (합격 기준)">
          <Input type="number" inputMode="decimal" value={f.target_score} onChange={set('target_score')} placeholder="43" />
        </Field>
        <Field label="안정 목표 점수 (선택)">
          <Input type="number" inputMode="decimal" value={f.stretch_score} onChange={set('stretch_score')} placeholder="50" />
        </Field>
        <Field label="하루 공부 가능 시간 (분)">
          <div className="flex items-center gap-2">
            <Input type="number" value={f.daily_min_minutes} onChange={set('daily_min_minutes')} />
            <span className="text-zinc-400">~</span>
            <Input type="number" value={f.daily_max_minutes} onChange={set('daily_max_minutes')} />
          </div>
        </Field>
        <Field label="함께 할 AI 공부 (분/일)">
          <Input type="number" value={f.ai_daily_minutes} onChange={set('ai_daily_minutes')} />
        </Field>
        <Field label="시험 준비 상태">
          <Select value={f.prep_status} onChange={set('prep_status')}>
            {Object.entries(PREP_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="만점">
          <Input type="number" value={f.max_score} onChange={set('max_score')} />
        </Field>
      </div>
      <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
        <div className="mb-2 text-sm font-medium">실제 시험 결과</div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="총점">
            <Input type="number" inputMode="decimal" value={f.result_score} onChange={set('result_score')} />
          </Field>
          <Field label="문법">
            <Input type="number" value={f.rg} onChange={set('rg')} />
          </Field>
          <Field label="청취">
            <Input type="number" value={f.rl} onChange={set('rl')} />
          </Field>
          <Field label="독해">
            <Input type="number" value={f.rr} onChange={set('rr')} />
          </Field>
          <Field label="목표 달성">
            <Select value={f.result_passed} onChange={set('result_passed')}>
              <option value="">미입력</option>
              <option value="yes">달성</option>
              <option value="no">미달</option>
            </Select>
          </Field>
          <div className="sm:col-span-3">
            <Field label="메모">
              <Input value={f.result_note} onChange={set('result_note')} />
            </Field>
          </div>
        </div>
        <Hint>결과를 입력하고 준비 상태를 '응시 완료'로 바꾸면 다음으로 가까운 시험이 자동으로 기본 목표가 돼요.</Hint>
      </div>
      <Field label="메모">
        <Textarea rows={2} value={f.notes} onChange={set('notes')} />
      </Field>
      <ErrorText>{err}</ErrorText>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={busy} onClick={save}>
          저장
        </button>
        <button className="btn-outline" onClick={onClose}>
          취소
        </button>
        {init.id && (
          <button
            className="btn-danger ml-auto"
            disabled={busy}
            onClick={async () => {
              if (!window.confirm(`'${init.exam_name}' 목표와 날짜별 계획을 삭제할까요? (문제 풀이 기록은 그대로 남아요)`)) return
              setBusy(true)
              try {
                await studyApi.deleteExam(init.id!)
                st.setLocalExam({ id: init.id!, deleted: true })
                await st.reloadPlan()
                onClose()
              } catch (e) {
                setErr(e instanceof Error ? e.message : String(e))
              } finally {
                setBusy(false)
              }
            }}
          >
            <Trash2 size={14} /> 삭제
          </button>
        )}
      </div>
    </div>
  )
}

function Setup({ back }: { back: ReactNode }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-4">
      <PageTitle title="시험 목표 · 학습 캘린더" action={back} />
      <Card title="계획용 테이블 4개를 추가해야 해요" sub="기존 운동·지텔프·AI 테이블과 데이터는 그대로 두고 study_exams · study_plan_settings · study_daily_plans · study_plan_tasks만 추가합니다.">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            <b>study_exams</b> — 여러 시험 목표 (기존 study_profile은 시험 1개만 저장 가능)
          </li>
          <li>
            <b>study_plan_settings</b> — 자동 재계산 설정·평일/주말 시간·쉬는 요일·단계별 전략
          </li>
          <li>
            <b>study_daily_plans</b> — 날짜별 계획 (시험·날짜당 1개, 중복 생성 방지)
          </li>
          <li>
            <b>study_plan_tasks</b> — 세부 학습 항목 (수정·고정·완료 표시)
          </li>
          <li>첫 목표 G-TELP Level 2 (12/27 · 43점/안정 50점 · 하루 60~90분 · AI 20분)와 12/10~27 학습 전략도 함께 등록돼요.</li>
        </ul>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            <b>SQL 복사</b> →{' '}
            <a className="text-blue-600 underline dark:text-blue-400" href="https://supabase.com/dashboard/project/toseliqoagxelfdbveoy/sql/new" target="_blank" rel="noreferrer">
              Supabase SQL Editor
            </a>
            에 붙여넣고 <b>Run</b>
          </li>
          <li>이 페이지 새로고침 → 첫 계획이 자동으로 만들어져요</li>
        </ol>
        <button
          className="btn-primary mt-3"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(PLAN_SQL)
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
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{PLAN_SQL}</pre>
        </details>
      </Card>
    </div>
  )
}
