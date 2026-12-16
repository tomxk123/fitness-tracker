// '공부한 날' 판정 규칙 — 달력·연속 학습일·월간/주간 통계·오늘 체크가 모두 이 함수만 씀
//
// 날짜 기준: 모든 기록은 DB의 study_date(한국 날짜 'YYYY-MM-DD')로만 묶어요.
//   - started_at·answered_at 같은 시각(UTC)을 날짜로 바꾸지 않음
//   - 'YYYY-MM-DD'를 new Date()로 읽어 getDay()/getDate()를 쓰지 않음 (브라우저 시간대에 따라 하루가 밀림)
//   - 요일·주 계산은 lib/date의 parseYMD·weekStart(월요일 시작)만 사용
import { addDays, weekStart } from '../lib/date'
import type { StudyAttempt, StudySessionRow } from '../study/types'

/** 지텔프: 1분 이상 공부했거나 문제를 푼 학습 묶음 + 문제 풀이 기록 + 답을 하나라도 고른 실전 모의고사 */
export function gtelpDates(
  sessions: Pick<StudySessionRow, 'study_date' | 'active_seconds' | 'answered'>[],
  attempts: Pick<StudyAttempt, 'study_date'>[],
  mocks: { study_date: string; status: string; answers?: Record<string, string> | null }[] = [],
): Set<string> {
  const s = new Set<string>()
  for (const x of sessions) if ((x.active_seconds ?? 0) >= 60 || (x.answered ?? 0) > 0) s.add(x.study_date)
  for (const a of attempts) s.add(a.study_date)
  for (const m of mocks) if (m.status === 'submitted' || Object.keys(m.answers ?? {}).length > 0) s.add(m.study_date)
  return s
}

/** 한국사: 문제 풀이 기록 + 끝냈거나 1분 이상 진행한 오늘의 학습 */
export function khDates(attempts: { study_date: string }[], sessions: { study_date: string; seconds: number; status: string }[]): Set<string> {
  const s = new Set<string>()
  for (const a of attempts) s.add(a.study_date)
  for (const x of sessions) if (x.status === 'done' || (x.seconds ?? 0) >= 60) s.add(x.study_date)
  return s
}

/** AI: 그날 기록 합계 1분 이상 또는 문제 풀이 */
export function aiDates(logs: { study_date: string; seconds: number }[], attempts: { study_date: string }[]): Set<string> {
  const sec = new Map<string, number>()
  for (const l of logs) sec.set(l.study_date, (sec.get(l.study_date) ?? 0) + (l.seconds ?? 0))
  const s = new Set<string>()
  for (const [d, v] of sec) if (v >= 60) s.add(d)
  for (const a of attempts) s.add(a.study_date)
  return s
}

/** 연속 공부 일수 — 오늘 아직 안 했으면 어제까지 이어진 날 수 */
export function streakOf(dates: Set<string>, today: string): number {
  let d = dates.has(today) ? today : addDays(today, -1)
  let n = 0
  while (dates.has(d)) {
    n += 1
    d = addDays(d, -1)
  }
  return n
}

/** 월요일 시작 달력: 이번 주를 마지막 줄로 하는 weeks주 × 7일 */
export function recentWeeksGrid(today: string, weeks: number): string[] {
  const start = addDays(weekStart(today), -7 * (weeks - 1))
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
}

/** 이번 주(월~일) 날짜 */
export function thisWeek(today: string): string[] {
  const start = weekStart(today)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}
