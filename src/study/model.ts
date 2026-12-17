// G-TELP 문법 학습 모델 — 사이트 풀이 기록 + 회차별 모의고사 + 기존 문법 모의고사를 한 줄의 '증거'로 합쳐
// 개념별 실전 숙련도·재학습 여부·복습일·우선순위를 계산한다. (DB 기록은 읽기만 함)
import { addDays, toKstDate } from '../lib/date'
import { levelCheck, levelWindow, rateOf, retentionChecks, transferScore, weakCheck, type Confidence, type ErrorCause, type Evidence, type LevelCheck, type Rate } from '../learn/core'
import { CONCEPT_MAP, CURRICULUM, QUESTION_MAP } from './content'
import { skillKey, type ProgressMap } from './engine'
import { isMockState, type MockState, type StudyAttempt, type StudyRecord, type StudySessionRow } from './types'
import { MODE_LABEL, qtypeLabel, type MockAttempt, type RMode, type RSection, type ResultItem, type SectionScore } from './mockRound'

/** 유형을 숨긴 '실전 혼합'은 이 시각 이후 풀이부터 (이전 실전 혼합 화면은 유형 이름을 보여 줬음) */
export const MIXED_SINCE = '2026-12-17T00:00:00+09:00'

export type SkillState = 'new' | 'weak' | 'learning' | 'site_high' | 'confirmed'
export const SKILL_STATE_LABEL: Record<SkillState, string> = {
  new: '미학습',
  weak: '재학습 필요',
  learning: '학습 중',
  site_high: '연습만 잘함 · 실전 미확인',
  confirmed: '실전에서 확인됨',
}

export const STATE_TONE: Record<SkillState, 'neutral' | 'info' | 'good' | 'warn' | 'bad'> = { new: 'neutral', weak: 'bad', learning: 'info', site_high: 'warn', confirmed: 'good' }
export const rateText = (r: Rate) => (r.rate == null ? '-' : `${Math.round(r.rate * 100)}% (${r.correct}/${r.n})`)

/* ───────────── 1. 증거 만들기 ───────────── */

export const roundQid = (roundKey: string, itemKey: string) => `round:${roundKey}:${itemKey}`
export const isRoundQid = (qid: string) => qid.startsWith('round:')

/** 회차 모의고사 문항 하나 (문법·독해) */
export interface RoundItem extends Evidence {
  section: RSection
  qtype: string | null
  roundKey: string
  roundTitle: string
  itemKey: string
  number: number
  answer: string
}

function attemptTime(a: StudyAttempt, i: number): string {
  // answered_at 이 없으면(아주 옛 기록) 날짜 + 순서로 정렬
  return a.answered_at ?? `${a.study_date}T00:00:${String(i % 60).padStart(2, '0')}+09:00`
}

/** 사이트 풀이 → 증거 (같은 문제의 첫 풀이만 'new') */
export function siteEvidence(attempts: StudyAttempt[]): Evidence[] {
  const seen = new Set<string>()
  const out: Evidence[] = []
  attempts.forEach((a, i) => {
    if (a.mode === 'card') return
    const first = !seen.has(a.question_id)
    seen.add(a.question_id)
    const at = attemptTime(a, i)
    const isMock = a.mode === 'mock'
    out.push({
      concept: a.skill_key,
      qid: a.question_id,
      at,
      date: a.study_date,
      correct: a.correct,
      answered: a.selected != null,
      hint: a.used_hint,
      confidence: (a.confidence as Confidence | null | undefined) ?? null,
      level: a.level ?? QUESTION_MAP.get(a.question_id)?.level ?? (isRoundQid(a.question_id) ? 4 : 1),
      kind: isMock ? (first ? 'mock' : 'mock_repeat') : first && !isRoundQid(a.question_id) ? 'new' : 'repeat',
      mixed: isMock || (a.mode === 'practice' && at >= MIXED_SINCE),
      timeMs: a.time_ms,
      timeLimitMs: a.time_limit_ms ?? null,
      cause: (a.error_cause as ErrorCause | null | undefined) ?? null,
      src: isMock ? 'legacy_mock' : 'site',
      ref: isMock ? a.session_id ?? undefined : undefined,
      selected: a.selected,
    })
  })
  return out
}

/** 제출한 회차 모의고사 → 문항별 증거 (같은 회차를 다시 보면 'mock_repeat') */
export function roundEvidence(mockAttempts: MockAttempt[]): RoundItem[] {
  const done = mockAttempts.filter((a) => a.status === 'submitted' && a.result?.items?.length).sort((a, b) => (a.submitted_at ?? '').localeCompare(b.submitted_at ?? ''))
  const seen = new Set<string>()
  const out: RoundItem[] = []
  for (const a of done) {
    const at = a.submitted_at ?? a.started_at
    const date = toKstDate(a.submitted_at) ?? a.study_date
    for (const it of a.result!.items as ResultItem[]) {
      const qid = roundQid(a.round_key, it.key)
      const first = !seen.has(qid)
      seen.add(qid)
      out.push({
        concept: it.section === 'grammar' ? it.qtype ?? '-' : `reading:${it.qtype ?? '-'}`,
        qid,
        at,
        date,
        correct: it.correct,
        answered: !!it.selected,
        hint: false,
        confidence: null,
        level: 4,
        kind: first ? 'mock' : 'mock_repeat',
        mixed: true,
        timeMs: null,
        timeLimitMs: null,
        cause: !it.selected && a.auto_submitted ? 'time' : null,
        src: 'round',
        ref: a.id,
        selected: it.selected,
        section: it.section,
        qtype: it.qtype,
        roundKey: a.round_key,
        roundTitle: a.round_title ?? a.round_key,
        itemKey: it.key,
        number: it.number,
        answer: it.answer,
      })
    }
  }
  return out
}

/* ───────────── 2. 오답노트 (연습 + 기존 모의고사 + 회차 모의고사) ───────────── */

export interface WrongNote {
  questionId: string // 사이트 문제 id 또는 round:회차:문항
  skill: string // 문법 유형 key (독해는 reading:유형)
  section: RSection
  wrongCount: number
  lastDate: string
  resolved: boolean
  lastSelected: string | null
  fromMock: boolean // 모의고사에서 틀린 적 있음
  where: string // 어디서 틀렸는지
  round?: { key: string; title: string; itemKey: string; number: number; answer: string; attemptId: string }
}

/** 같은 문제의 기록을 시간순으로 모아, 틀린 적이 있으면 오답노트에 올림. 마지막 풀이가 정답이면 해결 */
export function buildWrongNotes(site: Evidence[], rounds: RoundItem[]): WrongNote[] {
  const roundById = new Map<string, RoundItem>()
  for (const r of rounds) roundById.set(r.qid, r)
  const by = new Map<string, Evidence[]>()
  for (const e of [...site, ...rounds].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!isRoundQid(e.qid) && !QUESTION_MAP.has(e.qid)) continue
    if (!by.has(e.qid)) by.set(e.qid, [])
    by.get(e.qid)!.push(e)
  }
  const out: WrongNote[] = []
  for (const [qid, list] of by) {
    const wrong = list.filter((x) => !x.correct)
    if (!wrong.length) continue
    const last = list[list.length - 1]
    const r = roundById.get(qid)
    const lastWrong = wrong[wrong.length - 1]
    const lastRound = [...list].reverse().find((x) => x.src === 'round') as RoundItem | undefined
    out.push({
      questionId: qid,
      skill: r?.concept ?? last.concept,
      section: r?.section ?? 'grammar',
      wrongCount: wrong.length,
      lastDate: last.date,
      resolved: last.correct,
      lastSelected: lastWrong.selected ?? null,
      fromMock: list.some((x) => x.kind === 'mock' || x.kind === 'mock_repeat'),
      where: r ? `${r.roundTitle} ${r.section === 'grammar' ? '문법' : '독해'} ${r.number}번` : list.some((x) => x.src === 'legacy_mock') ? '문법 모의고사' : '연습 문제',
      round: r && lastRound ? { key: r.roundKey, title: r.roundTitle, itemKey: r.itemKey, number: r.number, answer: r.answer, attemptId: lastRound.ref ?? '' } : undefined,
    })
  }
  return out.sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.wrongCount - a.wrongCount || b.lastDate.localeCompare(a.lastDate))
}

/* ───────────── 3. 개념별 모델 ───────────── */

export interface SkillModel {
  skill: string
  title: string
  introduced: boolean
  level: number // 출제에 쓸 레벨 (실전 결과 반영)
  storedLevel: number
  score: number | null // 실전 숙련도 0~100 (미측정 = null)
  capped: boolean // 실전 난이도 근거가 부족해 상한이 걸림
  state: SkillState
  weak: boolean
  reasons: string[]
  transferGap: boolean
  recovering: boolean
  fresh: Rate // 처음 보는 문제 최근 10개
  practice: Rate // 유형을 알고 푼 연습 (최근 30일, 다시 푼 문제 포함)
  mock: Rate // 실전 모의고사 첫 응시 (최근 60일)
  mixed: Rate // 유형을 숨긴 혼합 새 문제 (최근 30일)
  timed: Rate // 시간 제한 실전형 새 문제 (최근 30일)
  lv5: boolean // 레벨 4 + 시간 제한 실전형 새 문제 5개 이상 80% 이상 → 실전 난이도·속도까지 확인
  recovery: Rate // 마지막 실전 오답 이후 새 실전형 문제
  retention: Rate // 며칠 뒤 다시 풀었을 때
  hintRate: number | null
  repeatWrong: number
  openWrong: number
  dueOn: string | null
  reviewStage: number
  freshLeft: Record<number, number> // 레벨별 아직 안 푼 문제 수
  needNew: boolean // 현재·다음 레벨 새 문제가 3개 미만 → ChatGPT 보충 필요
  priority: number // 0~1, 높을수록 먼저
  nextAction: string
  causes: Partial<Record<ErrorCause, number>> // 최근 30일 원인별 횟수
  lastStudied: string | null
  mockWrongAt: string // 마지막으로 실전에서 틀린 시각 ('' = 없음) — 이후의 새 문제로만 레벨을 다시 판단
}

export interface StudyModel {
  skills: Map<string, SkillModel>
  list: SkillModel[] // 커리큘럼 순서
  evidence: Map<string, Evidence[]> // 개념별 시간순 (사이트 + 모의고사)
  site: Evidence[]
  rounds: RoundItem[]
  notes: WrongNote[]
  examDate: string | null
  today: string
  answered: Set<string> // 한 번이라도 푼 문제
}

const EMPTY: Rate = { n: 0, correct: 0, rate: null, strict: null }

export function buildModel(progress: ProgressMap, attempts: StudyAttempt[], mockAttempts: MockAttempt[], today: string, examDate: string | null): StudyModel {
  const site = siteEvidence(attempts)
  const rounds = roundEvidence(mockAttempts)
  const notes = buildWrongNotes(site, rounds)
  const answered = new Set(site.map((e) => e.qid))
  const evidence = new Map<string, Evidence[]>()
  for (const e of [...site, ...rounds]) {
    if (!CONCEPT_MAP.has(e.concept)) continue
    if (!evidence.has(e.concept)) evidence.set(e.concept, [])
    evidence.get(e.concept)!.push(e)
  }
  for (const xs of evidence.values()) xs.sort((a, b) => a.at.localeCompare(b.at))

  const since30 = addDays(today, -29)
  const since14 = addDays(today, -13)
  const list: SkillModel[] = CURRICULUM.map((c) => {
    const ev = evidence.get(c.key) ?? []
    const p = progress.get(skillKey(c.key))
    const siteEv = ev.filter((e) => e.src === 'site')
    // 사이트에서 배운 적은 없어도 실전 모의고사에서 3문항 이상 80% 넘게 맞힌 유형은 처음부터 배우지 않음 (실전형 레벨에서 시작)
    const mockFirst = rateOf(ev.filter((e) => e.kind === 'mock' && e.date >= addDays(today, -59)))
    const examProven = !p && mockFirst.n >= 3 && (mockFirst.rate ?? 0) >= 0.8
    const introduced = (!!p && p.status !== 'new') || examProven
    const storedLevel = p?.level ?? (examProven ? 4 : 1)
    const practice = rateOf(siteEv.filter((e) => !e.mixed && e.date >= since30))
    const mixed = rateOf(siteEv.filter((e) => e.mixed && e.kind === 'new' && e.date >= since30))
    const timed = rateOf(siteEv.filter((e) => e.timeLimitMs && e.kind === 'new' && e.date >= since30))
    const myNotes = notes.filter((n) => n.skill === c.key && !n.resolved)
    const repeatWrong = myNotes.filter((n) => n.wrongCount >= 2).length
    const w = weakCheck(ev, today, { repeatWrong, practiceRate: practice.rate })
    const t = transferScore(ev, today)
    const fresh = rateOf(ev.filter((e) => e.kind === 'new').slice(-10))
    const retention = rateOf(retentionChecks(ev).slice(-6))
    const recent14 = siteEv.filter((e) => e.date >= since14)
    const hintRate = recent14.length ? recent14.filter((e) => e.hint).length / recent14.length : null

    // 실전 모의고사에서 절반 이상 틀리면 실전형(레벨 4)에서 한 단계 내려 다시 다짐
    const level = w.mock.n >= 3 && (w.mock.rate ?? 1) <= 0.5 && storedLevel >= 4 ? 3 : storedLevel

    // 레벨별 아직 안 푼 문제
    const freshLeft: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
    for (const q of c.questions) if (!answered.has(q.id)) freshLeft[q.level] += 1
    const needNew = freshLeft[level] + (freshLeft[level + 1] ?? 0) < 3

    // 복습일: 저장된 복습일 · 마지막 연습 이후 모의고사에서 틀렸으면 그다음 날
    // 오답노트에서 모의고사 문제를 다시 푼 것은 '새 문제로 복습'이 아니므로 제외
    const lastSite = siteEv.filter((e) => !isRoundQid(e.qid)).at(-1)?.at ?? ''
    const mockWrongAfter = ev.filter((e) => e.src !== 'site' && e.kind === 'mock' && !e.correct && e.at > lastSite).at(-1)
    let dueOn = introduced ? p?.next_review_on ?? null : null
    if (mockWrongAfter) {
      const d = addDays(mockWrongAfter.date, 1)
      if (!dueOn || d < dueOn) dueOn = d
    }
    const dueNow = !!dueOn && dueOn <= today

    const causes: Partial<Record<ErrorCause, number>> = {}
    for (const e of ev) if (e.cause && e.date >= since30) causes[e.cause] = (causes[e.cause] ?? 0) + 1

    const mockWrongAt = ev.filter((e) => e.src !== 'site' && (e.kind === 'mock' || e.kind === 'mock_repeat') && !e.correct).at(-1)?.at ?? ''
    const hasEvidence = ev.length > 0
    const confirmed =
      !w.weak &&
      (t.score ?? 0) >= 80 &&
      repeatWrong === 0 &&
      ((w.mock.n >= 3 && (w.mock.rate ?? 0) >= 0.8) || (mixed.n >= 6 && (mixed.strict ?? 0) >= 0.85))
    let state: SkillState
    if (!introduced && !hasEvidence) state = 'new'
    else if (w.weak) state = 'weak'
    else if (confirmed) state = 'confirmed'
    else if ((practice.rate ?? 0) >= 0.85 && (t.capped || w.mock.n < 3)) state = 'site_high'
    else state = introduced ? 'learning' : 'new'

    const reasons = [...w.reasons]
    if (introduced && t.score == null) reasons.push('처음 보는 문제 근거 부족 (미측정)')
    else if (t.capped) reasons.push('실전 난이도 문제 근거 부족')
    if (state === 'site_high' && w.mock.n < 3) reasons.push('실전 모의고사 기록 부족')
    if (hintRate != null && hintRate >= 0.3) reasons.push(`힌트 사용 ${Math.round(hintRate * 100)}%`)
    if (needNew && introduced) reasons.push('새 문제 부족')

    const gap = 1 - (t.score ?? 50) / 100
    const mockWeak = w.mock.n >= 3 && (w.mock.rate ?? 1) < 0.7
    const priority = !introduced
      ? 0.6 + (mockWeak ? 0.25 : 0)
      : Math.min(1, 0.4 * gap + 0.2 * Number(w.weak) + 0.12 * Number(w.transferGap) + 0.1 * Math.min(1, repeatWrong / 3) + 0.08 * Number(dueNow) + 0.05 * (hintRate ?? 0) + 0.05 * Number(retention.n >= 3 && (retention.strict ?? 1) < 0.6))

    const nextAction = !introduced
      ? mockWeak || (w.mock.n && (w.mock.rate ?? 1) < 0.7)
        ? '개념 학습부터 (실전에서 틀림)'
        : '개념 학습부터 시작'
      : examProven && !p
        ? '실전에서 확인됨 — 섞어 풀기로 유지'
        : w.transferGap
        ? '유형을 숨긴 혼합 실전 문제로 구별 연습'
        : w.weak && w.mock.n >= 3 && !w.recovering
          ? '개념 다시 보기 → 실전형 새 문제'
          : w.weak
            ? '쉬운 설명 → 한 단계 낮춰 새 문제'
            : dueNow
              ? '간격 복습'
              : state === 'confirmed'
                ? '간격 복습으로 유지'
                : needNew
                  ? '새 문제 필요 (ChatGPT 보충 대기)'
                  : `레벨 ${level} 새 문제로 실력 확인`

    return {
      skill: c.key,
      title: c.title,
      introduced,
      level,
      storedLevel,
      score: t.score,
      capped: t.capped,
      state,
      weak: w.weak,
      reasons,
      transferGap: w.transferGap,
      recovering: w.recovering,
      fresh,
      practice,
      mock: w.mock,
      mixed,
      timed,
      lv5: level >= 4 && timed.n >= 5 && (timed.strict ?? 0) >= 0.8 && !w.weak,
      recovery: w.recovery,
      retention,
      hintRate,
      repeatWrong,
      openWrong: myNotes.length,
      dueOn,
      reviewStage: p?.review_stage ?? 0,
      freshLeft,
      needNew,
      priority: Math.round(priority * 1000) / 1000,
      nextAction,
      causes,
      lastStudied: siteEv.at(-1)?.date ?? null,
      mockWrongAt,
    }
  })
  return { skills: new Map(list.map((s) => [s.skill, s])), list, evidence, site, rounds, notes, examDate, today, answered }
}

export const emptySkill = (skill: string): SkillModel => ({
  skill,
  title: CONCEPT_MAP.get(skill)?.title ?? skill,
  introduced: false,
  level: 1,
  storedLevel: 1,
  score: null,
  capped: false,
  state: 'new',
  weak: false,
  reasons: [],
  transferGap: false,
  recovering: false,
  fresh: EMPTY,
  practice: EMPTY,
  mock: EMPTY,
  mixed: EMPTY,
  timed: EMPTY,
  lv5: false,
  recovery: EMPTY,
  retention: EMPTY,
  hintRate: null,
  repeatWrong: 0,
  openWrong: 0,
  dueOn: null,
  reviewStage: 0,
  freshLeft: { 1: 0, 2: 0, 3: 0, 4: 0 },
  needNew: false,
  priority: 0,
  nextAction: '',
  causes: {},
  lastStudied: null,
  mockWrongAt: '',
})

/** 문법 전체 실전 숙련도 (측정된 개념만 평균, 측정 개념이 절반 미만이면 미측정) */
export function overallScore(m: StudyModel): { score: number | null; measured: number; total: number } {
  const xs = m.list.filter((s) => s.score != null)
  return { score: xs.length * 2 >= m.list.length ? Math.round(xs.reduce((a, s) => a + s.score!, 0) / xs.length) : null, measured: xs.length, total: m.list.length }
}

/**
 * 방금 푼 문제를 더해 다시 계산: 레벨 판정(처음 보는 문제 최근 10개) · 재학습 여부 · 실전 숙련도.
 * 실전에서 틀린 뒤에는 그 이후에 푼 새 문제로만 레벨을 판단 (예전 연습 기록으로 바로 다시 오르지 않게)
 */
export function afterAnswer(m: StudyModel, skill: string, e: Evidence, storedLevel: number): { check: LevelCheck; weak: boolean; score: number | null; level: number } {
  const ev = [...(m.evidence.get(skill) ?? []), e]
  const sm = m.skills.get(skill)
  const level = Math.min(storedLevel, sm?.level ?? storedLevel)
  const since = sm?.mockWrongAt ?? ''
  const win = since ? ev.filter((x) => x.at > since) : ev
  const c = CONCEPT_MAP.get(skill)
  const left = (l: number) => (c?.questions ?? []).filter((q) => q.level === l && !m.answered.has(q.id) && q.id !== e.qid).length
  const check = levelCheck(levelWindow(win, level), { level, freshLeft: left(level), nextWin: levelWindow(win, level + 1, 5) })
  const w = weakCheck(ev, m.today, { repeatWrong: sm?.repeatWrong ?? 0, practiceRate: sm?.practice.rate ?? null })
  return { check, weak: w.weak, score: transferScore(ev, m.today).score, level }
}

/* ───────────── 4. 모의고사 기록 통합 (기존 문법 모의고사 + 회차 모의고사 + 교재·기출 입력) ───────────── */

export type MockSource = 'round' | 'legacy' | 'external'
export interface MockHistoryRow {
  id: string
  source: MockSource
  date: string
  at: string
  title: string
  mode: RMode | 'external'
  modeLabel: string
  grammar: SectionScore | null
  reading: SectionScore | null
  listening: SectionScore | null
  total: number | null // 전 영역을 다 본 경우만 평균
  seconds: number | null
  href: string | null
  retake: boolean
}

const sec = (c: number | null | undefined, t: number | null | undefined): SectionScore | null => (t ? { correct: c ?? 0, total: t, score: Math.round(((c ?? 0) / t) * 100) } : null)

export function mockHistory(mockAttempts: MockAttempt[], sessions: StudySessionRow[], records: StudyRecord[]): MockHistoryRow[] {
  const rows: MockHistoryRow[] = []
  const seenRound = new Set<string>()
  for (const a of [...mockAttempts].filter((x) => x.status === 'submitted').sort((x, y) => (x.submitted_at ?? '').localeCompare(y.submitted_at ?? ''))) {
    const g = a.result?.grammar ?? sec(a.grammar_correct, a.grammar_total)
    const r = a.result?.reading ?? sec(a.reading_correct, a.reading_total)
    const retake = [g ? 'grammar' : '', r ? 'reading' : ''].filter(Boolean).some((s) => seenRound.has(`${a.round_key}:${s}`))
    if (g) seenRound.add(`${a.round_key}:grammar`)
    if (r) seenRound.add(`${a.round_key}:reading`)
    rows.push({
      id: a.id,
      source: 'round',
      date: toKstDate(a.submitted_at) ?? a.study_date,
      at: a.submitted_at ?? a.started_at,
      title: a.round_title ?? a.round_key,
      mode: a.mode,
      modeLabel: MODE_LABEL[a.mode],
      grammar: g,
      reading: r,
      listening: null,
      total: a.mode === 'full' && g && r ? Math.round((g.score + r.score) / 2) : null,
      seconds: a.used_seconds,
      href: `/study/exam/${a.id}`,
      retake,
    })
  }
  const seenBatch = new Set<string>()
  for (const s of [...sessions].filter((x) => isMockState(x.state) && (x.state as MockState).submittedAt).sort((x, y) => ((x.state as MockState).submittedAt ?? '').localeCompare((y.state as MockState).submittedAt ?? ''))) {
    const st = s.state as MockState
    if (!st.result) continue
    rows.push({
      id: s.id,
      source: 'legacy',
      date: toKstDate(st.submittedAt) ?? s.study_date,
      at: st.submittedAt!,
      title: `문법 모의고사 ${st.batch.replace(/^mock-/, '')}`,
      mode: 'grammar',
      modeLabel: '문법',
      grammar: { correct: st.result.correct, total: st.result.total, score: st.result.score },
      reading: null,
      listening: null,
      total: null,
      seconds: st.result.usedSeconds,
      href: `/study/mock/${s.id}`,
      retake: seenBatch.has(st.batch),
    })
    seenBatch.add(st.batch)
  }
  // 교재·기출 결과 입력 (회차 모의고사가 자동으로 남긴 기록은 위에서 이미 표시)
  const groups = new Map<string, StudyRecord[]>()
  for (const r of records) {
    if (!r.category.startsWith('mock_') || !r.attempts || r.correct == null) continue
    if ((r.notes ?? '').startsWith('mock_attempt:')) continue
    const k = `${r.recorded_on}|${r.label ?? ''}`
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  for (const [k, rs] of groups) {
    const pick = (c: string) => {
      const r = rs.find((x) => x.category === c)
      return r ? sec(r.correct, r.attempts) : null
    }
    const g = pick('mock_grammar')
    const l = pick('mock_listening')
    const d = pick('mock_reading')
    const [date, label] = k.split('|')
    rows.push({
      id: `ext-${k}`,
      source: 'external',
      date,
      at: `${date}T23:59:00+09:00`,
      title: label || '교재·기출 모의고사',
      mode: 'external',
      modeLabel: [g && '문법', l && '청취', d && '독해'].filter(Boolean).join('·'),
      grammar: g,
      reading: d,
      listening: l,
      total: g && l && d ? Math.round((g.score + l.score + d.score) / 3) : null,
      seconds: null,
      href: null,
      retake: false,
    })
  }
  return rows.sort((a, b) => a.at.localeCompare(b.at))
}

/** 회차 모의고사 문항을 유형별로 (문법 유형 · 독해 유형) */
export function roundTypeRates(rounds: RoundItem[], section: RSection, today: string, days = 60): { qtype: string; label: string; rate: Rate }[] {
  const since = addDays(today, -(days - 1))
  const by = new Map<string, Evidence[]>()
  for (const r of rounds) {
    if (r.section !== section || r.kind !== 'mock' || r.date < since) continue
    const k = r.qtype ?? '-'
    if (!by.has(k)) by.set(k, [])
    by.get(k)!.push(r)
  }
  return [...by].map(([qtype, xs]) => ({ qtype, label: qtypeLabel(section, qtype), rate: rateOf(xs) })).sort((a, b) => (a.rate.rate ?? 0) - (b.rate.rate ?? 0) || b.rate.n - a.rate.n)
}

/* ───────────── 5. 날짜별 공부 시간 (세션 + 회차 모의고사 + 직접 입력) ───────────── */

/** 회차 모의고사 풀이 시간(제출한 것) — 세션이 아니라서 따로 더해야 함 */
export function roundSecondsByDate(mockAttempts: MockAttempt[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const a of mockAttempts) {
    if (a.status !== 'submitted' || !a.used_seconds) continue
    const d = a.study_date
    m.set(d, (m.get(d) ?? 0) + a.used_seconds)
  }
  return m
}

/* ───────────── 6. ChatGPT와 공유할 개념별 상태 (study_coach_state, 13_study_coach.sql) ───────────── */

export interface CoachRow {
  subject: string
  concept_key: string
  concept_title: string
  state: SkillState
  level: number | null
  target_level: number | null
  score: number | null
  fresh_n: number
  fresh_rate: number | null
  mock_n: number
  mock_rate: number | null
  mixed_n: number
  mixed_rate: number | null
  practice_rate: number | null
  retention_rate: number | null
  repeat_wrong: number
  open_wrong: number
  due_on: string | null
  unseen: Record<string, number>
  need_new: number
  need_levels: number[]
  priority: number
  reasons: string[]
  next_action: string | null
  error_causes: Record<string, number>
}

const r3 = (x: number | null) => (x == null ? null : Math.round(x * 1000) / 1000)
export const COACH_POOL_TARGET = 10 // 현재·다음 레벨에 아직 안 푼 문제를 이만큼 확보해 두면 '새 문제'로 실력을 잴 수 있음

/** 사이트가 계산한 상태를 ChatGPT가 읽을 수 있게 행으로 (문법 유형 + 독해 문항 유형) */
export function coachRows(m: StudyModel): CoachRow[] {
  const rows: CoachRow[] = m.list.map((s) => {
    const examGap = s.transferGap || (s.weak && s.mock.n >= 3)
    const levels = examGap ? [3, 4] : [s.level, Math.min(4, s.level + 1)].filter((l, i, a) => a.indexOf(l) === i)
    const unseenSum = levels.reduce((a, l) => a + (s.freshLeft[l] ?? 0), 0)
    const need = s.introduced || s.mock.n ? Math.max(0, COACH_POOL_TARGET - unseenSum) : 0
    return {
      subject: 'gtelp_grammar',
      concept_key: s.skill,
      concept_title: s.title,
      state: s.state,
      level: s.level,
      target_level: examGap ? 4 : s.level,
      score: s.score,
      fresh_n: s.fresh.n,
      fresh_rate: r3(s.fresh.rate),
      mock_n: s.mock.n,
      mock_rate: r3(s.mock.rate),
      mixed_n: s.mixed.n,
      mixed_rate: r3(s.mixed.rate),
      practice_rate: r3(s.practice.rate),
      retention_rate: r3(s.retention.strict),
      repeat_wrong: s.repeatWrong,
      open_wrong: s.openWrong,
      due_on: s.dueOn,
      unseen: Object.fromEntries(Object.entries(s.freshLeft).map(([k, v]) => [k, v])),
      need_new: need,
      need_levels: need ? levels.filter((l) => (s.freshLeft[l] ?? 0) < COACH_POOL_TARGET / 2) : [],
      priority: Math.min(9.999, s.priority),
      reasons: s.reasons,
      next_action: s.nextAction || null,
      error_causes: s.causes as Record<string, number>,
    }
  })
  for (const t of roundTypeRates(m.rounds, 'reading', m.today)) {
    const r = t.rate
    const weak = r.n >= 3 && (r.rate ?? 1) < 0.7
    rows.push({
      subject: 'gtelp_reading',
      concept_key: t.qtype,
      concept_title: t.label,
      state: weak ? 'weak' : r.n >= 3 && (r.rate ?? 0) >= 0.8 ? 'confirmed' : 'learning',
      level: null,
      target_level: null,
      score: null,
      fresh_n: 0,
      fresh_rate: null,
      mock_n: r.n,
      mock_rate: r3(r.rate),
      mixed_n: 0,
      mixed_rate: null,
      practice_rate: null,
      retention_rate: null,
      repeat_wrong: 0,
      open_wrong: m.notes.filter((n) => n.skill === `reading:${t.qtype}` && !n.resolved).length,
      due_on: null,
      unseen: {},
      need_new: 0,
      need_levels: [],
      priority: weak ? 0.6 : 0.2,
      reasons: weak ? [`실전 독해 ${t.label} 정답률 ${Math.round((r.rate ?? 0) * 100)}% (${r.correct}/${r.n})`] : [],
      next_action: weak ? `${t.label} 유형 문항 비중을 높인 독해 회차 필요` : null,
      error_causes: {},
    })
  }
  return rows
}
