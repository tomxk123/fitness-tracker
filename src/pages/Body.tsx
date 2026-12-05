import { useMemo, useState } from 'react'
import { Pencil, Plus } from 'lucide-react'
import { useData } from '../hooks/useData'
import { Card, Empty, Hint, Modal, PageTitle, Segmented, Stat } from '../components/ui'
import { LineSeries } from '../components/charts'
import { BodyForm } from '../components/forms'
import { addDays, fmtMD, todayKST, weekStart } from '../lib/date'
import { fmtNum } from '../lib/format'
import { fatMassOf, latestWith, weeklyAvgWeight } from '../lib/domain'
import type { BodyMetric } from '../lib/types'

const delta = (a: number | null | undefined, b: number | null | undefined, digits = 1) =>
  a == null || b == null ? null : +(Number(b) - Number(a)).toFixed(digits)
const signed = (v: number | null, unit: string) => (v == null ? '-' : `${v > 0 ? '+' : ''}${fmtNum(v)}${unit}`)

export default function Body() {
  const d = useData()
  const today = todayKST()
  const [range, setRange] = useState<'8w' | 'all'>('8w')
  const [edit, setEdit] = useState<{ metric?: BodyMetric } | null>(null)
  const metrics = useMemo(() => [...d.body].sort((a, b) => a.measured_date.localeCompare(b.measured_date)), [d.body])
  const since = range === '8w' ? addDays(weekStart(today), -7 * 7) : '0000-00-00'
  const inRange = metrics.filter((m) => m.measured_date >= since)
  const target = d.settings.target_weight_kg

  const w = latestWith(d.body, 'weight_kg')
  const smm = latestWith(d.body, 'skeletal_muscle_kg')
  const bf = latestWith(d.body, 'body_fat_pct')
  const fmRow = [...metrics].reverse().find((m) => fatMassOf(m) != null)
  const weekly = weeklyAvgWeight(metrics)
  const thisWeek = weekly.find((x) => x.week === weekStart(today))
  const lastWeek = weekly.find((x) => x.week === addDays(weekStart(today), -7))
  const firstInRange = (k: keyof BodyMetric) => inRange.find((m) => m[k] != null)
  const lastInRange = (k: keyof BodyMetric) => [...inRange].reverse().find((m) => m[k] != null)

  const weeklyMap = new Map(weekly.map((x) => [x.week, x.avg]))
  const weightChart = inRange
    .filter((m) => m.weight_kg != null)
    .map((m) => ({ date: m.measured_date, weight: Number(m.weight_kg), weekly: weeklyMap.get(weekStart(m.measured_date)) ?? null }))
  const compChart = inRange
    .filter((m) => m.skeletal_muscle_kg != null || m.body_fat_pct != null)
    .map((m) => ({ date: m.measured_date, smm: m.skeletal_muscle_kg, bf: m.body_fat_pct, fm: fatMassOf(m) }))

  return (
    <div className="space-y-4">
      <PageTitle
        title="신체 변화"
        sub="체중 · 골격근량 · 체지방 · 인바디"
        action={<button className="btn-primary" onClick={() => setEdit({})}><Plus size={16} />측정 추가</button>}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Card><Stat label="현재 체중" value={w ? fmtNum(Number(w.weight_kg)) : '-'} unit="kg" hint={w ? fmtMD(w.measured_date) : '기록 없음'} /></Card>
        <Card>
          <Stat
            label="목표 대비"
            value={w && target != null ? signed(delta(target, w.weight_kg), 'kg') : '-'}
            hint={target != null ? `목표 ${target}kg` : '목표 미설정'}
          />
        </Card>
        <Card>
          <Stat label="주간 평균 체중" value={thisWeek ? fmtNum(thisWeek.avg, 2) : '-'} unit="kg" hint={lastWeek && thisWeek ? `지난주 대비 ${signed(delta(lastWeek.avg, thisWeek.avg, 2), 'kg')}` : thisWeek ? `${thisWeek.n}회 측정` : '이번 주 측정 없음'} />
        </Card>
        <Card><Stat label="골격근량" value={smm ? fmtNum(Number(smm.skeletal_muscle_kg)) : '-'} unit="kg" hint={smm ? fmtMD(smm.measured_date) : '기록 없음'} /></Card>
        <Card>
          <Stat
            label="체지방률 · 체지방량"
            value={bf ? fmtNum(Number(bf.body_fat_pct)) : '-'}
            unit="%"
            hint={fmRow ? `체지방량 ${fmtNum(fatMassOf(fmRow)!)}kg (${fmtMD(fmRow.measured_date)})` : '체지방량: 체중·체지방률 동시 측정 시 계산'}
          />
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented value={range} onChange={setRange} options={[{ value: '8w', label: '최근 8주' }, { value: 'all', label: '전체' }]} />
        {inRange.length > 1 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            <span>체중 {signed(delta(firstInRange('weight_kg')?.weight_kg, lastInRange('weight_kg')?.weight_kg), 'kg')}</span>
            <span>골격근 {signed(delta(firstInRange('skeletal_muscle_kg')?.skeletal_muscle_kg, lastInRange('skeletal_muscle_kg')?.skeletal_muscle_kg), 'kg')}</span>
            <span>체지방률 {signed(delta(firstInRange('body_fat_pct')?.body_fat_pct, lastInRange('body_fat_pct')?.body_fat_pct), '%p')}</span>
          </div>
        )}
      </div>

      <Card title="체중 변화" sub="측정값과 주간 평균 · 점선은 목표 체중">
        {weightChart.length ? (
          <LineSeries
            data={weightChart}
            x="date"
            xFormat={fmtMD}
            height={240}
            series={[
              { key: 'weight', label: '측정 체중', color: 'var(--c-strength)' },
              { key: 'weekly', label: '주간 평균', color: 'var(--c-4)', dashed: true },
            ]}
            reference={target != null ? { y: target, label: `목표 ${target}kg` } : undefined}
            valueFormat={(v) => `${v}kg`}
            yDomain={['dataMin - 1', 'dataMax + 1']}
          />
        ) : (
          <Empty>체중 기록이 없습니다.</Empty>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="골격근량" sub="kg">
          {compChart.some((c) => c.smm != null) ? (
            <LineSeries data={compChart} x="date" xFormat={fmtMD} height={200} series={[{ key: 'smm', label: '골격근량', color: 'var(--c-run)' }]} valueFormat={(v) => `${v}kg`} />
          ) : (
            <Empty>골격근량 기록이 없습니다.</Empty>
          )}
        </Card>
        <Card title="체지방률" sub="%">
          {compChart.some((c) => c.bf != null) ? (
            <LineSeries data={compChart} x="date" xFormat={fmtMD} height={200} series={[{ key: 'bf', label: '체지방률', color: 'var(--c-4)' }]} valueFormat={(v) => `${v}%`} />
          ) : (
            <Empty>체지방률 기록이 없습니다.</Empty>
          )}
        </Card>
      </div>

      <Card title="측정 기록 (인바디 포함)">
        {metrics.length === 0 ? (
          <Empty>신체 측정 기록이 없습니다.</Empty>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead className="border-y border-zinc-100 dark:border-zinc-800">
                <tr>
                  <th className="th pl-4">측정일</th>
                  <th className="th text-right">체중</th>
                  <th className="th text-right">골격근량</th>
                  <th className="th text-right">체지방률</th>
                  <th className="th text-right">체지방량</th>
                  <th className="th">메모</th>
                  <th className="th pr-4" />
                </tr>
              </thead>
              <tbody>
                {[...metrics].reverse().map((m) => {
                  const fm = fatMassOf(m)
                  return (
                    <tr key={m.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                      <td className="td pl-4">{m.measured_date}</td>
                      <td className="td text-right tabular-nums">{m.weight_kg ?? '-'}</td>
                      <td className="td text-right tabular-nums">{m.skeletal_muscle_kg ?? '-'}</td>
                      <td className="td text-right tabular-nums">{m.body_fat_pct != null ? `${m.body_fat_pct}%` : '-'}</td>
                      <td className="td text-right tabular-nums">{fm != null ? `${fm}kg` : '-'}</td>
                      <td className="td max-w-[220px] truncate text-xs text-zinc-500">{m.notes ?? ''}</td>
                      <td className="td pr-4 text-right"><button className="btn-ghost p-1.5" aria-label="수정" onClick={() => setEdit({ metric: m })}><Pencil size={14} /></button></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3"><Hint>체지방량 = 체중 × 체지방률. 같은 날 두 값이 모두 측정된 경우에만 계산합니다.</Hint></div>
      </Card>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.metric ? '측정 수정' : '측정 추가'}>
        {edit && <BodyForm metric={edit.metric} onDone={() => setEdit(null)} />}
      </Modal>
    </div>
  )
}
