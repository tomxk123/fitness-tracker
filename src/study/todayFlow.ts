// 오늘의 학습: 계획 항목 → 실제 학습(세션·모의고사·교재 결과 입력·AI) 연결
import { CARDS, CONCEPT_MAP, CURRICULUM, type MockBatch } from './content'
import { skillKey, type ProgressMap } from './engine'
import { openWrongQids, takenBatches, skillStats } from './planner'
import type { PlanTask } from './goals'
import type { Block, StudyAttempt, StudySessionRow } from './types'

const mk = (kind: Block['kind'], n: number, skills: string[] = [], cards: string[] = [], qids?: string[]): Block => ({ kind, skills, cards, remaining: n, total: n, ...(qids ? { qids } : {}) })
const title = (s: string) => CONCEPT_MAP.get(s)?.title ?? s

export type RunPlan =
  | { type: 'session'; blocks: Block[]; planned: number; available: number; shortage: number; notes: string[] }
  | { type: 'mock'; batch: string; planned: number; notes: string[] }
  | { type: 'external'; sections: ('grammar' | 'listening' | 'reading')[]; notes: string[]; withMock?: string | null }
  | { type: 'ai'; notes: string[] }
  | { type: 'manual'; notes: string[] }

export interface FlowData {
  progress: ProgressMap
  attempts: StudyAttempt[]
  sessions: StudySessionRow[]
  mockBatches: MockBatch[]
  today: string
}

/** 유형별로 이번 세션에서 낼 수 있는 서로 다른 문제 수 (응시 전 모의고사 문제 제외) */
export const poolSize = (skill: string) => CONCEPT_MAP.get(skill)?.questions.length ?? 0
const l4Pool = () => CURRICULUM.reduce((n, c) => n + c.questions.filter((q) => q.level === 4).length, 0)
const introducedSkills = (p: ProgressMap) => CURRICULUM.map((c) => c.key).filter((k) => {
  const x = p.get(skillKey(k))
  return x && x.status !== 'new'
})

/** 계획 항목을 실제로 어떻게 공부할지 (문제 수·부족 수량 포함) */
export function runPlanFor(t: PlanTask, d: FlowData): RunPlan {
  const notes: string[] = []
  const untaken = d.mockBatches.filter((b) => !takenBatches(d.sessions).has(b.batch)).map((b) => b.batch)
  switch (t.kind) {
    case 'review': {
      // 시간 제한 안에서 우선순위대로: 밀린 날 수 → 취약 → 우선순위 (유형 1개 ≈ 3분, 카드 1개 ≈ 30초)
      const stats = new Map(skillStats(d.progress, d.attempts, d.today).map((s) => [s.skill, s]))
      const due = (t.skills.length ? t.skills : introducedSkills(d.progress).filter((s) => (d.progress.get(skillKey(s))?.next_review_on ?? '9') <= d.today)).filter((s) => CONCEPT_MAP.has(s))
      const cardsDue = [...d.progress.values()]
        .filter((p) => p.kind === 'card' && p.next_review_on && p.next_review_on <= d.today)
        .sort((a, b) => Number(b.weak) - Number(a.weak) || (a.next_review_on ?? '').localeCompare(b.next_review_on ?? ''))
        .map((p) => p.key.slice(5))
      const minutes = Math.max(3, t.planned_minutes)
      const cardN = Math.min(cardsDue.length, Math.floor((minutes * 0.3) / 0.5))
      const skillN = Math.max(due.length ? 1 : 0, Math.min(due.length, Math.floor((minutes - cardN * 0.5) / 3)))
      const ordered = [...due].sort((a, b) => {
        const pa = d.progress.get(skillKey(a))
        const pb = d.progress.get(skillKey(b))
        return (pa?.next_review_on ?? '').localeCompare(pb?.next_review_on ?? '') || Number(!!pb?.weak) - Number(!!pa?.weak) || (stats.get(b)?.priority ?? 0) - (stats.get(a)?.priority ?? 0)
      })
      const skills = ordered.slice(0, skillN)
      const cards = cardsDue.slice(0, cardN)
      if (due.length > skills.length) notes.push(`복습 대상 ${due.length}개 중 ${skills.length}개를 우선 복습 (${minutes}분 제한)`)
      if (cardsDue.length > cards.length) notes.push(`암기 카드 ${cardsDue.length}개 중 ${cards.length}개`)
      const blocks = [...(cards.length ? [mk('cards', cards.length, [], cards)] : []), ...(skills.length ? [mk('review', skills.length, skills)] : [])]
      if (!blocks.length) {
        // 복습할 게 없으면 배운 유형 혼합으로 같은 시간 공부
        const all = introducedSkills(d.progress)
        notes.push('오늘 복습 대상이 없어 배운 유형 혼합 문제로 진행')
        const n = Math.max(3, Math.round(minutes * 0.8))
        return { type: 'session', blocks: all.length ? [mk('weak', n, all)] : [], planned: n, available: all.reduce((a, s) => a + poolSize(s), 0), shortage: 0, notes }
      }
      return { type: 'session', blocks, planned: skills.length + cards.length, available: skills.length + cards.length, shortage: 0, notes }
    }
    case 'focus':
    case 'learn': {
      const skills = t.skills.filter((s) => CONCEPT_MAP.has(s))
      const planned = t.planned_count ?? Math.round(t.planned_minutes * 0.8)
      const available = skills.reduce((a, s) => a + poolSize(s), 0)
      const n = Math.min(planned, available)
      const shortage = Math.max(0, planned - available)
      if (shortage) notes.push(`${skills.map(title).join(', ')} 문제가 ${available}개뿐이라 ${shortage}문제 부족 — ChatGPT로 이 유형 문제를 추가하면 채워져요`)
      if (!skills.length || !n) return { type: 'manual', notes: ['출제할 문제가 없어요 — ChatGPT로 문제를 추가하세요'] }
      return { type: 'session', blocks: [t.kind === 'learn' ? { ...mk('learn', n, skills), concept: true } : mk('weak', n, skills)], planned, available, shortage, notes }
    }
    case 'mixed_review': {
      const skills = introducedSkills(d.progress)
      const planned = t.planned_count ?? 9
      if (!skills.length) return { type: 'manual', notes: ['아직 배운 유형이 없어요'] }
      if (skills.length < 9) notes.push(`배운 유형 ${skills.length}개로 혼합 (9개 중 ${9 - skills.length}개는 아직 안 배움)`)
      const available = skills.reduce((a, s) => a + poolSize(s), 0)
      return { type: 'session', blocks: [mk('weak', Math.min(planned, available), skills)], planned, available, shortage: Math.max(0, planned - available), notes }
    }
    case 'wrong': {
      const planned = t.planned_count ?? 8
      const q = openWrongQids(d.attempts, planned)
      if (q.length < planned) notes.push(q.length ? `아직 못 맞힌 오답이 ${q.length}개라 ${planned - q.length}개 부족` : '다시 풀 오답이 없어요')
      if (!q.length) {
        const weak = skillStats(d.progress, d.attempts, d.today).filter((s) => s.introduced).sort((a, b) => b.priority - a.priority).slice(0, 2).map((s) => s.skill)
        if (!weak.length) return { type: 'manual', notes }
        notes.push(`대신 취약 유형(${weak.map(title).join(', ')}) 문제로 진행`)
        return { type: 'session', blocks: [mk('weak', planned, weak)], planned, available: weak.reduce((a, s) => a + poolSize(s), 0), shortage: 0, notes }
      }
      return { type: 'session', blocks: [mk('fresh', q.length, [], [], q)], planned, available: q.length, shortage: Math.max(0, planned - q.length), notes }
    }
    case 'grammar_set':
    case 'mock': {
      if (untaken[0]) return { type: 'mock', batch: untaken[0], planned: 26, notes: [`응시하지 않은 모의고사 ${untaken[0]} · 20분`] }
      const planned = t.planned_count ?? 26
      const available = l4Pool()
      if (available < planned) notes.push(`실전형(레벨 4) 문제가 ${available}개뿐이라 ${planned - available}문제 부족 — 새 모의고사 요청문으로 추가하세요`)
      notes.push('새 모의고사 회차가 없어 실전형 혼합 문제로 진행')
      return { type: 'session', blocks: [mk('practice', Math.min(planned, available), CURRICULUM.map((c) => c.key))], planned, available, shortage: Math.max(0, planned - available), notes }
    }
    case 'full_mock':
      return { type: 'external', sections: ['grammar', 'listening', 'reading'], withMock: untaken[0] ?? null, notes: ['청취·독해는 사이트에 문제가 없어 교재·기출로 풀고 세 영역 정답 수를 입력해야 완료돼요'] }
    case 'listening':
    case 'reading':
      return { type: 'external', sections: [t.kind], notes: [`사이트에 ${t.kind === 'listening' ? '청취' : '독해'} 문제가 아직 없어요 — 교재·기출로 풀고 정답 수를 입력해야 완료돼요`] }
    case 'formula': {
      const n = Math.min(t.planned_count ?? 20, CARDS.length)
      return { type: 'session', blocks: [mk('cards', n, [], CARDS.map((c) => c.key).slice(0, n))], planned: t.planned_count ?? n, available: CARDS.length, shortage: Math.max(0, (t.planned_count ?? n) - CARDS.length), notes }
    }
    case 'ai':
      return { type: 'ai', notes: ['AI 탭에서 공부한 시간이 계획의 80% 이상 기록되면 완료돼요'] }
    default:
      return { type: 'manual', notes: ['직접 공부한 뒤 완료로 표시하세요'] }
  }
}

export const isDone = (t: PlanTask) => t.status === 'done'
