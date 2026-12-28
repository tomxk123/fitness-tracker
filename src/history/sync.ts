// 사이트 내장 자료를 DB에 올릴 때 쓰는 계산 (ChatGPT가 개념 목록을 보고, 모자란 문제만 만들 수 있도록)
import { SITE_STOCK } from './content/stock'
import type { Catalog, ContentSet } from './engine'
import type { KhConcept, KhQuestion, KhUnit } from './types'

/** kh_site_stock 한 줄 (16_kh_beginner.sql) */
export interface StockRow {
  concept_key: string
  level1: number
  level2: number
  level3: number
  level4: number
  alias_of: string | null
}
export const stockSig = (r: StockRow) => `${r.level1}/${r.level2}/${r.level3}/${r.level4}/${r.alias_of ?? ''}`

/**
 * 아직 DB에 없는 단원·개념·기본 문제와, 개념마다 사이트가 만드는 문제 수.
 * stock이 false면(16 SQL 실행 전) 예전처럼 1단계 기본 자료만
 */
export function syncRows(cat: Catalog, builtin: ContentSet, db: ContentSet, stock: boolean): { units: KhUnit[]; concepts: KhConcept[]; questions: Omit<KhQuestion, 'fam'>[]; stock: StockRow[] } {
  const haveU = new Set(db.units.map((x) => x.unit_key))
  const haveC = new Set(db.concepts.map((x) => x.concept_key))
  const haveQ = new Set(db.questions.map((x) => x.question_key))
  const mine = <T extends { source: string }>(xs: T[]) => (stock ? xs.filter((x) => x.source === 'site') : [])
  const rows: StockRow[] = []
  if (stock) {
    for (const c of cat.concepts) {
      const n = (cat.lessonsOf.get(c.concept_key) ?? []).reduce((a, l) => a.map((x, i) => x + (SITE_STOCK[l.key]?.[i] ?? 0)), [0, 0, 0, 0])
      if (n.some((x) => x > 0)) rows.push({ concept_key: c.concept_key, level1: n[0], level2: n[1], level3: n[2], level4: n[3], alias_of: null })
    }
    for (const [k, to] of cat.alias) rows.push({ concept_key: k, level1: 0, level2: 0, level3: 0, level4: 0, alias_of: to })
  }
  return {
    units: [...builtin.units, ...mine(cat.units)].filter((x) => !haveU.has(x.unit_key)),
    concepts: [...builtin.concepts, ...mine(cat.concepts)].filter((x) => !haveC.has(x.concept_key)),
    questions: builtin.questions.filter((x) => !haveQ.has(x.question_key)).map(({ fam: _f, ...q }) => q),
    stock: rows,
  }
}
