import { useMemo } from 'react'
import { mockAdvice } from './mock'
import { buildPlan, isWeekend, mockReviewDue, paceOf } from './plan'
import { useHistory } from './useHistory'

/** 고른 시간(분)에 맞춘 오늘의 계획 · 진도 페이스 · 모의고사 시기 */
export function useTodayPlan(minutes: number) {
  const h = useHistory()
  const { model, goal, minutesOf, speeds, catalog, attempts, mockAttempts, mockRounds, today } = h
  const pace = useMemo(() => paceOf(model, goal.exam_date, minutesOf, minutes, speeds), [model, goal.exam_date, minutesOf, minutes, speeds])
  const advice = useMemo(() => mockAdvice({ rounds: mockRounds, attempts: mockAttempts, today, daysLeft: pace.daysLeft, learned: model.learnedUnits, total: model.units.length }), [mockRounds, mockAttempts, today, pace.daysLeft, model.learnedUnits, model.units.length])
  const mockReview = useMemo(() => mockReviewDue(mockAttempts, attempts, today).filter((k) => catalog.qmap.has(k)), [mockAttempts, attempts, today, catalog])
  const plan = useMemo(() => {
    const examDay = advice.due && advice.round && minutes >= 90 && (isWeekend(today) || (pace.daysLeft ?? 99) <= 14)
    return buildPlan({ cat: catalog, model, attempts, speeds, pace, minutes, mockReview, mockRound: examDay ? { round_key: advice.round!.round_key, title: advice.round!.title, minutes: advice.round!.duration_min } : null })
  }, [catalog, model, attempts, speeds, pace, minutes, mockReview, advice, today])
  return { plan, pace, advice, mockReview }
}
