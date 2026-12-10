import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Flag, Send, XCircle, Timer } from 'lucide-react'
import { useStudy, studyApi } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { Badge, Card, Modal, Progress, cx } from '../components/ui'
import { todayKST } from '../lib/date'
import { CONCEPT_MAP, QUESTION_MAP } from './content'
import { basicRate, skillKey } from './engine'
import { gradeMock, mockAttempts, mockProgressUpdates, remainingSec, weakSkillsFrom } from './mock'
import { isMockState, type MockState, type StudySessionRow } from './types'

const LETTERS = ['a', 'b', 'c', 'd']
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function MockExam() {
  const { id } = useParams()
  const st = useStudy()
  const row = st.sessions.find((s) => s.id === id)
  if (!row || !isMockState(row.state)) {
    return (
      <div className="p-8 text-center text-sm text-zinc-500">
        {st.loading ? '불러오는 중…' : <>모의고사를 찾을 수 없습니다. <Link to="/study/mock" className="underline">목록으로</Link></>}
      </div>
    )
  }
  return row.state.submittedAt ? <Result row={row as StudySessionRow & { state: MockState }} /> : <Exam key={row.id} row={row as StudySessionRow & { state: MockState }} />
}

function Exam({ row }: { row: StudySessionRow & { state: MockState } }) {
  const st = useStudy()
  const [s, setS] = useState<MockState>(() => structuredClone(row.state))
  const [left, setLeft] = useState(() => remainingSec(row.state))
  const [confirm, setConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const saveT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const submitted = useRef(false)

  const save = useCallback(
    (next: MockState) => {
      st.setLocalSession({ ...row, state: next, answered: Object.keys(next.answers).length, last_active_at: new Date().toISOString() })
      clearTimeout(saveT.current)
      saveT.current = setTimeout(() => {
        st.enqueue('모의고사 답안', () => studyApi.updateSession(row.id, { state: next, answered: Object.keys(next.answers).length, last_active_at: new Date().toISOString() }))
      }, 400)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row.id],
  )

  const submit = useCallback(
    (cur: MockState) => {
      if (submitted.current) return
      submitted.current = true
      setSubmitting(true)
      clearTimeout(saveT.current)
      const now = Date.now()
      const result = gradeMock(cur, now)
      const done: MockState = { ...cur, submittedAt: new Date(now).toISOString(), result }
      const patch = {
        state: done,
        status: 'completed' as const,
        ended_at: done.submittedAt,
        active_seconds: result.usedSeconds,
        answered: result.answered,
        correct: result.correct,
        last_active_at: done.submittedAt!,
      }
      const attempts = mockAttempts(done, row.id, todayKST())
      const prog = mockProgressUpdates(result, st.progress)
      st.setLocalSession({ ...row, ...patch })
      st.setLocalProgress(prog)
      st.enqueue('모의고사 제출', () => studyApi.updateSession(row.id, patch))
      st.addLocalAttempts(attempts)
      st.enqueue('모의고사 답안 기록', () => studyApi.insertAttempts(attempts))
      st.enqueue('실전 성적', () => studyApi.upsertProgress(prog))
      // 오늘의 학습에서 시작한 문법 실전·모의고사 항목이면 결과를 항목에 저장 (전 영역 모의고사는 청취·독해 입력 후 완료)
      const task = cur.planTaskId ? st.planTasks.find((t) => t.id === cur.planTaskId) : undefined
      if (task && task.status !== 'done' && (task.kind === 'grammar_set' || task.kind === 'mock')) {
        const tp = { status: 'done' as const, done_at: done.submittedAt, done_source: 'auto' as const, result: { correct: result.correct, total: result.total, seconds: result.usedSeconds, score: result.score, session_id: row.id, planned: 26 } }
        st.setLocalTask({ ...task, ...tp })
        st.enqueue('오늘의 학습 항목', () => studyApi.updateTask(task.id, tp))
      }
      // 응시한 배치는 이제 일반 학습에도 쓰이도록 다시 불러오기
      st.enqueue('목록 갱신', () => st.reload())
      window.scrollTo({ top: 0 })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [row.id, st.progress],
  )

  // 카운트다운 (실제 시험처럼 나가 있어도 시간은 흐름) · 0초가 되면 자동 제출
  useEffect(() => {
    const t = setInterval(() => {
      const r = remainingSec(s)
      setLeft(r)
      if (r <= 0) submit(s)
    }, 1000)
    return () => clearInterval(t)
  }, [s, submit])

  useEffect(() => {
    window.scrollTo({ top: 0 })
    if (remainingSec(row.state) <= 0) submit(row.state)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const qid = s.qids[s.current]
  const q = QUESTION_MAP.get(qid)
  const answered = Object.keys(s.answers).length
  const unanswered = s.qids.length - answered
  const set = (patch: Partial<MockState>) => {
    const next = { ...s, ...patch }
    setS(next)
    save(next)
  }
  const go = (i: number) => {
    set({ current: Math.max(0, Math.min(s.qids.length - 1, i)) })
    window.scrollTo({ top: 0 })
  }

  if (submitting) return <div className="p-8 text-center text-sm text-zinc-500">채점 중…</div>
  if (!q) return <div className="p-8 text-center text-sm text-zinc-500">문제를 불러오지 못했습니다. 잠시 후 다시 시도하세요.</div>
  const [a, b] = q.text.split('___')
  const picked = s.answers[qid]
  const flagged = s.flagged.includes(qid)

  return (
    <div className="mx-auto max-w-2xl">
      <div className="sticky top-[49px] z-20 -mx-4 mb-4 border-b border-zinc-200 bg-zinc-50/95 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
        <div className="flex items-center gap-3">
          <Link to={s.planTaskId ? '/study/today' : '/study/mock'} className="btn-ghost p-1.5" aria-label="목록으로 (시간은 계속 흘러요)" title="목록으로 — 시간은 계속 흘러요">
            <ArrowLeft size={18} />
          </Link>
          <div className={cx('flex items-center gap-1 text-lg font-bold tabular-nums', left <= 180 ? 'text-red-600' : '')}>
            <Timer size={18} /> {mmss(left)}
          </div>
          <Progress value={answered / s.qids.length} className="flex-1" />
          <button className="btn-primary px-3 py-1.5" onClick={() => setConfirm(true)}>
            <Send size={15} /> 제출
          </button>
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-zinc-500">
          <span>G-TELP 실전 모의고사 · {s.batch}</span>
          <span>{answered}/{s.qids.length} 답함</span>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-zinc-500">문제 {s.current + 1} / {s.qids.length}</span>
          <button
            className={cx('btn-ghost px-2 py-1 text-xs', flagged && 'text-amber-600')}
            onClick={() => set({ flagged: flagged ? s.flagged.filter((x) => x !== qid) : [...s.flagged, qid] })}
          >
            <Flag size={14} fill={flagged ? 'currentColor' : 'none'} /> {flagged ? '표시됨' : '나중에 다시 보기'}
          </button>
        </div>
        <p className="text-[18px] leading-relaxed">
          {a}
          <span className="mx-0.5 inline-block min-w-[4rem] border-b-2 border-zinc-400 px-1 text-center font-semibold text-blue-700 dark:text-blue-400">{picked ?? ' '}</span>
          {b}
        </p>
        <div className="space-y-2">
          {s.orders[qid].map((c, i) => (
            <button
              key={c}
              onClick={() => set({ answers: { ...s.answers, [qid]: c } })}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl border-2 px-4 py-3.5 text-left text-[16px]',
                picked === c ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40' : 'border-zinc-200 bg-white hover:border-blue-300 dark:border-zinc-700 dark:bg-zinc-900',
              )}
            >
              <span className="w-5 shrink-0 text-sm font-semibold text-zinc-400">({LETTERS[i]})</span>
              <span className="flex-1 font-medium">{c}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline py-3" disabled={s.current === 0} onClick={() => go(s.current - 1)}>
            <ArrowLeft size={16} /> 이전
          </button>
          {s.current < s.qids.length - 1 ? (
            <button className="btn-primary py-3" onClick={() => go(s.current + 1)}>
              다음 <ArrowRight size={16} />
            </button>
          ) : (
            <button className="btn-primary py-3" onClick={() => setConfirm(true)}>
              <Send size={16} /> 제출하기
            </button>
          )}
        </div>
        <div>
          <div className="mb-1.5 text-xs text-zinc-500">문제 번호 (눌러서 이동)</div>
          <div className="grid grid-cols-[repeat(9,minmax(0,1fr))] gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
            {s.qids.map((id, i) => (
              <button
                key={id}
                onClick={() => go(i)}
                className={cx(
                  'relative h-9 rounded-lg border text-xs font-medium tabular-nums',
                  s.answers[id] ? 'border-blue-500 bg-blue-500 text-white' : 'border-zinc-300 dark:border-zinc-700',
                  i === s.current && 'ring-2 ring-blue-300 ring-offset-1 dark:ring-offset-zinc-950',
                )}
                aria-label={`문제 ${i + 1}${s.answers[id] ? ' 답함' : ''}`}
              >
                {i + 1}
                {s.flagged.includes(id) && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-500" />}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[11px] text-zinc-500">시험 중에는 유형·힌트·해석·정답이 보이지 않아요. 답은 언제든 바꿀 수 있고, 목록으로 나가도 시간은 계속 흘러요.</p>
      </div>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="답안을 제출할까요?">
        <div className="space-y-3 text-sm">
          <p>
            {answered}/{s.qids.length}문항 답함
            {unanswered > 0 && <span className="font-semibold text-red-600"> · 안 푼 문제 {unanswered}개는 오답 처리돼요</span>}
            {s.flagged.length > 0 && <span> · 다시 보기 표시 {s.flagged.length}개</span>}
          </p>
          <p className="text-zinc-500">남은 시간 {mmss(left)}. 제출하면 바로 채점되고 답을 바꿀 수 없어요.</p>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-outline py-2.5" onClick={() => setConfirm(false)}>계속 풀기</button>
            <button className="btn-primary py-2.5" onClick={() => { setConfirm(false); submit(s) }}>제출하고 채점</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function Result({ row }: { row: StudySessionRow & { state: MockState } }) {
  const st = useStudy()
  const nav = useNavigate()
  const { startSkill, busy } = useStartStudy()
  const [showAll, setShowAll] = useState(false)
  const s = row.state
  const r = s.result!
  const weak = useMemo(() => weakSkillsFrom(r), [r])
  const wrongIds = s.qids.filter((id) => s.answers[id] !== QUESTION_MAP.get(id)?.answer)
  const list = showAll ? s.qids : wrongIds
  const unanswered = s.qids.filter((id) => !s.answers[id]).length
  const weakest = weak.filter((w) => w.rate < 0.7)

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {s.planTaskId && (
        <button className="btn-primary w-full py-3" onClick={() => nav('/study/today?auto=1')}>
          오늘의 학습 계속하기 →
        </button>
      )}
      <div className="flex items-center justify-between">
        <Link to="/study/mock" className="btn-ghost -ml-2"><ArrowLeft size={16} />모의고사 목록</Link>
        <span className="text-xs text-zinc-500">{s.batch}</span>
      </div>

      <section className="card overflow-hidden">
        <div className="bg-zinc-900 p-5 text-white dark:bg-zinc-800">
          <div className="text-sm opacity-80">문법 영역 환산 점수</div>
          <div className="mt-1 text-5xl font-bold tabular-nums">{r.score}<span className="text-xl font-normal opacity-70">점</span></div>
          <div className="mt-2 text-sm opacity-90">
            {r.correct}/{r.total} 정답 · 소요 {mmss(r.usedSeconds)} / 20:00{unanswered > 0 && ` · 미응답 ${unanswered}`}
          </div>
        </div>
        <p className="p-4 text-[12px] text-zinc-500">
          환산 점수 = 정답 수 ÷ 문항 수 × 100. ChatGPT가 만든 실전형 문제 기준이라 실제 시험 예상 점수는 아니에요. 이 성적은 기초 학습 정답률과 별도로 '실전' 성적에만 반영돼요.
        </p>
      </section>

      <Card title="유형별 정답률" sub="낮은 순">
        <ul className="space-y-2.5">
          {weak.map((w) => {
            const br = basicRate(st.progress.get(skillKey(w.skill)))
            return (
              <li key={w.skill} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-medium">{CONCEPT_MAP.get(w.skill)?.title}</span>
                  {w.rate < 0.7 && <Badge tone="bad">취약</Badge>}
                  <span className="tabular-nums text-zinc-500">{w.correct}/{w.total}</span>
                  <span className="w-11 text-right font-semibold tabular-nums">{Math.round(w.rate * 100)}%</span>
                </div>
                <Progress value={w.rate} className="mt-1" color={w.rate < 0.7 ? 'var(--c-4)' : 'var(--c-run)'} />
                {br != null && <div className="mt-0.5 text-[11px] text-zinc-500">기초 학습 정답률 {Math.round(br * 100)}%</div>}
              </li>
            )
          })}
        </ul>
      </Card>

      <Card title="취약 유형 분석">
        {weakest.length === 0 ? (
          <p className="text-sm">모든 유형에서 70% 이상 맞혔어요. 다음 회차로 시간 단축을 연습해 보세요.</p>
        ) : (
          <div className="space-y-3 text-sm">
            {weakest.slice(0, 3).map((w) => {
              const br = basicRate(st.progress.get(skillKey(w.skill)))
              const gap = br != null && br - w.rate >= 0.25
              return (
                <div key={w.skill} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
                  <div className="font-semibold">{CONCEPT_MAP.get(w.skill)?.title} — {w.correct}/{w.total}</div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {gap
                      ? `기초 문제(${Math.round(br! * 100)}%)는 잘 푸는데 실전형에서 떨어져요. 긴 지문 속에서 단서(시간 표현, if절, that절 등)를 찾는 연습이 필요해요.`
                      : '개념부터 다시 다지는 게 좋아요. 유형 학습으로 개념 → 쉬운 문제 → 실전형 순서로 올라가 보세요.'}
                  </p>
                  <button className="btn-outline mt-2 px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => startSkill(w.skill)}>이 유형 연습하기</button>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Card
        title={showAll ? '전체 문제 해설' : `오답 해설 (${wrongIds.length})`}
        action={<button className="btn-ghost px-2 py-1 text-xs" onClick={() => setShowAll((v) => !v)}>{showAll ? '오답만' : '전체 보기'}</button>}
      >
        {list.length === 0 ? (
          <p className="text-sm text-zinc-500">틀린 문제가 없어요!</p>
        ) : (
          <div className="space-y-4">
            {list.map((id) => {
              const q = QUESTION_MAP.get(id)
              if (!q) return null
              const mine = s.answers[id]
              const ok = mine === q.answer
              return (
                <div key={id} className="border-b border-zinc-100 pb-4 last:border-0 dark:border-zinc-800">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold">문제 {s.qids.indexOf(id) + 1}</span>
                    <Badge>{CONCEPT_MAP.get(q.skill)?.title}</Badge>
                    {ok ? <Badge tone="good">정답</Badge> : <Badge tone="bad">{mine ? '오답' : '미응답'}</Badge>}
                  </div>
                  <p className="text-[15px] leading-relaxed">{q.text.replace('___', '_____')}</p>
                  {q.ko && <p className="mt-1 text-sm text-zinc-500">{q.ko}</p>}
                  <div className="mt-2 space-y-0.5 text-sm">
                    {!ok && <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400"><XCircle size={15} />내 답: {mine ?? '(미응답)'}</div>}
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"><CheckCircle2 size={15} />정답: {q.answer}</div>
                  </div>
                  <p className="mt-2 rounded-lg bg-zinc-50 p-2.5 text-sm dark:bg-zinc-800/60">{q.why}</p>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      {s.planTaskId ? (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary py-3" onClick={() => nav('/study/today?auto=1')}>
            오늘의 학습 계속하기
          </button>
          <Link to="/study/plan" className="btn-outline py-3">계획 보기</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline py-3" onClick={() => nav('/study/mock')}>다른 회차 · 다시 응시</button>
          <Link to="/study" className="btn-primary py-3">공부 탭으로</Link>
        </div>
      )}
    </div>
  )
}
