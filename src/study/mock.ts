// G-TELP 실전 모의고사 (문법 영역 형식: 26문항 · 20분 · 끝나고 일괄 채점)
import { CURRICULUM, MOCK_SIZE, QUESTION_MAP, type MockBatch } from './content'
import { getP, skillKey, type ProgressMap } from './engine'
import type { MockResult, MockState, StudyAttempt, StudyProgress } from './types'

export const MOCK_DURATION_SEC = 20 * 60

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** 배치에서 최대 26문항을 무작위 순서로 뽑아 시험 상태 생성 (보기 순서도 섞음) */
export function newMockState(b: MockBatch): MockState {
  const qids = shuffle(b.qids).slice(0, MOCK_SIZE)
  const orders: Record<string, string[]> = {}
  for (const id of qids) orders[id] = shuffle(QUESTION_MAP.get(id)!.choices)
  return {
    v: 'mock',
    batch: b.batch,
    qids,
    orders,
    answers: {},
    flagged: [],
    current: 0,
    startedAt: new Date().toISOString(),
    durationSec: MOCK_DURATION_SEC,
    submittedAt: null,
    result: null,
  }
}

export function remainingSec(s: MockState, now = Date.now()): number {
  return Math.max(0, Math.round(s.durationSec - (now - Date.parse(s.startedAt)) / 1000))
}

export function gradeMock(s: MockState, now = Date.now()): MockResult {
  const bySkill: MockResult['bySkill'] = {}
  let correct = 0
  for (const id of s.qids) {
    const q = QUESTION_MAP.get(id)
    if (!q) continue
    const ok = s.answers[id] === q.answer
    if (ok) correct += 1
    const b = (bySkill[q.skill] ??= { correct: 0, total: 0 })
    b.total += 1
    if (ok) b.correct += 1
  }
  const total = s.qids.length
  return {
    correct,
    total,
    answered: Object.keys(s.answers).length,
    score: total ? Math.round((correct / total) * 100) : 0,
    bySkill,
    usedSeconds: Math.min(s.durationSec, Math.round((now - Date.parse(s.startedAt)) / 1000)),
  }
}

/** study_attempts 에 mode='mock' 으로 남길 행 (안 푼 문제는 selected=null, 오답 처리) */
export function mockAttempts(s: MockState, sessionId: string, studyDate: string): StudyAttempt[] {
  const out: StudyAttempt[] = []
  for (const id of s.qids) {
    const q = QUESTION_MAP.get(id)
    if (!q) continue
    const sel = s.answers[id] ?? null
    out.push({
        session_id: sessionId,
        study_date: studyDate,
        subject: 'english',
        skill_key: q.skill,
        question_id: id,
        card_key: null,
        mode: 'mock' as const,
        level: q.level,
        choice_count: q.choices.length,
        selected: sel,
        correct: sel === q.answer,
        used_hint: false,
        time_ms: null,
    })
  }
  return out
}

/** 실전 성적만 갱신 (exam_attempts/exam_correct) — 기초 학습 레벨·숙련도는 건드리지 않음 */
export function mockProgressUpdates(r: MockResult, progress: ProgressMap): StudyProgress[] {
  return Object.entries(r.bySkill).map(([skill, v]) => {
    const p = getP(progress, skillKey(skill), 'skill')
    return { ...p, exam_attempts: p.exam_attempts + v.total, exam_correct: p.exam_correct + v.correct }
  })
}

/** 유형별 정답률 낮은 순 (취약 유형 분석) */
export function weakSkillsFrom(r: MockResult) {
  return Object.entries(r.bySkill)
    .map(([skill, v]) => ({ skill, ...v, rate: v.total ? v.correct / v.total : 0 }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total)
}

/** ChatGPT에 보낼 '모의고사 1회분' 요청문 */
export function buildMockPrompt(today: string): string {
  return `G-TELP Level 2 문법 영역 실전 모의고사 1회분(26문항)을 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)의 public.study_questions 테이블에 INSERT 해 줘. 내 공부 사이트가 이 배치를 '실전 모의고사'로 출제해.

[구성]
- 26문항 모두 level 4 (실제 지텔프처럼 2~3문장 지문 속 빈칸, 보기 4개)
- 실제 지텔프 문법 영역처럼 시제(진행·완료진행)·가정법·준동사 비중을 높이고, 제안·요구 동사(that절 동사원형)·조동사·접속사/접속부사·관계사도 골고루
- 모든 문제의 batch는 'mock-${today}' 로 똑같이

[컬럼 규칙 — 이 형식이 아니면 사이트가 출제하지 않음]
- skill_key: ${CURRICULUM.map((c) => c.key).join(', ')} 중 하나
- level: 4
- text: 영어 지문, 빈칸 ___ 정확히 1개
- choices: 보기 4개 JSON 배열, 중복 없음
- answer: choices 중 하나와 글자까지 똑같이
- hint: 쉬운 한국어 힌트 한 문장 (시험 중엔 숨겨짐)
- why: 정답 이유와 오답이 틀린 이유를 쉬운 한국어로 1~2문장
- ko: 지문 한국어 해석
- user_id는 넣지 마

정답이 하나뿐이고 실제 시험 난이도에 가깝게, 원어민 기준으로 검토한 뒤 넣어 줘. 넣은 뒤 유형별 문항 수만 알려 줘.`
}
