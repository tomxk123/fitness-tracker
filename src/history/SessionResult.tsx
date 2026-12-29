// 학습을 마친 화면 — 오늘 무엇이 늘었는지: 몰랐다가 알게 된 것 · 새로 배운 · 외운 · 아직 헷갈리는 개념 · 풀이 속도
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, ChevronDown } from 'lucide-react'
import { cx } from '../components/ui'
import { addDays, fmtMD } from '../lib/date'
import { coreOf, type Core } from './core'
import { UNIT_DEF_MAP } from './curriculum'
import { chainsOf, missedResult, servedBefore, sureResult, type Chain } from './drill'
import type { Catalog } from './engine'
import { similar } from './gen'
import { STATUS_LABEL, buildConceptModel, type CM, type Skill } from './model'
import { newConcepts } from './plan'
import { Panel, PanelHead, SaveLine, SkillBar } from './ui'
import { useHistory } from './useHistory'
import type { KhAttempt, KhSession, QResult } from './types'

const short = (t: string) => t.split(/ — |: /)[0]
function skillOfResults(rs: QResult[]): Skill {
  const k: Skill = { n: rs.length, sure: 0, unsure: 0, guess: 0, wrong: 0, blank: 0 }
  for (const r of rs) k[!r.correct ? (r.chosen == null ? 'blank' : 'wrong') : r.confidence === 'guess' ? 'guess' : r.confidence === 'unsure' || r.hint ? 'unsure' : 'sure'] += 1
  return k
}
/** 한 문제를 푸는 데 걸린 평균 시간(초). 자리를 비운 것 같은 긴 기록은 2분까지만 셈 */
const meanSec = (xs: KhAttempt[]) => {
  const ts = xs.filter((a) => a.time_ms).map((a) => Math.min(120, a.time_ms! / 1000))
  return ts.length ? ts.reduce((a, b) => a + b, 0) / ts.length : null
}
/** 외울 것 한 줄 */
interface Fact {
  id: string
  core: Core
}
/** 같은 이름에 대해 같은 내용을 말만 바꾼 것 (최무선 → 화통도감 → 진포 · 최무선 → 화통도감을 두고 진포에서 왜구를 물리친 인물) */
const sameFact = (a: Core, b: Core) => {
  if (a.line || b.line || a.main.length !== 1 || b.main.length !== 1) return false
  const [x, y] = [a.main[0], b.main[0]]
  return x.who === y.who && Math.min(x.key.length, y.key.length) >= 6 && similar(x.key, y.key) >= 0.6
}
/** 한 사실을 여러 방식으로 물었으면 한 줄만 (skip에 이미 있는 것도 뺌) */
function factsOf(chains: Chain[], cat: Catalog, skip: Fact[] = []): Fact[] {
  const out: Fact[] = []
  for (const c of chains) {
    const core = coreOf(c.last.q, null, cat)
    const id = core.line ?? core.main.map((x) => `${x.who} ${x.key}`).join(' / ')
    if (![...skip, ...out].some((x) => x.id === id || sameFact(x.core, core))) out.push({ id, core })
  }
  return out
}
const secText = (v: number) => `${v < 10 ? (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '') : Math.round(v)}초`

export function SessionResult({ session }: { session: KhSession }) {
  const h = useHistory()
  const nav = useNavigate()
  const { model, catalog, today } = h
  const title = (k: string) => model.unitMap.get(k)?.title ?? UNIT_DEF_MAP.get(k)?.title ?? k
  const name = (k: string) => short(catalog.conceptMap.get(k)?.title ?? '')
  const served = useMemo(() => servedBefore(session.plan, session.state, session.plan.length, catalog), [session.plan, session.state, catalog])
  const results = Object.values(session.state.results)
  const n = results.length
  const skill = skillOfResults(results)
  const outTime = results.filter((r) => r.out === 'time').length
  const outUnknown = results.filter((r) => r.out === 'unknown').length

  // 오늘 모른 사실 가운데: 다시 물었을 때 확신하고 맞힌 것 / 끝까지 못 맞힌 것
  const chains = useMemo(() => chainsOf(served), [served])
  const { gained, left } = useMemo(() => {
    const left = factsOf(chains.filter((c) => missedResult(c.last.r)).sort((a, b) => b.last.q.importance - a.last.q.importance), catalog)
    return { left, gained: factsOf(chains.filter((c) => c.misses > 0 && sureResult(c.last.r)).sort((a, b) => b.run - a.run || b.last.q.importance - a.last.q.importance), catalog, left) }
  }, [chains, catalog])

  // 끝까지 간 항목만 (중간에 마친 학습은 배운 데까지)
  const passed = session.plan.filter((_, i) => i < session.state.idx || session.status === 'done')
  const learned = [...new Set(passed.flatMap((p) => (p.kind === 'learn' && !p.again ? [p.concept_key] : [])))]
  const relearned = [...new Set(passed.flatMap((p) => (p.kind === 'learn' && p.again ? [p.concept_key] : [])))]
  const oldUnits = [...new Set(passed.flatMap((p) => (p.kind === 'quiz' && p.mode === 'check' && p.unit_key ? [p.unit_key] : p.kind === 'preview' ? [p.unit_key] : [])))]
  const concepts = useMemo(() => [...new Set(served.map((s) => s.q.concept_key))].map((k) => model.byKey.get(k)).filter((m): m is CM => !!m), [served, model])
  // 이 학습을 시작하기 전에는 외운 개념이 아니었는데 이제 외운 개념이 된 것
  const memorized = useMemo(
    () => concepts.filter((m) => m.memorized && !buildConceptModel(m.c, m.ev.filter((e) => e.at < session.started_at), catalog, model.seen, undefined).memorized),
    [concepts, session.started_at, catalog, model.seen],
  )
  const shaky = concepts.filter((m) => m.weak || m.verify)

  // 지난 학습과 견줌 (두 번 모두 20문제 이상 풀었을 때만)
  const mine = useMemo(() => h.attempts.filter((a) => a.session_id === session.id), [h.attempts, session.id])
  const prev = useMemo(() => {
    const s = [...h.sessions].reverse().find((x) => x.status === 'done' && x.id !== session.id && x.started_at < session.started_at && Object.keys(x.state.results).length >= 20)
    return s ? { skill: skillOfResults(Object.values(s.state.results)), sec: meanSec(h.attempts.filter((a) => a.session_id === s.id)) } : null
  }, [h.sessions, h.attempts, session.id, session.started_at])
  const avg = meanSec(mine)
  const pct = (k: Skill) => Math.round((k.sure / Math.max(1, k.n)) * 100)

  const tomorrow = addDays(today, 1)
  const dueTomorrow = model.list.filter((m) => m.box > 0 && m.due && m.due <= tomorrow).length
  const next = newConcepts(model, catalog)[0]
  const cells: { label: string; value: string; note?: string }[] = [
    { label: '푼 문제', value: `${n}개`, note: prev ? `지난번 ${prev.skill.n}개` : undefined },
    { label: '한 문제 평균', value: avg != null ? secText(avg) : '기록 없음', note: prev?.sec != null && n >= 20 ? `지난번 ${secText(prev.sec)}` : undefined },
    { label: '시간 초과', value: `${outTime}번`, note: outUnknown ? `모르겠어요 ${outUnknown}번` : undefined },
  ]
  const intro = gained.length
    ? `아까 몰랐던 것 ${gained.length}개를 다시 맞혔어요`
    : learned.length
      ? `새 개념 ${learned.length}개를 배웠어요`
      : oldUnits.length
        ? `‘${oldUnits.map(title).join('’, ‘')}’을 공부했어요`
        : n
          ? '배운 내용을 다시 확인했어요'
          : '계획한 학습을 모두 끝냈어요'
  return (
    <div className="st-page mx-auto max-w-2xl space-y-4">
      <SaveLine />
      <div>
        <h1 className="pt-2 text-[26px] font-bold leading-tight">오늘 학습을 마쳤어요</h1>
        <p className="st-sub mt-1.5 text-[16px] leading-relaxed">{intro}</p>
      </div>

      {gained.length > 0 && (
        <Panel>
          <PanelHead title={`오늘 몰랐다가 알게 된 것 ${gained.length}개`} sub="내일 복습에서 한 번 더 확인해요" />
          <Facts facts={gained} first={5} mark />
        </Panel>
      )}

      <Panel className="!py-1.5">
        <Group label="새로 배운 개념" keys={learned} name={name} />
        {relearned.length > 0 && <Group label="설명부터 다시 본 개념" keys={relearned} name={name} />}
        <Group label="오늘 외운 개념" note="배운 날이 아닌 날에 확신하고 맞혔어요" keys={memorized.map((m) => m.key)} name={name} empty="배운 날이 아닌 날에 다시 맞혀야 외운 개념이 돼요" />
        <Group label="아직 헷갈리는 개념" keys={shaky.map((m) => m.key)} name={name} link empty={n ? '없어요' : undefined} />
      </Panel>

      {n > 0 && (
        <Panel>
          <dl className="grid grid-cols-3">
            {cells.map((c, i) => (
              <div key={c.label} className={cx('min-w-0', i ? 'border-l pl-3.5' : 'pr-2')} style={{ borderColor: 'var(--st-line)' }}>
                <dt className="st-sub text-[14px]">{c.label}</dt>
                <dd>
                  <span className="block text-[21px] font-bold leading-snug tabular-nums">{c.value}</span>
                  {c.note && <span className="st-sub block text-[13px] leading-snug tabular-nums">{c.note}</span>}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 border-t pt-4" style={{ borderColor: 'var(--st-line)' }}>
            <p className="mb-2.5 text-[16px] font-bold">
              확신하고 맞힌 문제 {skill.sure}개, {pct(skill)}%
              {prev && n >= 20 && <span className="st-sub text-[15px] font-normal"> (지난 학습 {pct(prev.skill)}%)</span>}
            </p>
            <SkillBar skill={skill} />
            <p className="st-sub mt-2 text-[14px] leading-relaxed">찍어서 맞히거나 정답을 보고 넘어간 문제는 실력으로 세지 않아요</p>
          </div>
        </Panel>
      )}

      <Panel>
        <dl>
          {(
            [
              ['지금까지 외운 개념', `${model.memorized}개`, ''],
              ['내일 복습', `${dueTomorrow}개`, ''],
              ['다음에 배울 개념', next ? short(next.c.title) : '모두 배웠어요', next ? title(next.c.unit_key) : ''],
            ] as const
          ).map(([k, v, note]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-t py-3 first:border-t-0 first:pt-0 last:pb-0" style={{ borderColor: 'var(--st-line)' }}>
              <dt className="shrink-0 text-[16px]">{k}</dt>
              <dd className="text-right text-[18px] font-bold leading-snug">
                {v}
                {note && <span className="st-sub block text-[14px] font-normal">{note}</span>}
              </dd>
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

      {left.length > 0 && (
        <Panel>
          <PanelHead title={`아직 못 맞힌 것 ${left.length}개`} sub="내일 복습에 새 문제로 다시 나와요. 눈으로 한 번만 더 보세요" />
          <Facts facts={left} first={5} />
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

/** 개념 수와 이름. 이름이 많으면 접어 둠 */
function Group({ label, note, keys, name, link, empty }: { label: string; note?: string; keys: string[]; name: (k: string) => string; link?: boolean; empty?: string }) {
  const [all, setAll] = useState(false)
  if (!keys.length && !empty) return null
  const shown = all ? keys : keys.slice(0, 4)
  return (
    <div className="border-t py-3 first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-bold">{label}</h2>
        <span className="text-[21px] font-bold leading-none tabular-nums">{keys.length}개</span>
      </div>
      {keys.length ? (
        <p className="mt-1 text-[16px] leading-relaxed">
          {shown.map((k, i) => (
            <span key={k}>
              {i > 0 && ', '}
              {link ? (
                <Link to={`/history/practice?concept=${k}`} className="underline decoration-1 underline-offset-4">
                  {name(k)}
                </Link>
              ) : (
                name(k)
              )}
            </span>
          ))}
          {keys.length > shown.length && (
            <button className="st-link ml-1.5 min-h-[32px]" onClick={() => setAll(true)}>
              외 {keys.length - shown.length}개 보기
            </button>
          )}
        </p>
      ) : (
        <p className="st-sub mt-1 text-[15px] leading-relaxed">{empty}</p>
      )}
      {note && keys.length > 0 && <p className="st-sub mt-0.5 text-[14px]">{note}</p>}
    </div>
  )
}

/** 외울 것 한 줄씩 (부여 → 12월 → 영고) */
function Facts({ facts, first, mark }: { facts: Fact[]; first: number; mark?: boolean }) {
  const [all, setAll] = useState(false)
  return (
    <>
      <ul className="space-y-2.5">
        {facts.slice(0, all ? 999 : first).map((x) => (
          <li key={x.id} className="flex gap-2.5 text-[17px] leading-snug">
            {mark ? <Check size={19} strokeWidth={3} className="mt-0.5 shrink-0" style={{ color: 'var(--st-green)' }} aria-hidden /> : <span className="mt-[0.5em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--st-sub)' }} aria-hidden />}
            <span className="min-w-0">
              <Line core={x.core} />
            </span>
          </li>
        ))}
      </ul>
      {facts.length > first && !all && (
        <button className="st-link mt-1" onClick={() => setAll(true)}>
          {facts.length - first}개 더 보기
        </button>
      )}
    </>
  )
}
function Line({ core }: { core: Core }) {
  if (core.line) return <>{core.line.replace(/[{}]/g, '')}</>
  return (
    <>
      {core.main.map((x, i) => (
        <span key={i} className={cx(core.main.length > 1 && 'block')}>
          {x.who && <b>{x.who}</b>}
          {x.who && <span className="st-sub mx-1">→</span>}
          {x.key}
        </span>
      ))}
    </>
  )
}
