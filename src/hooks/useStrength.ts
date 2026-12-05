import { useMemo } from 'react'
import { useData } from './useData'
import { buildStrengthEntries, compareEntries, completedOnly, groupByExercise, type Comparison } from '../lib/domain'

export function useStrength() {
  const { sessions, strength } = useData()
  const entries = useMemo(() => buildStrengthEntries(sessions, strength), [sessions, strength])
  const done = useMemo(() => completedOnly(entries), [entries])
  const byExercise = useMemo(() => groupByExercise(done), [done])
  const comparisons = useMemo(() => {
    const m = new Map<string, Comparison>()
    for (const list of byExercise.values()) list.forEach((e, i) => m.set(e.id, compareEntries(list[i - 1], e)))
    return m
  }, [byExercise])
  return { entries, done, byExercise, comparisons }
}

