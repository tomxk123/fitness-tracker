// 오늘의 학습 진행 — 버튼 하나로 계획 항목을 순서대로. 새로고침하거나 앱을 꺼도 같은 자리에서 이어짐
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { cx } from '../components/ui'
import { addDays, fmtMD } from '../lib/date'
import { UNIT_DEF_MAP } from './curriculum'
import { OUTLINE } from './content/outline'
import { cardQuestion } from './cards'
import { STATUS_LABEL, type CM } from './model'
import { defaultMinutes, planRows } from './plan'
import { useTodayPlan } from './useTodayPlan'
import { EMPTY_STATE, openSession, useHistory } from './useHistory'
import { Bullets, KeywordCards, LinkFlow, StoryView, TimelineList, outlineKeywords, outlineRelations, quickLines, unitEntries } from './lesson'
import { QuizRunner } from './quiz'
import { ExitButton, Focus, LoadingPage, Panel, PanelHead, Problem, SaveLine, useGate } from './ui'
import { useActiveSeconds } from './useActiveSeconds'
import type { KhMode, KhSession, PlanItem, QResult, SessionState } from './types'

const MODE_NAME: Record<KhMode, string> = { review: '오늘의 복습', check: '확인 문제', mixed: '섞어 풀기', real: '심화 수준 문제', practice: '연습' }
export function itemName(p: PlanItem, title: (k: string) => string): string {
  switch (p.kind) {
    case 'story':
      return title(p.unit_key)
    case 'keywords':
      return '핵심 키워드'
    case 'relations':
      return '관계와 연표'
    case 'preview':
      return `예습: ${title(p.unit_key)}`
    case 'concepts':
      return '새로 추가된 개념'
    case 'summary':
      return '핵심 요약 다시 보기'
    case 'mock':
      return '실전 모의고사'
    case 'quiz':
      return MODE_NAME[p.mode]
  }
}

export default function TodayRun() {
  const h = useHistory()
  const nav = useNavigate()
  const gate = useGate()
  const [params] = useSearchParams()
  const { today } = h
  const wantNew = params.get('start') === '1'
  const minutes = Number(params.get('m')) || defaultMinutes(today, h.minutesOf, h.goal.exam_date)
  const { plan } = useTodayPlan(minutes)
  const open = openSession(h.sessions, today)
  const [id, setId] = useState<string | null>(null)
  const creating = useRef(false)

  // 진행 중인 학습이 있으면 이어서, 없으면 새로 시작 ('시작'을 눌러 들어왔을 때만)
  useEffect(() => {
    if (gate || id || creating.current) return
    if (open) {
      setId(open.id)
      return
    }
    if (!wantNew || !plan.length) return
    creating.current = true
    h.startSession(plan, minutes)
      .then((s) => {
        setId(s.id)
        nav('/history/today', { replace: true })
      })
      .finally(() => (creating.current = false))
  }, [gate, id, open, wantNew, plan, minutes, h, nav])

  if (gate) return <>{gate}</>
  const session = h.sessions.find((s) => s.id === id)
  if (!session) {
    const done = [...h.sessions].reverse().find((s) => s.study_date === today && s.status === 'done')
    if (done && !wantNew) return <SessionResult session={done} />
    if (wantNew && plan.length) return <LoadingPage />
    return (
      <Problem
        title={wantNew ? '지금 풀 수 있는 학습이 없어요' : '진행 중인 학습이 없어요'}
        action={
          <Link to="/study" className="st-btn">
            공부 화면으로
          </Link>
        }
      >
        공부 화면에서 시간을 고르고 ‘오늘의 학습 시작’을 눌러 주세요.
      </Problem>
    )
  }
  if (session.status === 'done') return <SessionResult session={session} />
  return <Runner key={session.id} session={session} />
}

function Runner({ session }: { session: KhSession }) {
  const h = useHistory()
  const nav = useNavigate()
  const hRef = useRef(h)
  hRef.current = h
  const [state, setState] = useState<SessionState>({ ...EMPTY_STATE, ...session.state })
  const stateRef = useRef(state)
  const plan = session.plan
  const item = plan[state.idx]
  const title = useCallback((k: string) => hRef.current.model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? '', [])

  const persist = useCallback(
    (next: SessionState, extra?: Partial<KhSession>) => {
      stateRef.current = next
      setState(next)
      hRef.current.patchSession(session.id, { state: next, ...extra })
    },
    [session.id],
  )
  // 항목별 실제 시간(다음 계획의 예상 시간 보정용)과 전체 시간 — 화면에는 보여 주지 않음
  const total = useRef(session.seconds)
  const flushTime = useActiveSeconds((sec) => {
    total.current += sec
    const st = stateRef.current
    const next = { ...st, sec: { ...st.sec, [st.idx]: (st.sec?.[st.idx] ?? 0) + sec } }
    stateRef.current = next
    setState(next)
    hRef.current.patchSession(session.id, { state: next, seconds: total.current })
  })

  const advance = useCallback(() => {
    flushTime()
    const st = stateRef.current
    const it = plan[st.idx]
    if (it) {
      if (it.kind === 'story') hRef.current.setStage(it.unit_key, 1)
      else if (it.kind === 'keywords') hRef.current.setStage(it.unit_key, 2)
      else if (it.kind === 'relations') hRef.current.setStage(it.unit_key, 3)
      else if (it.kind === 'quiz' && it.mode === 'check' && it.unit_key) hRef.current.setStage(it.unit_key, 4)
    }
    const idx = st.idx + 1
    const next = { ...st, idx, qidx: 0 }
    if (idx >= plan.length) persist(next, { status: 'done', finished_at: new Date().toISOString(), seconds: total.current })
    else persist(next)
    window.scrollTo({ top: 0 })
  }, [plan, persist, flushTime])

  const rows = useMemo(() => planRows(plan, title), [plan, title])
  // 모든 단계를 지났는데 마침 표시만 빠진 경우 (저장이 중간에 끊김) → 마친 것으로 정리
  const over = state.idx >= plan.length
  useEffect(() => {
    if (over) hRef.current.patchSession(session.id, { status: 'done', finished_at: new Date().toISOString() })
  }, [over, session.id])
  if (!item) return <LoadingPage />
  const exit = () => nav('/study')
  const header = (label: string, count?: string) => (
    <div>
      <div className="flex items-center gap-1">
        <ExitButton onClick={exit} label="저장하고 나가기" />
        <div className="min-w-0 flex-1 truncate text-[16px] font-bold">{label}</div>
        {count && <span className="st-sub text-[15px] tabular-nums">{count}</span>}
      </div>
      <ol className="mt-1 flex gap-1" aria-label={`전체 ${rows.length}단계 중 ${rows.filter((r) => r.to < state.idx).length}단계 완료`}>
        {rows.map((r) => {
          const span = r.to - r.from + 1
          const doneN = Math.max(0, Math.min(span, state.idx - r.from))
          const cur = state.idx >= r.from && state.idx <= r.to
          return (
            <li key={r.key + r.from} className="h-1.5 overflow-hidden rounded-full" style={{ flex: Math.max(1, r.minutes), background: cur ? 'var(--st-greenbg)' : 'var(--st-soft)', boxShadow: cur ? 'inset 0 0 0 1px var(--st-green)' : undefined }}>
              <span className="block h-full" style={{ width: `${(doneN / span) * 100}%`, background: 'var(--st-green)' }} />
            </li>
          )
        })}
      </ol>
    </div>
  )
  const nextItem = plan[state.idx + 1]
  const nextLabel = !nextItem ? '오늘 학습 마치기' : `다음: ${itemName(nextItem, title)}`

  if (item.kind === 'quiz') {
    const i = state.idx
    const prefix = `${i}:`
    const results: Record<string, QResult> = {}
    for (const [k, v] of Object.entries(state.results)) if (k.startsWith(prefix)) results[k.slice(prefix.length)] = v
    const order = state.order?.[i] ?? [...item.questions, ...(state.extra?.[i] ?? [])]
    const reserved = new Set(plan.flatMap((p, j) => (p.kind === 'quiz' && j !== i ? p.questions : [])))
    return (
      <QuizRunner
        key={i}
        base={item.questions}
        order={order}
        results={results}
        mode={item.mode}
        sessionId={session.id}
        reserved={reserved}
        header={(pos, n) => header(MODE_NAME[item.mode], n ? `${pos} / ${n}` : undefined)}
        onResult={(k, r) => persist({ ...stateRef.current, results: { ...stateRef.current.results, [prefix + k]: r } })}
        onOrder={(ord) => persist({ ...stateRef.current, order: { ...stateRef.current.order, [i]: ord } })}
        onDone={advance}
        doneLabel={nextLabel}
      />
    )
  }
  if (item.kind === 'preview')
    return (
      <PreviewStep
        key={state.idx}
        item={item}
        state={state}
        header={header}
        nextLabel={nextLabel}
        onCard={(k, ok) => persist({ ...stateRef.current, cards: { ...stateRef.current.cards, [k]: ok } })}
        onStep={(n) => persist({ ...stateRef.current, qidx: n })}
        onDone={advance}
        title={title}
      />
    )
  if (item.kind === 'mock') return <MockStep item={item} session={session} header={header} nextLabel={nextLabel} onDone={advance} />

  const unitKey = 'unit_key' in item ? item.unit_key : ''
  const unit = h.catalog.unitMap.get(unitKey) ?? null
  return (
    <Focus
      top={header(itemName(item, title))}
      bottom={
        <button className="st-btn-main w-full" onClick={advance}>
          {nextLabel}
        </button>
      }
    >
      <SaveLine />
      {item.kind === 'story' && (
        <>
          <h1 className="mb-4 text-[24px] font-bold leading-snug">{title(unitKey)}</h1>
          {unit ? <StoryView unit={unit} /> : <p className="st-body">이 단원의 자료를 찾지 못했어요. 다음으로 넘어가 주세요.</p>}
        </>
      )}
      {item.kind === 'keywords' && <KeywordCards items={unit?.keywords.length ? unit.keywords : outlineKeywords(OUTLINE[unitKey])} />}
      {item.kind === 'relations' && (
        <div className="space-y-7">
          <LinkFlow items={unit?.relations.length ? unit.relations : outlineRelations(OUTLINE[unitKey])} />
          <div>
            <h2 className="st-h mb-3">연표</h2>
            <TimelineList items={unitEntries(unitKey, unit)} />
          </div>
          {unit && unit.summary.length > 0 && (
            <div>
              <h2 className="st-h mb-2">한 줄 정리</h2>
              <Bullets items={unit.summary} />
            </div>
          )}
        </div>
      )}
      {item.kind === 'concepts' && (
        <div className="space-y-5">
          <p className="st-sub text-[15px]">이미 마친 단원 ‘{title(item.unit_key)}’에 새로 추가된 개념이에요. 새 개념만 익히면 돼요.</p>
          {item.concept_keys.map((k) => {
            const c = h.catalog.conceptMap.get(k)
            return c ? (
              <div key={k} className="border-t pt-4" style={{ borderColor: 'var(--st-line)' }}>
                <h2 className="text-[19px] font-bold">{c.title}</h2>
                <p className="st-body mt-1.5">{c.summary}</p>
                {c.keywords.length > 0 && <p className="st-sub mt-2 text-[15px]">핵심어: {c.keywords.join(', ')}</p>}
              </div>
            ) : null
          })}
        </div>
      )}
      {item.kind === 'summary' && (
        <div className="space-y-6">
          {item.unit_keys.map((k) => {
            const u = h.model.unitMap.get(k)
            const s = quickLines(k, u?.unit ?? null)
            return (
              <div key={k}>
                <h2 className="mb-2 text-[18px] font-bold">{title(k)}</h2>
                <Bullets items={s.lines} />
              </div>
            )
          })}
        </div>
      )}
    </Focus>
  )
}

/** 자료가 아직 없는 단원: 내장 요약 읽기 → 핵심 카드 확인 (숙달도에는 넣지 않음) */
function PreviewStep({ item, state, header, nextLabel, onCard, onStep, onDone, title }: { item: Extract<PlanItem, { kind: 'preview' }>; state: SessionState; header: (l: string, c?: string) => ReactNode; nextLabel: string; onCard: (k: string, ok: boolean) => void; onStep: (n: number) => void; onDone: () => void; title: (k: string) => string }) {
  const o = OUTLINE[item.unit_key]
  const qs = useMemo(() => [...(item.recall ?? []), ...item.cards.map((t) => [item.unit_key, t] as [string, string])].map(([u, t]) => cardQuestion(u, t)).filter((q) => q != null), [item])
  const step = Math.min(state.qidx, qs.length) // 0 = 읽기, 1.. = 확인 문제
  const q = step > 0 ? qs[step - 1] : null
  const [sel, setSel] = useState<string | null>(null)
  useEffect(() => {
    setSel(null)
    window.scrollTo({ top: 0 })
  }, [step])
  if (!o)
    return (
      <Focus top={header('예습')} bottom={<button className="st-btn-main w-full" onClick={onDone}>{nextLabel}</button>}>
        <p className="st-body">이 단원의 요약이 아직 없어요.</p>
      </Focus>
    )
  if (!q)
    return (
      <Focus
        top={header('핵심 요약 예습')}
        bottom={
          <button className="st-btn-main w-full" onClick={() => (qs.length ? onStep(1) : onDone())}>
            {qs.length ? `핵심 카드 ${qs.length}개로 확인하기` : nextLabel}
          </button>
        }
      >
        <SaveLine />
        <h1 className="text-[24px] font-bold leading-snug">{title(item.unit_key)}</h1>
        <p className="st-body mt-3">{o.line}</p>
        <p className="st-sub mt-3 text-[14px] leading-relaxed">자료가 등록되기 전이라 사이트에 들어 있는 핵심 요약으로 먼저 봐요. 자료가 올라오면 이야기와 문제로 제대로 배워요.</p>
        <h2 className="st-h mb-1 mt-7">꼭 알아둘 말</h2>
        <dl>
          {o.cards.map(([t, d, imp]) => (
            <div key={t} className="border-t py-3 first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
              <dt className="flex items-center gap-2 text-[17px] font-bold">
                {t}
                {imp >= 3 && <span className="st-tag st-tag-amber">빈출</span>}
              </dt>
              <dd className="mt-0.5 text-[16px] leading-relaxed">{d}</dd>
            </div>
          ))}
        </dl>
        {o.events.length > 0 && (
          <>
            <h2 className="st-h mb-3 mt-7">연표</h2>
            <TimelineList items={unitEntries(item.unit_key, null)} />
          </>
        )}
        {o.links.length > 0 && (
          <>
            <h2 className="st-h mb-3 mt-7">어떻게 이어질까</h2>
            <LinkFlow items={outlineRelations(o)} />
          </>
        )}
      </Focus>
    )
  const done = sel != null
  return (
    <Focus
      top={header(q.unit === item.unit_key ? '핵심 카드 확인' : '지난 예습 떠올리기', `${step} / ${qs.length}`)}
      bottom={
        <button className="st-btn-main w-full" disabled={!done} onClick={() => (step < qs.length ? onStep(step + 1) : onDone())}>
          {step < qs.length ? '다음 카드' : nextLabel}
        </button>
      }
    >
      <SaveLine />
      <p className="st-sub text-[14px]">{q.unit === item.unit_key ? '이 설명에 맞는 것은?' : `지난 예습 ‘${title(q.unit)}’에서 본 설명이에요`}</p>
      <h1 className="mb-4 mt-2 text-[19px] font-bold leading-[1.6]" style={{ wordBreak: 'keep-all' }}>
        {q.desc}
      </h1>
      <div className="grid gap-2.5">
        {q.choices.map((c) => {
          const ok = done && c === q.answer
          const bad = done && c === sel && !ok
          return (
            <button
              key={c}
              disabled={done}
              onClick={() => {
                setSel(c)
                onCard(`${q.unit}|${q.answer}`, c === q.answer)
              }}
              className="flex min-h-[54px] items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-[17px]"
              style={{ borderColor: ok ? 'var(--st-green)' : bad ? 'var(--st-red)' : 'var(--st-line)', background: ok ? 'var(--st-greenbg)' : bad ? 'var(--st-redbg)' : 'var(--st-card)', color: 'var(--st-ink)' }}
            >
              <span className="flex-1">{c}</span>
              {ok && <Check size={20} strokeWidth={3} style={{ color: 'var(--st-green)' }} aria-label="정답" />}
              {bad && <X size={20} strokeWidth={3} style={{ color: 'var(--st-red)' }} aria-label="오답" />}
            </button>
          )
        })}
      </div>
      {done && sel !== q.answer && (
        <p className="mt-4 text-[16px] leading-relaxed">
          정답은 <b>{q.answer}</b>. 다음 예습 때 한 번 더 물어볼게요.
        </p>
      )}
    </Focus>
  )
}

/** 오늘 계획에 들어 있는 실전 모의고사 */
function MockStep({ item, session, header, nextLabel, onDone }: { item: Extract<PlanItem, { kind: 'mock' }>; session: KhSession; header: (l: string, c?: string) => ReactNode; nextLabel: string; onDone: () => void }) {
  const h = useHistory()
  const nav = useNavigate()
  const mine = h.mockAttempts.filter((m) => m.round_key === item.round_key && (m.session_id === session.id || m.started_at >= session.started_at))
  const done = mine.find((m) => m.status === 'submitted')
  const running = h.mockAttempts.find((m) => m.round_key === item.round_key && m.status === 'in_progress')
  return (
    <Focus
      top={header('실전 모의고사')}
      bottom={
        done ? (
          <button className="st-btn-main w-full" onClick={onDone}>
            {nextLabel}
          </button>
        ) : (
          <div className="grid gap-2">
            <button className="st-btn-main w-full" onClick={() => nav(running ? `/history/mock/${running.id}` : `/history/mock?round=${item.round_key}&session=${session.id}`)}>
              {running ? '이어서 풀기' : '시험 시작하기'}
            </button>
            <button className="st-btn w-full" onClick={onDone}>
              오늘은 건너뛰기
            </button>
          </div>
        )
      }
    >
      <SaveLine />
      <h1 className="text-[24px] font-bold leading-snug">{item.title}</h1>
      {done ? (
        <p className="st-body mt-3">
          {done.score != null ? `${done.score}점으로 마쳤어요.` : '답안을 제출했어요.'} 틀린 문제와 찍은 문제는 내일부터 복습에 들어가요.{' '}
          <Link className="font-bold underline" style={{ color: 'var(--st-green)' }} to={`/history/mock/${done.id}`}>
            결과 보기
          </Link>
        </p>
      ) : (
        <p className="st-body mt-3">50문항을 80분 안에 풀어요. 시대와 유형은 알려 주지 않고, 시간이 끝나면 자동으로 제출돼요. 중간에 나가도 시간은 계속 흘러요.</p>
      )}
    </Focus>
  )
}

/** ⑦ 오늘의 학습 결과 요약 */
export function SessionResult({ session }: { session: KhSession }) {
  const h = useHistory()
  const nav = useNavigate()
  const { model, today } = h
  const title = (k: string) => model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? k
  const rs = useMemo(() => Object.entries(session.state.results).map(([k, r]) => ({ key: k.slice(k.indexOf(':') + 1), r })), [session.state.results])
  const correct = rs.filter((x) => x.r.correct).length
  const first = rs.filter((x) => x.r.first)
  const firstOk = first.filter((x) => x.r.correct && x.r.confidence !== 'guess').length
  const wrong = rs.filter((x) => !x.r.correct)
  const shaky = rs.filter((x) => x.r.correct && (x.r.confidence === 'guess' || x.r.confidence === 'unsure' || x.r.hint))
  const learned = [...new Set(session.plan.filter((p) => p.kind === 'quiz' && p.mode === 'check' && p.unit_key).map((p) => (p as { unit_key?: string }).unit_key!))]
  const previewed = [...new Set(session.plan.filter((p) => p.kind === 'preview').map((p) => (p as { unit_key: string }).unit_key))]
  const concepts = useMemo(() => {
    const ks = new Set<string>()
    for (const x of rs) {
      const q = h.catalog.qmap.get(x.key)
      if (q) ks.add(q.concept_key)
    }
    return [...ks].map((k) => model.byKey.get(k)).filter((m): m is CM => !!m)
  }, [rs, h.catalog, model])
  // 내일 계획 미리 보기: 오늘까지의 진도로 내일 날짜 기준 계산
  const tomorrow = addDays(today, 1)
  const dueTomorrow = model.list.filter((m) => m.box > 0 && m.due && m.due <= tomorrow).length
  const next = model.units.find((u) => !u.learned && !(u.previewed && !u.ready)) ?? model.nextUnit
  return (
    <div className="st-page mx-auto max-w-2xl space-y-4">
      <SaveLine />
      <div>
        <h1 className="pt-2 text-[26px] font-bold leading-tight">오늘 학습을 마쳤어요</h1>
        <p className="st-sub mt-1.5 text-[16px] leading-relaxed">
          {[learned.length ? `‘${learned.map(title).join('’, ‘')}’ 단원을 배웠고` : previewed.length ? `‘${previewed.map(title).join('’, ‘')}’을 예습했고` : '', rs.length ? `${rs.length}문제 중 ${correct}문제를 맞혔어요.` : ''].filter(Boolean).join(' ') || '계획한 학습을 모두 끝냈어요.'}
        </p>
      </div>
      <Panel>
        <dl className="divide-y" style={{ borderColor: 'var(--st-line)' }}>
          {(
            [
              ['처음 보는 문제', first.length ? `${first.length}문제 중 ${firstOk}문제` : '없음', '찍은 답은 빼고 센 진짜 실력이에요'],
              ['다시 볼 문제', `${wrong.length + shaky.length}개`, `틀림 ${wrong.length}, 찍거나 헷갈림 ${shaky.length}`],
              ['내일 복습', `${dueTomorrow}개 개념`, ''],
              ['내일 새로 배울 단원', next ? next.title : '모든 단원을 마쳤어요', ''],
            ] as const
          ).map(([k, v, note]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 py-3 first:pt-0 last:pb-0" style={{ borderColor: 'var(--st-line)' }}>
              <dt>
                <span className="text-[16px]">{k}</span>
                {note && <span className="st-sub block text-[14px]">{note}</span>}
              </dt>
              <dd className={cx('text-right text-[18px] font-bold leading-snug', note && 'whitespace-nowrap')}>{v}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <div className="grid gap-2 sm:grid-cols-2">
        <button className="st-btn-main" onClick={() => nav('/study')}>
          공부 화면으로
        </button>
        <button className="st-btn" onClick={() => nav('/study#time')}>
          조금 더 공부하기
        </button>
      </div>
      {wrong.length > 0 && (
        <Panel>
          <PanelHead title="틀린 문제" sub="내일 복습에 새 문제로 다시 나와요" />
          <ul className="space-y-4">
            {wrong.map(({ key }, i) => {
              const q = h.catalog.qmap.get(key)
              return q ? (
                <li key={key + i} className="border-t pt-4 first:border-t-0 first:pt-0" style={{ borderColor: 'var(--st-line)' }}>
                  <p className="whitespace-pre-line text-[16px] font-semibold leading-relaxed">{q.stem}</p>
                  <p className="mt-1 text-[16px]" style={{ color: 'var(--st-green)' }}>
                    정답 {q.answer}
                  </p>
                  <p className="st-sub mt-1 text-[15px] leading-relaxed">{q.explanation}</p>
                </li>
              ) : null
            })}
          </ul>
        </Panel>
      )}
      {concepts.length > 0 && (
        <Panel>
          <PanelHead title="오늘 다룬 개념" />
          <ul>
            {concepts.map((m) => (
              <li key={m.key}>
                <Link to={`/history/practice?concept=${m.key}`} className="st-row text-[16px]">
                  <span className="min-w-0 flex-1 leading-snug">
                    {m.c.title}
                    {m.due && <span className="st-sub block text-[14px] tabular-nums">다음 복습 {fmtMD(m.due)}</span>}
                  </span>
                  <span className={cx('st-tag', m.status === 'mastered' ? 'st-tag-green' : m.status === 'weak' ? 'st-tag-red' : '')}>{STATUS_LABEL[m.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
