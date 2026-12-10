import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, BookOpen, BrainCircuit, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Circle, ClipboardCheck, Copy, Pencil, Play, Plus, RefreshCw, Repeat, Target, Trash2, Trophy, XCircle } from 'lucide-react'
import { Badge, Card, ErrorText, Field, Hint, Input, Modal, PageTitle, Progress, Select, Textarea, cx } from '../components/ui'
import { addMonths, diffDays, fmtFull, fmtMD, monthGrid, monthStart, weekdayKo } from '../lib/date'
import GOALS_SQL from '../../supabase/07_study_goals.sql?raw'
import { useStudy, studyApi } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { blocksFor, useGoalPlan } from './useGoalPlan'
import { dayStatus, grammarNeeded } from './planner'
import { EXAM_TYPE_LABEL, PHASE_LABEL, PREP_LABEL, PRIORITY_LABEL, isOpenGoal, type ExamType, type PlanDayRow, type PlanItem, type PrepStatus, type StudyGoal } from './goals'
import { fmtHM } from './stats'

const PHASE_COLOR: Record<string, string> = {
  foundation: 'bg-sky-100 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200',
  focus: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200',
  final: 'bg-orange-100 text-orange-900 dark:bg-orange-950/60 dark:text-orange-200',
  eve: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
  exam: 'bg-red-600 text-white',
}
const ITEM_ICON: Record<string, typeof Play> = { review: Repeat, wrong: XCircle, learn: BookOpen, weak: Target, mock: ClipboardCheck, mixed: ClipboardCheck, reading: BookOpen, ai: BrainCircuit, exam: Trophy, warmup: Repeat }

export default function StudyPlan() {
  const st = useStudy()
  const [goalId, setGoalId] = useState<string | null>(null)
  const [edit, setEdit] = useState<Partial<StudyGoal> | null>(null)
  const plan = useGoalPlan(goalId)
  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  const back = (
    <Link to="/study" className="btn-ghost">
      <ArrowLeft size={16} />
      공부 탭
    </Link>
  )
  if (!st.goalsReady) return <GoalsSetup back={back} />
  const { goal, today } = plan
  const open = st.goals.filter((g) => isOpenGoal(g, today))
  const closed = st.goals.filter((g) => !isOpenGoal(g, today))

  return (
    <div className="space-y-4">
      <PageTitle title="시험 목표 · 학습 캘린더" sub="가장 가까운 시험에 맞춰 실제 학습 기록으로 날짜별 계획을 만들어요" action={back} />
      <div className="flex flex-wrap items-center gap-2">
        {open.map((g) => (
          <button
            key={g.id}
            onClick={() => setGoalId(g.id)}
            className={cx('rounded-full border px-3 py-1.5 text-sm', goal?.id === g.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-zinc-300 dark:border-zinc-700')}
          >
            {g.exam_name} · D-{diffDays(g.exam_date, today)}
          </button>
        ))}
        <button className="btn-outline px-3 py-1.5" onClick={() => setEdit({})}>
          <Plus size={15} /> 시험 목표 추가
        </button>
      </div>

      {!goal ? (
        <Card>
          <p className="text-sm text-zinc-500">진행 중인 시험 목표가 없어요. 시험 목표를 추가하면 날짜별 계획이 만들어져요.</p>
        </Card>
      ) : (
        <>
          <GoalSummary goal={goal} plan={plan} onEdit={() => setEdit(goal)} />
          <TodayPlan plan={plan} />
          <PlanCalendar plan={plan} />
          <Basis plan={plan} />
        </>
      )}

      {(closed.length > 0 || open.length > 1) && (
        <Card title="모든 시험 목표" sub="완료되지 않은 미래 시험 중 날짜가 가장 가까운 시험이 기본 목표가 돼요">
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {st.goals.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <b>{g.exam_name}</b> <span className="text-zinc-500">{fmtFull(g.exam_date)}</span>
                </span>
                <Badge tone={g.prep_status === 'taken' ? 'good' : g.prep_status === 'cancelled' ? 'neutral' : 'info'}>{PREP_LABEL[g.prep_status]}</Badge>
                {g.result_score != null && (
                  <Badge tone={g.result_passed ? 'good' : 'bad'}>
                    결과 {g.result_score}점{g.result_passed != null ? (g.result_passed ? ' · 달성' : ' · 미달') : ''}
                  </Badge>
                )}
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEdit(g)}>
                  <Pencil size={13} /> 수정
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <GoalForm value={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

type Plan = ReturnType<typeof useGoalPlan>

function GoalSummary({ goal, plan, onEdit }: { goal: StudyGoal; plan: Plan; onEdit: () => void }) {
  const dd = diffDays(goal.exam_date, plan.today)
  const r = plan.ready
  const remainingMin = [plan.todayPlan, ...plan.future].reduce((s, d) => s + (d?.planned_minutes ?? 0), 0)
  return (
    <section className="card overflow-hidden">
      <div className="bg-zinc-900 p-5 text-white dark:bg-zinc-800">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm opacity-80">
              기본 학습 목표 · {EXAM_TYPE_LABEL[goal.exam_type]} · 중요도 {PRIORITY_LABEL[goal.priority]}
            </div>
            <div className="mt-1 text-2xl font-bold">{goal.exam_name}</div>
            <div className="mt-1 text-sm opacity-90">
              {fmtFull(goal.exam_date)} · {dd === 0 ? '오늘 시험' : `D-${dd}`} · {PREP_LABEL[goal.prep_status]}
            </div>
          </div>
          <button className="btn-ghost px-2 py-1 text-xs text-white hover:bg-white/10" onClick={onEdit}>
            <Pencil size={14} /> 수정
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 p-4 text-sm sm:grid-cols-4">
        <div>
          <div className="text-xs text-zinc-500">목표 점수</div>
          <div className="font-semibold">
            {goal.target_score ?? '-'}점 이상{goal.stretch_score != null && <span className="text-zinc-500"> · 안정 {goal.stretch_score}점</span>}
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">하루 공부 시간</div>
          <div className="font-semibold">
            {goal.daily_min_minutes}~{goal.daily_max_minutes}분{goal.ai_daily_minutes > 0 && <span className="text-zinc-500"> + AI {goal.ai_daily_minutes}분</span>}
          </div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">시험까지 계획된 공부</div>
          <div className="font-semibold">{fmtHM(remainingMin * 60)}</div>
        </div>
        <div>
          <div className="text-xs text-zinc-500">문법 실전 점수</div>
          <div className="font-semibold">{r.grammarScore != null ? `${r.grammarScore}점` : '측정 전'}</div>
          <div className="text-[11px] text-zinc-500">{r.source}</div>
        </div>
      </div>
      {goal.exam_type === 'gtelp' && goal.target_score != null && (
        <div className="border-t border-zinc-100 p-4 text-sm dark:border-zinc-800">
          <div className="mb-1 font-medium">G-TELP 총점은 문법·청취·독해 세 영역 점수의 평균이에요</div>
          <p className="text-xs text-zinc-500">청취·독해 평균 점수에 따라 목표 총점에 필요한 문법 점수 (사이트 점수는 자체 문제 기준이라 실제 점수와 다를 수 있어요)</p>
          <table className="mt-2 w-full text-center text-xs tabular-nums">
            <thead className="text-zinc-500">
              <tr>
                <th className="py-1 text-left font-normal">청취·독해 평균</th>
                {[20, 30, 40].map((x) => (
                  <th key={x} className="font-normal">
                    {x}점
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[goal.target_score, goal.stretch_score].filter((t): t is number => t != null).map((t) => (
                <tr key={t} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className="py-1.5 text-left">총점 {t}점 → 문법</td>
                  {[20, 30, 40].map((x) => {
                    const need = grammarNeeded(t, x)
                    const raw = t * 3 - x * 2
                    return (
                      <td key={x} className={cx('font-semibold', r.grammarScore != null && r.grammarScore >= need && raw <= 100 && 'text-emerald-600')}>
                        {raw > 100 ? '불가' : `${need}점`}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {r.official && <p className="mt-2 text-xs">공식 점수 기록: {r.official.score}점 ({fmtMD(r.official.date)} {r.official.label ?? ''})</p>}
        </div>
      )}
    </section>
  )
}

function TodayPlan({ plan }: { plan: Plan }) {
  const st = useStudy()
  const nav = useNavigate()
  const { startBlocks, busy, err } = useStartStudy()
  const p = plan.todayPlan
  if (!p) return null
  const act = plan.actualOf(plan.today)
  const doneMin = Math.round(act.seconds / 60)
  return (
    <Card
      title={`오늘의 계획 · ${PHASE_LABEL[p.phase]}`}
      sub={`영어 ${p.planned_minutes}분${p.ai_minutes ? ` + AI ${p.ai_minutes}분` : ''} · 지금까지 영어 ${doneMin}분${p.ai_minutes ? ` · AI ${Math.round(act.aiSeconds / 60)}분` : ''}`}
      action={
        <button className="btn-ghost px-2 py-1 text-xs" onClick={plan.regenerate} title="지금까지의 학습 데이터로 오늘 계획을 다시 만들어요">
          <RefreshCw size={13} /> 다시 만들기
        </button>
      }
    >
      <Progress value={Math.min(1, doneMin / Math.max(1, p.planned_minutes))} className="mb-3" color="var(--c-run)" />
      <ul className="space-y-2">
        {p.items.map((it, i) => {
          const prog = plan.progressOf(it, plan.today)
          const Icon = ITEM_ICON[it.kind] ?? Play
          const blocks = blocksFor(it)
          return (
            <li key={i} className={cx('rounded-xl border p-3', prog >= 1 ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20' : 'border-zinc-200 dark:border-zinc-800')}>
              <div className="flex items-start gap-3">
                {prog >= 1 ? <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" /> : <Icon size={20} className="mt-0.5 shrink-0 text-zinc-400" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{it.title}</span>
                    {it.minutes > 0 && <Badge>{it.minutes}분</Badge>}
                  </div>
                  {it.note && <div className="mt-0.5 text-xs text-zinc-500">{it.note}</div>}
                  {prog > 0 && prog < 1 && <Progress value={prog} className="mt-1.5 h-1.5" />}
                </div>
                <div className="shrink-0">
                  {prog >= 1 ? (
                    <span className="text-xs text-emerald-700 dark:text-emerald-400">완료</span>
                  ) : blocks.length ? (
                    <button className="btn-primary px-3 py-1.5" disabled={busy} onClick={() => startBlocks(blocks, `학습 계획 · ${it.title}`, it.minutes)}>
                      <Play size={14} /> 시작
                    </button>
                  ) : it.kind === 'mock' ? (
                    <button className="btn-primary px-3 py-1.5" onClick={() => nav('/study/mock')}>
                      <Play size={14} /> 응시
                    </button>
                  ) : it.kind === 'ai' ? (
                    <Link to="/ai" className="btn-outline px-3 py-1.5">
                      AI 탭
                    </Link>
                  ) : it.kind === 'reading' ? (
                    <button
                      className="btn-outline px-3 py-1.5"
                      onClick={() => {
                        const rec = { recorded_on: plan.today, subject: 'english', category: 'practice_reading', label: '독해·청취 연습 (교재·기출)', attempts: null, correct: null, score: null, notes: `학습 계획에서 완료 표시 · ${it.minutes}분` }
                        st.enqueue('독해·청취 완료', async () => st.addLocalRecord(await studyApi.addRecord(rec)))
                      }}
                    >
                      완료 기록
                    </button>
                  ) : null}
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <ErrorText>{err}</ErrorText>
      <p className="mt-2 text-[11px] text-zinc-500">오늘 계획은 하루 동안 고정돼요. 내일부터의 계획은 오늘 공부한 결과(정답률·취약 유형·오답·복습)에 맞춰 자동으로 다시 짜여요.</p>
    </Card>
  )
}

function PlanCalendar({ plan }: { plan: Plan }) {
  const goal = plan.goal!
  const today = plan.today
  const [month, setMonth] = useState(monthStart(today))
  const [sel, setSel] = useState(today)
  const byDate = useMemo(() => {
    const m = new Map<string, PlanDayRow>()
    for (const d of plan.stored) m.set(d.plan_date, d)
    if (plan.todayPlan) m.set(today, plan.todayPlan)
    for (const d of plan.future) m.set(d.plan_date, d)
    return m
  }, [plan.stored, plan.todayPlan, plan.future, today])
  const days = monthGrid(month)
  const mk = month.slice(0, 7)
  const firstMonth = monthStart(plan.stored[0]?.plan_date ?? today)
  const lastMonth = monthStart(goal.exam_date)
  const selPlan = byDate.get(sel)
  const selAct = plan.actualOf(sel)

  return (
    <Card
      title="학습 캘린더"
      sub={`${Number(month.slice(5, 7))}월 · 색: 단계 · ✓ 계획 80% 이상 공부`}
      action={
        <div className="flex items-center gap-1">
          <button className="btn-ghost p-1.5" disabled={month <= firstMonth && month <= monthStart(today)} onClick={() => setMonth(addMonths(month, -1))} aria-label="이전 달">
            <ChevronLeft size={16} />
          </button>
          <button className="btn-ghost p-1.5" disabled={month >= lastMonth} onClick={() => setMonth(addMonths(month, 1))} aria-label="다음 달">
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
          const inMonth = d.startsWith(mk)
          const past = d < today
          const act = past || d === today ? plan.actualOf(d) : null
          const raw = act && p ? dayStatus(p.planned_minutes, act.seconds) : act && act.seconds >= 60 ? 'partial' : null
          // 오늘은 아직 끝나지 않았으므로 '미수행'으로 표시하지 않음
          const status = d === today && raw === 'missed' ? null : raw
          return (
            <button
              key={d}
              onClick={() => setSel(d)}
              className={cx(
                'flex h-14 flex-col items-center justify-start rounded-lg px-0.5 pt-1 text-xs sm:h-16',
                !inMonth && 'opacity-30',
                p && !past ? PHASE_COLOR[p.phase] : past && p ? 'bg-zinc-100 dark:bg-zinc-800/70' : '',
                d === today && 'ring-2 ring-blue-500',
                d === sel && 'outline outline-2 outline-zinc-900 dark:outline-white',
              )}
            >
              <span className="tabular-nums">{Number(d.slice(8))}</span>
              {d === goal.exam_date ? (
                <span className="text-[10px] font-bold">시험</span>
              ) : p && !past ? (
                <span className="text-[10px] leading-tight opacity-80">{p.planned_minutes}분</span>
              ) : null}
              {(past || d === today) && status && (
                <span className={cx('text-[10px] leading-tight', status === 'done' ? 'text-emerald-600' : status === 'partial' ? 'text-amber-600' : 'text-red-500')}>
                  {status === 'done' ? '✓' : status === 'partial' ? `${Math.round((act?.seconds ?? 0) / 60)}분` : '✗'}
                </span>
              )}
            </button>
          )
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
        {(['foundation', 'focus', 'final', 'eve', 'exam'] as const).map((k) => (
          <span key={k} className={cx('rounded px-1.5 py-0.5', PHASE_COLOR[k])}>
            {PHASE_LABEL[k]}
          </span>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays size={16} className="text-zinc-400" />
          <span className="font-semibold">
            {fmtMD(sel)} ({weekdayKo(sel)})
          </span>
          {selPlan && <Badge tone="info">{PHASE_LABEL[selPlan.phase]}</Badge>}
          {sel <= today && <span className="text-xs text-zinc-500">실제 영어 {Math.round(selAct.seconds / 60)}분 · 문제 {selAct.attempts.filter((a) => a.mode !== 'card').length}개{selAct.aiSeconds ? ` · AI ${Math.round(selAct.aiSeconds / 60)}분` : ''}</span>}
        </div>
        {selPlan ? (
          <ul className="mt-2 space-y-1.5 text-sm">
            {selPlan.items.map((it, i) => (
              <DayItem key={i} it={it} prog={sel <= today ? plan.progressOf(it, sel) : null} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-zinc-500">{sel < today ? '이날은 저장된 계획이 없어요.' : sel > goal.exam_date ? '시험 이후예요.' : '계획이 없어요.'}</p>
        )}
        {sel > today && <p className="mt-2 text-[11px] text-zinc-500">미리 보기 — 그날이 되면 그때까지의 학습 결과로 다시 계산돼요.</p>}
      </div>
    </Card>
  )
}

function DayItem({ it, prog }: { it: PlanItem; prog: number | null }) {
  return (
    <li className="flex items-start gap-2">
      {prog == null ? <Circle size={15} className="mt-0.5 shrink-0 text-zinc-300" /> : prog >= 1 ? <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600" /> : <XCircle size={15} className={cx('mt-0.5 shrink-0', prog > 0 ? 'text-amber-500' : 'text-zinc-300')} />}
      <span className="min-w-0 flex-1">
        {it.title}
        {it.minutes > 0 && <span className="text-zinc-500"> · {it.minutes}분</span>}
        {it.note && <span className="block text-xs text-zinc-500">{it.note}</span>}
      </span>
    </li>
  )
}

function Basis({ plan }: { plan: Plan }) {
  const rows = [...plan.stats].sort((a, b) => Number(b.introduced) - Number(a.introduced) || b.priority - a.priority)
  return (
    <Card title="계획 근거 · 유형별 분석" sub="우선순위 = 숙련도·최근 14일 정답률·반복 오답·취약 표시·레벨·실전 정답률을 합산 (높을수록 자주 배정)">
      <div className="-mx-4 overflow-x-auto px-4">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-left text-xs text-zinc-500">
            <tr>
              <th className="py-1 font-normal">유형</th>
              <th className="font-normal">숙련도</th>
              <th className="font-normal">최근 정답률</th>
              <th className="font-normal">실전</th>
              <th className="font-normal">반복 오답</th>
              <th className="font-normal">다음 복습</th>
              <th className="text-right font-normal">우선순위</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((s) => (
              <tr key={s.skill} className="border-t border-zinc-100 dark:border-zinc-800">
                <td className="py-1.5">
                  {s.title} {s.weak && <Badge tone="bad">취약</Badge>}
                  {!s.introduced && <Badge>미학습</Badge>}
                </td>
                <td>{s.introduced ? `${Math.round(s.mastery * 100)}% · L${s.level}` : '-'}</td>
                <td>{s.recentRate != null ? `${Math.round(s.recentRate * 100)}% (${s.recentN})` : '-'}</td>
                <td>{s.examRate != null ? `${Math.round(s.examRate * 100)}%` : '-'}</td>
                <td>{s.openWrong ? `${s.repeatWrong}/${s.openWrong}` : '-'}</td>
                <td>{s.nextReview ? fmtMD(s.nextReview) : '-'}</td>
                <td className="text-right font-semibold">{Math.round(s.priority * 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">반복 오답 = 2번 이상 틀린 문제 / 아직 못 맞힌 문제. 데이터: study_progress · study_attempts · study_sessions · study_records · study_questions</p>
    </Card>
  )
}

// ───────────── 목표 추가·수정 ─────────────

function GoalForm({ value, onClose }: { value: Partial<StudyGoal> | null; onClose: () => void }) {
  return (
    <Modal open={!!value} onClose={onClose} title={value?.id ? '시험 목표 수정' : '시험 목표 추가'} wide>
      {value && <GoalFields key={value.id ?? 'new'} init={value} onClose={onClose} />}
    </Modal>
  )
}

function GoalFields({ init, onClose }: { init: Partial<StudyGoal>; onClose: () => void }) {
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
    if (!(min >= 5 && max >= min && max <= 720)) return setErr('하루 공부 시간은 5분 이상, 최대가 최소보다 커야 해요.')
    setBusy(true)
    try {
      const row = await studyApi.saveGoal({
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
        result_passed: f.result_passed === '' ? null : f.result_passed === 'yes',
        result_note: f.result_note.trim() || null,
        notes: f.notes.trim() || null,
      })
      st.setLocalGoal({ ...row, target_score: row.target_score == null ? null : Number(row.target_score), stretch_score: row.stretch_score == null ? null : Number(row.stretch_score), result_score: row.result_score == null ? null : Number(row.result_score), max_score: Number(row.max_score) })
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
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="점수">
            <Input type="number" inputMode="decimal" value={f.result_score} onChange={set('result_score')} />
          </Field>
          <Field label="목표 달성">
            <Select value={f.result_passed} onChange={set('result_passed')}>
              <option value="">미입력</option>
              <option value="yes">달성</option>
              <option value="no">미달</option>
            </Select>
          </Field>
          <Field label="메모">
            <Input value={f.result_note} onChange={set('result_note')} placeholder="영역별 점수 등" />
          </Field>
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
              if (!window.confirm(`'${init.exam_name}' 목표와 저장된 날짜별 계획을 삭제할까요?`)) return
              setBusy(true)
              try {
                await studyApi.deleteGoal(init.id!)
                st.setLocalGoal({ id: init.id!, deleted: true })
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

function GoalsSetup({ back }: { back: React.ReactNode }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="space-y-4">
      <PageTitle title="시험 목표 · 학습 캘린더" action={back} />
      <Card title="시험 목표용 테이블 2개를 추가해야 해요" sub="기존 study_* 테이블과 데이터는 그대로 두고 study_goals · study_plan_days만 추가합니다.">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            <b>study_goals</b> — 기존 study_profile은 시험을 1개만 저장할 수 있어서, 여러 시험(이름·날짜·목표 점수·하루 공부 시간·중요도·준비 상태·실제 결과)을 따로 관리
          </li>
          <li>
            <b>study_plan_days</b> — 오늘 계획을 하루 동안 고정하고, 다른 기기·ChatGPT에서도 같은 계획을 보며, 지난날의 계획 대비 실적을 확인
          </li>
          <li>첫 목표(G-TELP Level 2 · 2026-12-27 · 43점/안정 50점 · 하루 60~90분 · AI 20분)도 함께 등록돼요.</li>
        </ul>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
          <li>
            아래 <b>SQL 복사</b>를 누르고{' '}
            <a className="text-blue-600 underline dark:text-blue-400" href="https://supabase.com/dashboard/project/toseliqoagxelfdbveoy/sql/new" target="_blank" rel="noreferrer">
              Supabase SQL Editor
            </a>
            에 붙여넣은 뒤 <b>Run</b>
          </li>
          <li>이 페이지를 새로고침</li>
        </ol>
        <button
          className="btn-primary mt-3"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(GOALS_SQL)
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
          <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{GOALS_SQL}</pre>
        </details>
      </Card>
    </div>
  )
}
