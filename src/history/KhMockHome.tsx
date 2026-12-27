// 실전 모의고사 목록 — 새로 만든 회차(50문항) · 공식 기출 시험지 답안 채점 · 점수 변화
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Copy } from 'lucide-react'
import { cx } from '../components/ui'
import { diffDays, fmtMD } from '../lib/date'
import UPGRADE_SQL from '../../supabase/15_kh_upgrade.sql?raw'
import { EXAM_SITE } from './curriculum'
import { buildMockPrompt } from './gptPrompt'
import { EXAM_MIN, examEstimate, gradeName, mockAdvice, newAttempt, remainingSec, submitted } from './mock'
import { ScoreTrend } from './ScoreTrend'
import { useCopy } from './useCopy'
import { useHistory, type MockRoundView } from './useHistory'
import { Panel, PanelHead, SaveLine, StudyTabs, useGate } from './ui'

export default function KhMockHome() {
  const h = useHistory()
  const gate = useGate()
  const nav = useNavigate()
  const { copied, copy } = useCopy()
  const [params, setParams] = useSearchParams()
  const [past, setPast] = useState('')
  const [showSql, setShowSql] = useState(false)
  const { mockAttempts, mockRounds, today, goal, model } = h
  const done = submitted(mockAttempts)
  const waitingKey = mockAttempts.filter((m) => m.status === 'submitted' && !m.result)
  const running = mockAttempts.find((m) => m.status === 'in_progress')
  const est = examEstimate(mockAttempts, today)
  const daysLeft = goal.exam_date ? diffDays(goal.exam_date, today) : null
  const advice = useMemo(() => mockAdvice({ rounds: mockRounds, attempts: mockAttempts, today, daysLeft, learned: model.learnedUnits, total: model.units.length }), [mockRounds, mockAttempts, today, daysLeft, model])
  if (gate) return <>{gate}</>

  const picked = mockRounds.find((r) => r.round_key === params.get('round')) ?? null
  const originals = mockRounds.filter((r) => r.kind === 'original')
  const start = (r: Pick<MockRoundView, 'round_key' | 'title' | 'kind' | 'duration_min'>) => {
    const row = newAttempt(r, today, params.get('session'))
    h.addMockAttempt(row)
    nav(`/history/mock/${row.id}`)
  }
  const pastNo = past.replace(/\D/g, '')

  if (picked && !running)
    return (
      <div className="mx-auto max-w-2xl">
        <Panel>
          <h1 className="text-[24px] font-bold leading-snug">{picked.title}</h1>
          <ul className="st-body mt-3 list-disc space-y-1 pl-5">
            <li>
              {picked.total_questions}문항, {picked.duration_min}분, 100점 만점이에요.
            </li>
            <li>시대와 유형은 알려 주지 않아요. 배점은 실제 시험처럼 문제마다 달라요.</li>
            <li>중간에 나가도 시간은 계속 흐르고, 시간이 끝나면 자동으로 제출돼요.</li>
            <li>답은 고를 때마다 저장돼서, 앱을 닫아도 남은 시간 안에 이어서 풀 수 있어요.</li>
            <li>확신이 없으면 ‘찍었어요’를 눌러 두세요. 맞아도 복습에 넣어 드려요.</li>
          </ul>
          <div className="mt-5 grid gap-2">
            <button className="st-btn-main" onClick={() => start(picked)}>
              {picked.duration_min}분 시험 시작하기
            </button>
            <button className="st-btn" onClick={() => setParams({}, { replace: true })}>
              나중에 볼게요
            </button>
          </div>
        </Panel>
      </div>
    )

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <StudyTabs />
        <SaveLine />
        <h1 className="text-[24px] font-bold leading-tight">{est ? `실전 예상 점수 ${est.score}점` : '실전 점수는 아직 측정 전이에요'}</h1>
        <p className="st-sub mt-1.5 text-[16px] leading-relaxed">
          {est
            ? `최근 모의고사 ${est.n}회${est.n > 1 ? ` 평균 (${est.min}~${est.max}점)` : ' 결과'}이고, ${gradeName(est.score)} 수준이에요. 합격선은 60점, 목표는 ${goal.target_score}점이에요.`
            : '50문항을 80분 동안 풀어야 실제 점수를 알 수 있어요. 매일 푸는 기초 문제의 정답률은 실전 점수로 바꾸지 않아요.'}
        </p>
      </div>

      {running && (
        <Panel>
          <PanelHead title="보던 시험이 있어요" sub={`${running.round_title}, 남은 시간 ${Math.ceil(remainingSec(running) / 60)}분`} />
          <Link to={`/history/mock/${running.id}`} className="st-btn-main w-full">
            {remainingSec(running) > 0 ? '이어서 풀기' : '시간이 끝났어요. 결과 보기'}
          </Link>
        </Panel>
      )}
      {waitingKey.map((m) => (
        <Panel key={m.id}>
          <PanelHead title="정답을 입력하면 채점돼요" sub={`${m.round_title}, ${fmtMD(m.study_date)}`} />
          <Link to={`/history/mock/${m.id}`} className="st-btn-main w-full">
            정답 입력하기
          </Link>
        </Panel>
      ))}

      {!h.mockReady ? (
        <Panel>
          <PanelHead title="모의고사 표를 한 번 만들어야 해요" />
          <p className="st-sub text-[15px] leading-relaxed">
            50문항, 5지선다, 문항별 배점을 담을 표가 아직 없어요. 아래 SQL을 Supabase의 SQL Editor에서 실행하거나, Supabase에 연결된 ChatGPT에 실행을 부탁하세요. 새 표와 조회용 뷰만 추가하고 기존 기록은 지우거나 바꾸지 않아요.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="st-btn-main" onClick={async () => (await copy('sql', UPGRADE_SQL)) || setShowSql(true)}>
              <Copy size={18} /> {copied === 'sql' ? '복사했어요' : 'SQL 복사'}
            </button>
            <button className="st-link" onClick={() => setShowSql((v) => !v)}>
              {showSql ? 'SQL 닫기' : 'SQL 보기'}
            </button>
          </div>
          {showSql && (
            <pre className="mt-2 max-h-72 overflow-auto whitespace-pre rounded-xl p-3 text-[12px]" style={{ background: 'var(--st-soft)' }}>
              {UPGRADE_SQL}
            </pre>
          )}
        </Panel>
      ) : (
        <>
          <Panel>
            <PanelHead title="시험 보기" sub={advice.due ? '이번 주에 한 번 볼 때예요' : advice.startOn ? `${done.length ? '다음' : '첫'} 시험은 ${fmtMD(advice.startOn)}쯤이 좋아요. 원하면 지금 봐도 돼요` : undefined} />
            {originals.length ? (
              <ul>
                {originals.map((r) => {
                  const last = submitted(r.attempts).at(-1)
                  const n = r.stat?.n ?? 0
                  return (
                    <li key={r.round_key}>
                      <button className="st-row disabled:opacity-60" disabled={!r.complete || !!running} onClick={() => setParams({ round: r.round_key })}>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[17px] font-semibold">{r.title}</span>
                          <span className="st-sub block text-[14px]">
                            {!r.complete ? `문제 ${n}/${r.total_questions}개, 배점 ${r.stat?.points ?? 0}/${r.total_points}점까지 등록됨. 모두 채워지면 열려요` : last ? `${fmtMD(last.study_date)} 응시, 다시 보면 예상 점수에는 넣지 않아요` : `${r.total_questions}문항, ${r.duration_min}분`}
                          </span>
                        </span>
                        {last?.score != null ? <b className="text-[18px] tabular-nums">{last.score}점</b> : r.complete && <span className="st-tag st-tag-green">응시 전</span>}
                        <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
                      </button>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="st-sub text-[16px] leading-relaxed">등록된 모의고사가 아직 없어요. ChatGPT에 요청문을 보내면 50문항이 등록되고, 여기에 바로 나타나요.</p>
            )}
            <button className="st-btn mt-3 w-full" onClick={() => copy('mock', buildMockPrompt(h.catalog, model, mockRounds.length + 1))}>
              <Copy size={17} /> {copied === 'mock' ? '복사했어요. ChatGPT에 붙여 넣으세요' : '새 모의고사 만들기 요청문 복사'}
            </button>
          </Panel>

          <Panel>
            <PanelHead title="공식 기출 시험지로 보기" sub="가장 정확하게 실력을 재는 방법이에요" />
            <p className="st-sub text-[15px] leading-relaxed">
              <a href={EXAM_SITE} target="_blank" rel="noreferrer" className="underline">
                한국사능력검정시험 누리집
              </a>
              의 기출문제에서 심화 시험지를 내려받아 옆에 두고, 여기서는 시간을 재며 답만 고르세요. 끝나면 공식 정답표로 채점해요.
            </p>
            <form
              className="mt-3 flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (pastNo && !running) start({ round_key: `past-${Number(pastNo)}`, title: `제${Number(pastNo)}회 심화 기출`, kind: 'past', duration_min: EXAM_MIN })
              }}
            >
              <label className="flex-1 text-[15px]">
                몇 회 시험인가요?
                <input className="st-input" inputMode="numeric" value={past} onChange={(e) => setPast(e.target.value)} placeholder="예: 80" maxLength={6} />
              </label>
              <button className="st-btn-main shrink-0" disabled={!pastNo || !!running}>
                80분 시작
              </button>
            </form>
          </Panel>
        </>
      )}

      {done.length > 0 && (
        <Panel>
          <PanelHead title="점수 변화" />
          <ScoreTrend rows={done} target={goal.target_score} />
          <ul className="mt-2">
            {[...done].reverse().map((m) => (
              <li key={m.id}>
                <Link to={`/history/mock/${m.id}`} className="st-row">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold">{m.round_title}</span>
                    <span className="st-sub block text-[14px]">
                      {fmtMD(m.study_date)}, {m.result!.correct}/{m.result!.total}문항
                      {m.auto_submitted ? ', 시간 종료로 자동 제출' : ''}
                    </span>
                  </span>
                  <b className={cx('text-[18px] tabular-nums')}>{m.score != null ? `${m.score}점` : '배점 없음'}</b>
                  <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
