import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useData } from '../hooks/useData'
import { Card, KindDot, Modal, PageTitle, Segmented, StatusIcon, STATUS_TEXT, cx, kindVar } from '../components/ui'
import { PlanForm, RunForm, SimpleSessionForm, StrengthForm } from '../components/forms'
import { addDays, addMonths, fmtFull, monthGrid, todayKST, weekDays } from '../lib/date'
import { fmtDuration, fmtNum, fmtPace } from '../lib/format'
import { buildRunEntries, buildStrengthEntries, dayItems, weekStats, type DayItem } from '../lib/domain'
import { KIND_LABEL, RUN_TYPE_LABEL, type SessionKind, type TrainingPlan, type WorkoutSession } from '../lib/types'

const HEAD = ['월', '화', '수', '목', '금', '토', '일']

type EditState =
  | { type: 'plan'; plan?: TrainingPlan; date: string }
  | { type: 'strength' | 'running' | 'simple'; session?: WorkoutSession; date: string; kind?: SessionKind }
  | null

export default function Calendar() {
  const d = useData()
  const today = todayKST()
  const [view, setView] = useState<'month' | 'week'>('month')
  const [anchor, setAnchor] = useState(today)
  const [selected, setSelected] = useState(today)
  const [edit, setEdit] = useState<EditState>(null)

  const days = view === 'month' ? monthGrid(anchor) : weekDays(anchor)
  const itemsByDay = useMemo(() => {
    const m = new Map<string, DayItem[]>()
    for (const day of days) m.set(day, dayItems(day, d.plans, d.sessions, today))
    return m
  }, [days, d.plans, d.sessions, today])

  const strength = useMemo(() => buildStrengthEntries(d.sessions, d.strength), [d.sessions, d.strength])
  const runs = useMemo(() => buildRunEntries(d.sessions, d.running), [d.sessions, d.running])
  const sessionById = new Map(d.sessions.map((s) => [s.id, s]))
  const planById = new Map(d.plans.map((p) => [p.id, p]))
  const selItems = dayItems(selected, d.plans, d.sessions, today)
  const selSessions = d.sessions.filter((s) => s.workout_date === selected)
  const week = weekStats(selected, d.plans, d.sessions, d.settings, today)

  const move = (n: number) => setAnchor(view === 'month' ? addMonths(anchor, n) : addDays(anchor, 7 * n))
  const title = view === 'month' ? `${anchor.slice(0, 4)}년 ${Number(anchor.slice(5, 7))}월` : `${weekDays(anchor)[0].slice(5).replace('-', '/')} 주`

  function openItem(it: DayItem) {
    if (it.origin === 'plan' && it.planId) return setEdit({ type: 'plan', plan: planById.get(it.planId), date: selected })
    const s = it.sessionId ? sessionById.get(it.sessionId) : undefined
    if (!s) return
    setEdit({ type: s.kind === 'strength' ? 'strength' : s.kind === 'running' ? 'running' : 'simple', session: s, date: selected })
  }

  return (
    <div className="space-y-4">
      <PageTitle
        title="훈련 캘린더"
        sub="계획과 실제 기록 · 휴식도 계획 달성으로 계산"
        action={<Segmented value={view} onChange={setView} options={[{ value: 'month', label: '월간' }, { value: 'week', label: '주간' }]} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <Card
          title={title}
          action={
            <div className="flex gap-1">
              <button className="btn-ghost p-1.5" onClick={() => move(-1)} aria-label="이전"><ChevronLeft size={16} /></button>
              <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { setAnchor(today); setSelected(today) }}>오늘</button>
              <button className="btn-ghost p-1.5" onClick={() => move(1)} aria-label="다음"><ChevronRight size={16} /></button>
            </div>
          }
        >
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800">
            {HEAD.map((h, i) => (
              <div key={h} className={cx('bg-zinc-50 py-1.5 text-center text-xs font-medium dark:bg-zinc-900', i === 5 && 'text-blue-600', i === 6 && 'text-red-500')}>
                {h}
              </div>
            ))}
            {days.map((day) => {
              const items = itemsByDay.get(day) ?? []
              const out = view === 'month' && day.slice(0, 7) !== anchor.slice(0, 7)
              return (
                <button
                  key={day}
                  onClick={() => setSelected(day)}
                  className={cx(
                    'flex flex-col items-stretch gap-1 bg-white p-1 text-left align-top transition-colors hover:bg-zinc-50 dark:bg-zinc-950 dark:hover:bg-zinc-900',
                    view === 'month' ? 'min-h-[68px] sm:min-h-[92px]' : 'min-h-[180px]',
                    out && 'opacity-40',
                    selected === day && 'ring-2 ring-inset ring-blue-500',
                  )}
                >
                  <span className={cx('self-start rounded px-1 text-xs tabular-nums', day === today && 'bg-blue-600 font-semibold text-white')}>
                    {Number(day.slice(8))}
                  </span>
                  {/* 모바일: 점 / 데스크톱: 칩 */}
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {items.map((it) => (
                      <span key={it.key} className={cx('h-1.5 w-1.5 rounded-full', it.status === 'missed' && 'opacity-40', !it.kind && 'bg-zinc-400')} style={{ background: kindVar(it.kind) }} />
                    ))}
                  </span>
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {items.slice(0, view === 'month' ? 3 : 8).map((it) => (
                      <span
                        key={it.key}
                        className={cx(
                          'flex items-center gap-1 truncate rounded border-l-[3px] bg-zinc-50 px-1 py-0.5 text-[11px] dark:bg-zinc-900',
                          it.status === 'missed' && 'line-through opacity-60',
                          it.status === 'planned' && 'border-dashed',
                        )}
                        style={{ borderLeftColor: kindVar(it.kind) ?? '#a1a1aa' }}
                        title={`${it.title} · ${STATUS_TEXT[it.status]}`}
                      >
                        <StatusIcon status={it.status} size={11} />
                        <span className="truncate">{it.title}</span>
                      </span>
                    ))}
                    {items.length > 3 && view === 'month' && <span className="text-[10px] text-zinc-500">+{items.length - 3}</span>}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
            {(['strength', 'running', 'rest'] as SessionKind[]).map((k) => (
              <span key={k} className="flex items-center gap-1"><KindDot kind={k} />{KIND_LABEL[k]}</span>
            ))}
            <span className="flex items-center gap-1"><StatusIcon status="done" />완료</span>
            <span className="flex items-center gap-1"><StatusIcon status="planned" />예정</span>
            <span className="flex items-center gap-1"><StatusIcon status="missed" />미수행</span>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title={fmtFull(selected)} sub={`이 주 달성률 ${Math.round(week.rate * 100)}% · 근력 ${week.strength}/${week.targets.strength} · 러닝 ${week.running}/${week.targets.running} · 휴식 ${week.rest}/${week.targets.rest}`}>
            {selItems.length === 0 ? (
              <p className="text-sm text-zinc-500">이 날짜의 계획/기록이 없습니다.</p>
            ) : (
              <ul className="space-y-1.5">
                {selItems.map((it) => (
                  <li key={it.key}>
                    <button onClick={() => openItem(it)} className="flex w-full items-start gap-2 rounded-lg border border-zinc-200 p-2 text-left hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50">
                      <KindDot kind={it.kind} className="mt-1" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{it.title}</div>
                        <div className="text-[11px] text-zinc-500">
                          {it.origin === 'plan' ? '계획' : '기록'} · {it.kind ? KIND_LABEL[it.kind] : '종류 미지정'}
                        </div>
                        {it.details && <div className="mt-0.5 whitespace-pre-wrap text-xs text-zinc-500">{it.details}</div>}
                      </div>
                      <span className="flex items-center gap-1 text-xs"><StatusIcon status={it.status} />{STATUS_TEXT[it.status]}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-outline text-xs" onClick={() => setEdit({ type: 'plan', date: selected })}><Plus size={14} />계획</button>
              <button className="btn-outline text-xs" onClick={() => setEdit({ type: 'strength', date: selected })}><Plus size={14} />근력 기록</button>
              <button className="btn-outline text-xs" onClick={() => setEdit({ type: 'running', date: selected })}><Plus size={14} />러닝 기록</button>
              <button className="btn-outline text-xs" onClick={() => setEdit({ type: 'simple', date: selected, kind: 'rest' })}><Plus size={14} />휴식/기타</button>
            </div>
          </Card>

          {selSessions.length > 0 && (
            <Card title="실제 운동 기록">
              <div className="space-y-3">
                {selSessions.map((s) => {
                  const logs = strength.filter((e) => e.session_id === s.id)
                  const run = runs.find((r) => r.session_id === s.id)
                  return (
                    <div key={s.id}>
                      <div className="mb-1 flex items-center gap-1.5 text-sm font-medium"><KindDot kind={s.kind} />{s.title}</div>
                      {logs.length > 0 && (
                        <ul className="space-y-0.5 text-xs">
                          {logs.map((l) => (
                            <li key={l.id} className="flex justify-between gap-2">
                              <span className="truncate">{l.exercise}</span>
                              <span className="shrink-0 tabular-nums text-zinc-500">
                                {l.weight_kg != null ? `${l.weight_kg}kg · ` : ''}
                                {l.reps ?? (l.duration_seconds ? `${l.duration_seconds}초` : '-')} × {l.sets ?? '-'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {run && (
                        <div className="text-xs text-zinc-500">
                          {run.type.value && `${RUN_TYPE_LABEL[run.type.value]} · `}
                          {run.distance_km != null ? `${fmtNum(Number(run.distance_km), 2)}km` : '-'} · {fmtDuration(run.duration_seconds)} · {fmtPace(run.pace)}/km
                          {run.avg_hr ? ` · ${run.avg_hr}bpm` : ''}
                        </div>
                      )}
                      {s.notes && <p className="mt-1 text-xs text-zinc-500">{s.notes}</p>}
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
          <p className="px-1 text-[11px] text-zinc-500">
            휴식 계획은 날짜가 지나면 '완료'로 계산합니다. 근력·러닝 계획은 같은 날 완료된 같은 제목/종류의 기록이 있으면 완료, 없으면 미수행입니다.
          </p>
        </div>
      </div>

      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.type === 'plan' ? (edit.plan ? '계획 수정' : '계획 추가') : edit?.type === 'strength' ? '근력 기록' : edit?.type === 'running' ? '러닝 기록' : '휴식/기타 기록'}
        wide={edit?.type === 'strength' || edit?.type === 'running'}
      >
        {edit?.type === 'plan' && <PlanForm plan={edit.plan} defaultDate={edit.date} onDone={() => setEdit(null)} />}
        {edit?.type === 'strength' && <StrengthForm session={edit.session} defaultDate={edit.date} onDone={() => setEdit(null)} />}
        {edit?.type === 'running' && <RunForm session={edit.session} defaultDate={edit.date} onDone={() => setEdit(null)} />}
        {edit?.type === 'simple' && <SimpleSessionForm session={edit.session} defaultDate={edit.date} defaultKind={edit.kind} onDone={() => setEdit(null)} />}
      </Modal>
    </div>
  )
}
