import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Repeat, PauseCircle, AlertTriangle, HelpCircle } from 'lucide-react'
import { useData } from '../hooks/useData'
import { useStrength } from '../hooks/useStrength'
import { Badge, Card, Empty, Hint, PageTitle, Progress, Select, Stat, TrendBadge, cx } from '../components/ui'
import { BarSeries, LineSeries } from '../components/charts'
import { fmtMD, todayKST } from '../lib/date'
import { fmtNum } from '../lib/format'
import { blockInfo, loadBasisOf, overloadSummary, recommend, type ProgressionAction } from '../lib/domain'
import { LOAD_BASIS_LABEL } from '../lib/types'

const ACTION_META: Record<ProgressionAction, { icon: typeof ArrowUpRight; tone: 'good' | 'info' | 'warn' | 'bad' | 'neutral'; label: string }> = {
  increase: { icon: ArrowUpRight, tone: 'good', label: '증량' },
  need_rir: { icon: HelpCircle, tone: 'warn', label: 'RIR 확인' },
  hold_rir: { icon: PauseCircle, tone: 'neutral', label: '유지' },
  add_reps: { icon: Repeat, tone: 'info', label: '반복 증가' },
  below_range: { icon: AlertTriangle, tone: 'bad', label: '범위 미달' },
  na: { icon: HelpCircle, tone: 'neutral', label: '해당 없음' },
}

const pct = (v: number | null) => (v == null ? '-' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`)

export default function Overload() {
  const d = useData()
  const { entries, byExercise, comparisons } = useStrength()
  const today = todayKST()
  const block = blockInfo(d.settings, d.sessions, today)
  const rows = useMemo(() => (block ? overloadSummary(entries, block.start, block.end) : []), [entries, block])
  const names = useMemo(() => [...byExercise.entries()].sort((a, b) => b[1].length - a[1].length).map(([n]) => n), [byExercise])
  const [sel, setSel] = useState('')
  const name = sel && byExercise.has(sel) ? sel : names.find((n) => byExercise.get(n)!.length > 1) ?? names[0]

  const recs = names.map((n) => {
    const list = byExercise.get(n)!
    const last = list[list.length - 1]
    const basis = loadBasisOf(n, d.catalogMap, list.map((l) => l.notes)).value
    return { name: n, last, basis, rec: recommend(last, d.catalogMap.get(n), basis) }
  })

  if (names.length === 0) {
    return (
      <div>
        <PageTitle title="점진적 과부하 분석" />
        <Empty>완료된 근력 기록이 쌓이면 분석이 표시됩니다.</Empty>
      </div>
    )
  }

  const list = byExercise.get(name)!
  const chart = list.map((e, i) => {
    const prev = list[i - 1]
    return {
      date: e.date,
      label: `${fmtMD(e.date)}`,
      volume: e.volume,
      reps: e.reps,
      weight: e.weight_kg,
      delta: prev?.volume && e.volume ? ((e.volume - prev.volume) / prev.volume) * 100 : null,
    }
  })
  const first = list[0]
  const last = list[list.length - 1]
  const totalVolPct = first.volume && last.volume ? ((last.volume - first.volume) / first.volume) * 100 : null
  const e1Pct = first.e1rm && last.e1rm ? ((last.e1rm - first.e1rm) / first.e1rm) * 100 : null
  const improvedCount = rows.filter((r) => r.improved).length
  const comparable = rows.filter((r) => r.improved != null).length

  return (
    <div className="space-y-4">
      <PageTitle title="점진적 과부하 분석" sub="같은 종목의 과거 기록 비교 · 더블 프로그레션 추천" />

      {block && (
        <Card title={`${block.weeks}주 블록`} sub={`${fmtMD(block.start)} – ${fmtMD(block.end)}${block.source === 'first_session' ? ' (첫 기록일 기준)' : ''}`}>
          <div className="grid gap-4 sm:grid-cols-4">
            <Stat label="현재 주차" value={`${block.week}/${block.weeks}`} unit="주" />
            <Stat label="기간 진행률" value={Math.round(block.progress * 100)} unit="%" />
            <Stat label="향상된 종목" value={`${improvedCount}/${comparable}`} hint="블록 첫 기록 대비 추정 1RM 기준" />
            <div className="self-center">
              <Progress value={block.progress} />
              {!d.settings.block_start_date && (
                <p className="mt-2 text-[11px] text-zinc-500">
                  블록 시작일은 <Link to="/settings" className="underline">설정</Link>에서 지정할 수 있습니다{d.caps.userSettings ? '' : ' (DB 테이블 추가 필요)'}.
                </p>
              )}
            </div>
          </div>
        </Card>
      )}

      <Card
        title="종목별 진행 상황"
        action={
          <Select value={name} onChange={(e) => setSel(e.target.value)} className="w-auto py-1 text-xs">
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
        }
      >
        <div className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="첫 기록" value={`${first.weight_kg ?? '-'}kg`} hint={`${fmtMD(first.date)} · ${first.reps ?? '-'}회 × ${first.sets ?? '-'}`} />
          <Stat label="최근 기록" value={`${last.weight_kg ?? '-'}kg`} hint={`${fmtMD(last.date)} · ${last.reps ?? '-'}회 × ${last.sets ?? '-'}`} />
          <Stat label="총 볼륨 변화" value={pct(totalVolPct)} tone={totalVolPct == null ? undefined : totalVolPct >= 0 ? 'good' : 'bad'} />
          <Stat label="추정 1RM 변화" value={pct(e1Pct)} tone={e1Pct == null ? undefined : e1Pct >= 0 ? 'good' : 'bad'} hint="중량·반복을 함께 반영" />
        </div>

        {/* 세션별 타임라인: 반복수·볼륨 증가를 한눈에 */}
        <ol className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {list.map((e, i) => {
            const c = comparisons.get(e.id)!
            return (
              <li key={e.id} className={cx('min-w-[140px] rounded-lg border p-2.5 text-xs', c.trend === 'up' ? 'border-emerald-300 dark:border-emerald-800' : 'border-zinc-200 dark:border-zinc-800')}>
                <div className="flex items-center justify-between">
                  <span className="font-medium">{fmtMD(e.date)}</span>
                  {i > 0 && <TrendBadge trend={c.trend} />}
                </div>
                <div className="mt-1 text-sm font-semibold tabular-nums">
                  {e.weight_kg ?? '-'}kg · {e.reps ?? '-'}회 × {e.sets ?? '-'}
                </div>
                <div className="text-zinc-500 tabular-nums">볼륨 {e.volume != null ? fmtNum(e.volume, 0) : '-'}</div>
                {i > 0 && c.details.length > 0 && <div className="mt-1 text-[11px] text-zinc-500">{c.details.join(' · ')}</div>}
              </li>
            )
          })}
        </ol>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-medium text-zinc-500">세션별 총 볼륨 (kg)</div>
            <BarSeries data={chart} x="date" xFormat={fmtMD} height={200} series={[{ key: 'volume', label: '볼륨', color: 'var(--c-run)' }]} valueFormat={(v) => `${fmtNum(v, 0)}kg`} />
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-zinc-500">세트당 반복수</div>
            <LineSeries data={chart} x="date" xFormat={fmtMD} height={200} series={[{ key: 'reps', label: '반복', color: 'var(--c-4)' }]} valueFormat={(v) => `${v}회`} />
          </div>
        </div>
      </Card>

      <Card title="다음 훈련 추천 (더블 프로그레션)" sub="목표 반복 상한을 모든 세트에서 달성하고 RIR 조건을 충족하면 증량, 아니면 같은 중량에서 반복수를 늘립니다.">
        <div className="grid gap-2 md:grid-cols-2">
          {recs.map(({ name: n, last: l, basis, rec }) => {
            const meta = ACTION_META[rec.action]
            const Icon = meta.icon
            return (
              <div key={n} className="flex gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                <Icon size={18} className="mt-0.5 shrink-0 text-zinc-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{n}</span>
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    {basis && <span className="text-[11px] text-zinc-500">{LOAD_BASIS_LABEL[basis]}</span>}
                  </div>
                  <div className="mt-0.5 text-sm">{rec.headline}</div>
                  <div className="text-xs text-zinc-500">{rec.detail}</div>
                  <div className="mt-1 text-[11px] text-zinc-400">
                    최근 {fmtMD(l.date)} · 목표 {rec.repMin}–{rec.repMax}회 · RIR≥{rec.targetRir} · +{rec.increment}kg
                    {rec.usingDefaults && ' (기본값)'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <div className="mt-3">
          <Hint>
            기본값은 8–12회, RIR 1 이상, 덤벨 +2kg / 그 외 +2.5kg입니다. 종목별 값은 근력 → 종목 분석 → 종목 설정에서 바꿀 수 있습니다
            {d.caps.exerciseCatalog ? '' : ' (exercise_catalog 테이블 추가 필요)'}. RIR이 기록되지 않으면 증량 여부를 확정하지 않습니다.
          </Hint>
        </div>
      </Card>

      {block && rows.length > 0 && (
        <Card title="블록 내 종목별 향상" sub="블록 첫 기록 → 최근 기록">
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-y border-zinc-100 dark:border-zinc-800">
                <tr>
                  <th className="th pl-4">종목</th>
                  <th className="th">처음</th>
                  <th className="th">최근</th>
                  <th className="th text-right">횟수</th>
                  <th className="th text-right">추정 1RM</th>
                  <th className="th text-right">볼륨</th>
                  <th className="th pr-4">판정</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.exercise} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                    <td className="td pl-4 font-medium">{r.exercise}</td>
                    <td className="td text-xs tabular-nums">{fmtMD(r.first.date)} · {r.first.weight_kg ?? '-'}kg {r.first.reps ?? '-'}×{r.first.sets ?? '-'}</td>
                    <td className="td text-xs tabular-nums">{fmtMD(r.last.date)} · {r.last.weight_kg ?? '-'}kg {r.last.reps ?? '-'}×{r.last.sets ?? '-'}</td>
                    <td className="td text-right tabular-nums">{r.sessions}</td>
                    <td className="td text-right tabular-nums">{pct(r.e1rmPct)}</td>
                    <td className="td text-right tabular-nums">{pct(r.volumePct)}</td>
                    <td className="td pr-4">{r.improved == null ? <Badge>기록 1회</Badge> : r.improved ? <Badge tone="good">향상</Badge> : <Badge tone="bad">정체/감소</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
