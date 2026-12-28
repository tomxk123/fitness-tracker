// 답하는 것을 보며 다음 문제를 고르는 기초 문제(적응형) + 틀린 뒤 다시 낼 변형 문제
//
//  · 새 개념은 1단계부터. 확신하고 맞히면 바로 다음 단계, 틀리거나 찍으면 같은 사실을 다르게 묻는 문제로
//  · 한 개념을 오래 붙잡지 않도록 문제 수에 끝이 있음 (못 넘긴 단계는 내일 복습과 기초 반복에서 이어 감)
//  · 이미 낸 문제 목록(served)만 있으면 어디서든 똑같이 이어짐 → 새로고침해도 같은 자리
import { rivalName, type Catalog } from './engine'
import { hash } from './gen'
import type { CM, HistoryModel } from './model'
import type { KhQuestion, PlanItem, QResult } from './types'

export type DrillItem = Extract<PlanItem, { kind: 'drill' }>
export interface DrillCtx {
  cat: Catalog
  model: HistoryModel
  avoid?: Set<string> // 오늘 계획의 다른 묶음에 있는 문제
}
export const missedResult = (r: Pick<QResult, 'correct' | 'confidence'>) => !r.correct || r.confidence === 'guess'
export const sureResult = (r: Pick<QResult, 'correct' | 'confidence' | 'hint'>) => r.correct && r.confidence === 'sure' && !r.hint
/** 틀린 문제의 변형을 몇 문제 뒤에 다시 낼지 */
export const RETRY_GAP = 3

const fresh = (cat: Catalog, model: HistoryModel, key: string, skip: (k: string) => boolean) => (cat.byConcept.get(key) ?? []).filter((q) => !skip(q.question_key) && !model.seen.has(q.question_key))

/**
 * 같은 개념의 새 변형 문제: 같은 사실을 다른 방식으로 묻는 문제 → 헷갈린 상대가 보기에 있는 문제 → 같은 개념의 다른 사실.
 * 틀렸으면 한 단계 쉬운 문제, 찍거나 헷갈렸으면 같은 단계. 무엇과 헷갈렸는지 알면 그 상대가 보기에 있는 문제는 한 단계 위까지
 */
export function variantFor(q: KhQuestion, r: Pick<QResult, 'correct' | 'chosen' | 'confidence'>, ctx: DrillCtx, used: Set<string>): KhQuestion | null {
  const cm = ctx.model.byKey.get(q.concept_key)
  if (!cm) return null
  const want = Math.max(1, Math.min(q.level, cm.level) - (r.correct ? 0 : q.level > cm.level ? 0 : 1))
  const rival = r.correct || r.confidence === 'guess' ? null : rivalName(q, r.chosen, ctx.cat)
  const faces = (x: KhQuestion) => !!rival && (!!x.owners?.includes(rival) || x.subject === rival)
  const xs = fresh(ctx.cat, ctx.model, q.concept_key, (k) => used.has(k) || !!ctx.avoid?.has(k)).filter((x) => x.level <= Math.max(q.level, want) + (faces(x) ? 1 : 0))
  if (!xs.length) return null
  const score = (x: KhQuestion) =>
    Math.abs(x.level - want) * 8 + (x.fam === q.fam ? 0 : 6) + (x.form && x.form === q.form ? 5 : 0) - (faces(x) ? 12 : 0) + (hash(x.question_key) % 100) / 100
  return xs.sort((a, b) => score(a) - score(b))[0]
}

interface Served {
  q: KhQuestion
  r: QResult
}
/** 이 개념에서 다음에 낼 문제: 지금 단계의 처음 보는 문제, 방금과 다른 사실·다른 방식 */
function pickNext(cm: CM, served: Served[], ctx: DrillCtx, cap: number): KhQuestion | null {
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
  const L = Math.min(cap, Math.max(1, cm.level))
  const score = (x: KhQuestion) =>
    (famN.get(x.fam ?? '') ?? 0) * 5 + (x.fam === last?.fam ? 6 : 0) + (formN.get(x.form ?? '') ?? 0) * 2 + (x.form && x.form === last?.form ? 3 : 0) + (!mine.length && x.form !== 'ox' && x.form !== 'pick' && x.level === 1 ? 2 : 0) + (hash(x.question_key) % 100) / 100
  for (const d of [0, 1, -1, 2, -2, 3]) {
    const lv = L + d
    if (lv < 1 || lv > 4 || (d > 0 && lv > cap + 1)) continue
    const c = xs.filter((x) => x.level === lv)
    if (c.length) return c.sort((a, b) => score(a) - score(b))[0]
  }
  // 새 문제가 하나도 없으면 이번에 내지 않은 문제 중 가장 덜 본 문제 (진도가 막히지 않게)
  const old = (ctx.cat.byConcept.get(cm.key) ?? []).filter((q) => !used.has(q.question_key) && !ctx.avoid?.has(q.question_key) && q.level <= cap)
  return old.sort((a, b) => (ctx.model.seen.get(a.question_key) ?? 0) - (ctx.model.seen.get(b.question_key) ?? 0) || score(a) - score(b))[0] ?? null
}

/** 틀리거나 찍은 뒤 아직 변형 문제로 확인하지 않은 것 가운데 충분히 지난 것 */
function retryDue(served: Served[], ctx: DrillCtx, gap: number): KhQuestion | null {
  const used = new Set(served.map((s) => s.q.question_key))
  for (let i = 0; i < served.length; i++) {
    const { q, r } = served[i]
    if (!missedResult(r) || served.length - i < gap) continue
    // 뒤에 같은 사실이나 같은 개념의 다른 문제를 이미 충분히 풀었으면 넘어감
    const after = served.slice(i + 1).filter((s) => s.q.concept_key === q.concept_key)
    if (after.some((s) => s.q.fam === q.fam) || after.length >= gap) continue
    const v = variantFor(q, r, ctx, used)
    if (v) return v
  }
  return null
}

/** 다음 문제 키 (끝났으면 null). served = 지금까지 낸 문제 순서, results = 답한 결과 */
export function nextDrill(item: DrillItem, order: string[], results: Record<string, QResult>, ctx: DrillCtx): string | null {
  const served: Served[] = []
  for (const k of order) {
    const q = ctx.cat.qmap.get(k)
    const r = results[k]
    if (!q) continue // 그사이 지워진 문제
    if (!r) return k // 아직 답하지 않은 문제가 있으면 그 문제부터
    served.push({ q, r })
  }
  const n = served.length
  const cms = item.concepts.map((k) => ctx.model.byKey.get(k)).filter((c): c is CM => !!c)
  if (!cms.length) return null
  let trail = 0
  for (let i = served.length - 1; i >= 0 && missedResult(served[i].r); i--) trail++

  if (item.role === 'first') {
    const cm = cms[0]
    // 이미 잘 아는 개념은 일찍 끝냄: 2단계 확신 정답 2개, 또는 2단계까지 통과
    const lv2 = served.filter((s) => s.q.level >= 2 && sureResult(s.r)).length
    if (n >= 3 && cm.verified >= 2) return null
    if (n >= 4 && cm.verified >= 1 && lv2 >= 2) return null
    // 마지막까지 틀리고 있으면 두 문제까지 더, 그래도 안 되면 내일로 (한 개념에 갇히지 않게)
    if (n >= item.n + (trail ? 2 : 0)) return null
    return (retryDue(served, ctx, 2) ?? pickNext(cm, served, ctx, 2))?.question_key ?? null
  }

  if (n >= item.n) return null
  const retry = retryDue(served, ctx, RETRY_GAP)
  if (retry) return retry.question_key
  // 아직 낮은 단계인 개념, 덜 낸 개념, 방금 틀린 개념부터. 같은 개념을 바로 이어서 내지 않음
  const lastKey = served.at(-1)?.q.concept_key
  const rank = (cm: CM, i: number) => {
    const c = served.filter((s) => s.q.concept_key === cm.key).length
    return c * 3 + (cm.verified >= 3 ? 6 : cm.verified >= 2 ? 3 : cm.verified) - (cm.miss ? 1 : 0) + i / 100
  }
  const sorted = cms.map((cm, i) => ({ cm, s: rank(cm, i) })).sort((a, b) => a.s - b.s)
  for (const { cm } of [...sorted.filter((x) => x.cm.key !== lastKey), ...sorted.filter((x) => x.cm.key === lastKey)]) {
    const q = pickNext(cm, served, ctx, cm.verified >= 2 ? 3 : 2)
    if (q) return q.question_key
  }
  return null
}
