// 시험 목표 기반 적응형 학습 계획 — 실제 기록(study_progress · study_attempts · study_sessions · study_records · study_questions)만 사용
import { addDays, diffDays, parseYMD, toKstDate } from '../lib/date'
import { CURRICULUM, CONCEPT_MAP, QUESTION_MAP, type MockBatch } from './content'
import { INTERVALS, skillKey, type ProgressMap } from './engine'
import { isMockState, type MockState, type StudyAttempt, type StudyRecord, type StudySessionRow } from './types'
import type { Area, DailyPlan, PhaseDef, PlanSettings, PlanTask, StudyExam, TaskDraft, TaskKind } from './goals'

const pct = (x: number) => Math.round(x * 100)
const title = (s: string) => CONCEPT_MAP.get(s)?.title ?? s

// ───────────── 1. 유형별 분석 (사이트 숙련도 ≠ 실전 정답률) ─────────────

export type SkillState = 'new' | 'weak' | 'learning' | 'site_high' | 'confirmed'
export const SKILL_STATE_LABEL: Record<SkillState, string> = {
  new: '미학습',
  weak: '취약',
  learning: '학습 중',
  site_high: '숙련도 높음 · 실전 미확인',
  confirmed: '실전에서 확인됨',
}

export interface SkillStat {
  skill: string
  title: string
  state: SkillState
  introduced: boolean
  level: number
  mastery: number // 사이트 숙련도 (기초 학습 가중 평균)
  recentN: number // 최근 14일 기초 풀이
  recentRate: number | null
  practiceN: number // 최근 30일 실전(실전형·모의고사) 풀이
  practiceRate: number | null
  hintRate: number | null // 최근 14일 힌트 사용 비율
  repeatWrong: number // 2번 이상 틀렸고 아직 못 맞힌 문제
  openWrong: number
  nextReview: string | null
  reviewStage: number
  priority: number // 0~1, 높을수록 많이 배정
  reasons: string[]
}

// 오답노트 규칙 (마지막 풀이가 정답이면 해결)
interface WrongNote {
  questionId: string
  skill: string
  wrongCount: number
  lastDate: string
  resolved: boolean
}
export function wrongNotes(attempts: StudyAttempt[]): WrongNote[] {
  const by = new Map<string, StudyAttempt[]>()
  for (const a of attempts) {
    if (a.mode === 'card' || !QUESTION_MAP.has(a.question_id)) continue
    if (!by.has(a.question_id)) by.set(a.question_id, [])
    by.get(a.question_id)!.push(a)
  }
  const out: WrongNote[] = []
  for (const [qid, list] of by) {
    const wrong = list.filter((x) => !x.correct)
    if (!wrong.length) continue
    const last = list[list.length - 1]
    out.push({ questionId: qid, skill: last.skill_key, wrongCount: wrong.length, lastDate: last.study_date, resolved: last.correct })
  }
  return out
}
export const openWrongQids = (attempts: StudyAttempt[], n = 10) =>
  wrongNotes(attempts)
    .filter((w) => !w.resolved)
    .sort((a, b) => b.wrongCount - a.wrongCount || b.lastDate.localeCompare(a.lastDate))
    .slice(0, n)
    .map((w) => w.questionId)

export function skillStats(progress: ProgressMap, attempts: StudyAttempt[], today: string): SkillStat[] {
  const since14 = addDays(today, -13)
  const since30 = addDays(today, -29)
  const notes = wrongNotes(attempts)
  return CURRICULUM.map((c) => {
    const p = progress.get(skillKey(c.key))
    const introduced = !!p && p.status !== 'new'
    const mine = attempts.filter((a) => a.skill_key === c.key && a.mode !== 'card')
    const recent = mine.filter((a) => a.study_date >= since14 && a.mode !== 'mock' && a.mode !== 'practice')
    const practice = mine.filter((a) => a.study_date >= since30 && (a.mode === 'mock' || a.mode === 'practice'))
    const hintBase = mine.filter((a) => a.study_date >= since14)
    const recentRate = recent.length ? recent.filter((a) => a.correct).length / recent.length : null
    const practiceRate = practice.length ? practice.filter((a) => a.correct).length / practice.length : null
    const hintRate = hintBase.length ? hintBase.filter((a) => a.used_hint).length / hintBase.length : null
    const open = notes.filter((n) => n.skill === c.key && !n.resolved)
    const repeatWrong = open.filter((n) => n.wrongCount >= 2).length
    const mastery = p ? Number(p.mastery) : 0
    const level = p?.level ?? 1
    const reasons: string[] = []
    let state: SkillState
    let priority: number
    if (!introduced) {
      state = 'new'
      priority = 0.8
      reasons.push('아직 배우지 않음')
    } else {
      const acc = recentRate ?? mastery
      const prac = practiceRate ?? 0.5 // 실전 기록이 없으면 '모름' → 중간값
      priority =
        0.2 * (1 - mastery) + 0.2 * (1 - acc) + 0.25 * (1 - prac) + 0.12 * Math.min(1, repeatWrong / 3) + 0.08 * (hintRate ?? 0) + 0.1 * (p?.weak ? 1 : 0) + 0.05 * ((4 - Math.min(4, level)) / 3)
      // 숙련도만 높다고 '완료'로 보지 않음: 실전 8문제 이상·정답률 85% 이상·힌트 적게·반복 오답 없음이어야 확인됨
      const confirmed = practice.length >= 8 && (practiceRate ?? 0) >= 0.85 && (hintRate ?? 0) < 0.2 && repeatWrong === 0
      const weak = !!p?.weak || (recentRate != null && recent.length >= 4 && recentRate < 0.6) || (practiceRate != null && practice.length >= 4 && practiceRate < 0.6) || repeatWrong >= 2
      state = weak ? 'weak' : confirmed ? 'confirmed' : mastery >= 0.8 ? 'site_high' : 'learning'
      if (p?.weak) reasons.push('취약 표시')
      if (recentRate != null && recentRate < 0.7) reasons.push(`최근 정답률 ${pct(recentRate)}%`)
      if (practiceRate != null && practiceRate < 0.8) reasons.push(`실전 정답률 ${pct(practiceRate)}%`)
      if (practiceRate == null) reasons.push('실전 기록 없음')
      if (repeatWrong) reasons.push(`반복 오답 ${repeatWrong}문제`)
      if (hintRate != null && hintRate >= 0.3) reasons.push(`힌트 사용 ${pct(hintRate)}%`)
    }
    return {
      skill: c.key,
      title: c.title,
      state,
      introduced,
      level,
      mastery,
      recentN: recent.length,
      recentRate,
      practiceN: practice.length,
      practiceRate,
      hintRate,
      repeatWrong,
      openWrong: open.length,
      nextReview: p?.next_review_on ?? null,
      reviewStage: p?.review_stage ?? 0,
      priority: Math.round(priority * 1000) / 1000,
      reasons,
    }
  })
}

// ───────────── 2. 영역별 실력 (문법·청취·독해) ─────────────

export const SECTION_TOTAL = { grammar: 26, listening: 26, reading: 28 } as const
export type Section = keyof typeof SECTION_TOTAL
export const SECTION_LABEL: Record<Section, string> = { grammar: '문법', listening: '청취', reading: '독해' }

export interface AreaInfo {
  measured: boolean
  last: { date: string; correct: number; total: number; score: number; source: string } | null
  n: number
}
export interface FullMock {
  date: string
  label: string
  sections: Record<Section, { correct: number; total: number; score: number }>
  total: number
}
export interface Readiness {
  grammar: AreaInfo
  listening: AreaInfo
  reading: AreaInfo
  fullMocks: FullMock[]
  latestFull: FullMock | null
}

const REC_CATS: Record<Section, string[]> = { grammar: ['mock_grammar', 'practice_grammar'], listening: ['mock_listening', 'practice_listening'], reading: ['mock_reading', 'practice_reading'] }
const MIN_MEASURE: Record<Section, number> = { grammar: 20, listening: 10, reading: 10 } // 풀이 수가 이보다 적으면 '측정 부족'

export function readiness(sessions: StudySessionRow[], records: StudyRecord[]): Readiness {
  const valid = records.filter((r) => r.attempts != null && r.attempts > 0 && r.correct != null)
  const area = (s: Section): AreaInfo => {
    const items = valid
      .filter((r) => REC_CATS[s].includes(r.category))
      .map((r) => ({ date: r.recorded_on, correct: r.correct!, total: r.attempts!, score: Math.round((r.correct! / r.attempts!) * 100), source: r.label ?? r.category }))
    if (s === 'grammar') {
      for (const x of sessions) {
        if (!isMockState(x.state)) continue
        const st = x.state as MockState
        if (st.submittedAt && st.result) items.push({ date: toKstDate(st.submittedAt)!, correct: st.result.correct, total: st.result.total, score: st.result.score, source: `사이트 문법 모의고사 ${st.batch}` })
      }
    }
    items.sort((a, b) => a.date.localeCompare(b.date))
    const n = items.reduce((t, x) => t + x.total, 0)
    return { measured: n >= MIN_MEASURE[s], last: items.at(-1) ?? null, n }
  }
  // 전 영역 모의고사: 같은 날짜·이름의 mock_grammar · mock_listening · mock_reading 세 기록
  const groups = new Map<string, StudyRecord[]>()
  for (const r of valid) {
    if (!r.category.startsWith('mock_')) continue
    const k = `${r.recorded_on}|${r.label ?? ''}`
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  const fullMocks: FullMock[] = []
  for (const [k, rs] of groups) {
    const g = rs.find((r) => r.category === 'mock_grammar')
    const l = rs.find((r) => r.category === 'mock_listening')
    const d = rs.find((r) => r.category === 'mock_reading')
    if (!g || !l || !d) continue
    const sec = (r: StudyRecord) => ({ correct: r.correct!, total: r.attempts!, score: Math.round((r.correct! / r.attempts!) * 100) })
    const sections = { grammar: sec(g), listening: sec(l), reading: sec(d) }
    fullMocks.push({ date: k.split('|')[0], label: k.split('|')[1], sections, total: Math.round((sections.grammar.score + sections.listening.score + sections.reading.score) / 3) })
  }
  fullMocks.sort((a, b) => a.date.localeCompare(b.date))
  return { grammar: area('grammar'), listening: area('listening'), reading: area('reading'), fullMocks, latestFull: fullMocks.at(-1) ?? null }
}

/** G-TELP: 청취·독해 평균이 x점일 때 총점 목표에 필요한 문법 점수 (세 영역 평균) */
export const grammarNeeded = (totalTarget: number, otherAvg: number) => Math.ceil(totalTarget * 3 - otherAvg * 2)

// ───────────── 3. 단계(전략) ─────────────

/** 저장된 전략이 없을 때: 시험일 기준 상대 날짜로 기본 단계 생성 */
export function defaultStrategy(exam: StudyExam, today: string): PhaseDef[] {
  const d = (n: number) => addDays(exam.exam_date, -n)
  if (exam.exam_type !== 'gtelp') return [{ key: 'general', title: '학습', from: today, to: d(1) }, { key: 'exam', title: '시험 응시', from: exam.exam_date, to: exam.exam_date }]
  return [
    { key: 'foundation', title: '취약 유형 보완 · 청취/독해 진단', from: today, to: d(12), mixed_review: true, diagnose: true, focus_skills: [] },
    { key: 'practice', title: '문법 26문제 실전 · 반복 오답', from: d(11), to: d(6), grammar_set: true, targets: { grammar_correct: 24, grammar_total: 26, listening_correct: 8, listening_total: 26, reading_correct: 8, reading_total: 28 } },
    { key: 'mock', title: '전 영역 실전 모의고사 · 취약 영역 보완', from: d(5), to: d(2), full_mock: true, targets: { total_score: exam.stretch_score ?? exam.target_score ?? 50 } },
    { key: 'eve', title: '핵심 문법 공식 · 오답 복습 (새 학습 최소화)', from: d(1), to: d(1) },
    { key: 'exam', title: '시험 응시', from: exam.exam_date, to: exam.exam_date },
  ]
}

export function phasesOf(exam: StudyExam, settings: PlanSettings | null, today: string): PhaseDef[] {
  const ps = settings?.strategy?.phases
  return ps && ps.length ? ps : defaultStrategy(exam, today)
}
export function phaseOn(phases: PhaseDef[], date: string, exam: StudyExam): PhaseDef {
  if (date === exam.exam_date) return phases.find((p) => p.key === 'exam') ?? { key: 'exam', title: '시험 응시', from: date, to: date }
  return phases.find((p) => p.from <= date && date <= p.to) ?? { key: 'general', title: '학습', from: date, to: date }
}

// ───────────── 4. 날짜별 계획 생성 ─────────────

export interface PlanData {
  exam: StudyExam
  settings: PlanSettings | null
  today: string
  nowHour: number // 한국시간 현재 시각 (밤 8시 이후 만든 오늘 계획에는 긴 진단을 넣지 않음)
  progress: ProgressMap
  attempts: StudyAttempt[]
  sessions: StudySessionRow[]
  records: StudyRecord[]
  mockBatches: MockBatch[]
}

export interface GenDay {
  plan_date: string
  phase: string
  goal_text: string
  planned_minutes: number
  ai_minutes: number
  tasks: TaskDraft[]
  basis: Record<string, unknown>
}

export interface KeepInfo {
  minutes: number
  kinds: TaskKind[]
}

const isWeekend = (d: string) => [0, 6].includes(parseYMD(d).getUTCDay())
const weekday = (d: string) => parseYMD(d).getUTCDay()

export function dayBudget(exam: StudyExam, s: PlanSettings | null, date: string): number {
  if (s?.rest_weekdays?.includes(weekday(date))) return 0
  const base = isWeekend(date) ? s?.weekend_minutes ?? exam.daily_max_minutes : s?.weekday_minutes ?? exam.daily_min_minutes
  return Math.max(exam.daily_min_minutes, Math.min(exam.daily_max_minutes, base))
}

const T = (kind: TaskKind, area: Area, titleText: string, minutes: number, o: Partial<TaskDraft> = {}): TaskDraft => ({
  kind,
  area,
  title: titleText,
  skills: [],
  planned_minutes: minutes,
  planned_count: null,
  target_correct: null,
  note: null,
  ...o,
})

export function takenBatches(sessions: StudySessionRow[]): Set<string> {
  return new Set(sessions.filter((s) => isMockState(s.state) && (s.state as MockState).submittedAt).map((s) => (s.state as MockState).batch))
}

/**
 * from ~ 시험일까지 날짜별 계획을 만든다.
 * keep:   날짜별로 그대로 둘 항목(완료·직접 추가·고정)의 분량 → 그만큼 예산에서 빼고 같은 종류는 다시 만들지 않음
 * locked: 사용자가 고정한 날짜 → 건드리지 않음
 * extra:  날짜별 추가 시간(공부하지 못한 날의 분량 재분배, 하루 최대 시간 이내)
 */
export function generateDays(d: PlanData, from: string, keep: Map<string, KeepInfo>, locked: Set<string>, extra: Map<string, number>): GenDay[] {
  const { exam, today } = d
  if (exam.exam_date < from) return []
  const phases = phasesOf(exam, d.settings, today)
  const stats = skillStats(d.progress, d.attempts, today)
  const ready = readiness(d.sessions, d.records)
  const byKey = new Map(stats.map((s) => [s.skill, s]))
  const gtelp = exam.exam_type === 'gtelp'
  const total = diffDays(exam.exam_date, from)

  // 실전에서 확인된 유형은 집중 대상에서 빼고 간격 복습으로만 유지
  const ranked = stats.filter((s) => s.introduced && s.state !== 'confirmed').sort((a, b) => b.priority - a.priority)
  const confirmed = new Set(stats.filter((s) => s.state === 'confirmed').map((s) => s.skill))
  const strategyFocus = [...new Set(phases.flatMap((p) => p.focus_skills ?? []))]
  const fresh = stats
    .filter((s) => !s.introduced)
    .map((s) => s.skill)
    .sort((a, b) => Number(strategyFocus.includes(b)) - Number(strategyFocus.includes(a)))
  // 새 유형은 실전 모의고사 단계 전까지 모두 배우도록 하루 배정량 계산
  const learnDays = Math.max(1, phases.filter((p) => p.key === 'foundation' || p.key === 'practice' || p.key === 'general').reduce((n, p) => n + Math.max(0, diffDays(p.to < exam.exam_date ? p.to : addDays(exam.exam_date, -1), p.from > from ? p.from : from) + 1), 0))
  const learnPerDay = Math.max(1, Math.ceil(fresh.length / learnDays))
  const openWrong = wrongNotes(d.attempts).filter((w) => !w.resolved).length
  const needDiag = { listening: !ready.listening.measured, reading: !ready.reading.measured }
  const batches = d.mockBatches.filter((b) => !takenBatches(d.sessions).has(b.batch)).map((b) => b.batch)
  let batchIdx = 0

  // 복습 예정일 (현재 복습 단계에서 1·3·7·14일 간격으로 예측)
  const due = new Map<string, Set<string>>()
  for (const s of stats) {
    if (!s.introduced || !s.nextReview) continue
    let date = s.nextReview < from ? from : s.nextReview
    let stage = Math.max(1, s.reviewStage)
    while (date < exam.exam_date) {
      if (!due.has(date)) due.set(date, new Set())
      due.get(date)!.add(s.skill)
      stage = Math.min(INTERVALS.length - 1, stage + 1)
      date = addDays(date, INTERVALS[stage])
    }
  }
  const cardsDueNow = [...d.progress.values()].filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= today).length

  // 틀린 게 많은 유형일수록 자주: 우선순위 ÷ (1 + 이미 배정한 횟수)
  const used = new Map<string, number>()
  const pickFocus = (k: number, prefer: string[]) => {
    const pool = [...new Set([...prefer.filter((s) => !confirmed.has(s) && byKey.get(s)?.introduced), ...ranked.map((s) => s.skill)])]
    const score = (s: string) => ((byKey.get(s)?.priority ?? 0.5) + (prefer.includes(s) ? 0.25 : 0)) / (1 + (used.get(s) ?? 0))
    const chosen = pool.sort((a, b) => score(b) - score(a)).slice(0, k)
    for (const s of chosen) used.set(s, (used.get(s) ?? 0) + 1)
    return chosen
  }
  const diagPlaced = { listening: false, reading: false }
  let freshIdx = 0
  let practiceCycle = 0
  let mockDay = 0
  const weakestArea = (): Section | null => {
    const f = ready.latestFull
    if (!f) return null
    return (Object.keys(f.sections) as Section[]).sort((a, b) => f.sections[a].score - f.sections[b].score)[0]
  }

  const out: GenDay[] = []
  for (let i = 0; i <= total; i++) {
    const date = addDays(from, i)
    if (locked.has(date)) continue
    const ph = phaseOn(phases, date, exam)
    const k = keep.get(date) ?? { minutes: 0, kinds: [] }
    const has = (kind: TaskKind) => k.kinds.includes(kind)
    const tasks: TaskDraft[] = []
    const ai = date === exam.exam_date ? 0 : exam.ai_daily_minutes
    const goal: string[] = []

    if (ph.key === 'exam') {
      if (!has('formula')) tasks.push(T('formula', 'grammar', '시험 전 워밍업: 핵심 암기 카드', 10, { planned_count: 10, note: '새 문제는 풀지 말고 아는 내용만 가볍게' }))
      if (!has('exam')) tasks.push(T('exam', 'all', `${exam.exam_name} 응시`, 0, { note: '시험 후 결과를 입력하세요' }))
      out.push({ plan_date: date, phase: 'exam', goal_text: '시험 응시 — 컨디션 관리', planned_minutes: 10, ai_minutes: 0, tasks, basis: {} })
      continue
    }

    const cap = exam.daily_max_minutes
    let planned = Math.min(cap, dayBudget(exam, d.settings, date) + (extra.get(date) ?? 0))
    if (ph.key === 'eve') planned = Math.min(planned, Math.max(30, Math.round(exam.daily_min_minutes * 0.75)))
    if (planned === 0) {
      out.push({ plan_date: date, phase: ph.key, goal_text: '쉬는 날', planned_minutes: 0, ai_minutes: 0, tasks: [], basis: {} })
      continue
    }
    let budget = Math.max(0, planned - k.minutes)
    // 긴 실전 세트는 하루 최대 시간 안에서만 예산을 늘림
    const take = (m: number, allowGrow: boolean) => {
      if (budget < m && allowGrow && planned + (m - budget) <= cap) {
        planned += m - budget
        budget = m
      }
      const x = Math.max(0, Math.min(m, budget))
      budget -= x
      return x
    }
    const push = (t: TaskDraft, allowGrow = false) => {
      if (has(t.kind) && t.kind !== 'focus') return false
      const m = take(t.planned_minutes, allowGrow)
      if (m >= Math.min(8, t.planned_minutes)) {
        tasks.push({ ...t, planned_minutes: m })
        return true
      }
      budget += m
      return false
    }
    const focus = (s: string, minutes: number, tag?: string) =>
      push(T('focus', 'grammar', `유형 집중: ${title(s)}`, minutes, { skills: [s], planned_count: Math.round(minutes * 0.8), note: [tag, ...(byKey.get(s)?.reasons.slice(0, 2) ?? [])].filter(Boolean).join(' · ') || null }))

    // 간격 복습
    // 복습 대상이 많으면 15분 안에서 밀린 순 → 취약 → 우선순위로 골라 담음 (유형 1개 ≈ 3분, 카드 2개 ≈ 1분)
    const allDue = [...(due.get(date) ?? [])].sort(
      (a, b) => (byKey.get(a)?.nextReview ?? '').localeCompare(byKey.get(b)?.nextReview ?? '') || Number(byKey.get(b)?.state === 'weak') - Number(byKey.get(a)?.state === 'weak') || (byKey.get(b)?.priority ?? 0) - (byKey.get(a)?.priority ?? 0),
    )
    const cardsToday = date === today ? Math.min(cardsDueNow, 8) : 0
    const reviewCap = 15
    const dueSkills = allDue.slice(0, Math.max(allDue.length ? 1 : 0, Math.floor((reviewCap - 2 - Math.ceil(cardsToday / 2)) / 3)))
    if (dueSkills.length || cardsToday) {
      push(
        T('review', 'grammar', '간격 복습', Math.min(reviewCap, 2 + dueSkills.length * 3 + Math.ceil(cardsToday / 2)), {
          skills: dueSkills,
          planned_count: dueSkills.length + cardsToday,
          note: `${dueSkills.length ? dueSkills.map(title).join(', ') : '암기 카드'}${allDue.length > dueSkills.length ? ` (복습 대상 ${allDue.length}개 중 우선 ${dueSkills.length}개)` : ''}`,
        }),
      )
    }

    if (!gtelp) {
      push(T('custom', 'other', `${exam.exam_name} 교재 학습`, budget, { note: '사이트 문제은행이 없는 시험 — 직접 공부한 뒤 완료 표시' }))
      goal.push('계획한 분량 학습')
    } else if (ph.key === 'eve') {
      push(T('formula', 'grammar', '핵심 문법 공식 · 빈출 동사 카드', 15, { planned_count: 20, note: '9개 유형 공식만 빠르게 — 새 학습 최소화' }))
      if (openWrong) push(T('wrong', 'grammar', '반복 오답 다시 풀기', 15, { planned_count: Math.min(12, openWrong) }))
      goal.push('핵심 공식·오답만 정리하고 일찍 쉬기')
    } else if (ph.key === 'mock') {
      if (ph.full_mock !== false && mockDay % 2 === 0) {
        push(
          T('full_mock', 'all', '전 영역 실전 모의고사 (문법 26 · 청취 26 · 독해 28)', 90, {
            note: `문법은 사이트 ${batches[batchIdx] ? `모의고사 ${batches[batchIdx]}` : '실전형 26문제'}, 청취·독해는 교재·기출 1회분 — 끝나면 세 영역 정답 수 입력`,
            target_correct: ph.targets?.total_score ?? null,
          }),
          true,
        )
        if (batches[batchIdx]) batchIdx++
        goal.push(`${ph.targets?.total_score ?? exam.stretch_score ?? 50}점 이상 안정적으로 나오는지 확인`)
      } else {
        const wa = weakestArea()
        if (openWrong) push(T('wrong', 'grammar', '모의고사 오답 · 반복 오답', 15, { planned_count: Math.min(12, openWrong) }))
        if (wa === 'listening') push(T('listening', 'listening', '청취 취약 보완 (1회분 또는 파트별)', 30, { planned_count: 26, target_correct: ph.targets?.listening_correct ?? 8 }), true)
        else if (wa === 'reading') push(T('reading', 'reading', '독해 취약 보완 (1회분 또는 파트별)', 40, { planned_count: 28, target_correct: ph.targets?.reading_correct ?? 8 }), true)
        for (const s of pickFocus(2, [])) focus(s, 15)
        goal.push(wa ? `모의고사에서 가장 낮은 영역(${SECTION_LABEL[wa]}) 보완` : '모의고사 오답·취약 유형 보완')
      }
      mockDay++
    } else if (ph.key === 'practice') {
      const gTarget = ph.targets?.grammar_correct ?? 24
      const lTarget = ph.targets?.listening_correct ?? 8
      const rTarget = ph.targets?.reading_correct ?? 8
      push(T('grammar_set', 'grammar', `문법 26문제 실전 (목표 ${gTarget}개 이상)`, 30, { planned_count: 26, target_correct: gTarget, note: batches[batchIdx] ? `미응시 모의고사 ${batches[batchIdx]}` : '실전형 혼합 26문제 · 20분 재기' }))
      if (batches[batchIdx]) batchIdx++
      const cyc = practiceCycle++ % 3
      // 아직 청취·독해 진단이 없으면 진단이 곧 첫 실전
      if (cyc === 0 || (needDiag.listening && !diagPlaced.listening)) {
        if (push(T('listening', 'listening', `청취 실전 (목표 ${lTarget}개 이상)`, 30, { planned_count: 26, target_correct: lTarget, note: '교재·기출 1회분 · 끝나면 정답 수 입력' }), true)) diagPlaced.listening = true
      } else if (cyc === 2 || isWeekend(date) || (needDiag.reading && !diagPlaced.reading)) {
        if (push(T('reading', 'reading', `독해 실전 (목표 ${rTarget}개 이상)`, 40, { planned_count: 28, target_correct: rTarget, note: '교재·기출 1회분 · 끝나면 정답 수 입력' }), true)) diagPlaced.reading = true
      }
      if (fresh[freshIdx] && budget >= 20) {
        const s = fresh[freshIdx++]
        push(T('learn', 'grammar', `새 유형: ${title(s)} (실전 단계 전 마지막 기회)`, 20, { skills: [s], planned_count: 8 }))
      }
      if (openWrong) push(T('wrong', 'grammar', '반복 오답 집중', 10, { planned_count: Math.min(10, openWrong) }))
      for (const s of pickFocus(budget >= 30 ? 2 : 1, [])) focus(s, 15)
      goal.push(`문법 26문제 중 ${gTarget}개 이상`, `청취·독해 각 ${lTarget}개 이상`)
    } else {
      // 기초 보완·진단 (또는 단계 밖 일반 학습)
      const lateToday = date === today && d.nowHour >= 20
      if (ph.diagnose !== false && !lateToday) {
        if (needDiag.listening && !diagPlaced.listening && !has('listening') && budget >= 30) {
          if (push(T('listening', 'listening', '청취 실력 진단 (26문항 · 30분)', 30, { planned_count: 26, note: '청취 기록이 부족해요 — 교재·기출 1회분을 풀고 정답 수 입력' }))) {
            diagPlaced.listening = true
            goal.push('청취 진단')
          }
        } else if (needDiag.reading && !diagPlaced.reading && !has('reading')) {
          if (push(T('reading', 'reading', '독해 실력 진단 (28문항 · 40분)', 40, { planned_count: 28, note: '독해 기록이 부족해요 — 교재·기출 1회분을 풀고 정답 수 입력' }), true)) {
            diagPlaced.reading = true
            goal.push('독해 진단')
          }
        }
      }
      for (let n = 0; n < learnPerDay && fresh[freshIdx] && budget >= 20; n++) {
        const s = fresh[freshIdx++]
        push(T('learn', 'grammar', `새 유형: ${title(s)}`, 20, { skills: [s], planned_count: 8, note: `${strategyFocus.includes(s) ? '전략 집중 유형 · ' : ''}개념 → 쉬운 문제 → 레벨 올리기` }))
        goal.push(`${title(s)} 개념 익히기`)
      }
      const prefer = (ph.focus_skills ?? []).filter((s) => CONCEPT_MAP.has(s))
      const skills = pickFocus(budget >= 45 ? 2 : 1, prefer)
      for (const s of skills) focus(s, 15, prefer.includes(s) ? '전략 집중 유형' : undefined)
      if (ph.mixed_review !== false) push(T('mixed_review', 'grammar', '문법 9개 유형 혼합 복습', 10, { planned_count: 9 }))
      if (openWrong && i % 2 === 0) push(T('wrong', 'grammar', '반복 오답 다시 풀기', 10, { planned_count: Math.min(10, openWrong) }))
      goal.unshift(skills.length ? `${skills.map(title).join(' · ')} 보완` : '문법 유형 보완')
    }

    // 남은 시간은 문법 유형 집중에 더함 (하루 가능 시간을 넘지 않게)
    if (budget >= 8 && gtelp && ph.key !== 'eve') {
      const last = [...tasks].reverse().find((t) => t.kind === 'focus')
      if (last) {
        last.planned_minutes += budget
        last.planned_count = (last.planned_count ?? 0) + Math.round(budget * 0.8)
        budget = 0
      } else {
        const s = pickFocus(1, ph.focus_skills ?? [])
        if (s[0]) {
          tasks.push(T('focus', 'grammar', `유형 집중: ${title(s[0])}`, budget, { skills: s, planned_count: Math.round(budget * 0.8) }))
          budget = 0
        }
      }
    }
    if (ai && !has('ai')) tasks.push(T('ai', 'ai', 'AI 개발 공부 병행', ai, { note: '정해진 시간만 — 시험 공부를 먼저' }))
    out.push({
      plan_date: date,
      phase: ph.key,
      goal_text: `${ph.title}${goal.length ? ` — ${goal.join(' · ')}` : ''}`,
      planned_minutes: tasks.filter((t) => t.kind !== 'ai').reduce((a, t) => a + t.planned_minutes, 0) + k.minutes,
      ai_minutes: ai,
      tasks,
      basis:
        i === 0
          ? {
              data: 'study_progress · study_attempts · study_sessions · study_records · study_questions',
              top_priority: ranked.slice(0, 3).map((s) => ({ skill: s.skill, priority: s.priority, reasons: s.reasons })),
              confirmed_skills: [...confirmed],
              new_skills: fresh,
              open_wrong: openWrong,
              listening_measured: ready.listening.measured,
              reading_measured: ready.reading.measured,
              extra_minutes: extra.get(date) ?? 0,
            }
          : {},
    })
  }
  return out
}

// ───────────── 5. 완료 판정 (실제 기록) ─────────────

export interface DayData {
  sessions: StudySessionRow[]
  attempts: StudyAttempt[]
  records: StudyRecord[]
  progress: ProgressMap
  aiByDate: Map<string, number>
}

export const dayAttempts = (d: DayData, date: string) => d.attempts.filter((a) => a.study_date === date)
export const daySeconds = (d: DayData, date: string) => d.sessions.filter((s) => s.study_date === date).reduce((a, s) => a + (s.active_seconds ?? 0), 0)

const AREA_CATS: Record<string, string[]> = { listening: ['practice_listening', 'mock_listening'], reading: ['practice_reading', 'mock_reading'] }

/** 항목 진행률(0~1)과 설명 — 학습 기록에서 자동 계산 */
export function evalTask(t: PlanTask, d: DayData): { p: number; detail: string } {
  const date = t.plan_date
  const qs = dayAttempts(d, date).filter((a) => a.mode !== 'card')
  const rate = (xs: StudyAttempt[]) => (xs.length ? ` · 정답 ${xs.filter((a) => a.correct).length}/${xs.length}` : '')
  if (t.status === 'done') return { p: 1, detail: t.result?.correct != null ? `${t.result.correct}/${t.result.total} 정답` : t.done_source === 'manual' ? '직접 완료 표시' : '완료' }
  if (t.status === 'skipped') return { p: 0, detail: '건너뜀' }
  switch (t.kind) {
    case 'review': {
      const cards = dayAttempts(d, date).filter((a) => a.mode === 'card').length
      if (!t.skills.length) return { p: Math.min(1, cards / Math.max(1, Math.min(5, t.planned_count ?? 5))), detail: `카드 ${cards}개` }
      const ok = t.skills.filter((s) => {
        const p = d.progress.get(skillKey(s))
        return p && (toKstDate(p.last_seen_at) === date || (p.next_review_on ?? '') > date)
      }).length
      return { p: ok / t.skills.length, detail: `${ok}/${t.skills.length}개 유형 복습` }
    }
    case 'focus':
    case 'learn': {
      const xs = qs.filter((a) => t.skills.includes(a.skill_key))
      const need = t.kind === 'learn' ? 5 : Math.max(5, Math.round((t.planned_count ?? 10) * 0.8))
      return { p: Math.min(1, xs.length / need), detail: `${xs.length}/${t.planned_count ?? need}문제${rate(xs)}` }
    }
    case 'mixed_review': {
      const kinds = new Set(qs.map((a) => a.skill_key))
      const need = Math.min(6, t.planned_count ?? 6)
      return { p: Math.min(1, kinds.size / need), detail: `${kinds.size}개 유형${rate(qs)}` }
    }
    case 'wrong': {
      const wrongBefore = new Set<string>()
      let n = 0
      for (const a of d.attempts) {
        if (a.mode === 'card') continue
        if (a.study_date === date && wrongBefore.has(a.question_id)) n++
        if (!a.correct) wrongBefore.add(a.question_id)
      }
      const need = Math.max(3, Math.round((t.planned_count ?? 8) * 0.8))
      return { p: Math.min(1, n / need), detail: `틀렸던 문제 ${n}개 다시 풂` }
    }
    case 'grammar_set':
    case 'mock': {
      const mock = d.sessions.find((s) => isMockState(s.state) && (s.state as MockState).submittedAt && toKstDate((s.state as MockState).submittedAt) === date)
      if (mock) {
        const r = (mock.state as MockState).result!
        return { p: 1, detail: `모의고사 ${r.correct}/${r.total}${t.target_correct ? ` (목표 ${t.target_correct})` : ''}` }
      }
      const xs = qs.filter((a) => a.mode === 'practice')
      return { p: t.kind === 'mock' ? 0 : Math.min(1, xs.length / 21), detail: xs.length ? `실전형 ${xs.length}문제${rate(xs)}` : '' }
    }
    case 'listening':
    case 'reading': {
      const r = d.records.find((x) => x.recorded_on === date && AREA_CATS[t.kind].includes(x.category) && x.attempts)
      return r ? { p: 1, detail: `${r.correct}/${r.attempts} 정답${t.target_correct ? ` (목표 ${t.target_correct})` : ''}` } : { p: 0, detail: '결과 입력 필요' }
    }
    case 'full_mock': {
      const got = ['mock_grammar', 'mock_listening', 'mock_reading'].filter((c) => d.records.some((x) => x.recorded_on === date && x.category === c && x.attempts))
      return { p: got.length / 3, detail: got.length ? `${got.length}/3 영역 입력` : '결과 입력 필요' }
    }
    case 'formula': {
      const cards = dayAttempts(d, date).filter((a) => a.mode === 'card').length
      return { p: Math.min(1, cards / Math.max(5, t.planned_count ?? 10)), detail: `카드 ${cards}개` }
    }
    case 'ai': {
      const s = d.aiByDate.get(date) ?? 0
      return { p: Math.min(1, s / Math.max(60, t.planned_minutes * 60 * 0.8)), detail: `${Math.round(s / 60)}분` }
    }
    default:
      return { p: 0, detail: '' }
  }
}

/** 지난날 마감: 항목 완료율·실제 공부 시간으로 상태 결정 */
export function closeDay(plan: DailyPlan, tasks: PlanTask[], d: DayData): Pick<DailyPlan, 'status' | 'actual_seconds' | 'actual_attempts' | 'actual_correct'> {
  const sec = daySeconds(d, plan.plan_date)
  const at = dayAttempts(d, plan.plan_date).filter((a) => a.mode !== 'card')
  const study = tasks.filter((t) => t.kind !== 'ai' && t.kind !== 'exam')
  const done = study.filter((t) => evalTask(t, d).p >= 1).length
  const status: DailyPlan['status'] =
    plan.planned_minutes === 0 ? 'done' : (study.length > 0 && done === study.length) || sec >= plan.planned_minutes * 60 * 0.8 ? 'done' : done > 0 || sec >= 300 ? 'partial' : 'missed'
  return { status, actual_seconds: sec, actual_attempts: at.length, actual_correct: at.filter((a) => a.correct).length }
}
