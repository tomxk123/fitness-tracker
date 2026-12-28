// 오늘의 학습 진행 — 버튼 하나로 계획 항목을 순서대로. 새로고침하거나 앱을 꺼도 같은 자리에서 이어짐
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, X } from 'lucide-react'
import { cx } from '../components/ui'
import { addDays, fmtMD } from '../lib/date'
import { EXAM_PAST, UNIT_DEF_MAP } from './curriculum'
import { OUTLINE } from './content/outline'
import { cardQuestion } from './cards'
import { nextDrill } from './drill'
import { CardsStep, CompareStep, LessonPage, PlainConcept, flowLine } from './learn'
import { STATUS_LABEL, type CM } from './model'
import { EXAM_MIN, newAttempt } from './mock'
import { defaultMinutes, newConcepts, planRows } from './plan'
import { useTodayPlan } from './useTodayPlan'
import { EMPTY_STATE, openSession, useHistory } from './useHistory'
import { Bullets, KeywordCards, LinkFlow, StoryView, TimelineList, outlineKeywords, outlineRelations, quickLines, unitEntries } from './lesson'
import { QuizRunner } from './quiz'
import { ExitButton, Focus, LoadingPage, Panel, PanelHead, Problem, SaveLine, SkillBar, useGate } from './ui'
import { useActiveSeconds } from './useActiveSeconds'
import type { KhMode, KhSession, PlanItem, QResult, SessionState } from './types'

const MODE_NAME: Record<KhMode, string> = { review: '오늘의 복습', check: '확인 문제', mixed: '섞어 풀기', real: '실전 수준 문제', practice: '연습' }
export function itemName(p: PlanItem, title: (k: string) => string, concept: (k: string) => string = () => ''): string {
  switch (p.kind) {
    case 'learn':
      return concept(p.concept_key) || title(p.unit_key)
    case 'drill':
      return p.role === 'first' ? '바로 풀어 보기' : p.title
    case 'cards':
      return p.title
    case 'compare':
      return '헷갈린 것 비교'
    case 'past':
      return '공식 기출 풀기'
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
  const concept = useCallback((k: string) => hRef.current.catalog.conceptMap.get(k)?.title ?? '', [])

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

  /** 다음 단계로. from = 버튼을 누른 화면의 단계 (빠르게 두 번 눌러도 한 단계만 넘어감) */
  const advanceFrom = useCallback((from: number) => {
    if (stateRef.current.idx !== from) return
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

  const advance = () => advanceFrom(state.idx)
  const rows = useMemo(() => planRows(plan, title, concept), [plan, title, concept])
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
  const nextLabel = !nextItem ? '오늘 학습 마치기' : item.kind === 'learn' ? '바로 문제 풀어 보기' : nextItem.kind === 'learn' ? '다음 개념 배우기' : `다음: ${itemName(nextItem, title, concept)}`
  const newKeys = plan.flatMap((p) => (p.kind === 'learn' && !p.again === !(item.kind === 'learn' && item.again) ? [p.concept_key] : []))

  if (item.kind === 'quiz' || item.kind === 'drill') {
    const i = state.idx
    const prefix = `${i}:`
    const results: Record<string, QResult> = {}
    for (const [k, v] of Object.entries(state.results)) if (k.startsWith(prefix)) results[k.slice(prefix.length)] = v
    // 오늘 계획의 다른 묶음에 이미 들어 있는 문제는 변형 문제로 미리 쓰지 않음
    const reserved = new Set(plan.flatMap((p, j) => (p.kind === 'quiz' && j !== i ? p.questions : [])))
    const drill = item.kind === 'drill' ? item : null
    const base = item.kind === 'quiz' ? item.questions : []
    return (
      <QuizRunner
        key={i}
        base={base}
        order={state.order?.[i] ?? [...base, ...(state.extra?.[i] ?? [])]}
        results={results}
        mode={item.mode}
        sessionId={session.id}
        reserved={reserved}
        header={(pos, n) => (drill ? header(drill.role === 'first' ? drill.title : '섞어서 다시', drill.role === 'first' ? `${pos}번째 문제` : `${pos} / ${Math.max(pos, drill.n)}`) : header(item.title || MODE_NAME[item.mode], n ? `${pos} / ${n}` : undefined))}
        onResult={(k, r) => persist({ ...stateRef.current, results: { ...stateRef.current.results, [prefix + k]: r } })}
        onOrder={(ord) => persist({ ...stateRef.current, order: { ...stateRef.current.order, [i]: ord } })}
        onDone={advance}
        doneLabel={nextLabel}
        pickNext={drill ? (order, res) => nextDrill(drill, order, res, { cat: h.catalog, model: h.model, avoid: reserved }) : undefined}
      />
    )
  }
  if (item.kind === 'learn')
    return <LearnStep key={state.idx} item={item} page={state.qidx} header={header(item.again ? '설명부터 다시' : title(item.unit_key), `${item.again ? '다시' : '새 개념'} ${newKeys.indexOf(item.concept_key) + 1} / ${newKeys.length}`)} nextLabel={nextLabel} onPage={(n) => persist({ ...stateRef.current, qidx: n })} onDone={advance} />
  if (item.kind === 'cards') {
    const i = state.idx
    const prefix = `${i}#`
    const marks: Record<string, boolean> = {}
    for (const [k, v] of Object.entries(state.cards ?? {})) if (k.startsWith(prefix)) marks[k.slice(prefix.length)] = v
    return <CardsStep key={i} cat={h.catalog} cards={item.cards} results={marks} header={(count) => header(item.title, count || undefined)} nextLabel={nextLabel} onResult={(id, ok) => persist({ ...stateRef.current, cards: { ...stateRef.current.cards, [prefix + id]: ok } })} onDone={advance} />
  }
  if (item.kind === 'compare') return <CompareStep key={state.idx} cat={h.catalog} mix={item} header={header('헷갈린 것 비교')} nextLabel={nextItem?.kind === 'quiz' ? '구별하는 문제 풀기' : nextLabel} onDone={advance} />
  if (item.kind === 'past') return <PastStep session={session} header={header} nextLabel={nextLabel} onDone={advance} />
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
            const lines = quickLines(k, u?.unit ?? null)
            return (
              <div key={k}>
                <h2 className="mb-2 text-[18px] font-bold">{title(k)}</h2>
                <Bullets items={lines} />
              </div>
            )
          })}
        </div>
      )}
    </Focus>
  )
}

/** 새 개념 하나: 이야기 → 꼭 외울 것 (바로 다음에 쉬운 문제) */
function LearnStep({ item, page, header, nextLabel, onPage, onDone }: { item: Extract<PlanItem, { kind: 'learn' }>; page: number; header: ReactNode; nextLabel: string; onPage: (n: number) => void; onDone: () => void }) {
  const { catalog: cat, model } = useHistory()
  const lessons = cat.lessonsOf.get(item.concept_key) ?? []
  const c = cat.conceptMap.get(item.concept_key)
  const at = Math.min(page, Math.max(0, lessons.length - 1))
  const more = at + 1 < lessons.length
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [at])
  return (
    <Focus
      top={header}
      bottom={
        <button className="st-btn-main w-full" onClick={() => (more ? onPage(at + 1) : onDone())}>
          {more ? '이어서 읽기' : nextLabel}
        </button>
      }
    >
      <SaveLine />
      {lessons.length ? (
        <LessonPage key={at} lesson={lessons[at]} unitTitle={model.unitMap.get(item.unit_key)?.title} flow={item.open && at === 0 ? flowLine(item.unit_key) : undefined} again={item.again} />
      ) : c ? (
        <PlainConcept c={c} cat={cat} />
      ) : (
        <p className="st-body">이 개념의 자료를 찾지 못했어요. 다음으로 넘어가 주세요.</p>
      )}
    </Focus>
  )
}

/** 공식 기출 시험지 한 회: 누리집에서 받은 시험지를 풀고 답만 입력 */
function PastStep({ session, header, nextLabel, onDone }: { session: KhSession; header: (l: string, c?: string) => ReactNode; nextLabel: string; onDone: () => void }) {
  const h = useHistory()
  const nav = useNavigate()
  const mine = h.mockAttempts.filter((m) => m.kind === 'past' && (m.session_id === session.id || m.started_at >= session.started_at))
  const done = mine.find((m) => m.status === 'submitted')
  const running = h.mockAttempts.find((m) => m.status === 'in_progress')
  const taken = new Set(h.mockAttempts.filter((m) => m.kind === 'past').map((m) => m.round_key))
  const [no, setNo] = useState(() => String([81, 80, 79, 78, 77, 76, 75, 74].find((n) => !taken.has(`past-${n}`)) ?? ''))
  const num = Number(no.replace(/\D/g, ''))
  const start = () => {
    const row = newAttempt({ round_key: `past-${num}`, title: `제${num}회 심화 기출`, kind: 'past', duration_min: EXAM_MIN }, h.today, session.id)
    h.addMockAttempt(row)
    nav(`/history/mock/${row.id}`)
  }
  return (
    <Focus
      top={header('공식 기출 풀기')}
      bottom={
        done ? (
          <button className="st-btn-main w-full" onClick={onDone}>
            {nextLabel}
          </button>
        ) : (
          <div className="grid gap-2">
            <button className="st-btn-main w-full" disabled={!running && !num} onClick={() => (running ? nav(`/history/mock/${running.id}`) : start())}>
              {running ? '이어서 풀기' : '80분 시작하기'}
            </button>
            <button className="st-btn w-full" onClick={onDone}>
              오늘은 건너뛰기
            </button>
          </div>
        )
      }
    >
      <SaveLine />
      <h1 className="text-[24px] font-bold leading-snug">{done ? done.round_title : '실제 시험지로 한 회 풀어요'}</h1>
      {done ? (
        <p className="st-body mt-3">
          {done.score != null ? `${done.score}점으로 마쳤어요.` : '답안을 제출했어요. 정답표를 입력하면 채점돼요.'}{' '}
          <Link className="font-bold underline" style={{ color: 'var(--st-green)' }} to={`/history/mock/${done.id}`}>
            결과 보기
          </Link>
        </p>
      ) : (
        <>
          <ol className="st-body mt-4 list-decimal space-y-2 pl-6">
            <li>
              <a href={EXAM_PAST} target="_blank" rel="noreferrer" className="font-bold underline" style={{ color: 'var(--st-green)' }}>
                시험 누리집 기출문제
              </a>
              에서 심화 시험지를 받아요. 다른 화면으로 띄우거나 인쇄해도 좋아요.
            </li>
            <li>아래에 회차를 적고 시작하면 80분이 흘러요. 여기서는 답만 골라요.</li>
            <li>끝나면 공식 정답표로 채점하고, 점수가 실전 예상 점수에 들어가요.</li>
          </ol>
          <label className="mt-5 block text-[16px] font-semibold">
            몇 회 시험인가요?
            <input className="st-input font-normal" inputMode="numeric" value={no} onChange={(e) => setNo(e.target.value)} maxLength={4} />
          </label>
        </>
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

/** 오늘의 학습 결과: 무엇을 새로 배웠고, 무엇을 정말 아는지 */
export function SessionResult({ session }: { session: KhSession }) {
  const h = useHistory()
  const nav = useNavigate()
  const { model, catalog, today } = h
  const [more, setMore] = useState(false)
  const title = (k: string) => model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? k
  const rs = useMemo(() => Object.entries(session.state.results).map(([k, r]) => ({ key: k.slice(k.indexOf(':') + 1), r })), [session.state.results])
  const n = rs.length
  const sure = rs.filter((x) => x.r.correct && !x.r.hint && x.r.confidence !== 'guess' && x.r.confidence !== 'unsure').length
  const guess = rs.filter((x) => x.r.correct && x.r.confidence === 'guess').length
  const wrong = rs.filter((x) => !x.r.correct)
  const unsure = n - sure - guess - wrong.length
  // 끝까지 간 항목만 (중간에 마친 학습은 배운 데까지)
  const passed = session.plan.filter((_, i) => i < session.state.idx || session.status === 'done')
  const learned = [...new Set(passed.flatMap((p) => (p.kind === 'learn' && !p.again ? [p.concept_key] : [])))]
  const relearned = [...new Set(passed.flatMap((p) => (p.kind === 'learn' && p.again ? [p.concept_key] : [])))]
  const oldUnits = [...new Set(passed.flatMap((p) => (p.kind === 'quiz' && p.mode === 'check' && p.unit_key ? [p.unit_key] : p.kind === 'preview' ? [p.unit_key] : [])))]
  const concepts = useMemo(() => {
    const ks = new Set<string>()
    for (const x of rs) {
      const q = catalog.qmap.get(x.key)
      if (q) ks.add(q.concept_key)
    }
    return [...ks].map((k) => model.byKey.get(k)).filter((m): m is CM => !!m)
  }, [rs, catalog, model])
  const tomorrow = addDays(today, 1)
  const dueTomorrow = model.list.filter((m) => m.box > 0 && m.due && m.due <= tomorrow).length
  const next = newConcepts(model, catalog)[0]
  const name = (k: string) => catalog.conceptMap.get(k)?.title ?? ''
  const facts: [string, string, string][] = [
    ['외운 개념', `${model.memorized}개`, '다른 날 다시 확신하고 맞힌 개념만 세요'],
    ['내일 복습', `${dueTomorrow}개`, ''],
    ['다음에 배울 개념', next ? next.c.title : '모두 배웠어요', next ? title(next.c.unit_key) : ''],
  ]
  return (
    <div className="st-page mx-auto max-w-2xl space-y-4">
      <SaveLine />
      <div>
        <h1 className="pt-2 text-[26px] font-bold leading-tight">오늘 학습을 마쳤어요</h1>
        <p className="st-sub mt-1.5 text-[16px] leading-relaxed">
          {learned.length || relearned.length ? `${[learned.length ? `새 개념 ${learned.length}개를 배웠고` : '', relearned.length ? `지난 개념 ${relearned.length}개를 설명부터 다시 봤어요` : ''].filter(Boolean).join(' ').replace(/배웠고$/, '배웠어요')}. ${[...learned, ...relearned].slice(0, 4).map(name).filter(Boolean).join(', ')}${learned.length + relearned.length > 4 ? ' 등' : ''}` : oldUnits.length ? `‘${oldUnits.map(title).join('’, ‘')}’을 공부했어요` : n ? '배운 내용을 다시 확인했어요' : '계획한 학습을 모두 끝냈어요'}
        </p>
      </div>
      {n > 0 && (
        <Panel>
          <PanelHead title={`푼 문제 ${n}개 중 확신하고 맞힌 문제 ${sure}개`} sub="찍어서 맞힌 문제는 실력으로 세지 않고 새 문제로 다시 확인해요" />
          <SkillBar skill={{ n, sure, unsure, guess, wrong: wrong.length }} />
        </Panel>
      )}
      <Panel>
        <dl>
          {facts.map(([k, v, note]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-t py-3 first:border-t-0 first:pt-0 last:pb-0" style={{ borderColor: 'var(--st-line)' }}>
              <dt>
                <span className="text-[16px]">{k}</span>
                {note && <span className="st-sub block text-[14px]">{note}</span>}
              </dt>
              <dd className="text-right text-[18px] font-bold leading-snug">{v}</dd>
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
          <PanelHead title={`틀린 문제 ${wrong.length}개`} sub="내일 복습에 새 문제로 다시 나와요" />
          <ul className="space-y-4">
            {wrong.slice(0, more ? 999 : 5).map(({ key }, i) => {
              const q = catalog.qmap.get(key)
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
          {wrong.length > 5 && !more && (
            <button className="st-link mt-1" onClick={() => setMore(true)}>
              {wrong.length - 5}개 더 보기
            </button>
          )}
        </Panel>
      )}
      {concepts.length > 0 && (
        <details className="st-panel group">
          <summary className="flex min-h-[32px] items-center text-[17px] font-bold">
            오늘 다룬 개념 {concepts.length}개
            <ChevronDown size={20} className="ml-auto transition-transform group-open:rotate-180" style={{ color: 'var(--st-sub)' }} aria-hidden />
          </summary>
          <ul className="mt-2">
            {concepts.map((m) => (
              <li key={m.key}>
                <Link to={`/history/practice?concept=${m.key}`} className="st-row text-[16px]">
                  <span className="min-w-0 flex-1 leading-snug">
                    {m.c.title}
                    {m.due && <span className="st-sub block text-[14px] tabular-nums">다음 복습 {fmtMD(m.due)}</span>}
                  </span>
                  <span className={cx('st-tag', m.memorized || m.status === 'mastered' ? 'st-tag-green' : m.weak ? 'st-tag-red' : '')}>{m.status === 'mastered' ? STATUS_LABEL.mastered : m.memorized ? '외움' : STATUS_LABEL[m.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
