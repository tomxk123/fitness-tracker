// 연표 — 시대에서 시대로 이어지는 흐름 · 인물과 사건의 관계 · 가리고 떠올리기
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { cx } from '../components/ui'
import { KH_STEPS } from './curriculum'
import { ERA_FLOW, OUTLINE } from './content/outline'
import { LinkFlow, TimelineList, outlineRelations, unitEntries, type TimelineEntry } from './lesson'
import { useHistory } from './useHistory'
import { Panel, StudyTabs, useGate } from './ui'

export default function TimelinePage() {
  const h = useHistory()
  const gate = useGate()
  const [params, setParams] = useSearchParams()
  const [hide, setHide] = useState(false)
  const { model } = h
  const current = model.units.find((u) => !u.learned)?.def.step ?? 1
  const step = Math.min(9, Math.max(1, Number(params.get('era')) || Math.min(9, current)))
  const view = params.get('view') === 'people' ? 'people' : 'time'
  const set = (era: number, v = view) => {
    setParams(v === 'people' ? { era: String(era), view: 'people' } : { era: String(era) }, { replace: true })
    window.scrollTo({ top: 0 })
  }
  const units = useMemo(() => model.units.filter((u) => u.def.step === step), [model.units, step])
  const items = useMemo<TimelineEntry[]>(() => {
    // 같은 사건이 단원마다 겹치면 한 번만
    const seen = new Set<string>()
    return units
      .flatMap((u) => unitEntries(u.key, u.unit))
      .filter((e) => {
        const k = `${e.year}|${e.label.replace(/\s/g, '').slice(0, 8)}`
        if (seen.has(k)) return false
        seen.add(k)
        return true
      })
  }, [units])
  if (gate) return <>{gate}</>
  const era = KH_STEPS[step - 1]
  const prev = step > 1 ? KH_STEPS[step - 2] : null
  const next = step < 9 ? KH_STEPS[step] : null

  return (
    <div className="mx-auto max-w-3xl">
      <StudyTabs />
      <div className="st-slide -mx-4 mb-4 overflow-x-auto px-4">
        <div className="flex min-w-max gap-2" role="tablist" aria-label="시대">
          {KH_STEPS.slice(0, 9).map((s) => (
            <button key={s.step} role="tab" aria-selected={s.step === step} onClick={() => set(s.step)} className="min-h-[44px] rounded-full border-2 px-4 text-[15px]" style={s.step === step ? { background: 'var(--st-navy)', borderColor: 'var(--st-navy)', color: 'var(--st-on)', fontWeight: 700 } : { borderColor: 'var(--st-line)', background: 'var(--st-card)' }}>
              {s.short}
            </button>
          ))}
        </div>
      </div>

      {prev && (
        <button className="mb-3 grid w-full grid-cols-[20px_1fr] gap-3 text-left" onClick={() => set(prev.step)}>
          <span className="w-[3px] justify-self-center rounded-full" style={{ background: 'var(--st-green)' }} aria-hidden />
          <span className="st-sub py-1 text-[15px] leading-relaxed">
            <b style={{ color: 'var(--st-ink)' }}>앞 시대 {prev.short}에서</b> {ERA_FLOW[prev.step].next}
          </span>
        </button>
      )}

      <Panel>
        <header className="mb-4">
          <h1 className="text-[22px] font-bold leading-snug">{era.title}</h1>
          <p className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--st-green)' }}>
            {era.years}
          </p>
          <p className="mt-1.5 text-[16px] leading-relaxed">{ERA_FLOW[step].core}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl p-1" style={{ background: 'var(--st-soft)' }} role="tablist" aria-label="보기 방식">
              {(
                [
                  ['time', '연표'],
                  ['people', '인물과 사건'],
                ] as const
              ).map(([v, l]) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => set(step, v)} className={cx('min-h-[40px] rounded-lg px-4 text-[15px]', view === v ? 'font-bold' : 'st-sub')} style={view === v ? { background: 'var(--st-card)' } : undefined}>
                  {l}
                </button>
              ))}
            </div>
            {view === 'time' && (
              <button className="st-link ml-auto text-[15px]" aria-pressed={hide} onClick={() => setHide((v) => !v)}>
                {hide ? <Eye size={17} /> : <EyeOff size={17} />}
                {hide ? '모두 보기' : '가리고 떠올리기'}
              </button>
            )}
          </div>
        </header>
        {view === 'time' ? (
          <TimelineList key={`${step}-${hide}`} items={items} hide={hide} />
        ) : (
          <div className="space-y-8">
            {units.map((u) => {
              const rel = u.unit?.relations.length ? u.unit.relations : outlineRelations(OUTLINE[u.key])
              return rel.length ? (
                <section key={u.key}>
                  <h2 className="mb-3 text-[17px] font-bold">
                    <Link to={`/history/unit/${u.key}`} className="underline-offset-4 hover:underline">
                      {u.title}
                    </Link>
                  </h2>
                  <LinkFlow items={rel} />
                </section>
              ) : null
            })}
          </div>
        )}
      </Panel>

      {next && (
        <button className="mt-3 grid w-full grid-cols-[20px_1fr] gap-3 text-left" onClick={() => set(next.step)}>
          <span className="w-[3px] justify-self-center rounded-full" style={{ background: 'var(--st-line)' }} aria-hidden />
          <span className="st-sub py-1 text-[15px] leading-relaxed">
            {ERA_FLOW[step].next} <b style={{ color: 'var(--st-green)' }}>{next.short} 연표 보기</b>
          </span>
        </button>
      )}
    </div>
  )
}
