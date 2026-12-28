import { useMemo } from 'react'
import { EXAM_MIN, mockAdvice } from './mock'
import { buildPlan, mixOf, mockReviewDue, paceOf } from './plan'
import { useHistory } from './useHistory'

/** 고른 시간(분)에 맞춘 오늘의 계획 · 진도 페이스 · 모의고사 시기 */
export function useTodayPlan(minutes: number) {
  const h = useHistory()
  const { model, goal, minutesOf, speeds, catalog, attempts, mockAttempts, mockRounds, mockReady, today } = h
  const pace = useMemo(() => paceOf(model, catalog, goal.exam_date, minutesOf, speeds), [model, catalog, goal.exam_date, minutesOf, speeds])
  const advice = useMemo(() => mockAdvice({ rounds: mockRounds, attempts: mockAttempts, today, daysLeft: pace.daysLeft, learned: model.learnedUnits, total: model.units.length }), [mockRounds, mockAttempts, today, pace.daysLeft, model.learnedUnits, model.units.length])
  const mockReview = useMemo(() => mockReviewDue(mockAttempts, attempts, today).filter((k) => catalog.qmap.has(k)), [mockAttempts, attempts, today, catalog])
  const mix = useMemo(() => mixOf(model, pace), [model, pace])
  const plan = useMemo(() => {
    // 80분을 낼 수 있는 날: 기출 구간에는 공식 기출, 실전 구간에는 새 모의고사부터
    const time = mockReady && advice.due && minutes >= EXAM_MIN * 0.95
    const round = time && advice.round && (pace.phase === 'final' || pace.phase === 'learn') ? advice.round : null
    return buildPlan({ cat: catalog, model, attempts, speeds, pace, minutes, mockReview, mockRound: round ? { round_key: round.round_key, title: round.title, minutes: round.duration_min } : null, past: time && !round && (pace.phase === 'drill' || pace.phase === 'final') })
  }, [catalog, model, attempts, speeds, pace, minutes, mockReview, advice, mockReady])
  return { plan, pace, advice, mockReview, mix }
}
