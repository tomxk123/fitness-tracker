import { addDays, diffDays, todayKST } from '../lib/date'
import { QUESTION_MAP } from './content'
import type { StudyAttempt, StudySessionRow } from './types'

const EXAM = new Set(['practice', 'mock'])

export function activeDates(sessions: StudySessionRow[], attempts: StudyAttempt[]): Set<string> {
  const s = new Set<string>()
  for (const x of sessions) if (x.active_seconds >= 60 || x.answered > 0) s.add(x.study_date)
  for (const a of attempts) s.add(a.study_date)
  return s
}

export function streakDays(dates: Set<string>, today = todayKST()): number {
  let d = dates.has(today) ? today : addDays(today, -1)
  let n = 0
  while (dates.has(d)) {
    n += 1
    d = addDays(d, -1)
  }
  return n
}

export const totalSeconds = (sessions: StudySessionRow[]) => sessions.reduce((a, s) => a + (s.active_seconds ?? 0), 0)

export function secondsOn(sessions: StudySessionRow[], date: string) {
  return sessions.filter((s) => s.study_date === date).reduce((a, s) => a + s.active_seconds, 0)
}

export function accuracyByDate(attempts: StudyAttempt[], days: number, today = todayKST()) {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, -(days - 1 - i))
    const day = attempts.filter((a) => a.study_date === date && a.mode !== 'card')
    const basic = day.filter((a) => !EXAM.has(a.mode))
    const exam = day.filter((a) => EXAM.has(a.mode))
    const pct = (xs: StudyAttempt[]) => (xs.length ? Math.round((xs.filter((x) => x.correct).length / xs.length) * 100) : null)
    return { date, basic: pct(basic), exam: pct(exam), n: day.length }
  })
}

export function minutesByDay(sessions: StudySessionRow[], days: number, today = todayKST()) {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, -(days - 1 - i))
    return { date, min: Math.round(secondsOn(sessions, date) / 60) }
  })
}

export function monthly(sessions: StudySessionRow[], attempts: StudyAttempt[], months: number, today = todayKST()) {
  const [y, m] = today.split('-').map(Number)
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (months - 1 - i), 1))
    const key = d.toISOString().slice(0, 7)
    const ss = sessions.filter((s) => s.study_date.startsWith(key))
    const at = attempts.filter((a) => a.study_date.startsWith(key) && a.mode !== 'card')
    return {
      month: key,
      min: Math.round(ss.reduce((a, s) => a + s.active_seconds, 0) / 60),
      days: new Set(ss.filter((s) => s.active_seconds >= 60 || s.answered > 0).map((s) => s.study_date)).size,
      questions: at.length,
      rate: at.length ? Math.round((at.filter((x) => x.correct).length / at.length) * 100) : null,
    }
  })
}

export interface WrongNote {
  questionId: string
  skill: string
  wrongCount: number
  lastSelected: string | null
  lastDate: string
  resolved: boolean
}

/** 오답노트: 한 번이라도 틀린 문제. 가장 최근 풀이가 정답이면 '해결됨' */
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
    const lastWrong = wrong[wrong.length - 1]
    out.push({ questionId: qid, skill: last.skill_key, wrongCount: wrong.length, lastSelected: lastWrong.selected, lastDate: last.study_date, resolved: last.correct })
  }
  return out.sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.lastDate.localeCompare(a.lastDate))
}

export function dday(date: string | null, today = todayKST()): number | null {
  return date ? diffDays(date, today) : null
}

export function fmtHM(sec: number): string {
  const m = Math.round(sec / 60)
  if (m < 60) return `${m}분`
  return `${Math.floor(m / 60)}시간 ${m % 60}분`
}
