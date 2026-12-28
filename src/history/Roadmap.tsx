// 시대 로드맵 — 51개 단원을 시대 순서로. 단원을 누르면 핵심 요약이 바로 펼쳐짐
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { cx } from '../components/ui'
import { KH_STEPS } from './curriculum'
import { ERA_FLOW } from './content/outline'
import { type UnitStatus, type UnitView, UNIT_STATUS_LABEL } from './model'
import { Bullets, quickLines } from './lesson'
import { useHistory } from './useHistory'
import { Panel, SaveLine, StatusMark, StudyTabs, Weight, statusText, useGate } from './ui'

const ORDER: UnitStatus[] = ['done', 'review', 'learning', 'todo', 'preparing']
const MEANING: Record<UnitStatus, string> = {
  done: '단원의 모든 개념을 배움',
  review: '모두 배웠지만 약한 개념이 있거나 절반 이상이 복습할 때가 됨',
  learning: '개념을 하나씩 배우는 중',
  todo: '아직 시작 전',
  preparing: '설명과 문제를 불러오지 못함',
}

export default function Roadmap() {
  const h = useHistory()
  const gate = useGate()
  const [params, setParams] = useSearchParams()
  const { model } = h
  const openKey = params.get('open')
  const [help, setHelp] = useState(false)
  const { hash } = useLocation()
  const next = model.units.find((u) => !u.learned) ?? null
  const counts = useMemo(() => {
    const c: Record<UnitStatus, number> = { done: 0, review: 0, learning: 0, todo: 0, preparing: 0 }
    for (const u of model.units) c[u.status] += 1
    return c
  }, [model.units])

  // 단원(?open=)이나 시대(#era-n)를 가리켜 들어왔으면 그 자리로
  const loading = !!gate
  useEffect(() => {
    if (loading) return
    const id = openKey ? `u-${openKey}` : hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView({ block: openKey ? 'center' : 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, hash])

  if (gate) return <>{gate}</>
  const toggle = (k: string) => setParams(openKey === k ? {} : { open: k }, { replace: true })

  return (
    <div className="mx-auto max-w-3xl">
      <StudyTabs />
      <SaveLine />
      <h1 className="text-[24px] font-bold leading-tight">
        {model.units.length}단원 중 {model.learnedUnits}단원을 배웠어요
      </h1>
      <p className="st-sub mt-1.5 text-[16px] leading-relaxed">
        단원 안의 개념을 모두 배우면 완료로 바뀌고, 며칠 뒤에도 처음 보는 어려운 문제를 맞히면 숙달이 돼요. 지금 외운 개념은 {model.memorized}개, 숙달한 단원은 {model.masteredUnits}개예요.
      </p>

      <EraMap units={model.units} nextKey={next?.key ?? null} />

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        {ORDER.filter((s) => s !== 'preparing' || counts[s] > 0).map((s) => (
          <span key={s} className={cx('inline-flex items-center gap-1.5 text-[15px]', !counts[s] && 'opacity-60')}>
            <StatusMark status={s} size={18} />
            {UNIT_STATUS_LABEL[s]} <b className="tabular-nums">{counts[s]}</b>
          </span>
        ))}
      </div>
      <button className="st-link text-[14px]" style={{ color: 'var(--st-sub)' }} aria-expanded={help} onClick={() => setHelp((v) => !v)}>
        표시 설명 {help ? '접기' : '보기'}
      </button>
      {help && (
        <dl className="mb-2 space-y-1.5 rounded-xl p-4 text-[15px]" style={{ background: 'var(--st-soft)' }}>
          {ORDER.filter((s) => s !== 'preparing' || counts[s] > 0).map((s) => (
            <div key={s} className="flex gap-2">
              <dt className="flex w-32 shrink-0 items-center gap-1.5 font-semibold">
                <StatusMark status={s} size={17} />
                {UNIT_STATUS_LABEL[s]}
              </dt>
              <dd className="st-sub">{MEANING[s]}</dd>
            </div>
          ))}
          <div className="flex gap-2">
            <dt className="flex w-32 shrink-0 items-center gap-1.5 pl-1 font-semibold">
              <StatusMark status="done" mastered size={14} />
              숙달
            </dt>
            <dd className="st-sub">단원의 모든 개념을 처음 보는 어려운 문제로, 날짜를 두고 확인함</dd>
          </div>
          <div className="flex gap-2">
            <dt className="flex w-32 shrink-0 items-center gap-1.5 font-semibold">
              <Weight n={3} />
              중요도
            </dt>
            <dd className="st-sub">별이 많을수록 시험에 자주 나오는 내용이에요. 출제 횟수를 센 값이 아니라 사이트가 정한 기준이에요</dd>
          </div>
        </dl>
      )}

      <div className="mt-4">
        {KH_STEPS.map((s, i) => {
          const units = model.units.filter((u) => u.def.step === s.step)
          const learned = units.filter((u) => u.learned).length
          const flow = ERA_FLOW[s.step]
          return (
            <section key={s.step} id={`era-${s.step}`} aria-labelledby={`era-h-${s.step}`} className="scroll-mt-16">
              <Panel>
                <header className="flex items-baseline justify-between gap-3">
                  <h2 id={`era-h-${s.step}`} className="text-[20px] font-bold leading-snug">
                    {s.title}
                  </h2>
                  <span className="st-sub shrink-0 text-[15px] tabular-nums">
                    {learned}/{units.length}
                  </span>
                </header>
                <p className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--st-green)' }}>
                  {s.years}
                </p>
                <p className="mt-1.5 text-[16px] leading-relaxed">{flow.core}</p>
                <ul className="mt-2">
                  {units.map((u) => (
                    <UnitRow key={u.key} u={u} open={openKey === u.key} isNext={next?.key === u.key} onToggle={() => toggle(u.key)} />
                  ))}
                </ul>
              </Panel>
              {i < KH_STEPS.length - 1 && (
                <div className="grid grid-cols-[20px_1fr] gap-3 px-4 py-1 sm:px-5">
                  <span className="w-[3px] justify-self-center rounded-full" style={{ background: learned === units.length ? 'var(--st-green)' : 'var(--st-line)' }} aria-hidden />
                  <p className="st-sub py-3 text-[15px] leading-relaxed">{flow.next}</p>
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

const FILL: Record<UnitStatus, string> = { done: 'var(--st-green)', review: 'var(--st-ambermark)', learning: 'var(--st-green)', todo: 'var(--st-sub)', preparing: 'var(--st-line)' }

/** 한눈에 보는 시대 지도 — 칸 하나가 단원 하나. 시대를 누르면 그 자리로 이동 */
function EraMap({ units, nextKey }: { units: UnitView[]; nextKey: string | null }) {
  const go = (step: number) => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document.getElementById(`era-${step}`)?.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' })
  }
  return (
    <nav aria-label="시대로 이동" className="mt-4">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {KH_STEPS.map((s) => {
          const xs = units.filter((u) => u.def.step === s.step)
          const learned = xs.filter((u) => u.learned).length
          const here = xs.some((u) => u.key === nextKey)
          return (
            <li key={s.step}>
              <button
                onClick={() => go(s.step)}
                aria-label={`${s.short}, ${xs.length}단원 중 ${learned}단원 배움${here ? ', 지금 배우는 시대' : ''}`}
                aria-current={here ? 'step' : undefined}
                className="block min-h-[60px] w-full rounded-xl border-2 px-3 py-2 text-left"
                style={{ background: 'var(--st-card)', borderColor: here ? 'var(--st-green)' : 'var(--st-line)' }}
              >
                <span className="flex items-baseline justify-between gap-1">
                  <span className="text-[15px] font-bold">{s.short}</span>
                  <span className="st-sub text-[14px] tabular-nums">
                    {learned}/{xs.length}
                  </span>
                </span>
                <span className="mt-1.5 flex gap-[3px]" aria-hidden>
                  {xs.map((u) => (
                    <span key={u.key} className="relative h-2 flex-1 overflow-hidden rounded-[3px]" style={{ background: u.status === 'learning' ? 'var(--st-line)' : u.status === 'todo' ? 'transparent' : FILL[u.status], boxShadow: u.status === 'todo' ? 'inset 0 0 0 1.5px var(--st-sub)' : undefined }}>
                      {u.status === 'learning' && <span className="absolute inset-y-0 left-0 w-1/2" style={{ background: FILL.learning }} />}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function UnitRow({ u, open, isNext, onToggle }: { u: UnitView; open: boolean; isNext: boolean; onToggle: () => void }) {
  const lines = open ? quickLines(u.key, u.unit) : null
  const known = u.concepts.filter((m) => m.memorized).length
  const note = u.learned
    ? `개념 ${u.concepts.length}개 중 ${known}개 외움${u.due ? `, 오늘 복습 ${u.due}개` : ''}${u.weak ? `, 약한 개념 ${u.weak}개` : ''}`
    : u.doneN > 0
      ? `개념 ${u.teachN}개 중 ${u.doneN}개 배움`
      : u.def.scope
  return (
    <li id={`u-${u.key}`} className="border-t" style={{ borderColor: 'var(--st-line)' }}>
      <button aria-expanded={open} onClick={onToggle} className="flex min-h-[60px] w-full items-center gap-3 py-2.5 text-left">
        <StatusMark status={u.status} mastered={u.mastered} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[17px] font-semibold leading-snug">{u.title}</span>
            <Weight n={u.def.weight} />
            {isNext && <span className="st-tag st-tag-green">다음에 배울 단원</span>}
          </span>
          <span className="st-sub block text-[14px] leading-snug">
            <span className="sr-only">{statusText(u)}. </span>
            {note}
          </span>
        </span>
        <ChevronDown size={20} className={cx('shrink-0 transition-transform', open && 'rotate-180')} style={{ color: 'var(--st-sub)' }} aria-hidden />
      </button>
      {open && lines && (
        <div className="pb-4">
          {lines.length ? <Bullets items={lines} /> : <p className="st-sub text-[15px]">아직 요약이 없어요.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={`/history/unit/${u.key}`} className="st-btn">
              개념별 설명 보기
            </Link>
            {u.ready && (
              <Link to={`/history/practice?unit=${u.key}`} className="st-btn">
                문제 풀기
              </Link>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
