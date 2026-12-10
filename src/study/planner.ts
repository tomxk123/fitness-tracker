// 시험 목표 기반 적응형 학습 계획
// 실제 학습 데이터(study_progress · study_attempts · study_sessions · study_records · study_questions)만으로 계산합니다.
import { addDays, diffDays, parseYMD, toKstDate } from '../lib/date'
import { CARDS, CURRICULUM, CONCEPT_MAP, QUESTION_MAP, type MockBatch } from './content'
import { INTERVALS, cardKey, skillKey, type ProgressMap } from './engine'
import { wrongNotes } from './stats'
import { isMockState, type MockState, type StudyAttempt, type StudyRecord, type StudySessionRow } from './types'
import type { Phase, PlanDayRow, PlanItem, StudyGoal } from './goals'

// ───────────── 유형별 분석 ─────────────

export interface SkillStat {
  skill: string
  title: string
  introduced: boolean
  level: number
  mastery: number
  weak: boolean
  recentN: number // 최근 14일 풀이 수 (암기 카드 제외)
  recentRate: number | null
  examN: number
  examRate: number | null
  repeatWrong: number // 2번 이상 틀렸고 아직 못 맞힌 문제 수
  openWrong: number // 틀린 뒤 아직 못 맞힌 문제 수
  nextReview: string | null
  reviewStage: number
  priority: number // 0~1, 높을수록 먼저
  reasons: string[]
}

export function skillStats(progress: ProgressMap, attempts: StudyAttempt[], today: string): SkillStat[] {
  const since = addDays(today, -13)
  const notes = wrongNotes(attempts)
  return CURRICULUM.map((c) => {
    const p = progress.get(skillKey(c.key))
    const introduced = !!p && p.status !== 'new'
    const recent = attempts.filter((a) => a.skill_key === c.key && a.mode !== 'card' && a.study_date >= since)
    const recentRate = recent.length ? recent.filter((a) => a.correct).length / recent.length : null
    const examRate = p && p.exam_attempts ? p.exam_correct / p.exam_attempts : null
    const open = notes.filter((n) => n.skill === c.key && !n.resolved)
    const repeatWrong = open.filter((n) => n.wrongCount >= 2).length
    const mastery = p ? Number(p.mastery) : 0
    const level = p?.level ?? 1
    const weak = !!p?.weak
    const reasons: string[] = []
    let priority: number
    if (!introduced) {
      priority = 0.9
      reasons.push('아직 배우지 않음')
    } else {
      const acc = recentRate ?? examRate ?? mastery
      priority =
        0.3 * (1 - mastery) + 0.25 * (1 - acc) + 0.15 * Math.min(1, repeatWrong / 3) + 0.15 * (weak ? 1 : 0) + 0.1 * (level < 4 ? (4 - level) / 3 : 0) + 0.05 * (examRate != null ? 1 - examRate : 0.5)
      if (weak) reasons.push('취약 유형')
      if (recentRate != null && recentRate < 0.7) reasons.push(`최근 정답률 ${Math.round(recentRate * 100)}%`)
      if (repeatWrong) reasons.push(`반복 오답 ${repeatWrong}문제`)
      if (examRate != null && examRate < 0.7) reasons.push(`실전 정답률 ${Math.round(examRate * 100)}%`)
      if (level < 3) reasons.push(`레벨 ${level}`)
    }
    return {
      skill: c.key,
      title: c.title,
      introduced,
      level,
      mastery,
      weak,
      recentN: recent.length,
      recentRate,
      examN: p?.exam_attempts ?? 0,
      examRate,
      repeatWrong,
      openWrong: open.length,
      nextReview: p?.next_review_on ?? null,
      reviewStage: p?.review_stage ?? 0,
      priority: Math.round(priority * 1000) / 1000,
      reasons,
    }
  })
}

// ───────────── 현재 실력 · 준비 상태 ─────────────

export interface Readiness {
  grammarScore: number | null // 자체 모의고사(문법) 최근 점수 기준
  source: string
  mocks: { date: string; score: number; batch: string }[]
  official: { date: string; score: number; label: string | null } | null
}

export function readiness(sessions: StudySessionRow[], records: StudyRecord[], progress: ProgressMap): Readiness {
  const mocks = sessions
    .filter((s) => isMockState(s.state) && (s.state as MockState).submittedAt && (s.state as MockState).result)
    .map((s) => {
      const st = s.state as MockState
      return { date: toKstDate(st.submittedAt)!, score: st.result!.score, batch: st.batch }
    })
    .sort((a, b) => a.date.localeCompare(b.date))
  const off = records.filter((r) => r.category === 'official_score' && r.score != null).sort((a, b) => a.recorded_on.localeCompare(b.recorded_on)).at(-1)
  let grammarScore: number | null = null
  let source = '아직 측정 전 — 실전 모의고사를 한 번 풀면 계산돼요'
  if (mocks.length) {
    const last = mocks.slice(-2)
    grammarScore = Math.round(last.reduce((s, m) => s + m.score, 0) / last.length)
    source = `자체 모의고사(문법) 최근 ${last.length}회 평균`
  } else {
    let n = 0
    let c = 0
    for (const p of progress.values()) {
      if (p.kind !== 'skill') continue
      n += p.exam_attempts
      c += p.exam_correct
    }
    if (n >= 20) {
      grammarScore = Math.round((c / n) * 100)
      source = `실전형 문제 정답률 (${n}문제)`
    }
  }
  return { grammarScore, source, mocks, official: off ? { date: off.recorded_on, score: Number(off.score), label: off.label } : null }
}

/** G-TELP: 청취·독해 평균이 x점일 때 총점 목표를 넘기려면 필요한 문법 점수 */
export const grammarNeeded = (totalTarget: number, otherAvg: number) => Math.max(0, Math.min(100, Math.ceil(totalTarget * 3 - otherAvg * 2)))

// ───────────── 날짜별 계획 ─────────────

export interface PlanInput {
  goal: StudyGoal
  today: string
  progress: ProgressMap
  attempts: StudyAttempt[]
  sessions: StudySessionRow[]
  mockBatches: MockBatch[]
}

const isWeekend = (d: string) => {
  const w = parseYMD(d).getUTCDay()
  return w === 0 || w === 6
}
const isReadingDay = (d: string) => [0, 3, 6].includes(parseYMD(d).getUTCDay()) // 수·토·일

export function takenBatches(sessions: StudySessionRow[]): Set<string> {
  return new Set(sessions.filter((s) => isMockState(s.state) && (s.state as MockState).submittedAt).map((s) => (s.state as MockState).batch))
}

export function buildPlanDays(inp: PlanInput): PlanDayRow[] {
  const { goal, today, progress, attempts, sessions } = inp
  const exam = goal.exam_date
  if (exam < today) return []
  const total = diffDays(exam, today) // 오늘부터 시험 전날까지 일수
  const stats = skillStats(progress, attempts, today)
  const byKey = new Map(stats.map((s) => [s.skill, s]))
  const gtelp = goal.exam_type === 'gtelp'

  // 1) 아직 배우지 않은 유형 → 시험 6일 전까지 하루 1~2개씩 도입 (커리큘럼 순서)
  const fresh = stats.filter((s) => !s.introduced).map((s) => s.skill)
  const introWindow = Math.max(1, total - 6)
  const perDay = fresh.length <= introWindow ? 1 : 2
  const introOn = new Map<number, string[]>()
  fresh.forEach((s, i) => {
    const day = Math.min(Math.floor(i / perDay), Math.max(0, total - 2))
    introOn.set(day, [...(introOn.get(day) ?? []), s])
  })
  const lastIntroDay = fresh.length ? Math.max(...introOn.keys()) : -1

  // 2) 복습 예정: 실제 next_review_on + 새로 배울 유형의 1·3·7일 복습을 미리 반영
  const due = new Map<number, Set<string>>()
  const addDue = (i: number, s: string) => {
    if (i < 0 || i >= total) return
    if (!due.has(i)) due.set(i, new Set())
    due.get(i)!.add(s)
  }
  for (const s of stats) {
    if (!s.introduced || !s.nextReview) continue
    let i = Math.max(0, diffDays(s.nextReview, today))
    let stage = Math.max(1, s.reviewStage)
    while (i < total) {
      addDue(i, s.skill)
      stage = Math.min(INTERVALS.length - 1, stage + 1)
      i += INTERVALS[stage]
    }
  }
  for (const [day, skills] of introOn) for (const s of skills) for (const g of [1, 3, 7]) addDue(day + g, s)
  const cardsDueToday = [...progress.values()].filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= today).map((p) => p.key.slice(5))

  // 3) 반복 오답 (아직 못 맞힌 문제, 많이 틀린 순)
  const openWrong = wrongNotes(attempts)
    .filter((n) => !n.resolved && QUESTION_MAP.has(n.questionId))
    .sort((a, b) => b.wrongCount - a.wrongCount || b.lastDate.localeCompare(a.lastDate))
  const wrongQids = openWrong.map((n) => n.questionId)

  // 4) 실전 모의고사: 시험 2·5·8…일 전, 새 유형 도입이 끝난 뒤
  const taken = takenBatches(sessions)
  const batches = inp.mockBatches.filter((b) => !taken.has(b.batch)).map((b) => b.batch)
  let batchIdx = 0

  // 5) 취약 유형 순환: 우선순위 ÷ (1 + 이미 배정한 횟수)
  const used = new Map<string, number>()
  const pickWeak = (k: number, exclude: string[], introducedBy: Set<string>) => {
    const pool = stats.filter((s) => introducedBy.has(s.skill) && !exclude.includes(s.skill))
    const chosen = pool.sort((a, b) => b.priority / (1 + (used.get(b.skill) ?? 0)) - a.priority / (1 + (used.get(a.skill) ?? 0))).slice(0, k)
    for (const s of chosen) used.set(s.skill, (used.get(s.skill) ?? 0) + 1)
    return chosen.map((s) => s.skill)
  }

  const introduced = new Set(stats.filter((s) => s.introduced).map((s) => s.skill))
  const out: PlanDayRow[] = []
  for (let i = 0; i <= total; i++) {
    const date = addDays(today, i)
    const left = total - i
    const items: PlanItem[] = []
    for (const s of introOn.get(i) ?? []) introduced.add(s)
    const ai = left === 0 ? 0 : goal.ai_daily_minutes

    if (left === 0) {
      items.push({ kind: 'warmup', title: '시험 전 워밍업: 빈출 암기 카드', minutes: 10, cards: [], note: '새 문제는 풀지 말고 자신 있는 내용만 가볍게' })
      items.push({ kind: 'exam', title: `${goal.exam_name} 응시`, minutes: 0, note: '시험이 끝나면 목표에서 실제 점수를 기록하세요' })
      out.push({ goal_id: goal.id, plan_date: date, phase: 'exam', planned_minutes: 10, ai_minutes: 0, items, basis: {} })
      continue
    }

    const phase: Phase = left === 1 ? 'eve' : left <= 4 ? 'final' : i <= lastIntroDay ? 'foundation' : 'focus'
    let budget = phase === 'eve' ? Math.max(30, Math.round(goal.daily_min_minutes * 0.6)) : phase === 'final' || isWeekend(date) ? goal.daily_max_minutes : goal.daily_min_minutes
    const planned = budget
    const take = (m: number) => {
      const x = Math.max(0, Math.min(m, budget))
      budget -= x
      return x
    }

    // 복습
    const dueSkills = [...(due.get(i) ?? [])].filter((s) => introduced.has(s) || (introOn.get(i) ?? []).includes(s))
    const cards = i === 0 ? cardsDueToday.slice(0, 12) : []
    if (dueSkills.length || cards.length) {
      const m = take(Math.min(15, 4 + dueSkills.length * 3 + Math.ceil(cards.length / 2)))
      if (m) items.push({ kind: 'review', title: '간격 복습', minutes: m, skills: dueSkills, cards, count: dueSkills.length + cards.length, note: dueSkills.length ? dueSkills.map((s) => CONCEPT_MAP.get(s)?.title).join(', ') : undefined })
    }
    // 반복 오답
    if (wrongQids.length && (phase === 'final' || phase === 'eve' || i % 2 === 0)) {
      const n = Math.min(wrongQids.length, phase === 'eve' ? 6 : 8)
      const m = take(10)
      if (m) items.push({ kind: 'wrong', title: '반복 오답 다시 풀기', minutes: m, qids: i === 0 ? wrongQids.slice(0, n) : [], count: n, note: `못 맞힌 문제 ${wrongQids.length}개 중 많이 틀린 순` })
    }
    // 새 유형
    for (const s of introOn.get(i) ?? []) {
      const m = take(20)
      if (m) items.push({ kind: 'learn', title: `새 유형: ${CONCEPT_MAP.get(s)?.title}`, minutes: m, skills: [s], count: 8, note: '개념 → 쉬운 문제 → 레벨 올리기' })
    }
    // 실전 모의고사 / 실전형 혼합
    if (phase !== 'eve' && i > lastIntroDay && left >= 2 && (left - 2) % 3 === 0 && gtelp) {
      const batch = batches[batchIdx] ?? null
      if (batch) batchIdx++
      const m = take(30)
      if (m)
        items.push(
          batch
            ? { kind: 'mock', title: `실전 모의고사 (${batch})`, minutes: m, batch, note: '20분 응시 + 10분 오답 확인' }
            : { kind: 'mixed', title: '실전형 혼합 26문제 (시간 재기)', minutes: m, count: 26, note: '새 모의고사 회차가 등록되면 실전 모의고사로 바뀌어요' },
        )
    }
    // 독해·청취 (G-TELP 총점은 세 영역 평균이라 문법만으로는 부족)
    if (gtelp && (phase === 'focus' || phase === 'final') && isReadingDay(date) && planned >= 60) {
      const m = take(20)
      if (m) items.push({ kind: 'reading', title: '독해·청취 실전 연습 (교재·기출)', minutes: m, note: '사이트 밖에서 공부하고 완료를 기록해요' })
    }
    // 취약 유형 집중
    if (phase === 'eve') {
      const m = take(10)
      if (m) items.push({ kind: 'mixed', title: '가벼운 실전형 혼합', minutes: m, count: 10, note: '컨디션 조절 — 많이 풀지 않기' })
    } else if (budget >= 8 && introduced.size) {
      const k = budget >= 40 ? 3 : budget >= 18 ? 2 : 1
      const skills = pickWeak(k, introOn.get(i) ?? [], introduced)
      if (skills.length) {
        const m = take(budget)
        items.push({ kind: 'weak', title: '취약 유형 집중', minutes: m, skills, count: Math.round(m * 0.8), note: skills.map((s) => `${CONCEPT_MAP.get(s)?.title}${!byKey.get(s)?.introduced ? ' (새로 배운 유형 다지기)' : byKey.get(s)?.reasons.length ? ` (${byKey.get(s)!.reasons[0]})` : ''}`).join(' · ') })
      }
    }
    if (budget > 0 && items.length) {
      // 남은 시간은 마지막 문제 풀이 항목에 더함
      const last = [...items].reverse().find((x) => ['weak', 'learn', 'mixed'].includes(x.kind))
      if (last) {
        last.minutes += budget
        if (last.count) last.count += Math.round(budget * 0.8)
      }
    }
    if (ai) items.push({ kind: 'ai', title: 'AI 개발 공부 병행', minutes: ai, note: '정해진 시간만 — 영어 계획을 먼저' })
    const basis =
      i === 0
        ? {
            generated_from: 'study_progress · study_attempts(최근 14일) · study_sessions · study_records · study_questions',
            weak_top: stats.filter((s) => s.introduced).sort((a, b) => b.priority - a.priority).slice(0, 3).map((s) => ({ skill: s.skill, priority: s.priority, reasons: s.reasons })),
            new_skills: fresh,
            open_wrong: wrongQids.length,
            due_reviews: dueSkills.length + cards.length,
            untaken_mocks: batches.length,
          }
        : {}
    out.push({ goal_id: goal.id, plan_date: date, phase, planned_minutes: planned, ai_minutes: ai, items, basis })
  }
  return out
}

// ───────────── 완료 판정 (실제 기록으로) ─────────────

export interface DayActual {
  seconds: number // 시험 과목(영어) 공부 시간
  attempts: StudyAttempt[]
  mockDone: boolean
  readingDone: boolean
  aiSeconds: number
}

export function dayActual(date: string, d: { sessions: StudySessionRow[]; attempts: StudyAttempt[]; records: StudyRecord[]; aiByDate: Map<string, number> }): DayActual {
  return {
    seconds: d.sessions.filter((s) => s.study_date === date).reduce((a, s) => a + (s.active_seconds ?? 0), 0),
    attempts: d.attempts.filter((a) => a.study_date === date),
    mockDone: d.sessions.some((s) => isMockState(s.state) && (s.state as MockState).submittedAt && toKstDate((s.state as MockState).submittedAt) === date),
    readingDone: d.records.some((r) => r.recorded_on === date && (r.category === 'practice_reading' || r.category === 'practice_listening') && (r.notes ?? '').includes('학습 계획')),
    aiSeconds: d.aiByDate.get(date) ?? 0,
  }
}

export function itemProgress(it: PlanItem, act: DayActual, progress: ProgressMap, date: string): number {
  const qs = act.attempts.filter((a) => a.mode !== 'card')
  switch (it.kind) {
    case 'review': {
      const parts: number[] = []
      for (const s of it.skills ?? []) {
        const p = progress.get(skillKey(s))
        parts.push(p && (toKstDate(p.last_seen_at) === date || (p.next_review_on ?? '') > date) ? 1 : 0)
      }
      for (const c of it.cards ?? []) {
        const p = progress.get(cardKey(c))
        parts.push(p && (toKstDate(p.last_seen_at) === date || (p.next_review_on ?? '') > date) ? 1 : 0)
      }
      return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0
    }
    case 'wrong': {
      if (it.qids?.length) return it.qids.filter((q) => qs.some((a) => a.question_id === q)).length / it.qids.length
      return 0
    }
    case 'learn':
      return Math.min(1, qs.filter((a) => a.skill_key === it.skills?.[0]).length / Math.max(1, it.count ?? 6))
    case 'weak':
      return Math.min(1, qs.filter((a) => it.skills?.includes(a.skill_key)).length / Math.max(1, it.count ?? 10))
    case 'mixed':
      return Math.min(1, qs.filter((a) => a.mode === 'practice' || a.mode === 'mock').length / Math.max(1, it.count ?? 10))
    case 'mock':
      return act.mockDone ? 1 : 0
    case 'reading':
      return act.readingDone ? 1 : 0
    case 'ai':
      return Math.min(1, act.aiSeconds / Math.max(60, it.minutes * 60 * 0.8))
    case 'warmup':
      return act.attempts.some((a) => a.mode === 'card') ? 1 : 0
    default:
      return 0
  }
}

/** 지난날의 상태: 계획 시간의 80% 이상 공부하면 완료 */
export function dayStatus(plannedMin: number, seconds: number): 'done' | 'partial' | 'missed' {
  if (seconds >= plannedMin * 60 * 0.8) return 'done'
  return seconds >= 60 ? 'partial' : 'missed'
}

export const CARD_SKILL = new Map(CARDS.map((c) => [c.key, c.skill]))
