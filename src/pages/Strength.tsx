import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Plus, Settings2 } from 'lucide-react'
import { useData } from '../hooks/useData'
import { Badge, Card, Empty, Hint, Modal, PageTitle, Segmented, Select, Stat, TrendBadge } from '../components/ui'
import { BarSeries, LineSeries } from '../components/charts'
import { CatalogForm, StrengthForm } from '../components/forms'
import { addDays, fmtFull, fmtMD, todayKST, weekDays, weekStart } from '../lib/date'
import { fmtDuration, fmtNum } from '../lib/format'
import { loadBasisOf, muscleGroupOf, type StrengthEntry } from '../lib/domain'
import { useStrength } from '../hooks/useStrength'
import { LOAD_BASIS_LABEL, MUSCLE_LABEL, type MuscleGroup, type WorkoutSession } from '../lib/types'

type Tab = 'log' | 'exercise' | 'muscle'

function weightLabel(e: StrengthEntry, basis: ReturnType<typeof loadBasisOf>) {
  if (e.weight_kg == null) return '-'
  const tag = basis.value === 'per_hand' ? ' /손' : basis.value === 'single_dumbbell' ? ' ×1' : ''
  return `${fmtNum(Number(e.weight_kg), 2)}kg${tag}`
}

export default function Strength() {
  const [tab, setTab] = useState<Tab>('log')
  const [edit, setEdit] = useState<{ session?: WorkoutSession } | null>(null)
  return (
    <div className="space-y-4">
      <PageTitle
        title="근력운동"
        sub="종목별 기록 · 지난 훈련 대비 변화 · 부위별 주간 세트"
        action={
          <button className="btn-primary" onClick={() => setEdit({})}>
            <Plus size={16} />
            기록 추가
          </button>
        }
      />
      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'log', label: '세션 기록' },
          { value: 'exercise', label: '종목 분석' },
          { value: 'muscle', label: '부위별 세트' },
        ]}
      />
      {tab === 'log' && <SessionLog onEdit={(s) => setEdit({ session: s })} />}
      {tab === 'exercise' && <ExerciseAnalysis />}
      {tab === 'muscle' && <MuscleSets />}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.session ? '근력 기록 수정' : '근력 기록 추가'} wide>
        {edit && <StrengthForm session={edit.session} onDone={() => setEdit(null)} />}
      </Modal>
    </div>
  )
}

function SessionLog({ onEdit }: { onEdit: (s: WorkoutSession) => void }) {
  const { sessions, catalogMap, loading } = useData()
  const { entries, comparisons } = useStrength()
  const [limit, setLimit] = useState(10)
  const list = useMemo(
    () =>
      sessions
        .filter((s) => s.kind === 'strength')
        .sort((a, b) => b.workout_date.localeCompare(a.workout_date) || b.created_at.localeCompare(a.created_at)),
    [sessions],
  )
  if (!loading && list.length === 0) return <Empty>근력운동 기록이 없습니다.</Empty>
  return (
    <div className="space-y-3">
      {list.slice(0, limit).map((s) => {
        const logs = entries.filter((e) => e.session_id === s.id)
        const vol = logs.reduce((a, l) => a + (l.volume ?? 0), 0)
        return (
          <Card
            key={s.id}
            title={
              <span className="flex flex-wrap items-center gap-2">
                {s.title}
                {s.status !== 'completed' && <Badge tone={s.status === 'planned' ? 'info' : 'bad'}>{s.status === 'planned' ? '예정' : '미수행'}</Badge>}
              </span>
            }
            sub={`${fmtFull(s.workout_date)} · ${logs.length}종목${vol ? ` · 총 볼륨 ${fmtNum(vol, 0)}kg` : ''}`}
            action={
              <button className="btn-ghost p-1.5" onClick={() => onEdit(s)} aria-label="수정">
                <Pencil size={15} />
              </button>
            }
          >
            {s.notes && <p className="mb-2 text-xs text-zinc-500">{s.notes}</p>}
            <div className="-mx-4 overflow-x-auto">
              <table className="w-full min-w-[720px]">
                <thead className="border-y border-zinc-100 dark:border-zinc-800">
                  <tr>
                    <th className="th pl-4">종목</th>
                    <th className="th text-right">중량</th>
                    <th className="th text-right">반복</th>
                    <th className="th text-right">세트</th>
                    <th className="th text-right">휴식</th>
                    <th className="th text-right">RIR</th>
                    <th className="th text-right">볼륨</th>
                    <th className="th">지난 훈련 대비</th>
                    <th className="th pr-4">특이사항</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => {
                    const basis = loadBasisOf(l.exercise, catalogMap, [l.notes])
                    const c = comparisons.get(l.id)
                    return (
                      <tr key={l.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                        <td className="td pl-4 font-medium">{l.exercise}</td>
                        <td className="td text-right tabular-nums" title={basis.value ? LOAD_BASIS_LABEL[basis.value] : '중량 기준 미지정'}>
                          {weightLabel(l, basis)}
                        </td>
                        <td className="td text-right tabular-nums">{l.reps ?? (l.duration_seconds ? `${l.duration_seconds}초` : '-')}</td>
                        <td className="td text-right tabular-nums">{l.sets ?? '-'}</td>
                        <td className="td text-right tabular-nums">{l.rest_seconds ? fmtDuration(l.rest_seconds) : '-'}</td>
                        <td className="td text-right tabular-nums">{l.rir ?? '-'}</td>
                        <td className="td text-right tabular-nums">{l.volume != null ? fmtNum(l.volume, 0) : '-'}</td>
                        <td className="td">
                          {s.status === 'completed' && c ? (
                            <span className="flex items-center gap-1.5">
                              <TrendBadge trend={c.trend} />
                              <span className="text-xs text-zinc-500">{c.trend !== 'first' && c.details.join(' · ')}</span>
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="td max-w-[200px] truncate pr-4 text-xs text-zinc-500" title={l.notes ?? ''}>{l.notes ?? ''}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )
      })}
      {list.length > limit && (
        <button className="btn-outline w-full" onClick={() => setLimit((l) => l + 10)}>
          더 보기 ({list.length - limit}개 남음)
        </button>
      )}
      <Hint>볼륨 = 기록된 중량 × 반복 × 세트. 덤벨 '한 손 기준' 종목은 한 손 중량으로 계산하며, 값이 하나라도 비어 있으면 계산하지 않습니다.</Hint>
    </div>
  )
}

function ExerciseAnalysis() {
  const { catalogMap, caps } = useData()
  const { byExercise, comparisons } = useStrength()
  const names = useMemo(() => [...byExercise.entries()].sort((a, b) => b[1].length - a[1].length).map(([n]) => n), [byExercise])
  const [sel, setSel] = useState<string>('')
  const [editCat, setEditCat] = useState(false)
  const name = sel && byExercise.has(sel) ? sel : names[0]
  if (!name) return <Empty>완료된 근력 기록이 없습니다.</Empty>
  const list = byExercise.get(name)!
  const last = list[list.length - 1]
  const basis = loadBasisOf(name, catalogMap, list.map((l) => l.notes))
  const group = muscleGroupOf(name, catalogMap)
  const chart = list.map((e) => ({ date: e.date, weight: e.weight_kg, reps: e.reps, volume: e.volume, e1rm: e.e1rm != null ? +e.e1rm.toFixed(1) : null }))
  const best = list.reduce<StrengthEntry | null>((b, e) => (e.e1rm != null && (b?.e1rm == null || e.e1rm > b.e1rm) ? e : b), null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={name} onChange={(e) => setSel(e.target.value)} className="max-w-xs">
          {names.map((n) => (
            <option key={n} value={n}>
              {n} ({byExercise.get(n)!.length}회)
            </option>
          ))}
        </Select>
        <Badge>{group.value ? MUSCLE_LABEL[group.value] : '부위 미지정'}{group.source === 'name' && ' (이름 추정)'}</Badge>
        <Badge tone={basis.value ? 'info' : 'warn'}>{basis.value ? LOAD_BASIS_LABEL[basis.value] : '중량 기준 미지정'}{basis.source === 'notes' && ' (메모)'}</Badge>
        {caps.exerciseCatalog && (
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setEditCat(true)}>
            <Settings2 size={14} />
            종목 설정
          </button>
        )}
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="최근 중량" value={last.weight_kg != null ? fmtNum(Number(last.weight_kg), 2) : '-'} unit="kg" hint={fmtMD(last.date)} />
          <Stat label="최근 반복 × 세트" value={`${last.reps ?? '-'} × ${last.sets ?? '-'}`} />
          <Stat label="최근 볼륨" value={last.volume != null ? fmtNum(last.volume, 0) : '-'} unit="kg" />
          <Stat label="최고 추정 1RM" value={best?.e1rm != null ? fmtNum(best.e1rm, 1) : '-'} unit="kg" hint={best ? `${fmtMD(best.date)} · Epley` : undefined} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="중량 변화" sub={basis.value === 'per_hand' ? '한 손 기준 kg' : 'kg'}>
          <LineSeries data={chart} x="date" series={[{ key: 'weight', label: '중량', color: 'var(--c-strength)' }]} xFormat={fmtMD} height={200} valueFormat={(v) => `${v}kg`} />
        </Card>
        <Card title="반복수 변화" sub="세트당 반복">
          <LineSeries data={chart} x="date" series={[{ key: 'reps', label: '반복', color: 'var(--c-4)' }]} xFormat={fmtMD} height={200} valueFormat={(v) => `${v}회`} />
        </Card>
        <Card title="운동 볼륨 변화" sub="중량 × 반복 × 세트">
          <BarSeries data={chart} x="date" series={[{ key: 'volume', label: '볼륨', color: 'var(--c-run)' }]} xFormat={fmtMD} height={200} valueFormat={(v) => `${fmtNum(v, 0)}kg`} />
        </Card>
      </div>

      <Card title="전체 기록">
        <div className="-mx-4 overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead className="border-y border-zinc-100 dark:border-zinc-800">
              <tr>
                <th className="th pl-4">날짜</th>
                <th className="th text-right">중량</th>
                <th className="th text-right">반복×세트</th>
                <th className="th text-right">RIR</th>
                <th className="th text-right">볼륨</th>
                <th className="th pr-4">지난 대비</th>
              </tr>
            </thead>
            <tbody>
              {[...list].reverse().map((e) => {
                const c = comparisons.get(e.id)!
                return (
                  <tr key={e.id} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                    <td className="td pl-4">{fmtMD(e.date)}</td>
                    <td className="td text-right tabular-nums">{weightLabel(e, basis)}</td>
                    <td className="td text-right tabular-nums">{e.reps ?? '-'} × {e.sets ?? '-'}</td>
                    <td className="td text-right tabular-nums">{e.rir ?? '-'}</td>
                    <td className="td text-right tabular-nums">{e.volume != null ? fmtNum(e.volume, 0) : '-'}</td>
                    <td className="td pr-4">
                      <span className="flex items-center gap-1.5"><TrendBadge trend={c.trend} /><span className="text-xs text-zinc-500">{c.trend !== 'first' && c.details.join(' · ')}</span></span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Modal open={editCat} onClose={() => setEditCat(false)} title={`종목 설정 · ${name}`}>
        {editCat && <CatalogForm exercise={name} row={catalogMap.get(name)} onDone={() => setEditCat(false)} />}
      </Modal>
    </div>
  )
}

const GROUPS: MuscleGroup[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'core', 'other']

function MuscleSets() {
  const { catalogMap } = useData()
  const { done } = useStrength()
  const [anchor, setAnchor] = useState(todayKST())
  const days = weekDays(anchor)

  const setsByWeek = (ws: string) => {
    const we = addDays(ws, 6)
    const m = new Map<MuscleGroup | 'unknown', number>()
    const missing: string[] = []
    for (const e of done) {
      if (e.date < ws || e.date > we) continue
      const g = muscleGroupOf(e.exercise, catalogMap).value ?? 'unknown'
      if (e.sets == null) {
        missing.push(e.exercise)
        continue
      }
      m.set(g, (m.get(g) ?? 0) + e.sets)
    }
    return { m, missing }
  }

  const cur = setsByWeek(days[0])
  const data = GROUPS.filter((g) => g !== 'other' || cur.m.get('other')).map((g) => ({ group: MUSCLE_LABEL[g], sets: cur.m.get(g) ?? 0 }))
  if (cur.m.get('unknown')) data.push({ group: '미분류', sets: cur.m.get('unknown')! })

  const recentWeeks = Array.from({ length: 8 }, (_, i) => addDays(weekStart(anchor), -7 * (7 - i)))
  const matrix = recentWeeks.map((ws) => ({ ws, ...setsByWeek(ws) }))
  const unknownNames = [...new Set(done.filter((e) => !muscleGroupOf(e.exercise, catalogMap).value).map((e) => e.exercise))]

  return (
    <div className="space-y-4">
      <Card
        title="부위별 주간 운동 세트"
        sub={`${fmtMD(days[0])} – ${fmtMD(days[6])}`}
        action={
          <div className="flex gap-1">
            <button className="btn-ghost p-1.5" onClick={() => setAnchor(addDays(anchor, -7))} aria-label="이전 주"><ChevronLeft size={16} /></button>
            <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setAnchor(todayKST())}>이번 주</button>
            <button className="btn-ghost p-1.5" onClick={() => setAnchor(addDays(anchor, 7))} aria-label="다음 주"><ChevronRight size={16} /></button>
          </div>
        }
      >
        <BarSeries data={data} x="group" series={[{ key: 'sets', label: '세트', color: 'var(--c-strength)' }]} height={220} valueFormat={(v) => `${v}세트`} />
        {cur.missing.length > 0 && <Hint>세트 수가 기록되지 않은 종목은 합계에서 제외: {[...new Set(cur.missing)].join(', ')}</Hint>}
      </Card>

      <Card title="최근 8주 부위별 세트">
        <div className="-mx-4 overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead className="border-y border-zinc-100 dark:border-zinc-800">
              <tr>
                <th className="th pl-4">주 시작</th>
                {GROUPS.slice(0, 7).map((g) => <th key={g} className="th text-right">{MUSCLE_LABEL[g]}</th>)}
              </tr>
            </thead>
            <tbody>
              {matrix.map((w) => (
                <tr key={w.ws} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                  <td className="td pl-4">{fmtMD(w.ws)}</td>
                  {GROUPS.slice(0, 7).map((g) => {
                    const v = w.m.get(g) ?? 0
                    return (
                      <td key={g} className="td text-right tabular-nums">
                        {v ? <span className="inline-block min-w-[2rem] rounded px-1.5 py-0.5" style={{ background: `color-mix(in srgb, var(--c-strength) ${Math.min(80, 12 + v * 5)}%, transparent)` }}>{v}</span> : <span className="text-zinc-300 dark:text-zinc-600">0</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {unknownNames.length > 0 && <Hint>부위를 판단하지 못한 종목: {unknownNames.join(', ')} — 종목 분석 탭의 '종목 설정'에서 지정할 수 있습니다.</Hint>}
      <Hint>부위는 종목 설정(exercise_catalog)을 우선 사용하고, 없으면 종목 이름으로 추정합니다.</Hint>
    </div>
  )
}
