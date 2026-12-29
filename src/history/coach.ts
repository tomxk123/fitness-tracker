// ChatGPT가 읽는 개념별 상태 (study_coach_state, subject = 'korean_history')
// 기존 뷰 study_coach_view · study_coach_question_needs 에서 바로 조회할 수 있음
import type { CM, HistoryModel } from './model'

const NEXT: Record<string, string> = {
  concept: '쉬운 설명을 다시 보고 한 단계 쉬운 새 문제로 확인',
  confusion: '헷갈린 개념과 비교하고 새 변형 문제로 구별',
  careless: '비슷한 함정이 있는 새 문제 1개',
  time: '시간을 재며 같은 난이도 새 문제',
  blank: '떠올리지 못함 (시간이 다 됨 또는 모르겠어요) — 외울 것을 짧게 보고 같은 사실을 다른 방향의 새 문제로 확인',
  guess_correct: '찍어서 맞힘 — 새 변형 문제로 확인',
  unsure_correct: '헷갈려서 맞힘 — 새 변형 문제로 확인',
}
const priority = (m: CM) => {
  const base = m.weak ? 0.6 : m.verify ? 0.45 : m.status === 'mastered' ? 0.1 : 0.3
  return Math.round(Math.min(0.999, base + m.c.importance * 0.08 + Math.min(0.15, m.repeatWrong.length * 0.05)) * 1000) / 1000
}
export function coachRowsOf(model: HistoryModel) {
  return model.list
    .filter((m) => m.attempts > 0)
    .map((m) => {
      const levels = ([1, 2, 3, 4] as const).filter((l) => m.need[l] > 0)
      const practice = m.ev.filter((e) => e.mode !== 'mock')
      const mixed = m.ev.filter((e) => e.first && (e.mode === 'mixed' || e.mode === 'real'))
      const lastWrong = m.ev.findLast((e) => !e.correct)
      const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 1000 : null)
      return {
        subject: 'korean_history',
        concept_key: m.key,
        concept_title: m.c.title,
        state: m.status === 'new' ? 'new' : m.status === 'weak' ? 'weak' : m.status === 'mastered' ? (m.mock.n >= 2 && m.mock.correct === m.mock.n ? 'confirmed' : 'site_high') : 'learning',
        level: m.level,
        target_level: Math.min(4, m.level + (m.unseen[m.level as 1] ? 0 : 1)),
        score: m.fresh.n >= 4 && m.fresh.strict != null ? Math.round(m.fresh.strict * 100) : null,
        fresh_n: m.fresh.n,
        fresh_rate: pct(m.fresh.correct, m.fresh.n),
        mock_n: m.mock.n,
        mock_rate: pct(m.mock.correct, m.mock.n),
        mixed_n: mixed.length,
        mixed_rate: pct(mixed.filter((e) => e.correct).length, mixed.length),
        practice_rate: pct(practice.filter((e) => e.correct).length, practice.length),
        repeat_wrong: m.repeatWrong.length,
        open_wrong: m.openWrong.length,
        due_on: m.due,
        unseen: { '1': m.unseen[1], '2': m.unseen[2], '3': m.unseen[3], '4': m.unseen[4] },
        need_new: levels.reduce((a, l) => a + m.need[l], 0),
        need_levels: levels,
        priority: priority(m),
        reasons: m.reasons,
        next_action: m.lastCause ? NEXT[m.weak && lastWrong?.blank ? 'blank' : m.lastCause] : m.unseen[m.level as 1] || m.unseen[Math.min(4, m.level + 1) as 1] ? `Level ${m.level} 새 문제로 확인` : '새 변형 문제가 필요해요',
        error_causes: m.causes,
      }
    })
}
