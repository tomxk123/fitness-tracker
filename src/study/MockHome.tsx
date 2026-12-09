import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ClipboardList, Copy, Play, Timer } from 'lucide-react'
import { useStudy, studyApi } from './useStudy'
import { Badge, Card, Empty, ErrorText, Hint, PageTitle } from '../components/ui'
import { LineSeries } from '../components/charts'
import { fmtMD, todayKST, toKstDate } from '../lib/date'
import { MOCK_SIZE, type MockBatch } from './content'
import { buildMockPrompt, newMockState, remainingSec } from './mock'
import { isMockState, type MockState, type StudySessionRow } from './types'

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function useMockSessions() {
  const { sessions } = useStudy()
  return useMemo(() => sessions.filter((s) => isMockState(s.state)) as (StudySessionRow & { state: MockState })[], [sessions])
}

export default function MockHome() {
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

  if (st.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>

  return (
    <div className="space-y-4">
      <PageTitle
        title="G-TELP 실전 모의고사"
        sub="문법 영역 형식 · 26문항 · 20분 · 끝나고 한꺼번에 채점"
        action={<Link to="/study" className="btn-ghost"><ArrowLeft size={16} />공부 탭</Link>}
      />
      <Hint>ChatGPT가 만든 실전형 문제로 구성돼요. 실제 기출이 아니므로 점수는 실제 시험 예상 점수가 아니라 실력 변화를 보는 지표예요. 성적은 기초 학습과 따로 관리돼요.</Hint>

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

      <Card title="응시 기록" sub="문법 환산 점수 = 정답 수 ÷ 문항 수 × 100">
        {done.length === 0 ? (
          <p className="text-sm text-zinc-500">아직 응시 기록이 없어요.</p>
        ) : (
          <>
            {done.length >= 2 && (
              <LineSeries
                data={done.map((m, i) => ({ n: `${i + 1}회`, score: m.state.result!.score }))}
                x="n"
                height={180}
                yDomain={[0, 100]}
                series={[{ key: 'score', label: '환산 점수', color: 'var(--c-4)' }]}
                valueFormat={(v) => `${v}점`}
              />
            )}
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {[...done].reverse().map((m) => (
                <li key={m.id}>
                  <Link to={`/study/mock/${m.id}`} className="flex items-center gap-3 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <span className="w-14 text-xs text-zinc-500">{fmtMD(m.study_date)}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{m.state.batch}</span>
                    <span className="text-xs tabular-nums text-zinc-500">{m.state.result!.correct}/{m.state.result!.total}</span>
                    <span className="w-12 text-right font-semibold tabular-nums">{m.state.result!.score}점</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  )
}
