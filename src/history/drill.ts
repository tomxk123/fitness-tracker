// 답하는 것을 보며 다음 문제를 고르는 기초 문제(적응형) + 틀린 뒤 다시 낼 변형 문제 + 학습 끝의 다시 확인
//
//  · 새 개념은 1단계부터. 확신하고 맞히면 바로 다음 단계, 틀리거나 찍으면 같은 사실을 다르게 묻는 문제로
//  · 모른 사실은 3~5문제 뒤에 다른 방향으로 다시 → 맞히면 조금 더 뒤에 또 다른 방향으로 → 학습 끝에 한 번 더 → 내일 복습
//    잘 떠올리면 간격을 넓히고, 자주 놓치면 좁힘. 두 번째로 막히면 한 단계 쉬운 문제로
//  · 한 사실·한 개념을 끝없이 붙잡지 않도록 되풀이 횟수에 끝이 있음 (못 넘긴 것은 내일 복습에서 이어 감)
//  · 이미 낸 문제 목록(served)만 있으면 어디서든 똑같이 이어짐 → 새로고침해도 같은 자리
import { addDays } from '../lib/date'
import { rivalName, type Catalog } from './engine'
import { hash, rootOf, wayOf, type Way } from './gen'
import type { CM, HistoryModel } from './model'
import type { KhQuestion, PlanItem, QResult, SessionState } from './types'

export type DrillItem = Extract<PlanItem, { kind: 'drill' }>
export interface Served {
  q: KhQuestion
  r: QResult
}
export interface DrillCtx {
  cat: Catalog
  model: HistoryModel
  avoid?: Set<string> // 오늘 계획의 다른 묶음에 있는 문제
  past?: Served[] // 이번 학습에서 앞 단계까지 푼 문제 (시간순)
}
export const missedResult = (r: Pick<QResult, 'correct' | 'confidence'>) => !r.correct || r.confidence === 'guess'
export const sureResult = (r: Pick<QResult, 'correct' | 'confidence' | 'hint'>) => r.correct && r.confidence === 'sure' && !r.hint

/** 한 사실을 처음 모른 뒤 다시 묻는 횟수와, 한 개념에서 하루에 다시 묻는 횟수의 끝 */
export const MAX_PER_FACT = 3
export const MAX_PER_CONCEPT = 4
/** 섞어서 다시 풀 때 한 개념은 한 번 학습에 이만큼까지만 (그 이상은 날을 나누는 편이 오래 남음) */
export const MAX_A_DAY = 14
const GAP_MIN = 3
const GAP_MAX = 5
/** 새 문제가 없을 때 다시 써도 되는 문제: 마지막으로 본 지 이만큼(일) 지난 것 */
const REUSE_DAYS = 4

// ───────── 모른 사실의 흐름 ─────────
export interface Chain {
  root: string
  concept: string
  last: Served
  at: number // 마지막으로 물은 자리
  misses: number // 틀리거나 찍은 횟수
  run: number // 마지막으로 모른 뒤 이어서 확신하고 맞힌 횟수
  again: number // 처음 모른 뒤 다시 물은 횟수
  ways: Way[] // 지금까지 물은 방향
}
export function chainsOf(served: Served[]): Chain[] {
  const by = new Map<string, Chain>()
  served.forEach((s, i) => {
    const root = rootOf(s.q)
    const id = `${s.q.concept_key}|${root}`
    const c = by.get(id) ?? { root, concept: s.q.concept_key, last: s, at: i, misses: 0, run: 0, again: 0, ways: [] }
    if (c.misses) c.again += 1
    if (missedResult(s.r)) {
      c.misses += 1
      c.run = 0
    } else if (sureResult(s.r)) c.run += 1
    c.last = s
    c.at = i
    const w = wayOf(s.q.form)
    if (w) c.ways.push(w)
    by.set(id, c)
  })
  return [...by.values()]
}
/** 오늘 이 개념에서 다시 물은 횟수 */
const againOf = (chains: Chain[], concept: string) => chains.reduce((a, c) => a + (c.concept === concept ? c.again : 0), 0)
/** 다시 물었을 때 얼마나 떠올리는지를 보고 정하는 간격 (사이에 푸는 문제 수) */
export function gapOf(served: Served[]): number {
  const missed = new Set<string>()
  let n = 0
  let ok = 0
  for (const s of served) {
    const id = `${s.q.concept_key}|${rootOf(s.q)}`
    if (missed.has(id)) {
      n += 1
      if (!missedResult(s.r)) ok += 1
    }
    if (missedResult(s.r)) missed.add(id)
  }
  return n < 3 ? GAP_MIN : ok / n >= 0.9 ? GAP_MAX : ok / n >= 0.7 ? GAP_MIN + 1 : GAP_MIN
}
/** 최근 답을 보고 문제 난이도를 살짝 조절: 자주 막히면 쉽게(-1), 거의 다 확신하고 맞히면 어렵게(+1) */
export function tempoOf(served: Served[]): -1 | 0 | 1 {
  const xs = served.slice(-8)
  if (xs.length < 6) return 0
  const ok = xs.filter((s) => !missedResult(s.r)).length / xs.length
  const sure = xs.filter((s) => sureResult(s.r)).length / xs.length
  return ok <= 0.5 ? -1 : sure >= 0.9 ? 1 : 0
}

// ───────── 변형 문제 ─────────
const fresh = (cat: Catalog, model: HistoryModel, key: string, skip: (k: string) => boolean) => (cat.byConcept.get(key) ?? []).filter((q) => !skip(q.question_key) && !model.seen.has(q.question_key))

/**
 * 같은 사실을 다른 방향으로 묻는 새 문제 (대상 → 사실, 사실 → 대상, 여럿을 엮기).
 * 같은 사실의 새 문제가 더 없으면 며칠 전에 본 문제를 다시 쓰고(선택지 순서는 매번 달라짐), 그것도 없으면 같은 개념의 다른 사실. 처음 틀렸으면 같은 단계, 다시 막혔으면 한 단계 쉽게, 맞힌 뒤 확인은 한 단계 위까지.
 * 무엇과 헷갈렸는지 알면 그 상대가 보기에 있는 문제를 먼저
 */
export function variantFor(q: KhQuestion, r: Pick<QResult, 'correct' | 'chosen' | 'confidence'>, ctx: DrillCtx, used: Set<string>, o: { misses?: number; ways?: Way[]; up?: boolean } = {}): KhQuestion | null {
  const cm = ctx.model.byKey.get(q.concept_key)
  if (!cm) return null
  const base = Math.min(q.level, Math.max(1, cm.level))
  const want = o.up ? Math.min(3, Math.min(q.level, Math.max(1, cm.level)) + 1) : Math.max(1, base - ((o.misses ?? 1) >= 2 || (!r.correct && base >= 3) ? 1 : 0))
  const rival = r.correct || r.confidence === 'guess' ? null : rivalName(q, r.chosen, ctx.cat)
  const faces = (x: KhQuestion) => !!rival && (!!x.owners?.includes(rival) || x.subject === rival)
  const root = rootOf(q)
  const ways = o.ways ?? []
  const top = Math.max(q.level, want)
  const before = addDays(ctx.model.today, -REUSE_DAYS)
  const xs = (ctx.cat.byConcept.get(q.concept_key) ?? []).filter((x) => {
    if (used.has(x.question_key) || ctx.avoid?.has(x.question_key) || x.level > top + (faces(x) ? 1 : 0)) return false
    const last = ctx.model.lastOn.get(x.question_key)
    return !last || (rootOf(x) === root && last <= before)
  })
  if (!xs.length) return null
  const score = (x: KhQuestion) => {
    const w = wayOf(x.form)
    return (
      Math.abs(x.level - want) * (o.up ? 4 : 8) +
      (rootOf(x) === root ? (ctx.model.seen.has(x.question_key) ? 10 : 0) : 14) +
      (w ? ways.filter((y) => y === w).length * 4 : 0) +
      (x.form && x.form === q.form ? 5 : 0) -
      (faces(x) ? 12 : 0) +
      (hash(x.question_key) % 100) / 100
    )
  }
  return xs.sort((a, b) => score(a) - score(b))[0]
}
/** 순서가 정해진 묶음(복습·섞어 풀기): 방금 답을 보고 다시 낼 문제와 넣을 자리. recheck = 학습 끝에 다시 확인하는 단계가 있음 */
export function insertAfter(order: string[], results: Record<string, QResult>, pos: number, base: string[], ctx: DrillCtx, recheck: boolean): { key: string; at: number } | null {
  const served = servedOf(order.slice(0, pos + 1), results, ctx.cat)
  const now = served.at(-1)
  if (!now || now.q.question_key !== order[pos] || now.q.question_key.startsWith('mock_')) return null
  const added = order.filter((k) => !base.includes(k)).length
  if (added >= Math.max(3, Math.ceil(base.length * 0.5))) return null
  const all = chainsOf([...(ctx.past ?? []), ...served])
  const c = all.find((x) => x.concept === now.q.concept_key && x.root === rootOf(now.q))
  if (!c?.misses || c.run >= 2 || c.again >= MAX_PER_FACT || againOf(all, c.concept) >= MAX_PER_CONCEPT) return null
  const gap = gapOf([...(ctx.past ?? []), ...served]) + (c.run ? 2 : 0)
  const left = order.length - (pos + 1)
  if (left < gap && recheck && left < (c.run ? 4 : 2)) return null // 바로 이어서 다시 묻는 것은 도움이 적음 → 학습 끝에 다시 확인
  const v = variantFor(now.q, now.r, ctx, new Set([...order, ...(ctx.past ?? []).map((s) => s.q.question_key)]), { misses: c.misses, ways: c.ways, up: c.run > 0 })
  return v ? { key: v.question_key, at: Math.min(order.length, pos + 1 + gap) } : null
}

export function servedOf(order: string[], results: Record<string, QResult>, cat: Catalog): Served[] {
  const out: Served[] = []
  for (const k of order) {
    const q = cat.qmap.get(k)
    const r = results[k]
    if (q && r) out.push({ q, r })
  }
  return out
}

/** 이번 학습에서 upto번째 단계 앞까지 푼 문제 (푼 순서대로) */
export function servedBefore(plan: PlanItem[], st: SessionState, upto: number, cat: Catalog): Served[] {
  const by = new Map<string, Record<string, QResult>>()
  for (const [k, r] of Object.entries(st.results)) {
    const at = k.indexOf(':')
    const i = k.slice(0, at)
    by.set(i, { ...by.get(i), [k.slice(at + 1)]: r })
  }
  return plan.slice(0, upto).flatMap((p, i) => {
    if (p.kind !== 'quiz' && p.kind !== 'drill') return []
    const res = by.get(String(i))
    if (!res) return []
    const order = st.order?.[i] ?? (p.kind === 'quiz' ? [...p.questions, ...(st.extra?.[i] ?? [])] : Object.keys(res))
    return servedOf(order, res, cat)
  })
}

const lastOf = (ctx: DrillCtx, q: KhQuestion) => ctx.model.lastOn.get(q.question_key) ?? ''
/** 이 개념에서 다음에 낼 문제: 지금 단계의 처음 보는 문제, 방금과 다른 사실·다른 방식 */
function pickNext(cm: CM, served: Served[], ctx: DrillCtx, cap: number, tempo: number): KhQuestion | null {
  const used = new Set(served.map((s) => s.q.question_key))
  const mine = served.filter((s) => s.q.concept_key === cm.key)
  const xs = fresh(ctx.cat, ctx.model, cm.key, (k) => used.has(k) || !!ctx.avoid?.has(k))
  const famN = new Map<string, number>()
  const formN = new Map<string, number>()
  for (const s of mine) {
    if (s.q.fam) famN.set(s.q.fam, (famN.get(s.q.fam) ?? 0) + 1)
    if (s.q.form) formN.set(s.q.form, (formN.get(s.q.form) ?? 0) + 1)
  }
  const last = mine.at(-1)?.q
  const top = tempo > 0 ? Math.min(3, cap + 1) : cap
  const L = Math.max(1, Math.min(top, Math.max(1, cm.level) + (tempo > 0 && cm.verified >= 1 ? 1 : tempo < 0 ? -1 : 0)))
  const score = (x: KhQuestion) =>
    (famN.get(x.fam ?? '') ?? 0) * 5 + (x.fam === last?.fam ? 6 : 0) + (formN.get(x.form ?? '') ?? 0) * 2 + (x.form && x.form === last?.form ? 3 : 0) + (!mine.length && x.form !== 'ox' && x.form !== 'pick' && x.level === 1 ? 2 : 0) + (hash(x.question_key) % 100) / 100
  for (const d of [0, 1, -1, 2, -2, 3]) {
    const lv = L + d
    if (lv < 1 || lv > 4 || (d > 0 && lv > top + 1)) continue
    const c = xs.filter((x) => x.level === lv)
    if (c.length) return c.sort((a, b) => score(a) - score(b))[0]
  }
  // 새 문제가 하나도 없으면 이번에 내지 않은 문제 중 본 지 가장 오래된 문제 (진도가 막히지 않게)
  const old = (ctx.cat.byConcept.get(cm.key) ?? []).filter((q) => !used.has(q.question_key) && !ctx.avoid?.has(q.question_key) && q.level <= cap)
  return old.sort((a, b) => lastOf(ctx, a).localeCompare(lastOf(ctx, b)) || score(a) - score(b))[0] ?? null
}

/** 다시 물을 때가 된 사실: 모른 것은 gap문제 뒤에, 다시 맞힌 것은 그보다 뒤에 또 다른 방향으로 */
function retryDue(served: Served[], ctx: DrillCtx, gap: number): KhQuestion | null {
  const used = new Set([...served, ...(ctx.past ?? [])].map((s) => s.q.question_key))
  const all = chainsOf([...(ctx.past ?? []), ...served])
  const due = chainsOf(served)
    .filter((c) => c.misses > 0 && c.run < 2 && c.again < MAX_PER_FACT && againOf(all, c.concept) < MAX_PER_CONCEPT)
    .map((c) => ({ c, over: served.length - 1 - c.at - (c.run || !missedResult(c.last.r) ? gap + 1 : gap) }))
    .filter((x) => x.over >= 0)
    .sort((a, b) => a.c.run - b.c.run || b.over - a.over)
  for (const { c } of due) {
    const v = variantFor(c.last.q, c.last.r, ctx, used, { misses: c.misses, ways: c.ways, up: c.run > 0 })
    // 같은 사실을 물을 문제가 더 없어 다른 사실로 대신할 때는 한 번만 (그 뒤로 같은 개념을 이미 풀었으면 넘어감)
    if (v && (rootOf(v) === c.root || !served.slice(c.at + 1).some((s) => s.q.concept_key === c.concept))) return v
  }
  return null
}

/** 앞 단계에서 모른 채로 지나간 사실 하나 (그 뒤로 다시 묻지 않은 것, 오래된 것부터) */
function leftover(served: Served[], ctx: DrillCtx): KhQuestion | null {
  const all = [...(ctx.past ?? []), ...served]
  const chains = chainsOf(all.filter((s) => !s.q.question_key.startsWith('mock_')))
  const used = new Set(all.map((s) => s.q.question_key))
  const last = served.at(-1)?.q.concept_key
  for (const c of chains.filter((x) => missedResult(x.last.r) && x.again < MAX_PER_FACT && x.concept !== last && againOf(chains, x.concept) < MAX_PER_CONCEPT).sort((a, b) => a.at - b.at)) {
    if (all.length - 1 - c.at < GAP_MAX) continue
    const v = variantFor(c.last.q, c.last.r, ctx, used, { misses: c.misses, ways: c.ways })
    if (v && rootOf(v) === c.root) return v
  }
  return null
}

// ───────── 학습 끝: 오늘 헷갈린 것 다시 확인 ─────────
/**
 * 오늘 틀리거나 찍거나 헷갈린 사실 가운데 다시 확인할 것 (개념마다 2개까지).
 * 아직 못 맞힌 것 → 헷갈린 채로 끝난 것 → 한 번 다시 맞힌 것. 두 번 이어서 확신하고 맞힌 것은 뺌
 */
export function recheckTargets(past: Served[], max: number): Chain[] {
  const rank = (c: Chain) => (missedResult(c.last.r) ? 0 : c.misses && !c.run ? 1 : c.misses ? 2 : 3)
  const xs = chainsOf(past.filter((s) => !s.q.question_key.startsWith('mock_')))
    .filter((c) => (c.misses ? c.run < 2 : !sureResult(c.last.r)))
    .sort((a, b) => rank(a) - rank(b) || b.last.q.importance - a.last.q.importance || a.at - b.at)
  const per = new Map<string, number>()
  return xs
    .filter((c) => {
      const n = per.get(c.concept) ?? 0
      per.set(c.concept, n + 1)
      return n < 2
    })
    .slice(0, max)
}
function nextRecheck(item: DrillItem, served: Served[], ctx: DrillCtx): string | null {
  const past = ctx.past ?? []
  const used = new Set([...past, ...served].map((s) => s.q.question_key))
  // 다시 묻는 문제는 늘 같은 개념에서 나오므로, 개념마다 푼 만큼 앞에서부터 확인한 것으로 셈
  const done = new Map<string, number>()
  for (const s of served) done.set(s.q.concept_key, (done.get(s.q.concept_key) ?? 0) + 1)
  for (const t of recheckTargets(past, item.n)) {
    const n = done.get(t.concept) ?? 0
    if (n) {
      done.set(t.concept, n - 1)
      continue
    }
    const v =
      variantFor(t.last.q, t.last.r, { ...ctx, avoid: undefined }, used, { misses: t.misses, ways: t.ways, up: t.run > 0 }) ??
      // 새 문제가 없으면 오늘 풀지 않은 문제 가운데 같은 사실, 본 지 가장 오래된 것
      (ctx.cat.byConcept.get(t.concept) ?? [])
        .filter((q) => !used.has(q.question_key) && q.level <= 3)
        .sort((a, b) => Number(rootOf(b) === t.root) - Number(rootOf(a) === t.root) || lastOf(ctx, a).localeCompare(lastOf(ctx, b)))[0]
    if (v) return v.question_key
  }
  return null
}

/** 다음 문제 키 (끝났으면 null). order = 지금까지 낸 문제 순서, results = 답한 결과 */
export function nextDrill(item: DrillItem, order: string[], results: Record<string, QResult>, ctx: DrillCtx): string | null {
  // 아직 답하지 않은 문제가 있으면 그 문제부터 (그사이 지워진 문제는 건너뜀)
  const open = order.find((k) => ctx.cat.qmap.has(k) && !results[k])
  if (open) return open
  const served = servedOf(order, results, ctx.cat)
  const n = served.length
  if (item.role === 'recheck') return nextRecheck(item, served, ctx)
  const cms = item.concepts.map((k) => ctx.model.byKey.get(k)).filter((c): c is CM => !!c)
  if (!cms.length) return null
  let trail = 0
  for (let i = served.length - 1; i >= 0 && missedResult(served[i].r); i--) trail++
  const session = [...(ctx.past ?? []), ...served]
  const tempo = tempoOf(session)

  if (item.role === 'first') {
    const cm = cms[0]
    const pending = chainsOf(served).some((c) => c.misses && !c.run) // 모른 채로 남은 사실
    // 이미 잘 아는 개념은 일찍 끝냄: 2단계 확신 정답 2개, 또는 2단계까지 통과
    const lv2 = served.filter((s) => s.q.level >= 2 && sureResult(s.r)).length
    if (!pending && n >= 3 && cm.verified >= 2) return null
    if (!pending && n >= 4 && cm.verified >= 1 && lv2 >= 2) return null
    // 마지막까지 틀리고 있으면 두 문제까지 더, 그래도 안 되면 학습 끝과 내일로 (한 개념에 갇히지 않게)
    if (n >= item.n + (trail ? 2 : 0)) return null
    return (retryDue(served, ctx, 2) ?? pickNext(cm, served, ctx, 2, Math.min(0, tempo)))?.question_key ?? null
  }

  if (n >= item.n) return null
  const retry = retryDue(served, ctx, gapOf(session))
  if (retry) return retry.question_key
  // 네 문제에 하나는 앞 단계에서 모른 채로 지나간 것을 섞어서 (끝에 몰리지 않고, 충분히 떨어져서 다시 만나게)
  if (n % 4 === 3 && n < item.n - 1) {
    const back = leftover(served, ctx)
    if (back) return back.question_key
  }
  // 아직 낮은 단계인 개념, 덜 낸 개념, 방금 틀린 개념부터. 같은 개념을 바로 이어서 내지 않음
  const lastKey = served.at(-1)?.q.concept_key
  const rank = (cm: CM, i: number) => {
    const c = served.filter((s) => s.q.concept_key === cm.key).length
    return c * 3 + (cm.verified >= 3 ? 6 : cm.verified >= 2 ? 3 : cm.verified) - (cm.miss ? 1 : 0) + i / 100
  }
  const today = new Map<string, number>()
  for (const s of session) today.set(s.q.concept_key, (today.get(s.q.concept_key) ?? 0) + 1)
  const share = Math.max(4, Math.ceil(item.n / cms.length) + 1) // 한 묶음에서 한 개념이 차지하는 끝
  const sorted = cms
    .filter((cm) => (today.get(cm.key) ?? 0) < MAX_A_DAY && served.filter((s) => s.q.concept_key === cm.key).length < share)
    .map((cm, i) => ({ cm, s: rank(cm, i) }))
    .sort((a, b) => a.s - b.s)
  for (const { cm } of [...sorted.filter((x) => x.cm.key !== lastKey), ...sorted.filter((x) => x.cm.key === lastKey)]) {
    const q = pickNext(cm, served, ctx, cm.verified >= 2 ? 3 : 2, tempo)
    if (q) return q.question_key
  }
  return null
}
