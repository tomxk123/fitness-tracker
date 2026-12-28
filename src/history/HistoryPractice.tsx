// 골라서 풀기 — 단원 / 개념 / 약한 개념 / 모의고사 오답 / 암기카드. 새로고침해도 이어짐 (문제 결과는 숙달도와 복습일에 반영, 암기카드는 스스로 점검용)
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { cx } from '../components/ui'
import { STATUS_LABEL, mockQKey, type CM } from './model'
import { diffDays } from '../lib/date'
import { CardsStep } from './learn'
import { cardFor, makePicker, pickFor, take } from './plan'
import { useHistory } from './useHistory'
import { QuizRunner } from './quiz'
import { ExitButton, LoadingPage, Panel, PanelHead, Problem, SaveLine, useGate } from './ui'
import type { CardRef, QResult } from './types'

const MAX_Q = 12
interface Saved {
  day: string
  round: number
  keys: string[]
  order: string[]
  results: Record<string, QResult>
  done: boolean
}

export default function HistoryPractice() {
  const gate = useGate()
  const { mockLoading } = useHistory()
  const [params] = useSearchParams()
  if (gate) return <>{gate}</>
  if (params.get('mock') && mockLoading) return <LoadingPage /> // 틀린 문항을 다 불러온 뒤에
  if (params.get('cards')) return <CardPractice key={params.toString()} of={params.get('cards')!} />
  return <Practice key={params.toString()} />
}

/** 암기카드만 넘겨 보기: 단원 키 또는 'review'(약한 것 → 복습일 → 최근에 배운 것) */
function CardPractice({ of }: { of: string }) {
  const { model, catalog, today } = useHistory()
  const nav = useNavigate()
  const [marks, setMarks] = useState<Record<string, boolean>>({})
  const [round, setRound] = useState(0)
  const unit = model.unitMap.get(of)
  const cards = useMemo(() => {
    const cms = unit ? unit.concepts : [...model.weak, ...model.due, ...model.list.filter((m) => m.attempts > 0).sort((a, b) => (b.lastOn ?? '').localeCompare(a.lastOn ?? '') || a.mastery - b.mastery)].filter((m, i, xs) => xs.findIndex((z) => z.key === m.key) === i)
    const turn = Math.max(0, diffDays(today, '2026-01-01')) + round
    const out: CardRef[] = []
    if (unit) for (const m of cms) (catalog.lessonsOf.get(m.key) ?? []).forEach((l, i) => l.must.forEach((_, j) => out.push([m.key, 'must', `${i}.${j}`])))
    else for (const m of cms.slice(0, 20)) out.push(...[cardFor(catalog, m.key, turn)].filter((c): c is CardRef => !!c))
    return out
    // 카드를 넘기는 동안에는 목록을 바꾸지 않음
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [of, round])
  const back = unit ? `/history/unit/${of}` : '/history/notes'
  if (!cards.length)
    return (
      <Problem
        title="아직 볼 카드가 없어요"
        action={
          <Link to="/study" className="st-btn">
            공부 화면으로
          </Link>
        }
      >
        개념을 하나라도 배우면 여기에 카드가 쌓여요.
      </Problem>
    )
  return (
    <CardsStep
      key={round}
      cat={catalog}
      cards={cards}
      results={marks}
      header={(count) => (
        <div className="flex items-center gap-1">
          <ExitButton onClick={() => nav(back)} />
          <div className="min-w-0 flex-1 truncate text-[16px] font-bold">{unit ? unit.title : '암기카드'}</div>
          <span className="st-sub text-[15px] tabular-nums">{count}</span>
        </div>
      )}
      nextLabel={unit ? '단원으로 돌아가기' : '다른 카드로 한 번 더'}
      onResult={(id, ok) => setMarks((m) => ({ ...m, [id]: ok }))}
      onDone={() => {
        if (unit) return nav(back)
        setMarks({})
        setRound((n) => n + 1)
      }}
    />
  )
}

function Practice() {
  const h = useHistory()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const unit = params.get('unit')
  const concept = params.get('concept')
  const mock = params.get('mock')
  const store = `kh-practice:${params.toString()}`
  const { model, catalog, today } = h

  const { title, back } = useMemo(() => {
    if (concept) return { title: catalog.conceptMap.get(concept)?.title ?? '개념 연습', back: `/history/unit/${catalog.conceptMap.get(concept)?.unit_key ?? ''}?concept=${concept}` }
    if (unit) return { title: model.unitMap.get(unit)?.title ?? '단원 연습', back: `/history/unit/${unit}` }
    if (mock) return { title: '모의고사 오답 다시 풀기', back: `/history/mock/${mock}` }
    return { title: '약한 개념만 풀기', back: '/history/notes' }
  }, [concept, unit, mock, catalog, model])

  const build = (round: number): Saved => {
    let keys: string[] = []
    if (mock) {
      const a = h.mockAttempts.find((m) => m.id === mock)
      keys = (a?.result?.items ?? []).filter((i) => !i.correct || i.guessed).map((i) => mockQKey(a!.round_key, i.no)).filter((k) => catalog.qmap.has(k))
    } else {
      const cms = concept ? [model.byKey.get(concept)] : unit ? (model.unitMap.get(unit)?.concepts ?? []) : model.weak
      const list = cms.filter((m): m is CM => !!m)
      const per = list.length === 1 ? 6 : list.length <= 3 ? 3 : 2
      const pick = makePicker(model, h.attempts, per)
      for (let i = 0; i < per && keys.length < MAX_Q; i++)
        for (const cm of list) {
          if (keys.length >= MAX_Q) break
          const q = pickFor(cm, catalog, pick, { level: Math.min(4, cm.level + (i % 2)) })
          if (!q) continue
          keys.push(q.question_key)
          take(pick, q)
        }
    }
    return { day: today, round, keys, order: keys, results: {}, done: false }
  }
  const [st, setSt] = useState<Saved>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(store) ?? 'null') as Saved | null
      if (v && v.day === today && !v.done && v.keys.some((k) => catalog.qmap.has(k))) return v
    } catch {
      /* 무시 */
    }
    return build(0)
  })
  const save = (f: (s: Saved) => Saved) =>
    setSt((s) => {
      const n = f(s)
      try {
        if (n.done) localStorage.removeItem(store)
        else localStorage.setItem(store, JSON.stringify(n))
      } catch {
        /* 무시 */
      }
      return n
    })

  if (!st.keys.length)
    return (
      <Problem
        title={concept || unit ? '아직 풀 수 있는 문제가 없어요' : mock ? '다시 풀 문제가 없어요' : '지금 표시된 약한 개념이 없어요'}
        action={
          <Link to="/study" className="st-btn">
            공부 화면으로
          </Link>
        }
      >
        {concept || unit ? '문제가 등록되면 여기서 바로 풀 수 있어요.' : '틀리거나 찍은 문제가 생기면 여기에 모여요.'}
      </Problem>
    )

  if (st.done) {
    const rs = Object.values(st.results)
    const ok = rs.filter((r) => r.correct).length
    const cs = [...new Set(st.order.map((k) => catalog.qmap.get(k)?.concept_key).filter(Boolean))].map((k) => model.byKey.get(k!)).filter((m): m is CM => !!m)
    return (
      <div className="st-page mx-auto max-w-2xl space-y-4">
        <SaveLine />
        <div>
          <h1 className="pt-2 text-[26px] font-bold leading-tight">
            {rs.length}문제 중 {ok}문제를 맞혔어요
          </h1>
          <p className="st-sub mt-1.5 text-[16px]">{title}</p>
        </div>
        {cs.length > 0 && (
          <Panel>
            <PanelHead title="개념별 상태" />
            <ul>
              {cs.map((m) => (
                <li key={m.key} className="st-row text-[16px]">
                  <span className="min-w-0 flex-1 truncate">{m.c.title}</span>
                  <span className={cx('st-tag', m.status === 'mastered' || m.memorized ? 'st-tag-green' : m.weak ? 'st-tag-red' : '')}>{m.status !== 'mastered' && m.memorized ? '외움' : STATUS_LABEL[m.status]}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="st-btn-main" onClick={() => nav('/study')}>
            공부 화면으로
          </button>
          {!mock && (
            <button className="st-btn" onClick={() => save(() => build(st.round + 1))}>
              다른 문제로 한 번 더
            </button>
          )}
        </div>
      </div>
    )
  }
  return (
    <QuizRunner
      key={st.round}
      base={st.keys}
      order={st.order}
      results={st.results}
      mode={mock ? 'review' : 'practice'}
      sessionId={null}
      reserved={new Set()}
      header={(pos, n) => (
        <div className="flex items-center gap-1">
          <ExitButton onClick={() => nav(back)} />
          <div className="min-w-0 flex-1 truncate text-[16px] font-bold">{title}</div>
          <span className="st-sub text-[15px] tabular-nums">
            {pos} / {n}
          </span>
        </div>
      )}
      onResult={(k, r) => save((s) => ({ ...s, results: { ...s.results, [k]: r } }))}
      onOrder={(order) => save((s) => ({ ...s, order }))}
      onDone={() => save((s) => ({ ...s, done: true }))}
      doneLabel="결과 보기"
    />
  )
}
