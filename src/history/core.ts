// 정답을 보여 줄 때 가장 먼저 외울 것 — '부여 → 12월 → 영고'처럼 한눈에 들어오는 짧은 줄
//  · 정답, 내가 고른 답, 함께 헷갈리기 쉬운 것을 같은 모양으로 나란히
//  · '왜 그런지'는 긴 해설 대신 쉬운 이야기에서 그 사실이 나오는 한두 문장만
import { OUTLINE } from './content/outline'
import { lessonFor, mixOf, rivalName, subjectName, type Catalog } from './engine'
import { contrastOf, factLike, namesIn, ownerOf, sameTopic, similar, type LessonIndex } from './gen'
import type { KhQuestion } from './types'

export interface CoreLine {
  who: string
  key: string
}
export interface Core {
  main: CoreLine[] // 정답으로 외울 것
  mine: CoreLine | null // 내가 고른 답이 가리키는 것
  near: CoreLine[] // 같은 주제로 헷갈리기 쉬운 것
  line: string | null // 한 문장으로 외울 것 ({가린 말} 표시)
  mineLabel?: string // '내가 고른 답'이 아니라 다르게 부를 때
  nearLabel?: string
}

let cardDesc: Map<string, string> | null = null
const descOf = (term: string): string | null => {
  if (!cardDesc) {
    cardDesc = new Map()
    for (const o of Object.values(OUTLINE)) for (const c of o.cards) if (!cardDesc.has(c[0])) cardDesc.set(c[0], c[1])
  }
  return cardDesc.get(term) ?? null
}
const factsBy = (ix: LessonIndex, name: string) => (ix.byName.get(name) ?? []).flatMap((s) => s.facts)
/** 이 대상의 사실 문장 → 줄인 말 */
export function keyOf(ix: LessonIndex, name: string, text: string): string | null {
  const fs = factsBy(ix, name)
  const hit = fs.find((f) => f.text === text) ?? fs.find((f) => similar(f.text, text) >= 0.62)
  return hit?.key ?? null
}
/** 이 대상에 대해 외울 한 줄. about과 같은 주제의 사실이 있으면 그것을, 없으면(loose) 대표 사실이나 용어의 뜻 */
function lineOf(ix: LessonIndex, name: string, about: string | null, loose: boolean): CoreLine | null {
  const fs = factsBy(ix, name)
  const same = about ? sameTopic(fs.map((f) => f.text), about) : null
  if (same) return { who: name, key: fs.find((f) => f.text === same)!.key }
  if (!loose) return null
  const key = fs[0]?.key ?? descOf(name)
  return key ? { who: name, key } : null
}
const uniq = (xs: (CoreLine | null)[], not: (CoreLine | null)[]) => xs.filter((x, i): x is CoreLine => !!x && !not.some((n) => n?.who === x.who) && xs.findIndex((y) => y?.who === x.who) === i)

export function coreOf(q: KhQuestion, chosen: string | null, cat: Catalog): Core {
  const ix = cat.ix
  const pick = chosen != null && chosen !== q.answer ? chosen : null
  const plain: Core = { main: [{ who: cat.conceptMap.get(q.concept_key)?.title.split(/ — |: /)[0] ?? '정답', key: q.answer }], mine: null, near: [], line: null }
  if (!ix) return plain
  const owner = pick ? rivalName(q, pick, cat) : null
  const others = q.choices.map((c, i) => (c === q.answer || c === pick ? null : (q.owners?.[i] ?? null))).filter((o): o is string => !!o && o !== q.subject && o !== owner)
  const build = (main: CoreLine[], about: string | null, mine: CoreLine | null): Core => ({ main, mine, near: about ? uniq(others.map((o) => lineOf(ix, o, about, false)), [...main, mine]).slice(0, mine ? 1 : 2) : [], line: null })

  switch (q.form) {
    case 'blank':
      return { main: [], mine: pick && owner ? lineOf(ix, owner, null, true) : null, near: [], line: q.explanation.replace(q.answer, `{${q.answer}}`) }
    case 'first': {
      const year = (t: string, note: string) => /(기원전 )?\d+년/.exec(t === q.answer ? q.explanation : note)?.[0] ?? ''
      const xs = q.choices.map((c, i) => ({ who: year(c, q.choice_notes[i] ?? ''), key: c }))
      const num = (w: string) => (w.startsWith('기원전') ? -1 : 1) * Number(/\d+/.exec(w)?.[0] ?? 0)
      return { main: xs.sort((a, b) => num(a.who) - num(b.who)), mine: null, near: [], line: null }
    }
    case 'order':
      return { main: q.explanation.split(' → ').map((x) => /^\([가-라]\) (.+)\(([^()]*년)\)$/.exec(x)).map((m) => ({ who: m?.[2] ?? '', key: m?.[1] ?? '' })), mine: null, near: [], line: null }
    case 'between': {
      const y = [...q.explanation.matchAll(/(기원전 )?\d+년/g)].map((m) => m[0])
      const ev = (q.source_text ?? '').split('\n')
      return { main: [{ who: y[0] ?? '(가)', key: ev[0] ?? '' }, { who: y.length === 3 ? y[1] : '사이', key: q.answer }, { who: y.at(-1) ?? '(나)', key: ev[1] ?? '' }], mine: null, near: [], line: null }
    }
    case 'bogi': {
      const own = new Map([...q.explanation.matchAll(/([ㄱ-ㄹ])은 (.+?)의 내용이에요/g)].map((m) => [m[1], m[2]]))
      const xs = (q.source_text ?? '').split('\n').map((x) => /^([ㄱ-ㄹ])\. (.+?): (.+?)\.?$/.exec(x)).filter((m) => !!m)
      const to = (m: RegExpExecArray, name: string): CoreLine => ({ who: name, key: keyOf(ix, name, m[3]) ?? m[3] })
      return { main: xs.filter((m) => !own.has(m[1])).map((m) => to(m, m[2])), mine: null, near: xs.filter((m) => own.has(m[1])).map((m) => to(m, own.get(m[1])!)), line: null, nearLabel: '바르게 고치면' }
    }
    case 'not': {
      const o = ownerOf(ix, q.answer)
      const main = [{ who: o ?? q.answer, key: (o && keyOf(ix, o, q.answer)) ?? q.answer }]
      return { main, mine: pick && q.subject ? { who: q.subject, key: keyOf(ix, q.subject, pick) ?? pick } : null, near: [], line: null, mineLabel: '맞는 설명' }
    }
    case 'both':
      return { main: [{ who: (q.two ?? []).join(', '), key: q.answer }], mine: pick && owner ? { who: owner, key: keyOf(ix, owner, pick) ?? pick } : null, near: [], line: null, mineLabel: '한쪽에만 맞는 것' }
    case 'pair': {
      const [name, ...rest] = q.answer.split(' - ')
      const text = rest.join(' - ')
      const wrong = pick?.split(' - ').slice(1).join(' - ') ?? null
      const donor = wrong ? /”는 (.+?)의 내용이에요/.exec(q.choice_notes[q.choices.indexOf(pick!)] ?? '')?.[1] : null
      return { main: [{ who: name, key: keyOf(ix, name, text) ?? text }], mine: wrong && donor ? { who: donor, key: keyOf(ix, donor, wrong) ?? wrong } : null, near: [], line: null, mineLabel: '바르게 고치면' }
    }
  }

  // 사실 하나를 묻는 문제
  const hit = q.fam ? (ix.factById.get(q.fam) ?? (q.fam.endsWith('x') ? ix.factById.get(q.fam.slice(0, -1)) : undefined)) : undefined
  if (hit && q.form) {
    const { s, f } = hit
    if (q.form === 'ox' && q.answer === 'X' && q.body) {
      // 다른 대상의 설명이 붙은 O·X: 같은 주제에서 맞는 것과, 그 설명의 진짜 주인
      const o = q.owners?.[q.choices.indexOf('O')] ?? ownerOf(ix, q.body)
      const real = o ? { who: o, key: keyOf(ix, o, q.body) ?? q.body } : null
      return { main: [lineOf(ix, s.name, q.body, false) ?? { who: s.name, key: f.key }], mine: pick ? real : null, near: pick || !real ? [] : [real], line: null, mineLabel: '이 설명은', nearLabel: '이 설명은' }
    }
    const mine = pick && owner ? (ix.byName.has(pick) ? lineOf(ix, owner, f.text, true) : q.form === 'ox' ? null : { who: owner, key: keyOf(ix, owner, pick) ?? pick }) : null
    return build([{ who: s.name, key: f.key }], f.text, mine)
  }
  // 용어의 뜻을 묻는 문제
  if (q.form && q.subject) {
    const d = descOf(q.subject)
    const key = d ?? (q.form === 'desc' ? q.answer : (/“([^”]+)”/.exec(q.stem)?.[1] ?? q.answer))
    const other = q.form === 'ox' && q.answer === 'X' ? (q.owners?.[q.choices.indexOf('O')] ?? null) : owner
    const line = other ? { who: other, key: descOf(other) ?? lineOf(ix, other, null, true)?.key ?? '' } : null
    const mine = pick && line?.key ? line : null
    const label = q.form === 'ox' ? { mineLabel: '이 설명은', nearLabel: '이 설명은' } : {}
    return { main: [{ who: q.subject, key }], mine, near: !pick && q.form === 'ox' && line?.key ? [line] : [], line: null, ...label }
  }

  // 등록된 문제: 검수된 사실에서 같은 내용을 찾고, 없으면 정답을 그대로
  if (/않은|않는|아닌|틀린|거리가 먼/.test(q.stem)) return { main: [], mine: null, near: [], line: q.explanation } // 정답이 '맞지 않는 것'이라 대상과 이어 붙이면 틀린 말이 됨
  const names = /공통|모두/.test(q.stem) ? [...new Set(namesIn(ix, q.stem))] : []
  if (names.length === 2) return { main: [{ who: names.join(', '), key: q.answer }], mine: null, near: [], line: null }
  if (/→| - /.test(q.answer)) return plain
  const name = subjectName(q, cat)
  if (!name) return plain
  const text = factLike(ix, name, q.answer) ?? factLike(ix, name, q.explanation)
  const main = [{ who: name, key: (text && keyOf(ix, name, text)) ?? (q.answer === name ? (lineOf(ix, name, null, true)?.key ?? q.explanation) : q.answer) }]
  const mineText = owner && pick ? factLike(ix, owner, pick) : null
  return build(main, text, owner && pick ? (mineText ? { who: owner, key: keyOf(ix, owner, mineText) ?? pick } : pick === owner ? lineOf(ix, owner, text, true) : null) : null)
}

const plainText = (t: string) => t.replace(/\*\*/g, '')
const isTime = (q: KhQuestion) => q.form === 'order' || q.form === 'first' || q.form === 'between' // 연도 순서는 암기 줄에 이미 다 보임
/** 쉬운 이야기에서 이 사실을 말하는 문장이 있는 자리 */
function toldAt(q: KhQuestion, cat: Catalog, core: Core): { story: string[]; part: number; sentences: string[]; i: number } | null {
  const lesson = lessonFor(q, cat)
  if (!lesson || q.form === 'order') return null
  const target = isTime(q) ? { who: '', key: q.answer } : (core.main[0] ?? null)
  const words = [...new Set(`${target?.who ?? ''} ${target?.key ?? ''} ${core.line ?? ''}`.replace(/[『』「」{}()→,.]/g, ' ').split(/\s+/).filter((w) => w.length >= 2))]
  const fact = cat.ix && target ? (factsBy(cat.ix, target.who).find((f) => f.key === target.key)?.text ?? '') : ''
  let best: { v: number; part: number; sentences: string[]; i: number } | null = null
  lesson.story.forEach((p, part) => {
    const sentences = p.split(/(?<=[요다]\.)\s+/).map((t) => t.trim()).filter(Boolean)
    sentences.forEach((t, i) => {
      const x = plainText(t)
      const v = words.reduce((a, w) => a + (x.includes(w) ? Math.min(4, w.length) : 0), 0) + (fact ? similar(x, fact) * 6 : 0)
      if (!best || v > best.v) best = { v, part, sentences, i }
    })
  })
  const hit = best as { v: number; part: number; sentences: string[]; i: number } | null
  if (!hit || (hit.v < 4 && !(target?.who && plainText(hit.sentences[hit.i]).includes(target.who)))) return null
  return { story: lesson.story, part: hit.part, sentences: hit.sentences, i: hit.i }
}
/**
 * 왜 그런지 쉬운 말로 한두 문장 (없으면 null).
 *  1) 헷갈린 둘의 차이를 미리 적어 둔 것이 있으면 그것  2) 쉬운 이야기에서 이 사실이 나오는 문장  3) 없으면 정답 해설
 */
export function easyWhy(q: KhQuestion, chosen: string | null, cat: Catalog, core: Core): string | null {
  const mix = chosen != null && chosen !== q.answer ? mixOf(q, chosen, cat) : null
  const diff = mix && cat.ix ? contrastOf(cat.ix, mix, 1)?.text : null
  if (diff) return diff
  if (!q.form) return core.line === q.explanation ? null : q.explanation // 등록된 문제는 그 문제에 맞춰 쓴 해설이 가장 정확함
  const at = toldAt(q, cat, core)
  if (!at) return isTime(q) ? null : q.explanation
  const best = at.sentences[at.i]
  const len = (t: string) => plainText(t).length
  // 짧으면 바로 이어지는 문장까지 (앞뒤가 이어져야 이해가 되므로)
  if (len(best) < 38) {
    const next = at.sentences[at.i + 1]
    const prev = at.sentences[at.i - 1]
    if (next && len(best) + len(next) <= 95) return `${best} ${next}`
    if (prev && len(best) + len(prev) <= 95) return `${prev} ${best}`
  }
  return best
}
/** 두 번 이어서 막혔을 때 다시 읽을 이야기 한 토막 (이 사실이 나오는 문단) */
export const storyPart = (q: KhQuestion, cat: Catalog, core: Core): string | null => {
  const at = toldAt(q, cat, core)
  return at ? at.story[at.part] : null
}
/** 글을 읽는 데 걸리는 시간(ms) — 초당 글자 수(띄어쓰기 제외) */
export const readMs = (text: string, cps = 8) => Math.round((text.replace(/[\s*{}]/g, '').length / cps) * 1000)
