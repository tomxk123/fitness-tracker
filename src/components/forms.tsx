import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useData } from '../hooks/useData'
import { useAuth } from '../hooks/useAuth'
import { todayKST } from '../lib/date'
import { fmtDuration, fmtPace, numOrNull, parseDuration } from '../lib/format'
import { deleteRow, deleteSession, saveRow, saveRun, saveStrengthSession, upsertCatalog, upsertSession, type StrengthLogInput } from '../lib/api'
import { loadBasisOf } from '../lib/domain'
import {
  GOAL_CATEGORY_LABEL,
  KIND_LABEL,
  LOAD_BASIS_LABEL,
  MUSCLE_LABEL,
  RUN_TYPE_LABEL,
  type BodyMetric,
  type ExerciseCatalog,
  type GoalCategory,
  type LoadBasis,
  type MuscleGroup,
  type RaceRecord,
  type RunType,
  type SessionKind,
  type SessionStatus,
  type TrainingGoal,
  type TrainingPlan,
  type WorkoutSession,
} from '../lib/types'
import { ErrorText, Field, Input, Select, Textarea, cx } from './ui'

const s = (v: number | null | undefined) => (v == null ? '' : String(v))

function useSubmit(onDone: () => void) {
  const { reload } = useData()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setErr(null)
    try {
      await fn()
      await reload()
      onDone()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, err, run }
}

function Actions({ busy, onDelete, children }: { busy: boolean; onDelete?: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      {onDelete ? (
        <button
          type="button"
          className="btn-danger"
          disabled={busy}
          onClick={() => {
            if (confirm('이 기록을 삭제할까요? 되돌릴 수 없습니다.')) onDelete()
          }}
        >
          <Trash2 size={15} />
          삭제
        </button>
      ) : (
        <span />
      )}
      <div className="flex gap-2">
        {children}
        <button className="btn-primary" disabled={busy}>
          {busy ? '저장 중…' : '저장'}
        </button>
      </div>
    </div>
  )
}

const STATUS_OPTS: { value: SessionStatus; label: string }[] = [
  { value: 'completed', label: '완료' },
  { value: 'planned', label: '예정' },
  { value: 'skipped', label: '미수행' },
]

/* ---------------------------------------------------------------- 근력 */

interface Row {
  id?: string
  exercise: string
  weight_kg: string
  reps: string
  sets: string
  rest_seconds: string
  rir: string
  duration_seconds: string
  notes: string
}

const emptyRow = (): Row => ({ exercise: '', weight_kg: '', reps: '', sets: '', rest_seconds: '', rir: '', duration_seconds: '', notes: '' })

export function StrengthForm({ session, onDone, defaultDate }: { session?: WorkoutSession; onDone: () => void; defaultDate?: string }) {
  const { strength, catalogMap } = useData()
  const existing = useMemo(() => (session ? strength.filter((l) => l.session_id === session.id) : []), [session, strength])
  const names = useMemo(() => [...new Set(strength.map((l) => l.exercise.trim()))].sort(), [strength])
  const [date, setDate] = useState(session?.workout_date ?? defaultDate ?? todayKST())
  const [title, setTitle] = useState(session?.title ?? '')
  const [status, setStatus] = useState<SessionStatus>(session?.status ?? 'completed')
  const [notes, setNotes] = useState(session?.notes ?? '')
  const [rows, setRows] = useState<Row[]>(
    existing.length
      ? existing.map((l) => ({
          id: l.id,
          exercise: l.exercise,
          weight_kg: s(l.weight_kg),
          reps: s(l.reps),
          sets: s(l.sets),
          rest_seconds: s(l.rest_seconds),
          rir: s(l.rir),
          duration_seconds: s(l.duration_seconds),
          notes: l.notes ?? '',
        }))
      : [emptyRow()],
  )
  const { busy, err, run } = useSubmit(onDone)
  const set = (i: number, k: keyof Row, v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)))

  function submit(e: FormEvent) {
    e.preventDefault()
    const logs: StrengthLogInput[] = rows
      .filter((r) => r.exercise.trim())
      .map((r) => ({
        id: r.id,
        exercise: r.exercise.trim(),
        weight_kg: numOrNull(r.weight_kg),
        reps: numOrNull(r.reps),
        sets: numOrNull(r.sets),
        rest_seconds: numOrNull(r.rest_seconds),
        rir: numOrNull(r.rir),
        duration_seconds: numOrNull(r.duration_seconds),
        notes: r.notes.trim() || null,
      }))
    run(() => saveStrengthSession({ workout_date: date, kind: 'strength', title: title.trim() || '근력운동', status, notes: notes.trim() || null }, logs, session?.id))
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="날짜">
          <Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="세션 제목" className="sm:col-span-2">
          <Input value={title} placeholder="예: 상체 A" onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="상태">
          <Select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
            {STATUS_OPTS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </Field>
      </div>
      <datalist id="exercise-names">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <div className="space-y-2">
        {rows.map((r, i) => {
          const basis = r.exercise.trim() ? loadBasisOf(r.exercise, catalogMap, [r.notes]) : null
          return (
            <div key={i} className="rounded-lg border border-zinc-200 p-2.5 dark:border-zinc-800">
              <div className="flex gap-2">
                <Input list="exercise-names" placeholder="종목" value={r.exercise} onChange={(e) => set(i, 'exercise', e.target.value)} />
                <button type="button" className="btn-ghost p-2" aria-label="종목 삭제" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
              {basis?.value && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  중량 기준: {LOAD_BASIS_LABEL[basis.value]}
                  {basis.source === 'notes' && ' (메모 기준)'}
                </p>
              )}
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                <Field label="중량(kg)"><Input inputMode="decimal" value={r.weight_kg} onChange={(e) => set(i, 'weight_kg', e.target.value)} /></Field>
                <Field label="반복수"><Input inputMode="numeric" value={r.reps} onChange={(e) => set(i, 'reps', e.target.value)} /></Field>
                <Field label="세트"><Input inputMode="numeric" value={r.sets} onChange={(e) => set(i, 'sets', e.target.value)} /></Field>
                <Field label="휴식(초)"><Input inputMode="numeric" value={r.rest_seconds} onChange={(e) => set(i, 'rest_seconds', e.target.value)} /></Field>
                <Field label="RIR"><Input inputMode="decimal" value={r.rir} onChange={(e) => set(i, 'rir', e.target.value)} /></Field>
                <Field label="시간(초)"><Input inputMode="numeric" value={r.duration_seconds} onChange={(e) => set(i, 'duration_seconds', e.target.value)} /></Field>
              </div>
              <Input className="mt-2" placeholder="특이사항 (예: 한 손 기준)" value={r.notes} onChange={(e) => set(i, 'notes', e.target.value)} />
            </div>
          )
        })}
        <button type="button" className="btn-outline w-full" onClick={() => setRows((r) => [...r, emptyRow()])}>
          <Plus size={15} />
          종목 추가
        </button>
      </div>
      <Field label="세션 메모">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <p className="text-xs text-zinc-500">비워 둔 칸은 빈 값(NULL)으로 저장되며 임의로 채우지 않습니다.</p>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={session ? () => run(() => deleteSession(session.id)) : undefined} />
    </form>
  )
}

/* ---------------------------------------------------------------- 러닝 */

export function RunForm({ session, onDone, defaultDate }: { session?: WorkoutSession; onDone: () => void; defaultDate?: string }) {
  const { running, caps } = useData()
  const log = session ? running.find((r) => r.session_id === session.id) : undefined
  const [date, setDate] = useState(session?.workout_date ?? defaultDate ?? todayKST())
  const [title, setTitle] = useState(session?.title ?? '')
  const [status, setStatus] = useState<SessionStatus>(session?.status ?? 'completed')
  const [runType, setRunType] = useState<RunType | ''>(log?.run_type ?? '')
  const [dist, setDist] = useState(s(log?.distance_km))
  const [dur, setDur] = useState(log?.duration_seconds != null ? fmtDuration(log.duration_seconds) : '')
  const [pace, setPace] = useState(log?.pace_seconds_per_km != null ? fmtDuration(log.pace_seconds_per_km) : '')
  const [avgHr, setAvgHr] = useState(s(log?.avg_hr))
  const [maxHr, setMaxHr] = useState(s(log?.max_hr))
  const [cad, setCad] = useState(s(log?.cadence))
  const [vo2, setVo2] = useState(s(log?.vo2max))
  const [elev, setElev] = useState(s(log?.elevation_m))
  const [notes, setNotes] = useState(log?.notes ?? '')
  const [sNotes, setSNotes] = useState(session?.notes ?? '')
  const { busy, err, run } = useSubmit(onDone)

  const durSec = parseDuration(dur)
  const distKm = numOrNull(dist)
  const autoPace = durSec && distKm ? durSec / distKm : null

  function submit(e: FormEvent) {
    e.preventDefault()
    const paceSec = parseDuration(pace)
    run(() =>
      saveRun(
        { workout_date: date, kind: 'running', title: title.trim() || (runType ? RUN_TYPE_LABEL[runType] : '러닝'), status, notes: sNotes.trim() || null },
        {
          distance_km: distKm,
          duration_seconds: durSec,
          // 직접 입력한 페이스 우선, 없으면 시간/거리로 계산(측정값 기반)
          pace_seconds_per_km: paceSec ?? (autoPace != null ? Math.round(autoPace) : null),
          avg_hr: numOrNull(avgHr),
          max_hr: numOrNull(maxHr),
          cadence: numOrNull(cad),
          vo2max: numOrNull(vo2),
          elevation_m: numOrNull(elev),
          notes: notes.trim() || null,
          run_type: runType || null,
        },
        caps,
        session?.id,
      ),
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label="날짜"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="제목" className="sm:col-span-2"><Input value={title} placeholder="예: E런 6km" onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="상태">
          <Select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
            {STATUS_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Field label={caps.runType ? '러닝 종류' : '러닝 종류 (DB 컬럼 추가 필요)'}>
          <Select value={runType} disabled={!caps.runType} onChange={(e) => setRunType(e.target.value as RunType | '')}>
            <option value="">미지정</option>
            {(Object.keys(RUN_TYPE_LABEL) as RunType[]).map((k) => <option key={k} value={k}>{RUN_TYPE_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="거리(km)"><Input inputMode="decimal" value={dist} onChange={(e) => setDist(e.target.value)} /></Field>
        <Field label="시간 (h:mm:ss)"><Input placeholder="0:32:10" value={dur} onChange={(e) => setDur(e.target.value)} /></Field>
        <Field label="평균 페이스 (m:ss)"><Input placeholder={autoPace ? fmtPace(autoPace).replace("'", ':').replace('"', '') : '5:20'} value={pace} onChange={(e) => setPace(e.target.value)} /></Field>
        <Field label="평균 심박"><Input inputMode="numeric" value={avgHr} onChange={(e) => setAvgHr(e.target.value)} /></Field>
        <Field label="최대 심박"><Input inputMode="numeric" value={maxHr} onChange={(e) => setMaxHr(e.target.value)} /></Field>
        <Field label="케이던스(spm)"><Input inputMode="numeric" value={cad} onChange={(e) => setCad(e.target.value)} /></Field>
        <Field label="VO₂max"><Input inputMode="decimal" value={vo2} onChange={(e) => setVo2(e.target.value)} /></Field>
        <Field label="고도 상승(m)"><Input inputMode="decimal" value={elev} onChange={(e) => setElev(e.target.value)} /></Field>
      </div>
      {autoPace && !pace && <p className="text-xs text-zinc-500">페이스를 비우면 시간/거리로 계산해 저장: {fmtPace(autoPace)}/km</p>}
      <Field label="러닝 메모"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Field label="세션 메모"><Textarea value={sNotes} onChange={(e) => setSNotes(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={session ? () => run(() => deleteSession(session.id)) : undefined} />
    </form>
  )
}

/* ------------------------------------------------- 휴식/기타 세션 */

export function SimpleSessionForm({ session, onDone, defaultDate, defaultKind = 'rest' }: { session?: WorkoutSession; onDone: () => void; defaultDate?: string; defaultKind?: SessionKind }) {
  const [date, setDate] = useState(session?.workout_date ?? defaultDate ?? todayKST())
  const [kind, setKind] = useState<SessionKind>(session?.kind ?? defaultKind)
  const [title, setTitle] = useState(session?.title ?? '')
  const [status, setStatus] = useState<SessionStatus>(session?.status ?? 'completed')
  const [notes, setNotes] = useState(session?.notes ?? '')
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() => upsertSession({ workout_date: date, kind, title: title.trim() || KIND_LABEL[kind], status, notes: notes.trim() || null }, session?.id))
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="종류">
          <Select value={kind} onChange={(e) => setKind(e.target.value as SessionKind)}>
            {(['rest', 'walking', 'swimming'] as SessionKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="제목"><Input value={title} placeholder="완전휴식" onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="상태">
          <Select value={status} onChange={(e) => setStatus(e.target.value as SessionStatus)}>
            {STATUS_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="메모"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={session ? () => run(() => deleteSession(session.id)) : undefined} />
    </form>
  )
}

/* ---------------------------------------------------------------- 계획 */

export function PlanForm({ plan, onDone, defaultDate }: { plan?: TrainingPlan; onDone: () => void; defaultDate?: string }) {
  const { caps } = useData()
  const [date, setDate] = useState(plan?.workout_date ?? defaultDate ?? todayKST())
  const [title, setTitle] = useState(plan?.title ?? '')
  const [kind, setKind] = useState<SessionKind | ''>(plan?.kind ?? '')
  const [details, setDetails] = useState(plan?.details ?? '')
  const [status, setStatus] = useState<TrainingPlan['status']>(plan?.status ?? 'planned')
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const row: Partial<TrainingPlan> = { workout_date: date, title: title.trim(), details: details.trim() || null, status }
        if (caps.planKind) row.kind = kind || null
        run(() => saveRow('training_plans', row, plan?.id))
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="날짜"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={caps.planKind ? '종류' : '종류 (DB 컬럼 추가 필요)'}>
          <Select value={kind} disabled={!caps.planKind} onChange={(e) => setKind(e.target.value as SessionKind | '')}>
            <option value="">제목으로 판단</option>
            {(Object.keys(KIND_LABEL) as SessionKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="제목" className="col-span-2"><Input required value={title} placeholder="예: 상체 A / E런 6km / 완전휴식" onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="상태">
          <Select value={status} onChange={(e) => setStatus(e.target.value as TrainingPlan['status'])}>
            <option value="planned">예정</option>
            <option value="completed">완료</option>
            <option value="skipped">미수행</option>
          </Select>
        </Field>
      </div>
      <Field label="세부 내용"><Textarea rows={3} value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={plan ? () => run(() => deleteRow('training_plans', plan.id)) : undefined} />
    </form>
  )
}

/* ---------------------------------------------------------------- 신체 */

export function BodyForm({ metric, onDone }: { metric?: BodyMetric; onDone: () => void }) {
  const [date, setDate] = useState(metric?.measured_date ?? todayKST())
  const [w, setW] = useState(s(metric?.weight_kg))
  const [smm, setSmm] = useState(s(metric?.skeletal_muscle_kg))
  const [bf, setBf] = useState(s(metric?.body_fat_pct))
  const [notes, setNotes] = useState(metric?.notes ?? '')
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() =>
          saveRow('body_metrics', { measured_date: date, weight_kg: numOrNull(w), skeletal_muscle_kg: numOrNull(smm), body_fat_pct: numOrNull(bf), notes: notes.trim() || null }, metric?.id),
        )
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="측정일"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="체중(kg)"><Input inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} /></Field>
        <Field label="골격근량(kg)"><Input inputMode="decimal" value={smm} onChange={(e) => setSmm(e.target.value)} /></Field>
        <Field label="체지방률(%)"><Input inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} /></Field>
      </div>
      <Field label="메모 (예: 인바디, 아침 공복)"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={metric ? () => run(() => deleteRow('body_metrics', metric.id)) : undefined} />
    </form>
  )
}

/* ---------------------------------------------------------------- 대회 */

export function RaceForm({ race, onDone }: { race?: RaceRecord; onDone: () => void }) {
  const [date, setDate] = useState(race?.race_date ?? todayKST())
  const [name, setName] = useState(race?.name ?? '')
  const [dist, setDist] = useState(s(race?.distance_km))
  const [time, setTime] = useState(race ? fmtDuration(race.official_seconds) : '')
  const [notes, setNotes] = useState(race?.notes ?? '')
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const sec = parseDuration(time)
        const km = numOrNull(dist)
        if (!sec || !km) return
        run(() => saveRow('race_records', { race_date: date, name: name.trim(), distance_km: km, official_seconds: sec, notes: notes.trim() || null }, race?.id))
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="대회일"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="대회명"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="거리(km)">
          <Input required inputMode="decimal" list="race-dists" value={dist} onChange={(e) => setDist(e.target.value)} />
          <datalist id="race-dists"><option value="5" /><option value="10" /><option value="21.0975" /><option value="42.195" /></datalist>
        </Field>
        <Field label="공식 기록 (h:mm:ss)"><Input required placeholder="0:48:30" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
      </div>
      <Field label="메모"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={race ? () => run(() => deleteRow('race_records', race.id)) : undefined} />
    </form>
  )
}

/* ---------------------------------------------------------------- 목표 */

export function GoalForm({ goal, onDone }: { goal?: TrainingGoal; onDone: () => void }) {
  const { caps } = useData()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [details, setDetails] = useState(goal?.details ?? '')
  const [date, setDate] = useState(goal?.target_date ?? '')
  const [active, setActive] = useState(goal?.active ?? true)
  const [cat, setCat] = useState<GoalCategory | ''>(goal?.category ?? '')
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const row: Partial<TrainingGoal> = { title: title.trim(), details: details.trim() || null, target_date: date || null, active }
        if (caps.goalCategory) row.category = cat || null
        run(() => saveRow('training_goals', row, goal?.id))
      }}
      className="space-y-3"
    >
      <Field label="목표"><Input required value={title} placeholder="예: 2027 서울마라톤 하프" onChange={(e) => setTitle(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={caps.goalCategory ? '분류' : '분류 (DB 컬럼 추가 필요)'}>
          <Select value={cat} disabled={!caps.goalCategory} onChange={(e) => setCat(e.target.value as GoalCategory | '')}>
            <option value="">미지정</option>
            {(Object.keys(GOAL_CATEGORY_LABEL) as GoalCategory[]).map((k) => <option key={k} value={k}>{GOAL_CATEGORY_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="목표일 / 대회일"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <Field label="세부 내용"><Textarea value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        진행 중인 목표
      </label>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} onDelete={goal ? () => run(() => deleteRow('training_goals', goal.id)) : undefined} />
    </form>
  )
}

/* -------------------------------------------------------- 종목 설정 */

export function CatalogForm({ exercise, row, onDone }: { exercise: string; row?: ExerciseCatalog; onDone: () => void }) {
  const { user } = useAuth()
  const [group, setGroup] = useState<MuscleGroup | ''>(row?.muscle_group ?? '')
  const [basis, setBasis] = useState<LoadBasis | ''>(row?.load_basis ?? '')
  const [repMin, setRepMin] = useState(s(row?.rep_min))
  const [repMax, setRepMax] = useState(s(row?.rep_max))
  const [rir, setRir] = useState(s(row?.target_rir))
  const [inc, setInc] = useState(s(row?.increment_kg))
  const { busy, err, run } = useSubmit(onDone)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() =>
          upsertCatalog(
            {
              exercise,
              muscle_group: group || null,
              load_basis: basis || null,
              rep_min: numOrNull(repMin),
              rep_max: numOrNull(repMax),
              target_rir: numOrNull(rir),
              increment_kg: numOrNull(inc),
              notes: row?.notes ?? null,
            },
            user!.id,
          ),
        )
      }}
      className="space-y-3"
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label="운동 부위">
          <Select value={group} onChange={(e) => setGroup(e.target.value as MuscleGroup | '')}>
            <option value="">미지정</option>
            {(Object.keys(MUSCLE_LABEL) as MuscleGroup[]).map((k) => <option key={k} value={k}>{MUSCLE_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="중량 기준">
          <Select value={basis} onChange={(e) => setBasis(e.target.value as LoadBasis | '')}>
            <option value="">미지정</option>
            {(Object.keys(LOAD_BASIS_LABEL) as LoadBasis[]).map((k) => <option key={k} value={k}>{LOAD_BASIS_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="목표 반복 최소"><Input inputMode="numeric" placeholder="8" value={repMin} onChange={(e) => setRepMin(e.target.value)} /></Field>
        <Field label="목표 반복 최대"><Input inputMode="numeric" placeholder="12" value={repMax} onChange={(e) => setRepMax(e.target.value)} /></Field>
        <Field label="증량 조건 RIR (이상)"><Input inputMode="decimal" placeholder="1" value={rir} onChange={(e) => setRir(e.target.value)} /></Field>
        <Field label="증량 단위(kg)"><Input inputMode="decimal" placeholder={basis === 'per_hand' ? '2' : '2.5'} value={inc} onChange={(e) => setInc(e.target.value)} /></Field>
      </div>
      <ErrorText>{err}</ErrorText>
      <Actions busy={busy} />
    </form>
  )
}

export function FormTabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: string }[] }) {
  return (
    <div className="mb-3 flex gap-1 border-b border-zinc-200 dark:border-zinc-800">
      {tabs.map((t) => (
        <button
          type="button"
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cx('-mb-px border-b-2 px-3 py-2 text-sm', value === t.value ? 'border-blue-600 font-semibold' : 'border-transparent text-zinc-500')}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
