// 사이트 내장 자료(51단원의 개념별 설명)와 DB에 등록된 자료를 합치는 규칙
//
//  · 51단원은 내장 개념 186개를 기준으로 배움 → ChatGPT의 등록이 늦어도 진도가 멈추지 않음
//  · 이미 공부한 개념과 기록은 키를 바꾸지 않고 그대로 이어 감
import { OUTLINE } from './content/outline'
import type { Lesson } from './content/lessons'
import { STEP_MAP, UNIT_DEF_MAP, fmtYear } from './curriculum'
import { mustParts, mustText, type LessonIndex } from './gen'
import type { KhConcept, KhUnit } from './types'

/** 내장 설명 하나 → 개념 (DB에 등록할 때도 같은 모양) */
export function siteConcept(l: Lesson): KhConcept {
  const u = UNIT_DEF_MAP.get(l.unit)!
  const words = [...new Set([...l.cards, ...l.who.map((w) => w.n), ...l.must.map((m) => mustParts(m).answer)])].filter((w) => w && w.length <= 24).slice(0, 10)
  return {
    concept_key: l.key,
    unit_key: l.unit,
    step: u.step,
    era: STEP_MAP.get(u.step)?.era ?? '',
    topic: l.title,
    category: l.category,
    title: l.title,
    summary: l.must.map(mustText).join('. ') + '.',
    keywords: words,
    importance: l.importance,
    related: [],
    image: null,
    source: 'site',
    active: true,
  }
}

const plain = (t: string) => t.replace(/\*\*/g, '')
/** 내장 설명 여러 개 → 단원 한 줄 (이야기·키워드·관계·연표·요약) */
export function siteUnit(unitKey: string, lessons: Lesson[]): KhUnit | null {
  const u = UNIT_DEF_MAP.get(unitKey)
  const o = OUTLINE[unitKey]
  if (!u || !o || !lessons.length) return null
  const ofCard = (t: string) => lessons.find((l) => l.cards.includes(t))?.key
  const ofYear = (y: number) => lessons.find((l) => l.years.includes(y))?.key
  return {
    unit_key: unitKey,
    step: u.step,
    seq: u.seq,
    title: u.title,
    era: STEP_MAP.get(u.step)?.era ?? '',
    period: null,
    goal: `${u.scope}을(를) 구별하고 자료를 보고 맞힐 수 있다.`,
    est_minutes: 12,
    story: [o.line, ...lessons.map((l) => l.story.join(' '))].join('\n\n'),
    keywords: o.cards.map(([term, desc, importance]) => ({ term, desc, importance, ...(ofCard(term) ? { concept_key: ofCard(term) } : {}) })),
    relations: o.links.map(([from, relation, to]) => ({ from, relation, to })),
    timeline: o.events.map(([year, label, when]) => ({ year, when: when ?? fmtYear(year), label, ...(ofYear(year) ? { concept_key: ofYear(year) } : {}) })),
    images: [],
    summary: lessons.map((l) => plain(l.tip)),
    source: 'site',
    active: true,
  }
}

const norm = (s: string) => s.replace(/\([^)]*\)/g, '').replace(/[\s·,『』「」]/g, '')
/** 등록된 개념 d가 내장 설명 l과 같은 내용인 정도 */
function match(l: Lesson, d: KhConcept): number {
  const title = norm(d.title)
  const kws = d.keywords.map(norm).filter((k) => k.length >= 2)
  const body = norm(d.summary)
  let score = 0
  const names = [...new Set([...l.who.map((w) => w.n), ...l.cards, ...l.must.map((m) => mustParts(m).answer)])].map(norm).filter((n) => n.length >= 2)
  for (const n of names) {
    if (title.includes(n)) score += 3
    else if (kws.some((k) => k === n || k.includes(n) || n.includes(k))) score += 2
    else if (body.includes(n)) score += 1
  }
  return score
}

export interface Merged {
  units: KhUnit[]
  concepts: KhConcept[]
  lessonsOf: Map<string, Lesson[]> // 개념 → 붙은 내장 설명 (순서대로)
  alias: Map<string, string> // 등록된 개념 → 그 문제를 함께 쓰는 개념 (같은 내용을 두 번 배우지 않게)
}
/**
 * units·concepts: 등록 자료(기본 탑재 + DB) / own: 이미 공부한 기록이 있는 개념 키
 *
 *  1) 이미 공부한 개념은 키를 바꾸지 않음 (ChatGPT가 만든 개념이면 비슷한 내장 설명을 붙여 줌)
 *  2) 아직 공부하지 않은 범위는 내장 개념 186개가 기준. ChatGPT가 같은 내용을 따로 만들었으면 그 문제를 내장 개념에 합침
 *  3) 내장 자료에 없는 새 내용이면 등록된 개념을 그대로 하나 더 배움
 */
export function mergeSite(ix: LessonIndex, units: KhUnit[], concepts: KhConcept[], own: Set<string>): Merged {
  const outU = [...units]
  const lessonsOf = new Map<string, Lesson[]>()
  const alias = new Map<string, string>()
  const have = new Set(concepts.map((c) => c.concept_key))
  const unitKeys = new Set(units.map((u) => u.unit_key))
  const order = new Map(ix.lessons.map((l, i) => [l.key, i]))
  const extra: KhConcept[] = []
  const homeOf = new Map<string, string>() // 내장 설명 → 그 설명을 쓰는 개념
  for (const [unitKey, lessons] of ix.byUnit) {
    const made = concepts.filter((c) => c.unit_key === unitKey && !ix.byKey.has(c.concept_key))
    const studied = made.filter((c) => own.has(c.concept_key))
    for (const l of lessons) {
      let home = l.key
      if (!own.has(l.key)) {
        let best = 2
        for (const c of studied) {
          const s = match(l, c)
          if (s > best) {
            best = s
            home = c.concept_key
          }
        }
      }
      homeOf.set(l.key, home)
      lessonsOf.set(home, [...(lessonsOf.get(home) ?? []), l])
      if (home === l.key && !have.has(l.key)) extra.push(siteConcept(l))
    }
    for (const c of made) {
      if (own.has(c.concept_key)) continue
      let best = 2
      let to: string | null = null
      for (const l of lessons) {
        const s = match(l, c)
        if (s > best) {
          best = s
          to = homeOf.get(l.key)!
        }
      }
      if (to) alias.set(c.concept_key, to)
    }
    if (!unitKeys.has(unitKey)) {
      const u = siteUnit(unitKey, lessons)
      if (u) outU.push(u)
    }
  }
  // 설명을 다른 개념에 넘긴 내장 개념과, 문제를 넘긴 등록 개념은 목록에서 뺌
  const kept = concepts.filter((c) => !alias.has(c.concept_key) && !(homeOf.has(c.concept_key) && homeOf.get(c.concept_key) !== c.concept_key))
  // 단원 안에서는 내장 설명의 순서(시간 흐름)대로 배움. 설명이 붙지 않은 개념은 뒤에
  const rank = (c: KhConcept) => order.get(lessonsOf.get(c.concept_key)?.[0]?.key ?? '') ?? 9999
  // DB에 올려 둔 사이트 자료보다 지금 사이트의 내용이 새것 (사진처럼 DB에서 덧붙인 것만 살림)
  const fresh = (c: KhConcept): KhConcept => (c.source === 'site' && ix.byKey.has(c.concept_key) ? { ...siteConcept(ix.byKey.get(c.concept_key)!), image: c.image, active: c.active } : c)
  const freshU = (u: KhUnit): KhUnit => (u.source === 'site' ? { ...(siteUnit(u.unit_key, ix.byUnit.get(u.unit_key) ?? []) ?? u), images: u.images, active: u.active } : u)
  return { units: outU.map(freshU), concepts: [...kept.map(fresh), ...extra].sort((a, b) => rank(a) - rank(b)), lessonsOf, alias }
}
