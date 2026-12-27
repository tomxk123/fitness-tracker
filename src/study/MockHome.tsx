import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, BookOpen, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, Copy, Database, Play, Timer } from 'lucide-react'
import { useStudy, studyApi } from './useStudy'
import { Badge, Card, Empty, ErrorText, Hint, PageTitle, cx } from '../components/ui'
import { MODE_LABEL, buildRoundPrompt, canStart, mmss as mmss2, modeMinutes, remainingOf, type RMode, type RoundInfo } from './mockRound'
import { mockApi } from './mockApi'
import MOCK_SQL from '../../supabase/10_mock_exam.sql?raw'
import { LineSeries } from '../components/charts'
import { fmtMD, todayKST, toKstDate } from '../lib/date'
import { MOCK_SIZE, type MockBatch } from './content'
import { buildMockPrompt, newMockState, remainingSec } from './mock'
import { isMockState, type MockState, type StudySessionRow } from './types'
import { mockHistory, roundTypeRates } from './model'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function useMockSessions() {
  const { sessions } = useStudy()
  return useMemo(() => sessions.filter((s) => isMockState(s.state)) as (StudySessionRow & { state: MockState })[], [sessions])
}

export default function MockHome() {
  const st = useStudy()
  const [legacyOpen, setLegacyOpen] = useState(false)
  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  const legacyCount = (st.extra?.mockBatches ?? []).length
  return (
    <div className="space-y-4">
      <PageTitle
        title="G-TELP 실전 모의고사"
        sub="회차별 · 문법 26문항 + 독해 4지문 28문항 · 시간 제한 · 제출 후 일괄 채점"
        action={<Link to="/study/english" className="btn-ghost"><ArrowLeft size={16} />영어 학습</Link>}
      />
      <RoundsSection />
      <MockHistoryCard />
      <TypeRatesCard />
      <section className="card">
        <button className="flex w-full items-center justify-between gap-2 p-4 text-left" onClick={() => setLegacyOpen((v) => !v)}>
          <div>
            <div className="font-semibold">문법 문제 세트 (이전 방식)</div>
            <div className="text-xs text-zinc-500">study_questions 배치로 만든 문법 26문항 세트 {legacyCount}개 · 응시 기록은 위 '응시 기록'에 함께 표시</div>
          </div>
          {legacyOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>
        {legacyOpen && (
          <div className="border-t border-zinc-100 p-4 dark:border-zinc-800">
            <LegacyGrammarMocks />
          </div>
        )}
      </section>
    </div>
  )
}

// ───────────────────────── 회차별 실전 모의고사 (mock_* 테이블) ─────────────────────────
function SetupCard() {
  const [copied, setCopied] = useState(false)
  const [show, setShow] = useState(false)
  return (
    <Card title={<span className="flex items-center gap-1.5"><Database size={16} />실전 모의고사 테이블 설정 필요</span>}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        회차·지문·문항·응시 기록을 저장할 테이블 4개가 아직 없어요. Supabase → SQL Editor에서 <code>supabase/10_mock_exam.sql</code>을 한 번 실행하거나, Supabase에 연결된 ChatGPT에 아래 SQL 실행을 요청하세요. 기존 테이블·기록은 바뀌지 않아요.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          className="btn-primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(MOCK_SQL)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            } catch {
              setShow(true)
            }
          }}
        >
          {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? 'SQL 복사됨' : 'SQL 복사'}
        </button>
        <button className="text-xs text-zinc-500 underline" onClick={() => setShow((v) => !v)}>{show ? 'SQL 닫기' : 'SQL 보기'}</button>
      </div>
      {show && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{MOCK_SQL}</pre>}
      <p className="mt-2 text-[11px] text-zinc-500">실행 후 이 화면을 새로고침하면 회차 목록이 나타나요.</p>
    </Card>
  )
}

function RoundsSection() {
  const st = useStudy()
  const nav = useNavigate()
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  if (!st.mockReady) return <SetupCard />
  const infos = st.rounds
  const open = st.mockAttempts.filter((a) => a.status === 'in_progress')
  const prompt = buildRoundPrompt(st.mockRounds)

  async function start(info: RoundInfo, mode: RMode) {
    setBusy(`${info.round.round_key}:${mode}`)
    setErr(null)
    try {
      const a = await mockApi.createAttempt(info.round, mode)
      st.setLocalMockAttempt(a)
      nav(`/study/exam/${a.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
      setBusy(null)
    }
  }

  return (
    <>
      <Hint>ChatGPT가 등록한 회차를 실제 시험처럼 풀어요. 시간이 지나면 자동 제출되고, 제출 후 한꺼번에 채점해 오답 해설을 보여 줘요. 실제 기출이 아니므로 점수는 실력 변화를 보는 지표예요. 문법·독해 점수는 학습 계획의 실력 측정에도 반영돼요.</Hint>

      {open.map((a) => {
        const left = remainingOf(a)
        const n = Object.keys(a.answers ?? {}).length
        return (
          <Card key={a.id}>
            <div className="flex flex-wrap items-center gap-3">
              <Timer className="text-blue-600" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold">진행 중 · {a.round_title ?? a.round_key} · {MODE_LABEL[a.mode]}</div>
                <div className="text-xs text-zinc-500">{n}문항 답함 · {left > 0 ? `남은 시간 ${mmss2(left)}` : '시간 종료 — 들어가면 자동 채점돼요'}</div>
              </div>
              <Link to={`/study/exam/${a.id}`} className="btn-primary"><Play size={15} />{left > 0 ? '이어서 풀기' : '채점 보기'}</Link>
            </div>
          </Card>
        )
      })}

      <Card title="회차 선택" sub="전체(문법+독해) 또는 영역별로 응시할 수 있어요">
        {infos.length === 0 ? (
          <Empty>아직 등록된 회차가 없어요. 아래 요청문을 ChatGPT에 보내면 1회분(문법 26 + 독해 4지문 28)이 등록돼요.</Empty>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {infos.map((info) => {
              const r = info.round
              const last = info.attempts.at(-1)
              const blocked = !!info.open || open.length > 0
              return (
                <li key={r.round_key} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClipboardList size={18} className="text-zinc-400" />
                    <span className="font-semibold">{r.title}</span>
                    <span className="text-xs text-zinc-400">{r.round_key}</span>
                    {info.attempts.length > 0 ? (
                      <Badge tone="good">응시 {info.attempts.length}회{last?.total_score != null ? ` · 최근 ${last.total_score}점` : ''}</Badge>
                    ) : (
                      <Badge tone="info">미응시</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <span className={cx('rounded-md px-2 py-0.5', info.grammarOk ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300')}>문법 {info.grammarN}/26</span>
                    <span className={cx('rounded-md px-2 py-0.5', info.readingOk ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300')}>
                      <BookOpen size={11} className="mr-0.5 inline" />독해 지문 {info.passagesN}/4 · 문항 {info.readingN}/28
                    </span>
                  </div>
                  {info.missing.length > 0 && (
                    <p className="flex items-start gap-1 text-xs text-amber-700 dark:text-amber-400"><AlertTriangle size={13} className="mt-0.5 shrink-0" />등록 중이거나 빠진 문항이 있어요: {info.missing.join(' · ')}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {(['full', 'grammar', 'reading'] as const).map((m) => (
                      <button
                        key={m}
                        className={m === 'full' ? 'btn-primary' : 'btn-outline'}
                        disabled={!!busy || blocked || !canStart(info, m)}
                        title={blocked ? '진행 중인 응시를 먼저 끝내 주세요' : !canStart(info, m) ? '문항이 아직 다 등록되지 않았어요' : undefined}
                        onClick={() => start(info, m)}
                      >
                        <Play size={14} /> {MODE_LABEL[m]} · {modeMinutes(r, m)}분
                      </button>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <ErrorText>{err}</ErrorText>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <button
            className="btn-outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              } catch {
                setShowPrompt(true)
              }
            }}
          >
            {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? '복사됨 — ChatGPT에 붙여넣기' : '새 회차 등록 요청문 복사 (ChatGPT)'}
          </button>
          <button className="text-xs text-zinc-500 underline" onClick={() => setShowPrompt((v) => !v)}>{showPrompt ? '요청문 닫기' : '요청문 보기'}</button>
        </div>
        {showPrompt && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>}
      </Card>

    </>
  )
}

// ───────────────────────── 이전 방식: 문법 26문항 세트 (study_questions 배치) ─────────────────────────
function LegacyGrammarMocks() {
  const st = useStudy()
  const nav = useNavigate()
  const mocks = useMockSessions()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  const today = todayKST()
  const batches = st.extra?.mockBatches ?? []
  const done = mocks.filter((m) => m.state.submittedAt).sort((a, b) => a.state.submittedAt!.localeCompare(b.state.submittedAt!))
  const open = mocks.find((m) => !m.state.submittedAt)
  const prompt = buildMockPrompt(today)

  async function start(b: MockBatch) {
    setBusy(true)
    setErr(null)
    try {
      const state = newMockState(b)
      const row = await studyApi.createSession({
        study_date: today,
        mode: 'retry', // 기존 DB 제약 안의 값으로 저장, 모의고사 여부는 state.v = 'mock'
        planned_minutes: 20,
        active_seconds: 0,
        status: 'active',
        state,
        answered: 0,
        correct: 0,
      })
      st.setLocalSession(row)
      nav(`/study/mock/${row.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Hint>문법 영역만 있는 이전 방식 세트예요 (26문항 · 20분). ChatGPT가 만든 실전형 문제로 구성돼요. 실제 기출이 아니므로 점수는 실제 시험 예상 점수가 아니라 실력 변화를 보는 지표예요. 성적은 기초 학습과 따로 관리돼요.</Hint>

      {open && (
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <Timer className="text-blue-600" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">진행 중인 모의고사 · {open.state.batch}</div>
              <div className="text-xs text-zinc-500">
                {Object.keys(open.state.answers).length}/{open.state.qids.length} 답함 · {remainingSec(open.state) > 0 ? `남은 시간 ${mmss(remainingSec(open.state))}` : '시간 종료 — 들어가면 자동 채점돼요'}
              </div>
            </div>
            <Link to={`/study/mock/${open.id}`} className="btn-primary"><Play size={15} />이어서 풀기</Link>
          </div>
        </Card>
      )}

      <Card title="모의고사 선택" sub="배치(회차)별로 응시할 수 있어요 · 레벨 4 문제가 20개 이상인 배치가 모의고사로 표시돼요">
        {batches.length === 0 ? (
          <Empty>아직 모의고사 문제가 없어요. 아래 요청문을 ChatGPT에 보내면 1회분(26문항)이 만들어져요.</Empty>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {batches.map((b) => {
              const tries = done.filter((m) => m.state.batch === b.batch)
              const best = tries.reduce((x, m) => Math.max(x, m.state.result?.score ?? 0), 0)
              return (
                <li key={b.batch} className="flex flex-wrap items-center gap-3 py-3">
                  <ClipboardList size={18} className="text-zinc-400" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{b.batch}</div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                      <span>{Math.min(b.qids.length, MOCK_SIZE)}문항{b.qids.length < MOCK_SIZE && ` (26문항 중 ${b.qids.length}개만 있음)`}</span>
                      <span>· 등록 {fmtMD(toKstDate(b.createdAt)!)}</span>
                      {tries.length > 0 ? <Badge tone="good">응시 {tries.length}회 · 최고 {best}점</Badge> : <Badge tone="info">미응시</Badge>}
                    </div>
                  </div>
                  <button className="btn-primary" disabled={busy || !!open} onClick={() => start(b)} title={open ? '진행 중인 모의고사를 먼저 끝내 주세요' : undefined}>
                    <Play size={15} /> {tries.length ? '다시 응시' : '시작'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <ErrorText>{err}</ErrorText>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <button
            className="btn-outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              } catch {
                setShowPrompt(true)
              }
            }}
          >
            {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied ? '복사됨 — ChatGPT에 붙여넣기' : '새 모의고사 요청문 복사'}
          </button>
          <button className="text-xs text-zinc-500 underline" onClick={() => setShowPrompt((v) => !v)}>{showPrompt ? '요청문 닫기' : '요청문 보기'}</button>
        </div>
        {showPrompt && <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>}
        <p className="mt-2 text-[11px] text-zinc-500">응시 전인 모의고사 문제는 오늘의 공부·유형 학습에 섞이지 않아요. 한 번 응시하면 복습용으로 일반 학습에도 쓰여요.</p>
      </Card>

    </div>
  )
}

// ───────────────────────── 응시 기록 (회차 모의고사 + 이전 방식 + 교재·기출 입력) ─────────────────────────
function MockHistoryCard() {
  const st = useStudy()
  const nav = useNavigate()
  const rows = useMemo(() => mockHistory(st.mockAttempts, st.sessions, st.records), [st.mockAttempts, st.sessions, st.records])
  const dayN = new Map<string, number>()
  const data = rows.map((r) => {
    const n = (dayN.get(r.date) ?? 0) + 1
    dayN.set(r.date, n)
    return { x: `${fmtMD(r.date)}${n > 1 ? `(${n})` : ''}`, grammar: r.grammar?.score ?? null, reading: r.reading?.score ?? null, listening: r.listening?.score ?? null }
  })
  const hasL = rows.some((r) => r.listening)
  const cell = (x: { correct: number; total: number; score: number } | null) => (x ? `${x.correct}/${x.total}` : '–')
  const SRC: Record<string, string> = { round: '회차', legacy: '이전 방식', external: '교재·기출' }
  return (
    <Card title="응시 기록 (전체)" sub="회차 모의고사 · 이전 방식 문법 세트 · 교재·기출 입력을 한곳에 · 영역 점수 = 정답 수 ÷ 문항 수 × 100">
      {rows.length === 0 ? (
        <p className="text-sm text-zinc-500">아직 응시 기록이 없어요.</p>
      ) : (
        <>
          {data.length >= 2 && (
            <LineSeries
              data={data}
              x="x"
              height={200}
              yDomain={[0, 100]}
              series={[
                { key: 'grammar', label: '문법', color: 'var(--c-strength)' },
                { key: 'reading', label: '독해', color: 'var(--c-run)' },
                ...(hasL ? [{ key: 'listening', label: '청취', color: 'var(--c-4)' }] : []),
              ]}
              valueFormat={(v) => `${v}점`}
            />
          )}
          <p className="mt-1 text-[11px] text-zinc-500">영역마다 따로 선을 그려요 (문법만 본 날과 전체를 본 날의 점수를 섞지 않음). 같은 날 여러 번 보면 (2), (3)…</p>
          <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
            {[...rows].reverse().map((r) => (
              <li key={r.id}>
                <button className={cx('w-full py-2.5 text-left', r.href ? 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40' : 'cursor-default')} onClick={() => r.href && nav(r.href)}>
                  <div className="flex items-baseline gap-2">
                    <span className="w-11 shrink-0 text-xs tabular-nums text-zinc-500">{fmtMD(r.date)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{r.title}</span>
                    <span className="shrink-0 text-[11px] text-zinc-500">
                      {SRC[r.source]} · {r.modeLabel}
                      {r.retake ? ' · 재응시' : ''}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1.5 pl-[52px] text-xs tabular-nums">
                    {(
                      [
                        ['문법', r.grammar],
                        ['독해', r.reading],
                        ['청취', r.listening],
                      ] as const
                    )
                      .filter(([, x]) => x)
                      .map(([label, x]) => (
                        <span key={label} className="rounded-md bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">
                          {label} <b>{x!.score}</b> <span className="text-zinc-500">({cell(x)})</span>
                        </span>
                      ))}
                    {r.total != null && <span className="rounded-md bg-blue-50 px-2 py-0.5 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200">전체 평균 <b>{r.total}</b></span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-zinc-500">재응시는 같은 문제를 다시 푼 것이라 실전 숙련도에는 반영하지 않고 기록만 남겨요. 전체 평균은 전 영역을 함께 본 경우에만 표시해요.</p>
        </>
      )}
    </Card>
  )
}

/** 유형별 실전 정답률 — 문법은 개념별(회차 + 이전 방식 첫 응시), 독해는 문항 유형별 (최근 60일) */
function TypeRatesCard() {
  const st = useStudy()
  const today = todayKST()
  const grammar = st.model.list.filter((s) => s.mock.n > 0).sort((a, b) => (a.mock.rate ?? 0) - (b.mock.rate ?? 0))
  const reading = useMemo(() => roundTypeRates(st.model.rounds, 'reading', today), [st.model.rounds, today])
  if (!grammar.length && !reading.length) return null
  const bar = (label: string, r: { n: number; correct: number; rate: number | null }, extra?: string) => (
    <li key={label} className="text-sm">
      <div className="flex items-center gap-2">
        <span className="flex-1">{label}</span>
        <span className="text-xs tabular-nums text-zinc-500">
          {r.correct}/{r.n}
        </span>
        <span className={cx('w-11 text-right font-semibold tabular-nums', (r.rate ?? 0) < 0.7 && 'text-red-600 dark:text-red-400')}>{Math.round((r.rate ?? 0) * 100)}%</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="h-full rounded-full" style={{ width: `${Math.round((r.rate ?? 0) * 100)}%`, background: (r.rate ?? 0) < 0.7 ? 'var(--c-4)' : 'var(--c-run)' }} />
      </div>
      {extra && <div className="mt-0.5 text-[11px] text-zinc-500">{extra}</div>}
    </li>
  )
  return (
    <Card title="유형별 실전 정답률" sub="최근 60일 첫 응시 기준 · 70% 미만은 연습 숙련도와 상관없이 재학습 대상">
      <div className="grid gap-4 sm:grid-cols-2">
        {grammar.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold text-zinc-500">문법</div>
            <ul className="space-y-2.5">{grammar.map((s) => bar(s.title, s.mock, s.practice.rate != null ? `연습(유형 공개) ${Math.round(s.practice.rate * 100)}% · 실전 숙련도 ${s.score ?? '미측정'}` : undefined))}</ul>
          </div>
        )}
        {reading.length > 0 && (
          <div>
            <div className="mb-2 text-xs font-semibold text-zinc-500">독해</div>
            <ul className="space-y-2.5">{reading.map((t) => bar(t.label, t.rate))}</ul>
          </div>
        )}
      </div>
    </Card>
  )
}
