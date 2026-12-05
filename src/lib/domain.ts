// 계산 로직 모음 — 저장된 값만 사용하고, 없는 값은 null 로 둡니다(임의로 채우지 않음).
import { addDays, diffDays, todayKST, weekDays, weekStart } from './date'
import type {
  BodyMetric,
  ExerciseCatalog,
  LoadBasis,
  MuscleGroup,
  RaceRecord,
  RunningLog,
  RunType,
  SessionKind,
  StrengthLog,
  TrainingGoal,
  TrainingPlan,
  UserSettings,
  WorkoutSession,
} from './types'

/* ------------------------------------------------------------------ */
/* 공통                                                                */
/* ------------------------------------------------------------------ */

export interface Inferred<T> {
  value: T | null
  source: 'db' | 'notes' | 'name' | 'title' | 'default' | 'none'
}

export const DEFAULT_SETTINGS: Omit<UserSettings, 'user_id'> = {
  // 사용자가 요청서에 명시한 값 (user_settings 테이블이 없을 때 사용)
  target_weight_kg: 77,
  weekly_strength: 3,
  weekly_running: 2,
  weekly_rest: 2,
  block_start_date: null,
  block_weeks: 8,
}

export function bySessionDate(a: { date: string; createdAt: string }, b: { date: string; createdAt: string }) {
  return a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)
}

/* ------------------------------------------------------------------ */
/* 근력                                                                */
/* ------------------------------------------------------------------ */

export interface StrengthEntry extends StrengthLog {
  date: string
  createdAt: string
  sessionTitle: string
  sessionStatus: WorkoutSession['status']
  volume: number | null // 중량 × 반복 × 세트 (기록 기준 중량)
  e1rm: number | null // Epley 추정 1RM (기록 기준 중량)
}

export function volumeOf(l: Pick<StrengthLog, 'weight_kg' | 'reps' | 'sets'>): number | null {
  if (l.weight_kg == null || l.reps == null || l.sets == null) return null
  return l.weight_kg * l.reps * l.sets
}

export function e1rmOf(l: Pick<StrengthLog, 'weight_kg' | 'reps'>): number | null {
  if (l.weight_kg == null || l.reps == null || l.weight_kg <= 0) return null
  return l.weight_kg * (1 + l.reps / 30)
}

export function buildStrengthEntries(sessions: WorkoutSession[], logs: StrengthLog[]): StrengthEntry[] {
  const map = new Map(sessions.map((s) => [s.id, s]))
  const out: StrengthEntry[] = []
  for (const l of logs) {
    const s = map.get(l.session_id)
    if (!s) continue
    out.push({
      ...l,
      date: s.workout_date,
      createdAt: s.created_at,
      sessionTitle: s.title,
      sessionStatus: s.status,
      volume: volumeOf(l),
      e1rm: e1rmOf(l),
    })
  }
  return out.sort(bySessionDate)
}

/** 실제 수행 기록(완료 세션)만 */
export function completedOnly<T extends { sessionStatus: WorkoutSession['status'] }>(xs: T[]): T[] {
  return xs.filter((x) => x.sessionStatus === 'completed')
}

export function groupByExercise(entries: StrengthEntry[]): Map<string, StrengthEntry[]> {
  const m = new Map<string, StrengthEntry[]>()
  for (const e of entries) {
    const k = e.exercise.trim()
    if (!m.has(k)) m.set(k, [])
    m.get(k)!.push(e)
  }
  return m
}

export type Trend = 'up' | 'same' | 'down' | 'mixed' | 'first' | 'na'

export interface Comparison {
  trend: Trend
  details: string[]
}

export function compareEntries(prev: StrengthEntry | undefined, cur: StrengthEntry): Comparison {
  if (!prev) return { trend: 'first', details: ['첫 기록'] }
  const details: string[] = []
  const signs: number[] = []
  const cmp = (a: number | null, b: number | null, label: string, unit: string) => {
    if (a == null || b == null) return
    const d = +(b - a).toFixed(2)
    if (d !== 0) details.push(`${label} ${d > 0 ? '+' : ''}${d}${unit}`)
    signs.push(Math.sign(d))
  }
  cmp(prev.weight_kg, cur.weight_kg, '중량', 'kg')
  cmp(prev.reps, cur.reps, '반복', '회')
  cmp(prev.sets, cur.sets, '세트', '')
  cmp(prev.duration_seconds, cur.duration_seconds, '시간', '초')
  if (prev.volume != null && cur.volume != null && prev.volume > 0) {
    const pct = ((cur.volume - prev.volume) / prev.volume) * 100
    if (Math.abs(pct) >= 0.05) details.push(`볼륨 ${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`)
  }
  if (signs.length === 0) return { trend: 'na', details: ['비교 가능한 값 없음'] }
  const up = signs.some((s) => s > 0)
  const down = signs.some((s) => s < 0)
  if (up && down) {
    // 중량↑ 반복↓ 같은 경우: 볼륨/추정 1RM 으로 판정
    const ref = cur.e1rm != null && prev.e1rm != null ? cur.e1rm - prev.e1rm : (cur.volume ?? 0) - (prev.volume ?? 0)
    return { trend: ref > 0 ? 'up' : ref < 0 ? 'down' : 'mixed', details }
  }
  return { trend: up ? 'up' : down ? 'down' : 'same', details: details.length ? details : ['변화 없음'] }
}

const MUSCLE_RULES: [MuscleGroup, RegExp][] = [
  ['core', /플랭크|크런치|복근|레그\s?레이즈|행잉|ab\s|싯업|데드버그/i],
  ['legs', /레그|스쿼트|런지|카프|힙|불가리안|스텝업|데드리프트|leg|squat/i],
  ['triceps', /익스텐션|푸시\s?다운|푸쉬\s?다운|트라이셉|킥백|스컬|딥스|tricep/i],
  ['biceps', /컬|바이셉|curl|bicep/i],
  ['shoulders', /업라이트|숄더|레터럴|레이즈|페이스\s?풀|리어|밀리터리|오버헤드\s?프레스|아놀드|shoulder|lateral|ohp/i],
  ['back', /랫|로우|풀업|친업|풀\s?다운|백\s|pull|row|lat/i],
  ['chest', /체스트|벤치|가슴|플라이|인클라인|디클라인|푸시업|푸쉬업|펙|chest|bench|press/i],
]

export function muscleGroupOf(exercise: string, catalog: Map<string, ExerciseCatalog>): Inferred<MuscleGroup> {
  const c = catalog.get(exercise.trim())
  if (c?.muscle_group) return { value: c.muscle_group, source: 'db' }
  for (const [g, re] of MUSCLE_RULES) if (re.test(exercise)) return { value: g, source: 'name' }
  return { value: null, source: 'none' }
}

export function loadBasisOf(
  exercise: string,
  catalog: Map<string, ExerciseCatalog>,
  notes: (string | null)[],
): Inferred<LoadBasis> {
  const c = catalog.get(exercise.trim())
  if (c?.load_basis) return { value: c.load_basis, source: 'db' }
  // 사용자가 실제로 남긴 메모 문구만 사용
  const text = notes.filter(Boolean).join(' ')
  if (/한\s?손|좌우\s?각각|per\s?hand/i.test(text)) return { value: 'per_hand', source: 'notes' }
  if (/덤벨\s?하나|덤벨\s?1개/.test(text)) return { value: 'single_dumbbell', source: 'notes' }
  if (/맨몸/.test(text)) return { value: 'bodyweight', source: 'notes' }
  if (/총\s?중량|바벨/.test(text)) return { value: 'total', source: 'notes' }
  return { value: null, source: 'none' }
}

/* 더블 프로그레션 ---------------------------------------------------- */

export type ProgressionAction = 'increase' | 'need_rir' | 'hold_rir' | 'add_reps' | 'below_range' | 'na'

export interface Recommendation {
  action: ProgressionAction
  headline: string
  detail: string
  nextWeight: number | null
  nextReps: number | null
  repMin: number
  repMax: number
  targetRir: number
  increment: number
  usingDefaults: boolean
}

export function defaultIncrement(basis: LoadBasis | null): number {
  if (basis === 'per_hand' || basis === 'single_dumbbell') return 2
  return 2.5
}

export function recommend(
  last: StrengthEntry,
  catalogRow: ExerciseCatalog | undefined,
  basis: LoadBasis | null,
): Recommendation {
  const repMin = catalogRow?.rep_min ?? 8
  const repMax = catalogRow?.rep_max ?? 12
  const targetRir = catalogRow?.target_rir ?? 1
  const increment = catalogRow?.increment_kg ?? defaultIncrement(basis)
  const usingDefaults = !(catalogRow?.rep_min && catalogRow?.rep_max)
  const base = { repMin, repMax, targetRir, increment, usingDefaults }
  const w = last.weight_kg
  const r = last.reps
  if (w == null || r == null || basis === 'bodyweight') {
    return {
      ...base,
      action: 'na',
      headline: '중량 추천 불가',
      detail: w == null ? '중량이 기록되지 않은 종목입니다.' : '맨몸 종목입니다.',
      nextWeight: null,
      nextReps: null,
    }
  }
  if (r >= repMax) {
    if (last.rir == null) {
      return {
        ...base,
        action: 'need_rir',
        headline: `목표 ${repMax}회 달성 · RIR 미기록`,
        detail: `RIR ${targetRir} 이상이었다면 ${fmtKg(w + increment)}로 증량하고 ${repMin}회부터 다시 쌓으세요.`,
        nextWeight: w + increment,
        nextReps: repMin,
      }
    }
    if (last.rir >= targetRir) {
      return {
        ...base,
        action: 'increase',
        headline: `증량: ${fmtKg(w)} → ${fmtKg(w + increment)}`,
        detail: `${repMax}회 × RIR ${last.rir} 달성. 다음 훈련은 ${fmtKg(w + increment)}로 ${repMin}회부터.`,
        nextWeight: w + increment,
        nextReps: repMin,
      }
    }
    return {
      ...base,
      action: 'hold_rir',
      headline: `중량 유지 (${fmtKg(w)})`,
      detail: `${repMax}회는 달성했지만 RIR ${last.rir} < 목표 ${targetRir}. 같은 중량에서 여유를 확보하세요.`,
      nextWeight: w,
      nextReps: repMax,
    }
  }
  if (r < repMin) {
    return {
      ...base,
      action: 'below_range',
      headline: `반복 범위 미달 (${r}/${repMin}회)`,
      detail: `${fmtKg(w)} 유지하며 ${repMin}회 확보를 우선하세요. 계속 미달이면 감량을 고려하세요.`,
      nextWeight: w,
      nextReps: r + 1,
    }
  }
  return {
    ...base,
    action: 'add_reps',
    headline: `반복 +1: ${r} → ${r + 1}회`,
    detail: `${fmtKg(w)} 유지. ${repMax}회를 모든 세트에서 달성하면 증량합니다.`,
    nextWeight: w,
    nextReps: r + 1,
  }
}

function fmtKg(v: number) {
  return `${+v.toFixed(2)}kg`
}

/* ------------------------------------------------------------------ */
/* 러닝                                                                */
/* ------------------------------------------------------------------ */

export interface RunEntry extends RunningLog {
  date: string
  createdAt: string
  title: string
  sessionStatus: WorkoutSession['status']
  sessionNotes: string | null
  pace: number | null // 초/km (저장값 우선, 없으면 시간/거리)
  type: Inferred<RunType>
}

const RUN_TYPE_RULES: [RunType, RegExp][] = [
  ['race', /레이스|대회|마라톤|race/i],
  ['interval', /인터벌|interval|반복주/i],
  ['tempo', /t\s?런|템포|tempo|역치|threshold/i],
  ['long', /롱\s?런|lsd|long/i],
  ['easy', /e\s?런|이지|easy|회복|조깅/i],
]

export function inferRunType(text: string): RunType | null {
  for (const [t, re] of RUN_TYPE_RULES) if (re.test(text)) return t
  return null
}

export function buildRunEntries(sessions: WorkoutSession[], logs: RunningLog[]): RunEntry[] {
  const map = new Map(sessions.map((s) => [s.id, s]))
  const out: RunEntry[] = []
  for (const l of logs) {
    const s = map.get(l.session_id)
    if (!s) continue
    const pace =
      l.pace_seconds_per_km ??
      (l.duration_seconds != null && l.distance_km ? l.duration_seconds / l.distance_km : null)
    const inferred = inferRunType(`${s.title} ${s.notes ?? ''} ${l.notes ?? ''}`)
    out.push({
      ...l,
      date: s.workout_date,
      createdAt: s.created_at,
      title: s.title,
      sessionStatus: s.status,
      sessionNotes: s.notes,
      pace,
      type: l.run_type ? { value: l.run_type, source: 'db' } : { value: inferred, source: inferred ? 'title' : 'none' },
    })
  }
  return out.sort(bySessionDate)
}

export const PR_DISTANCES = [
  { key: '5k', label: '5km', km: 5 },
  { key: '10k', label: '10km', km: 10 },
  { key: 'half', label: '하프', km: 21.0975 },
] as const

export interface PrPoint {
  date: string
  seconds: number
  name: string
  source: 'race' | 'run'
}

const matches = (km: number, target: number) => Math.abs(km - target) / target <= 0.02

/** 거리별 기록 이력과 PR 갱신 시점 (대회 공식 기록 + 레이스로 기록된 러닝) */
export function prHistory(races: RaceRecord[], runs: RunEntry[], targetKm: number) {
  const pts: PrPoint[] = []
  for (const r of races) if (matches(Number(r.distance_km), targetKm)) {
    pts.push({ date: r.race_date, seconds: r.official_seconds, name: r.name, source: 'race' })
  }
  for (const r of runs) {
    if (r.sessionStatus !== 'completed' || r.type.value !== 'race' || r.type.source !== 'db') continue
    if (r.distance_km == null || r.duration_seconds == null || !matches(r.distance_km, targetKm)) continue
    pts.push({ date: r.date, seconds: r.duration_seconds, name: r.title, source: 'run' })
  }
  pts.sort((a, b) => a.date.localeCompare(b.date))
  let best = Infinity
  const prs: PrPoint[] = []
  for (const p of pts) if (p.seconds < best) {
    best = p.seconds
    prs.push(p)
  }
  return { all: pts, prs, best: prs.at(-1) ?? null }
}

export function weeklyDistance(runs: RunEntry[], weeks: number, today = todayKST()) {
  const start0 = addDays(weekStart(today), -7 * (weeks - 1))
  return Array.from({ length: weeks }, (_, i) => {
    const ws = addDays(start0, i * 7)
    const we = addDays(ws, 6)
    const km = runs
      .filter((r) => r.sessionStatus === 'completed' && r.date >= ws && r.date <= we)
      .reduce((a, r) => a + (r.distance_km ?? 0), 0)
    return { week: ws, km: +km.toFixed(2) }
  })
}

export function monthlyDistance(runs: RunEntry[], months: number, today = todayKST()) {
  const out: { month: string; km: number }[] = []
  const [y, m] = today.split('-').map(Number)
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    const key = d.toISOString().slice(0, 7)
    const km = runs
      .filter((r) => r.sessionStatus === 'completed' && r.date.startsWith(key))
      .reduce((a, r) => a + (r.distance_km ?? 0), 0)
    out.push({ month: key, km: +km.toFixed(2) })
  }
  return out
}

/* ------------------------------------------------------------------ */
/* 계획 · 캘린더 · 주간 달성률                                          */
/* ------------------------------------------------------------------ */

export function planKindOf(p: TrainingPlan): Inferred<SessionKind> {
  if (p.kind) return { value: p.kind, source: 'db' }
  const t = `${p.title} ${p.details ?? ''}`
  if (/휴식|쉬는|rest|off/i.test(t)) return { value: 'rest', source: 'title' }
  if (/러닝|런|달리기|조깅|인터벌|run/i.test(t)) return { value: 'running', source: 'title' }
  if (/수영|swim/i.test(t)) return { value: 'swimming', source: 'title' }
  if (/걷기|워킹|walk/i.test(t)) return { value: 'walking', source: 'title' }
  if (/근력|웨이트|상체|하체|전신|가슴|등|어깨|팔|strength|upper|lower/i.test(t)) return { value: 'strength', source: 'title' }
  return { value: null, source: 'none' }
}

export type DayItemStatus = 'done' | 'planned' | 'missed'

export interface DayItem {
  key: string
  kind: SessionKind | null
  title: string
  status: DayItemStatus
  origin: 'plan' | 'session'
  planId?: string
  sessionId?: string
  details?: string | null
}

export function dayItems(date: string, plans: TrainingPlan[], sessions: WorkoutSession[], today = todayKST()): DayItem[] {
  const dPlans = plans.filter((p) => p.workout_date === date)
  const dSessions = sessions.filter((s) => s.workout_date === date)
  const used = new Set<string>()
  const items: DayItem[] = []
  for (const p of dPlans) {
    const kind = planKindOf(p).value
    const match =
      dSessions.find((s) => !used.has(s.id) && s.status === 'completed' && s.title === p.title) ??
      dSessions.find((s) => !used.has(s.id) && s.status === 'completed' && kind != null && s.kind === kind)
    if (match) used.add(match.id)
    let status: DayItemStatus
    if (p.status === 'completed' || match) status = 'done'
    else if (p.status === 'skipped') status = 'missed'
    else if (date > today) status = 'planned'
    else if (kind === 'rest') status = date < today ? 'done' : 'planned' // 휴식 계획은 날짜가 지나면 달성
    else status = date < today ? 'missed' : 'planned'
    items.push({ key: 'p' + p.id, kind, title: p.title, status, origin: 'plan', planId: p.id, sessionId: match?.id, details: p.details })
  }
  for (const s of dSessions) {
    if (used.has(s.id)) continue
    const status: DayItemStatus = s.status === 'completed' ? 'done' : s.status === 'skipped' ? 'missed' : date > today ? 'planned' : date < today ? 'missed' : 'planned'
    items.push({ key: 's' + s.id, kind: s.kind, title: s.title, status, origin: 'session', sessionId: s.id, details: s.notes })
  }
  return items
}

export interface WeekStats {
  days: string[]
  strength: number
  running: number
  rest: number
  other: number
  targets: { strength: number; running: number; rest: number }
  rate: number // 0~1
}

export function weekStats(
  anyDate: string,
  plans: TrainingPlan[],
  sessions: WorkoutSession[],
  settings: Pick<UserSettings, 'weekly_strength' | 'weekly_running' | 'weekly_rest'>,
  today = todayKST(),
): WeekStats {
  const days = weekDays(anyDate)
  let strength = 0
  let running = 0
  let other = 0
  let rest = 0
  for (const d of days) {
    const done = sessions.filter((s) => s.workout_date === d && s.status === 'completed')
    strength += done.filter((s) => s.kind === 'strength').length
    running += done.filter((s) => s.kind === 'running').length
    other += done.filter((s) => s.kind === 'swimming' || s.kind === 'walking').length
    const restSession = done.some((s) => s.kind === 'rest')
    const restPlanPassed =
      d < today && plans.some((p) => p.workout_date === d && p.status !== 'skipped' && planKindOf(p).value === 'rest')
    const trained = done.some((s) => s.kind !== 'rest')
    if (restSession || (restPlanPassed && !trained)) rest += 1
  }
  const t = { strength: settings.weekly_strength, running: settings.weekly_running, rest: settings.weekly_rest }
  const total = t.strength + t.running + t.rest
  const got = Math.min(strength, t.strength) + Math.min(running, t.running) + Math.min(rest, t.rest)
  return { days, strength, running, rest, other, targets: t, rate: total ? got / total : 0 }
}

/* ------------------------------------------------------------------ */
/* 8주 블록                                                            */
/* ------------------------------------------------------------------ */

export interface BlockInfo {
  start: string
  end: string
  weeks: number
  week: number // 현재 주차(1부터)
  progress: number // 0~1 (기간)
  source: 'settings' | 'first_session' | 'none'
}

export function blockInfo(settings: Pick<UserSettings, 'block_start_date' | 'block_weeks'>, sessions: WorkoutSession[], today = todayKST()): BlockInfo | null {
  let start = settings.block_start_date
  let source: BlockInfo['source'] = 'settings'
  if (!start) {
    const first = sessions.filter((s) => s.status === 'completed').map((s) => s.workout_date).sort()[0]
    if (!first) return null
    start = first
    source = 'first_session'
  }
  const weeks = settings.block_weeks || 8
  const end = addDays(start, weeks * 7 - 1)
  const elapsed = diffDays(today, start)
  const week = Math.max(1, Math.min(weeks, Math.floor(elapsed / 7) + 1))
  const progress = Math.max(0, Math.min(1, (elapsed + 1) / (weeks * 7)))
  return { start, end, weeks, week, progress, source }
}

export interface OverloadRow {
  exercise: string
  first: StrengthEntry
  last: StrengthEntry
  sessions: number
  e1rmPct: number | null
  volumePct: number | null
  improved: boolean | null
}

export function overloadSummary(entries: StrengthEntry[], start: string, end: string): OverloadRow[] {
  const inBlock = completedOnly(entries).filter((e) => e.date >= start && e.date <= end)
  const rows: OverloadRow[] = []
  for (const [exercise, list] of groupByExercise(inBlock)) {
    const first = list[0]
    const last = list[list.length - 1]
    const pct = (a: number | null, b: number | null) => (a != null && b != null && a > 0 ? ((b - a) / a) * 100 : null)
    const e1rmPct = list.length > 1 ? pct(first.e1rm, last.e1rm) : null
    const volumePct = list.length > 1 ? pct(first.volume, last.volume) : null
    const ref = e1rmPct ?? volumePct
    rows.push({ exercise, first, last, sessions: list.length, e1rmPct, volumePct, improved: ref == null ? null : ref > 0 })
  }
  return rows.sort((a, b) => b.sessions - a.sessions || a.exercise.localeCompare(b.exercise))
}

/* ------------------------------------------------------------------ */
/* 신체                                                                */
/* ------------------------------------------------------------------ */

export function fatMassOf(m: BodyMetric): number | null {
  if (m.weight_kg == null || m.body_fat_pct == null) return null
  return +((m.weight_kg * m.body_fat_pct) / 100).toFixed(2)
}

export function latestWith<K extends keyof BodyMetric>(metrics: BodyMetric[], key: K): BodyMetric | null {
  const sorted = [...metrics].sort((a, b) => b.measured_date.localeCompare(a.measured_date))
  return sorted.find((m) => m[key] != null) ?? null
}

export function weeklyAvgWeight(metrics: BodyMetric[]) {
  const m = new Map<string, number[]>()
  for (const x of metrics) {
    if (x.weight_kg == null) continue
    const w = weekStart(x.measured_date)
    if (!m.has(w)) m.set(w, [])
    m.get(w)!.push(Number(x.weight_kg))
  }
  return [...m.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, arr]) => ({ week, avg: +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2), n: arr.length }))
}

/* ------------------------------------------------------------------ */
/* 목표                                                                */
/* ------------------------------------------------------------------ */

export function nextRace(goals: TrainingGoal[], hasCategory: boolean, today = todayKST()) {
  const cands = goals
    .filter((g) => g.active && g.target_date && g.target_date >= today)
    .filter((g) => (hasCategory && g.category ? g.category === 'race' : /대회|마라톤|레이스|race|하프|10\s?k|5\s?k/i.test(g.title)))
    .sort((a, b) => a.target_date!.localeCompare(b.target_date!))
  const g = cands[0]
  if (!g) return null
  return { goal: g, dday: diffDays(g.target_date!, today), inferred: !(hasCategory && g.category === 'race') }
}
