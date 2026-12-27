// 내장 요약 카드 → '설명에 맞는 말 고르기' (예습 확인용 — 숙달도와 정답률에는 넣지 않음)
import { OUTLINE } from './content/outline'

export interface CardQ {
  unit: string
  desc: string
  answer: string
  choices: string[]
}
const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function cardQuestion(unit: string, term: string): CardQ | null {
  const o = OUTLINE[unit]
  const card = o?.cards.find((c) => c[0] === term)
  if (!card) return null
  const others = o.cards
    .filter((c) => c[0] !== term)
    .map((c) => c[0])
    .sort((a, b) => hash(term + a) - hash(term + b))
    .slice(0, 3)
  const choices = [...others, term].sort((a, b) => hash(a + unit) - hash(b + unit))
  return { unit, desc: card[1], answer: term, choices }
}
