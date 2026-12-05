import { useMemo, useState } from 'react'
import { Pencil, Plus, Trophy } from 'lucide-react'
import { useData } from '../hooks/useData'
import { Badge, Card, Empty, Hint, Modal, PageTitle, Segmented, Stat } from '../components/ui'
import { BarSeries, LineSeries } from '../components/charts'
import { RaceForm, RunForm } from '../components/forms'
import { addDays, fmtMD, todayKST, weekStart } from '../lib/date'
import { fmtDuration, fmtNum, fmtPace } from '../lib/format'
import { PR_DISTANCES, buildRunEntries, monthlyDistance, prHistory, weeklyDistance } from '../lib/domain'
import { RUN_TYPE_LABEL, type RaceRecord, type RunType, type WorkoutSession } from '../lib/types'

export default function Running() {
  const d = useData()
  const today = todayKST()
  const runs = useMemo(() => buildRunEntries(d.sessions, d.running), [d.sessions, d.running])
  const done = runs.filter((r) => r.sessionStatus === 'completed')
  const [range, setRange] = useState<'week' | 'month'>('week')
  const [typeFilter, setTypeFilter] = useState<RunType | 'all'>('all')
  const [editRun, setEditRun] = useState<{ session?: WorkoutSession } | null>(null)
  const [editRace, setEditRace] = useState<{ race?: RaceRecord } | null>(null)

  const ws = weekStart(today)
  const thisWeek = done.filter((r) => r.date >= ws && r.date <= addDays(ws, 6)).reduce((a, r) => a + (r.distance_km ?? 0), 0)
  const thisMonth = done.filter((r) => r.date.startsWith(today.slice(0, 7))).reduce((a, r) => a + (r.distance_km ?? 0), 0)
  const weekly = weeklyDistance(runs, 12, today)
  const monthly = monthlyDistance(runs, 12, today)
  const filtered = typeFilter === 'all' ? done : done.filter((r) => r.type.value === typeFilter)
  const paceData = filtered.filter((r) => r.pace != null).map((r) => ({ date: r.date, pace: Math.round(r.pace!), hr: r.avg_hr }))
  const vo2 = done.filter((r) => r.vo2max != null).map((r) => ({ date: r.date, vo2: Number(r.vo2max) }))
  const hrData = filtered.filter((r) => r.avg_hr != null || r.max_hr != null).map((r) => ({ date: r.date, avg: r.avg_hr, max: r.max_hr }))
  const sessionById = new Map(d.sessions.map((s) => [s.id, s]))
  const sortedRaces = [...d.races].sort((a, b) => b.race_date.localeCompare(a.race_date))

  return (
    <div className="space-y-4">
      <PageTitle
        title="러닝"
        sub="거리 · 페이스 · 심박 · VO₂max · 대회 기록"
        action={
          <div className="flex gap-2">
            <button className="btn-outline" onClick={() => setEditRace({})}><Trophy size={15} />대회 기록</button>
            <button className="btn-primary" onClick={() => setEditRun({})}><Plus size={16} />러닝 추가</button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card><Stat label="이번 주 누적" value={fmtNum(+thisWeek.toFixed(2), 2)} unit="km" /></Card>
        <Card><Stat label="이번 달 누적" value={fmtNum(+thisMonth.toFixed(2), 2)} unit="km" /></Card>
        <Card><Stat label="총 러닝" value={done.length} unit="회" hint={`누적 ${fmtNum(+done.reduce((a, r) => a + (r.distance_km ?? 0), 0).toFixed(1))}km`} /></Card>
        <Card><Stat label="최근 VO₂max" value={vo2.length ? fmtNum(vo2.at(-1)!.vo2) : '-'} hint={vo2.length ? fmtMD(vo2.at(-1)!.date) : '기록 없음'} /></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {PR_DISTANCES.map((p) => {
          const h = prHistory(d.races, runs, p.km)
          return (
            <Card key={p.key} title={`${p.label} 개인 최고`} sub={h.best ? `${fmtMD(h.best.date)} · ${h.best.name}` : undefined}>
              <div className="text-2xl font-semibold tabular-nums">{h.best ? fmtDuration(h.best.seconds) : '-'}</div>
              <div className="text-xs text-zinc-500">{h.best ? `${fmtPace(h.best.seconds / p.km)}/km` : '해당 거리 기록 없음'}</div>
              {h.prs.length > 1 && (
                <div className="mt-2">
                  <LineSeries
                    data={h.prs.map((x) => ({ date: x.date, sec: x.seconds }))}
                    x="date"
                    height={110}
                    series={[{ key: 'sec', label: 'PR', color: 'var(--c-4)' }]}
                    xFormat={fmtMD}
                    yFormat={(v) => fmtDuration(v)}
                    valueFormat={(v) => fmtDuration(v)}
                    reversedY
                  />
                </div>
              )}
              {h.prs.length > 0 && <p className="mt-1 text-[11px] text-zinc-500">PR 갱신 {h.prs.length}회</p>}
            </Card>
          )
        })}
      </div>

      <Card
        title={range === 'week' ? '주간 누적 거리 (최근 12주)' : '월간 누적 거리 (최근 12개월)'}
        action={<Segmented value={range} onChange={setRange} options={[{ value: 'week', label: '주간' }, { value: 'month', label: '월간' }]} />}
      >
        {range === 'week' ? (
          <BarSeries data={weekly} x="week" xFormat={fmtMD} series={[{ key: 'km', label: '거리', color: 'var(--c-run)' }]} valueFormat={(v) => `${v}km`} />
        ) : (
          <BarSeries data={monthly} x="month" xFormat={(m) => `${Number(m.slice(5))}월`} series={[{ key: 'km', label: '거리', color: 'var(--c-run)' }]} valueFormat={(v) => `${v}km`} />
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-zinc-500">러닝 종류</span>
        <Segmented<RunType | 'all'>
          value={typeFilter}
          onChange={setTypeFilter}
          options={[{ value: 'all', label: '전체' }, ...(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((k) => ({ value: k, label: RUN_TYPE_LABEL[k] }))]}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="평균 페이스 변화" sub="위로 갈수록 빠름 (분:초/km)">
          {paceData.length ? (
            <LineSeries data={paceData} x="date" xFormat={fmtMD} series={[{ key: 'pace', label: '페이스', color: 'var(--c-run)' }]} yFormat={(v) => fmtPace(v)} valueFormat={(v) => `${fmtPace(v)}/km`} reversedY />
          ) : (
            <Empty>페이스 기록이 없습니다.</Empty>
          )}
        </Card>
        <Card title="심박수" sub="bpm">
          {hrData.length ? (
            <LineSeries
              data={hrData}
              x="date"
              xFormat={fmtMD}
              series={[
                { key: 'avg', label: '평균', color: 'var(--c-strength)' },
                { key: 'max', label: '최대', color: 'var(--c-4)', dashed: true },
              ]}
              valueFormat={(v) => `${v}bpm`}
            />
          ) : (
            <Empty>심박 기록이 없습니다.</Empty>
          )}
        </Card>
        <Card title="VO₂max 변화" className="lg:col-span-2">
          {vo2.length ? <LineSeries data={vo2} x="date" xFormat={fmtMD} series={[{ key: 'vo2', label: 'VO₂max', color: 'var(--c-run)' }]} height={180} /> : <Empty>VO₂max 기록이 없습니다.</Empty>}
        </Card>
      </div>

      <Card title="러닝 기록">
        {runs.length === 0 ? (
          <Empty>러닝 기록이 없습니다.</Empty>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-y border-zinc-100 dark:border-zinc-800">
                <tr>
                  <th className="th pl-4">날짜</th>
                  <th className="th">제목</th>
                  <th className="th">종류</th>
                  <th className="th text-right">거리</th>
                  <th className="th text-right">시간</th>
                  <th className="th text-right">페이스</th>
                  <th className="th text-right">평균/최대 HR</th>
                  <th className="th text-right">케이던스</th>
                  <th className="th text-right">VO₂max</th>
                  <th className="th pr-4" />
                </tr>
              </thead>
              <tbody>
                {[...runs].reverse().map((r) => (
                  <tr key={r.session_id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                    <td className="td pl-4">{fmtMD(r.date)}</td>
                    <td className="td max-w-[180px] truncate">
                      {r.title}
                      {r.sessionStatus !== 'completed' && <span className="ml-1"><Badge tone={r.sessionStatus === 'planned' ? 'info' : 'bad'}>{r.sessionStatus === 'planned' ? '예정' : '미수행'}</Badge></span>}
                    </td>
                    <td className="td">{r.type.value ? <span>{RUN_TYPE_LABEL[r.type.value]}{r.type.source === 'title' && <span className="text-[10px] text-zinc-400"> (제목)</span>}</span> : '-'}</td>
                    <td className="td text-right tabular-nums">{r.distance_km != null ? `${fmtNum(Number(r.distance_km), 2)}km` : '-'}</td>
                    <td className="td text-right tabular-nums">{fmtDuration(r.duration_seconds)}</td>
                    <td className="td text-right tabular-nums">{fmtPace(r.pace)}</td>
                    <td className="td text-right tabular-nums">{r.avg_hr ?? '-'} / {r.max_hr ?? '-'}</td>
                    <td className="td text-right tabular-nums">{r.cadence ?? '-'}</td>
                    <td className="td text-right tabular-nums">{r.vo2max ?? '-'}</td>
                    <td className="td pr-4 text-right">
                      <button className="btn-ghost p-1.5" aria-label="수정" onClick={() => setEditRun({ session: sessionById.get(r.session_id) })}><Pencil size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!d.caps.runType && <div className="mt-3"><Hint>러닝 종류는 현재 제목/메모의 단어(E런, T런, 인터벌, 롱런, 레이스)로 판단합니다. run_type 컬럼을 추가하면 직접 지정할 수 있습니다.</Hint></div>}
      </Card>

      <Card title="대회별 공식 기록">
        {sortedRaces.length === 0 ? (
          <Empty>대회 기록이 없습니다.</Empty>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {sortedRaces.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <Trophy size={16} className="shrink-0 text-zinc-400" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-zinc-500">{r.race_date} · {fmtNum(Number(r.distance_km), 4)}km</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{fmtDuration(r.official_seconds)}</div>
                  <div className="text-xs text-zinc-500">{fmtPace(r.official_seconds / Number(r.distance_km))}/km</div>
                </div>
                <button className="btn-ghost p-1.5" aria-label="수정" onClick={() => setEditRace({ race: r })}><Pencil size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal open={!!editRun} onClose={() => setEditRun(null)} title={editRun?.session ? '러닝 기록 수정' : '러닝 기록 추가'} wide>
        {editRun && <RunForm session={editRun.session} onDone={() => setEditRun(null)} />}
      </Modal>
      <Modal open={!!editRace} onClose={() => setEditRace(null)} title={editRace?.race ? '대회 기록 수정' : '대회 기록 추가'}>
        {editRace && <RaceForm race={editRace.race} onDone={() => setEditRace(null)} />}
      </Modal>
    </div>
  )
}
