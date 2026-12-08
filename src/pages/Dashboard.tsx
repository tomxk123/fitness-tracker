import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Flag, ChevronRight } from 'lucide-react'
import { useData } from '../hooks/useData'
import { Badge, Card, Empty, Hint, KindDot, PageTitle, Progress, Stat, StatusIcon, STATUS_TEXT, cx, kindVar } from '../components/ui'
import { LineSeries } from '../components/charts'
import { fmtFull, fmtMD, todayKST, weekdayKo } from '../lib/date'
import { fmtDuration, fmtNum, fmtPace } from '../lib/format'
import {
  PR_DISTANCES,
  blockInfo,
  buildRunEntries,
  buildStrengthEntries,
  dayItems,
  latestWith,
  nextRace,
  overloadSummary,
  prHistory,
  weekStats,
} from '../lib/domain'
import { KIND_LABEL, RUN_TYPE_LABEL } from '../lib/types'
import StudyQuickCard from '../study/StudyQuickCard'


export default function Dashboard() {
  const d = useData()
  const today = todayKST()

  const strengthEntries = useMemo(() => buildStrengthEntries(d.sessions, d.strength), [d.sessions, d.strength])
  const runs = useMemo(() => buildRunEntries(d.sessions, d.running), [d.sessions, d.running])
  const todays = dayItems(today, d.plans, d.sessions, today)
  const week = weekStats(today, d.plans, d.sessions, d.settings, today)
  const block = blockInfo(d.settings, d.sessions, today)
  const overload = block ? overloadSummary(strengthEntries, block.start, block.end) : []
  const comparable = overload.filter((o) => o.improved != null)
  const improved = comparable.filter((o) => o.improved).length

  const latestW = latestWith(d.body, 'weight_kg')
  const target = d.settings.target_weight_kg
  const vo2 = runs.filter((r) => r.vo2max != null && r.sessionStatus === 'completed').map((r) => ({ date: r.date, vo2: Number(r.vo2max) }))
  const race = nextRace(d.goals, d.caps.goalCategory, today)
  const recent = [...d.sessions]
    .filter((s) => s.status === 'completed')
    .sort((a, b) => b.workout_date.localeCompare(a.workout_date) || b.created_at.localeCompare(a.created_at))
    .slice(0, 6)

  const noData = !d.loading && d.sessions.length === 0 && d.body.length === 0 && d.plans.length === 0

  return (
    <div className="space-y-4">
      <PageTitle title="대시보드" sub={fmtFull(today)} />

      <StudyQuickCard />

      {noData && (
        <Card>
          <div className="space-y-2 text-sm">
            <p className="font-medium">아직 이 계정으로 조회되는 기록이 없습니다.</p>
            <p className="text-zinc-500">
              ChatGPT로 저장한 기존 기록은 소유자(user_id)가 비어 있어 RLS 때문에 보이지 않습니다.{' '}
              <Link to="/settings" className="text-blue-600 underline dark:text-blue-400">설정 · 연동</Link>에서 소유권 연결 방법을 확인하세요.
            </p>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Card title="오늘의 훈련" sub={`${weekdayKo(today)}요일`} action={<Link to="/calendar" className="btn-ghost px-2 py-1 text-xs">캘린더<ChevronRight size={14} /></Link>}>
          {todays.length === 0 ? (
            <p className="text-sm text-zinc-500">등록된 계획이나 기록이 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {todays.map((it) => (
                <li key={it.key} className="flex items-center gap-2 text-sm">
                  <KindDot kind={it.kind} />
                  <span className="min-w-0 flex-1 truncate font-medium">{it.title}</span>
                  <StatusIcon status={it.status} />
                  <span className="text-xs text-zinc-500">{STATUS_TEXT[it.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="이번 주 달성률" sub={`${fmtMD(week.days[0])} – ${fmtMD(week.days[6])}`}>
          <div className="flex items-end justify-between">
            <Stat label="달성" value={Math.round(week.rate * 100)} unit="%" />
            <div className="flex gap-0.5 sm:gap-1">
              {week.days.map((day) => {
                const items = dayItems(day, d.plans, d.sessions, today)
                const done = items.filter((i) => i.status === 'done')
                const k = done[0]?.kind ?? null
                return (
                  <div key={day} className="flex flex-col items-center gap-1">
                    <span
                      className={cx('h-5 w-5 rounded border', !k && 'border-zinc-200 dark:border-zinc-700', day === today && 'ring-2 ring-blue-500/40')}
                      style={k ? { background: kindVar(k), borderColor: 'transparent' } : undefined}
                      title={done.map((i) => i.title).join(', ') || '기록 없음'}
                    />
                    <span className="text-[10px] text-zinc-500">{weekdayKo(day)}</span>
                  </div>
                )
              })}
            </div>
          </div>
          <Progress value={week.rate} className="mt-3" />
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
            {([
              ['strength', '근력', week.strength, week.targets.strength],
              ['running', '러닝', week.running, week.targets.running],
              ['rest', '휴식', week.rest, week.targets.rest],
            ] as const).map(([k, label, v, t]) => (
              <div key={k} className="rounded-lg bg-zinc-50 py-1.5 dark:bg-zinc-800/60">
                <div className="flex items-center justify-center gap-1 text-zinc-500"><KindDot kind={k} />{label}</div>
                <div className="mt-0.5 text-sm font-semibold">{v}<span className="font-normal text-zinc-500">/{t}</span></div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="체중" sub={latestW ? `${fmtMD(latestW.measured_date)} 측정` : undefined} action={<Link to="/body" className="btn-ghost px-2 py-1 text-xs">신체<ChevronRight size={14} /></Link>}>
          {latestW ? (
            <div className="grid grid-cols-2 gap-2">
              <Stat label="현재" value={fmtNum(Number(latestW.weight_kg), 1)} unit="kg" />
              <Stat
                label="목표"
                value={target != null ? fmtNum(target, 1) : '-'}
                unit="kg"
                hint={target != null ? `${Number(latestW.weight_kg) - target > 0 ? '+' : ''}${fmtNum(+(Number(latestW.weight_kg) - target).toFixed(1))}kg 남음` : undefined}
              />
            </div>
          ) : (
            <p className="text-sm text-zinc-500">체중 기록이 없습니다. (목표 {target ?? '-'}kg)</p>
          )}
        </Card>

        <Card title="다음 대회" action={<Flag size={16} className="text-zinc-400" />}>
          {race ? (
            <div>
              <div className="text-3xl font-bold tracking-tight">{race.dday === 0 ? 'D-DAY' : `D-${race.dday}`}</div>
              <div className="mt-1 truncate text-sm font-medium">{race.goal.title}</div>
              <div className="text-xs text-zinc-500">{fmtFull(race.goal.target_date!)}</div>
              {race.inferred && <div className="mt-1 text-[11px] text-zinc-500">목표 제목 기준으로 대회를 인식했습니다.</div>}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">예정된 대회가 없습니다. 설정에서 대회 목표(목표일 포함)를 추가하세요.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card
          title={`${block?.weeks ?? 8}주 점진적 과부하 프로젝트`}
          sub={block ? `${fmtMD(block.start)} – ${fmtMD(block.end)} · ${block.week}주차` : undefined}
          action={<Link to="/overload" className="btn-ghost px-2 py-1 text-xs">분석<ChevronRight size={14} /></Link>}
        >
          {block ? (
            <div className="space-y-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-500">
                  <span>기간 진행</span>
                  <span>{Math.round(block.progress * 100)}%</span>
                </div>
                <Progress value={block.progress} />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-zinc-500">
                  <span>향상된 종목 (블록 첫 기록 대비)</span>
                  <span>{improved}/{comparable.length}</span>
                </div>
                <Progress value={comparable.length ? improved / comparable.length : 0} color="var(--c-run)" />
              </div>
              {block.source === 'first_session' && <Hint>블록 시작일이 설정되지 않아 첫 운동 기록일을 기준으로 계산했습니다.</Hint>}
            </div>
          ) : (
            <p className="text-sm text-zinc-500">근력 기록이 쌓이면 진행률이 표시됩니다.</p>
          )}
        </Card>

        <Card title="VO₂max 변화" sub={vo2.length ? `${vo2.length}회 측정` : undefined}>
          {vo2.length === 0 ? (
            <p className="text-sm text-zinc-500">러닝 기록에 VO₂max 값이 없습니다.</p>
          ) : (
            <>
              <div className="mb-2 flex gap-6">
                <Stat label="최근" value={fmtNum(vo2.at(-1)!.vo2)} />
                {vo2.length > 1 && (
                  <Stat
                    label="첫 측정 대비"
                    value={`${vo2.at(-1)!.vo2 - vo2[0].vo2 >= 0 ? '+' : ''}${fmtNum(+(vo2.at(-1)!.vo2 - vo2[0].vo2).toFixed(1))}`}
                    tone={vo2.at(-1)!.vo2 >= vo2[0].vo2 ? 'good' : 'bad'}
                  />
                )}
              </div>
              <LineSeries data={vo2} x="date" height={120} series={[{ key: 'vo2', label: 'VO₂max', color: 'var(--c-run)' }]} xFormat={fmtMD} />
            </>
          )}
        </Card>

        <Card title="개인 최고 기록" action={<Link to="/running" className="btn-ghost px-2 py-1 text-xs">러닝<ChevronRight size={14} /></Link>}>
          <div className="grid grid-cols-3 gap-2">
            {PR_DISTANCES.map((p) => {
              const h = prHistory(d.races, runs, p.km)
              return (
                <div key={p.key} className="rounded-lg bg-zinc-50 p-2 dark:bg-zinc-800/60">
                  <div className="text-xs text-zinc-500">{p.label}</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums">{h.best ? fmtDuration(h.best.seconds) : '-'}</div>
                  <div className="truncate text-[11px] text-zinc-500">{h.best ? `${fmtPace(h.best.seconds / p.km)}/km` : '기록 없음'}</div>
                </div>
              )
            })}
          </div>
          <p className="mt-2 text-[11px] text-zinc-500">대회 공식 기록 및 '레이스'로 저장된 러닝 기준</p>
        </Card>
      </div>

      <Card title="최근 운동 기록">
        {recent.length === 0 ? (
          <Empty>완료된 운동 기록이 없습니다.</Empty>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {recent.map((s) => {
              const logs = strengthEntries.filter((e) => e.session_id === s.id)
              const run = runs.find((r) => r.session_id === s.id)
              const vol = logs.reduce((a, l) => a + (l.volume ?? 0), 0)
              return (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <KindDot kind={s.kind} />
                  <div className="w-[68px] shrink-0 whitespace-nowrap text-xs text-zinc-500">{fmtMD(s.workout_date)} ({weekdayKo(s.workout_date)})</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{s.title}</div>
                    <div className="truncate text-xs text-zinc-500">
                      {s.kind === 'strength' && logs.length > 0 && `${logs.length}종목 · ${logs.map((l) => l.exercise).slice(0, 3).join(', ')}${logs.length > 3 ? ' 외' : ''}`}
                      {s.kind === 'running' && run && `${run.distance_km ?? '-'}km · ${fmtDuration(run.duration_seconds)} · ${fmtPace(run.pace)}/km`}
                      {s.kind !== 'strength' && s.kind !== 'running' && (s.notes ?? KIND_LABEL[s.kind])}
                    </div>
                  </div>
                  {s.kind === 'strength' && vol > 0 && <Badge>{fmtNum(vol, 0)}kg 볼륨</Badge>}
                  {run?.type.value && <Badge tone="info">{RUN_TYPE_LABEL[run.type.value]}</Badge>}
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}
