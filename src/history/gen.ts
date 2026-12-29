// 변형 문제 생성기 — 검수한 사실(content/lessons.ts)과 내장 요약(outline.ts)에서 규칙으로 문제를 만듦 (AI·외부 API 없음)
//
//  · 정답이 하나뿐이도록: 다른 대상에도 맞을 수 있는 문장(같은 #표시, 서로 겹치는 대상, 상대 이름이 든 문장)은 오답으로 쓰지 않음
//  · 같은 사실도 O·X → 고르기 → 거꾸로 묻기 → 빈칸 → 비교 → 자료로 추론하기처럼 묻는 방향을 바꿔서 냄
//  · 문제 키는 '개념 + 난이도 + 방식 + 사실'로 정해져 다시 만들어도 같음 (풀이 기록이 이어짐)
//  · 사료 원문·유물 사진 문제는 규칙으로 만들 수 없어서 ChatGPT가 kh_questions에 등록한 문제를 씀
import { OUTLINE, type Card } from './content/outline'
import type { Lesson, LessonSubject } from './content/lessons'
import { STEP_MAP, UNIT_DEFS, UNIT_DEF_MAP } from './curriculum'
import type { KhConcept, KhQType, KhQuestion, KhUnit } from './types'

export type GenForm = 'ox' | 'pick' | 'who' | 'term' | 'desc' | 'blank' | 'first' | 'not' | 'pair' | 'order' | 'clue' | 'two' | 'between' | 'bogi' | 'both'
/** 묻는 방향: 대상 → 사실 · 사실 → 대상 · 여럿을 엮기 · 시간 순서. 다시 물을 때는 다른 방향으로 */
export type Way = 'to' | 'from' | 'link' | 'time'
const WAY: Record<GenForm, Way> = { ox: 'to', pick: 'to', desc: 'to', clue: 'to', two: 'to', who: 'from', term: 'from', blank: 'from', not: 'link', pair: 'link', bogi: 'link', both: 'link', first: 'time', order: 'time', between: 'time' }
export const wayOf = (form: string | undefined): Way | null => WAY[form as GenForm] ?? null
/** 같은 사실을 묻는 문제끼리 같은 값 */
export const rootOf = (q: Pick<KhQuestion, 'root' | 'fam' | 'question_key'>): string => q.root ?? q.fam ?? q.question_key

/** 개념별 목표 문제 수 (난이도 1~4) — 등록된 문제 + 사이트가 만드는 문제 */
export const TARGET: Record<number, number> = { 1: 8, 2: 8, 3: 5, 4: 4 }
/** 취약한 개념에 더 쓸 수 있도록 목표보다 조금 넉넉하게 만들어 둠 */
const CAP: Record<number, number> = { 1: 12, 2: 12, 3: 8, 4: 7 }
/** 자동 암기 모드에서는 하루에 푸는 문제가 많아지므로, 같은 사실을 다르게 묻는 문제를 여기까지 더 만듦 */
const CAP_MORE: Record<number, number> = { 1: 20, 2: 18, 3: 13, 4: 11 }
const N_CHOICES: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 5 }

// ───────── 말 다듬기 ─────────
export function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  h ^= h >>> 13
  h = Math.imul(h, 1540483477)
  return (h ^ (h >>> 15)) >>> 0
}
const lastHangul = (w: string) => {
  const t = w.replace(/\([^)]*\)$/, '')
  for (let i = t.length - 1; i >= 0; i--) {
    const c = t.charCodeAt(i)
    if (c >= 0xac00 && c <= 0xd7a3) return c
    if (/[0-9]/.test(t[i])) return '136780'.includes(t[i]) ? 0xac01 : 0xac00
  }
  return 0xac00
}
export const hasFinal = (w: string) => (lastHangul(w) - 0xac00) % 28 !== 0
export const josa = (w: string, pair: '은/는' | '이/가' | '을/를' | '과/와' | '이에요/예요' | '이라/라') => w + pair.split('/')[hasFinal(w) ? 0 : 1]
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
/** 첫소리 힌트: 서옥제 → ㅅㅇㅈ */
export const initials = (w: string) =>
  [...w.replace(/\([^)]*\)$/, '')].map((ch) => {
    const c = ch.charCodeAt(0)
    return c >= 0xac00 && c <= 0xd7a3 ? CHO[Math.floor((c - 0xac00) / 588)] : ch
  }).join('')
const gramMemo = new Map<string, Set<number>>()
const bigrams = (s: string) => {
  const hit = gramMemo.get(s)
  if (hit) return hit
  const t = s.replace(/[\s『』「」“”‘’·,.()]/g, '')
  const r = new Set<number>()
  for (let i = 0; i < t.length - 1; i++) r.add(t.charCodeAt(i) * 65536 + t.charCodeAt(i + 1))
  gramMemo.set(s, r)
  return r
}
/** 두 문장이 얼마나 겹치는지 0~1 (짧은 쪽 기준) */
export function similar(a: string, b: string): number {
  let x = bigrams(a)
  let y = bigrams(b)
  if (x.size > y.size) [x, y] = [y, x]
  let n = 0
  for (const g of x) if (y.has(g)) n++
  return n / Math.max(1, x.size)
}
const cap1 = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`)

// ───────── 종류별 표현 ─────────
interface Kind {
  label: string // '이 설명에 알맞은 ○○은?'
  about: (n: string) => string[] // 이름을 알려 주고 묻는 말
  clue: string // 자료로 추론한 뒤 묻는 말
  near?: string[] // 같은 종류가 모자랄 때 빌려 쓰는 종류
}
const EXPLAIN = (n: string) => [`${n}에 대한 설명으로 옳은 것은?`, `${n} 하면 떠올려야 할 것은?`, `${n}의 특징으로 알맞은 것은?`]
const WHEN = (n: string) => [`${n} 때 있었던 일로 옳은 것은?`, `${n} 하면 떠올려야 할 것은?`, `${n}과 관련된 사실로 옳은 것은?`.replace(/과 관련/, hasFinal(n) ? '과 관련' : '와 관련')]
const K = (label: string, clue: string, near?: string[], about: Kind['about'] = EXPLAIN): Kind => ({ label, clue, near, about })
const KINDS: Record<string, Kind> = {
  왕: K('왕', '이 왕 때 있었던 일로 옳은 것은?', undefined, WHEN),
  인물: K('인물', '이 인물에 대한 설명으로 옳은 것은?'),
  나라: K('나라', '이 나라에 대한 설명으로 옳은 것은?'),
  시대: K('시기', '이 시기의 모습으로 옳은 것은?', undefined, (n) => [`${n}의 모습으로 옳은 것은?`, `${n} 하면 떠올려야 할 것은?`]),
  정부: K('정부', '이 정부 때 있었던 일로 옳은 것은?', ['시대'], WHEN),
  단체: K('단체', '이 단체에 대한 설명으로 옳은 것은?', ['기구']),
  기구: K('기관', '이 기관에 대한 설명으로 옳은 것은?', ['단체']),
  제도: K('제도', '이 제도에 대한 설명으로 옳은 것은?', ['법']),
  법: K('법', '이 법에 대한 설명으로 옳은 것은?', ['제도', '조약']),
  관직: K('벼슬', '이 벼슬에 대한 설명으로 옳은 것은?', ['제도', '기구']),
  신분: K('사람들', '이 사람들에 대한 설명으로 옳은 것은?', ['상인', '세력']),
  사건: K('사건', '이 사건에 대한 설명으로 옳은 것은?'),
  전투: K('싸움', '이 싸움에 대한 설명으로 옳은 것은?', ['사건']),
  운동: K('운동', '이 운동에 대한 설명으로 옳은 것은?', ['사건']),
  조약: K('조약', '이 약속에 대한 설명으로 옳은 것은?', ['법']),
  책: K('책', '이 책에 대한 설명으로 옳은 것은?'),
  유산: K('문화유산', '이 문화유산에 대한 설명으로 옳은 것은?'),
  종교: K('종교', '이 종교에 대한 설명으로 옳은 것은?', ['단체']),
  세력: K('세력', '이 세력에 대한 설명으로 옳은 것은?', ['신분', '단체']),
  상인: K('상인', '이 상인들에 대한 설명으로 옳은 것은?', ['신분']),
  교육: K('교육 기관', '이 교육 기관에 대한 설명으로 옳은 것은?', ['학교', '기구']),
  학교: K('학교', '이 학교에 대한 설명으로 옳은 것은?', ['교육']),
  신문: K('신문', '이 신문에 대한 설명으로 옳은 것은?', ['책']),
  시설: K('시설', '이 시설에 대한 설명으로 옳은 것은?', ['유산']),
  지역: K('지역', '이 지역에 대한 설명으로 옳은 것은?'),
  궁궐: K('궁궐', '이 궁궐에 대한 설명으로 옳은 것은?', ['유산']),
  풍속: K('명절', '이날에 대한 설명으로 옳은 것은?'),
}
const kindOf = (k: string): Kind => KINDS[k] ?? K('것', '이에 대한 설명으로 옳은 것은?')

/** 서로 겹쳐서(한쪽이 다른 쪽에 속하거나 이어져서) 오답으로 쓰면 안 되는 묶음 */
const RELATED: string[][] = [
  ['고려 시대', '원 간섭기'],
  ['조선 후기', '세도 정치 시기'],
  ['신라', '통일신라'],
  ['동학', '천도교'],
  ['천주교', '일제강점기 천주교'],
  ['대한민국 임시 정부', '한인 애국단', '한국 광복군'],
  ['신민회', '신흥 무관 학교'],
  ['사림', '동인', '서인', '남인'],
  ['제1차 갑오개혁', '제2차 갑오개혁'],
  ['발췌 개헌', '사사오입 개헌', '6·25 전쟁'],
  ['김춘추', '태종 무열왕'],
  // 한쪽이 다른 쪽의 일부 (정부와 그 시기, 큰 사건과 그 안의 싸움)
  ['이승만 정부', '1950년대'],
  ['박정희 정부', '1960년대'],
  ['박정희 정부', '1970년대'],
  ['전두환 정부', '1980년대'],
  ['노태우 정부', '1980년대'],
  ['노태우 정부', '1990년대'],
  ['김영삼 정부', '1990년대'],
  ['김대중 정부', '1990년대'],
  ['동학 농민 운동', '황토현 전투'],
  ['동학 농민 운동', '황룡촌 전투'],
  ['동학 농민 운동', '우금치 전투'],
]
const relatedTo = new Map<string, Set<string>>()
for (const g of RELATED) for (const a of g) relatedTo.set(a, new Set([...(relatedTo.get(a) ?? []), ...g]))

// ───────── 사실 색인 ─────────
export interface Fact {
  id: string
  text: string
  tags: string[]
  lesson: string
  key: string // 외우기 쉽게 줄인 말 ('12월 → 영고')
}
export interface Subject {
  name: string
  kind: string
  facts: Fact[]
  clues: { text: string; lesson: string }[]
  tags: Set<string>
  units: Set<string>
  order: number // 처음 나오는 단원 순서
}
const UNIT_ORDER = new Map(UNIT_DEFS.map((u, i) => [u.unit_key, i]))
const DASH = '□□□'

export interface LessonIndex {
  lessons: Lesson[]
  byKey: Map<string, Lesson>
  byUnit: Map<string, Lesson[]>
  subjects: Map<string, Subject> // `${종류}|${이름}`
  byKind: Map<string, Subject[]>
  byName: Map<string, Subject[]>
  factById: Map<string, { s: Subject; f: Fact }>
}
export function indexLessons(lessons: Lesson[]): LessonIndex {
  const subjects = new Map<string, Subject>()
  const byUnit = new Map<string, Lesson[]>()
  for (const l of lessons) {
    byUnit.set(l.unit, [...(byUnit.get(l.unit) ?? []), l])
    for (const w of l.who) {
      const id = `${w.k}|${w.n}`
      const s = subjects.get(id) ?? { name: w.n, kind: w.k, facts: [], clues: [], tags: new Set<string>(), units: new Set<string>(), order: UNIT_ORDER.get(l.unit) ?? 999 }
      w.s.forEach(([text, ...tags], i) => {
        if (!s.facts.some((f) => f.text === text)) s.facts.push({ id: hash(`${id}|${text}`).toString(36), text, tags, lesson: l.key, key: w.h?.[i] ?? text })
        for (const t of tags) s.tags.add(t)
      })
      for (const t of w.x ?? []) s.tags.add(t)
      for (const c of w.c) s.clues.push({ text: c, lesson: l.key })
      s.units.add(l.unit)
      subjects.set(id, s)
    }
  }
  const byKind = new Map<string, Subject[]>()
  const byName = new Map<string, Subject[]>()
  const factById = new Map<string, { s: Subject; f: Fact }>()
  for (const s of subjects.values()) {
    for (const f of s.facts) factById.set(f.id, { s, f })
    byKind.set(s.kind, [...(byKind.get(s.kind) ?? []), s])
    byName.set(s.name, [...(byName.get(s.name) ?? []), s])
  }
  return { lessons, byKey: new Map(lessons.map((l) => [l.key, l])), byUnit, subjects, byKind, byName, factById }
}

const inMix = (l: Lesson, a: string, b: string) => l.mix.some((m) => m.of.some((x) => x === a || a.includes(x) || x.includes(a)) && m.of.some((x) => x === b || b.includes(x) || x.includes(b)))

/** 헷갈리기 쉬운 순서로 줄 세운 다른 대상 */
function rivals(ix: LessonIndex, s: Subject, l: Lesson): Subject[] {
  const kinds = [s.kind, ...(kindOf(s.kind).near ?? [])]
  const at = UNIT_ORDER.get(l.unit) ?? 0
  const step = UNIT_DEF_MAP.get(l.unit)?.step ?? 0
  const here = new Set(l.who.map((w) => w.n))
  const rel = relatedTo.get(s.name)
  const out: { s: Subject; score: number }[] = []
  for (const k of kinds)
    for (const o of ix.byKind.get(k) ?? []) {
      if (o.name === s.name || !o.facts.length || rel?.has(o.name)) continue
      if (o.name.includes(s.name) || s.name.includes(o.name)) continue
      const oStep = UNIT_DEFS[o.order]?.step ?? 0
      let score = hash(`${s.name}~${o.name}`) % 10
      if (inMix(l, s.name, o.name)) score += 100
      if (here.has(o.name)) score += 60
      if (o.units.has(l.unit)) score += 40
      if (oStep === step) score += 20
      score -= Math.abs(oStep - step) * 4
      if (o.order <= at) score += 9 // 이미 배운 단원의 대상 먼저
      if (k !== s.kind) score -= 60
      out.push({ s: o, score })
    }
  return out.sort((a, b) => b.score - a.score).map((x) => x.s)
}
/** 이 문장이 s에 대해서도 맞는 말일 수 있으면 오답으로 못 씀 */
const falseMemo = new Map<string, boolean>()
const falseFor = (s: Subject, f: Fact) => {
  const id = `${s.kind}|${s.name}|${f.id}`
  let v = falseMemo.get(id)
  if (v == null) {
    v = !f.tags.some((t) => s.tags.has(t)) && !f.text.includes(s.name) && !s.facts.some((x) => similar(x.text, f.text) > 0.86)
    falseMemo.set(id, v)
  }
  return v
}

/** 문장 속 드문 낱말(이름·물건·숫자): 자료에 그대로 나오면 답이 드러난 것 */
const stemWord = (w: string) => w.replace(/[『』「」“”.,()]/g, '').replace(/(이라는|이라고|이라|라는|라고|에서는|에서|에게|으로|부터|까지|이나|의|을|를|은|는|이|가|에|로|와|과|도|나)$/, '')
const COMMON = new Set(['나라', '이름', '사람', '백성', '여러', '함께', '처음', '모두', '전국', '지방', '중앙', '관리', '정치', '제도', '군사', '군대', '전쟁', '신라', '백제', '고구려', '고려', '조선', '일본', '중국', '우리', '우리나라', '정부', '학자', '학생', '제사', '토지', '지역', '사건'])
export const leaks = (source: string, fact: string) =>
  similar(source, fact) > 0.4 ||
  fact.split(' ').some((w) => {
    const t = stemWord(w)
    return t.length >= 2 && !COMMON.has(t) && !/(했다|였다|었다|이다|하고|하여|해서|하게|하는|되어|있다|없다|렸다|켰다|졌다|냈다|웠다)$/.test(t) && source.includes(t)
  })

// ───────── 문제 만들기 ─────────
interface Draft {
  form: GenForm
  level: 1 | 2 | 3 | 4
  fam: string // 묻는 사실
  root?: string // O·X처럼 같은 사실의 맞는 문장·틀린 문장을 한 사실로 묶는 값 (없으면 fam)
  stem: string
  source?: string
  answer: string
  wrong: { text: string; note: string; owner?: string }[]
  why: string // 정답인 이유
  hint: string
  subject?: string
  qtype: KhQType
  recall?: string // 선택지를 보기 전에 떠올릴 것
  body?: string // O·X 문제의 문장
  two?: [string, string] // 공통점을 묻는 두 대상
}

/** 가장 헷갈리는 셋을 번갈아 앞에 세움 (선택지가 적을 때 늘 같은 오답이 나오지 않게) */
const turn = <T,>(xs: T[], i: number, span = 3): T[] => {
  const k = Math.min(span, xs.length)
  return k < 2 ? xs : [...xs.slice(i % k, k), ...xs.slice(0, i % k), ...xs.slice(k)]
}
/** 순서를 고정된 방식으로 섞어 앞에서부터 n개 */
const pickBy = <T,>(xs: T[], n: number, seed: string, id: (x: T) => string): T[] => [...xs].sort((a, b) => hash(seed + id(a)) - hash(seed + id(b))).slice(0, n)

function wrongFacts(rs: Subject[], s: Subject, n: number, seed: string, spread: boolean): { text: string; note: string; owner: string }[] {
  const out: { text: string; note: string; owner: string }[] = []
  // 가장 헷갈리는 대상부터, 비교 문제에서는 뒤쪽(다른 단원) 대상도 하나 이상 섞음
  const order = spread ? [...rs.slice(0, n - 1), ...pickBy(rs.slice(n - 1, n + 14), 14, seed, (x) => x.name), ...rs] : rs
  const usedOwner = new Set<string>()
  for (const o of order) {
    if (out.length >= n) break
    if (usedOwner.has(o.name)) continue
    const ok = o.facts.filter((f) => falseFor(s, f) && !out.some((x) => similar(x.text, f.text) > 0.8))
    if (!ok.length) continue
    const f = ok[hash(`${seed}${o.name}`) % ok.length]
    usedOwner.add(o.name)
    out.push({ text: f.text, note: `${o.name}에 대한 설명이에요.`, owner: o.name })
  }
  return out
}
const wrongNames = (rs: Subject[], f: Fact, n: number): { text: string; note: string; owner: string }[] => {
  const out: { text: string; note: string; owner: string }[] = []
  for (const o of rs) {
    if (out.length >= n) break
    if (f.tags.some((t) => o.tags.has(t)) || f.text.includes(o.name) || o.facts.some((x) => similar(x.text, f.text) > 0.86) || out.some((x) => x.text === o.name)) continue
    out.push({ text: o.name, note: cap1(`${o.name}: ${o.facts[0].text}`), owner: o.name })
  }
  return out
}

/** 빈칸 뒤의 조사로 답을 눈치채지 못하게 */
const neutral = (rest: string) =>
  rest
    .replace(/^(이에요|예요)/, '예요(이에요)')
    .replace(/^(을|를)(?=[\s,.])/, '을(를)')
    .replace(/^(은|는)(?=[\s,.])/, '은(는)')
    .replace(/^(이|가)(?=[\s,.])/, '이(가)')
    .replace(/^(과|와)(?=[\s,.])/, '과(와)')
    .replace(/^(으로|로)(?=[\s,.])/, '(으)로')
export const mustParts = (m: string): { before: string; answer: string; after: string } => {
  const r = /^(.*?)\{(.+?)\}(.*)$/.exec(m)
  return r ? { before: r[1], answer: r[2], after: r[3] } : { before: m, answer: '', after: '' }
}
export const mustText = (m: string) => m.replace(/[{}]/g, '')

function draftsOf(ix: LessonIndex, l: Lesson): Draft[] {
  const out: Draft[] = []
  const add = (d: Draft) => {
    if (d.wrong.length >= N_CHOICES[d.level] - 1) out.push({ ...d, wrong: d.wrong.slice(0, N_CHOICES[d.level] - 1) })
  }
  const outline = OUTLINE[l.unit]
  const cards = l.cards.map((t) => outline?.cards.find((c) => c[0] === t)).filter((c): c is Card => !!c)
  const tipHint = `기억할 한 줄: ${l.tip}`

  for (const w of l.who) {
    const s = ix.subjects.get(`${w.k}|${w.n}`)!
    const kind = kindOf(s.kind)
    const rs = rivals(ix, s, l)
    const mine = s.facts.filter((f) => f.lesson === l.key || (s.units.has(l.unit) && s.units.size === 1))
    const facts = mine.filter((f) => f.lesson === l.key)
    const label = kind.label
    const about = kind.about(s.name)
    facts.forEach((f, i) => {
      const other = s.facts.find((x) => x.id !== f.id && similar(x.text, f.text) < 0.5)
      const why = `${s.name}: ${cap1(f.text)}${other ? ` 함께 기억할 것은 “${other.text}”예요.` : ''}`
      const seed = `${l.key}|${s.name}|${f.id}`
      const whoHint = `첫소리 힌트: ${initials(s.name)}`
      // Level 1 — O·X와 두 개 중 고르기
      add({ form: 'ox', level: 1, fam: f.id, stem: `${s.name}: ${cap1(f.text)}`, body: f.text, answer: 'O', wrong: [{ text: 'X', note: `맞는 설명이에요. ${why}` }], why, hint: tipHint, subject: s.name, qtype: 'concept' })
      const bad = wrongFacts(turn(rs, i + 1), s, 1, `${seed}|ox`, false)[0]
      if (bad) add({ form: 'ox', level: 1, fam: `${f.id}x`, root: f.id, stem: `${s.name}: ${cap1(bad.text)}`, body: bad.text, answer: 'X', wrong: [{ text: 'O', note: `이 설명은 ${bad.owner}의 내용이에요.`, owner: bad.owner }], why: `이 설명은 ${bad.owner}의 내용이에요. ${s.name}: ${cap1(f.text)}`, hint: tipHint, subject: s.name, qtype: 'concept' })
      add({ form: 'pick', level: 1, fam: f.id, stem: about[i % about.length], answer: f.text, wrong: wrongFacts(turn(rs, i), s, 1, `${seed}|p1`, false), why, hint: tipHint, subject: s.name, qtype: 'concept' })
      add({ form: 'who', level: 1, fam: f.id, stem: `“${f.text}”\n이 설명에 알맞은 ${josa(label, '은/는')}?`, answer: s.name, wrong: wrongNames(turn(rs, i + 1), f, 1), why, hint: whoHint, subject: s.name, qtype: 'concept' })
      // Level 2 — 세 개 중 고르기
      add({ form: 'who', level: 2, fam: f.id, stem: `“${f.text}”\n어떤 ${label}에 대한 설명일까요?`, answer: s.name, wrong: wrongNames(turn(rs, i, 4), f, 2), why, hint: whoHint, subject: s.name, qtype: 'keyword', recall: `${label}의 이름` })
      add({ form: 'pick', level: 2, fam: f.id, stem: about[(i + 1) % about.length], answer: f.text, wrong: wrongFacts(turn(rs, i + 1, 4), s, 2, `${seed}|p2`, false), why, hint: tipHint, subject: s.name, qtype: 'concept', recall: `${s.name} 하면 생각나는 것` })
      // Level 3 — 다섯 개 중 고르기 (비슷한 대상과 이전 단원 섞기)
      add({ form: 'pick', level: 3, fam: f.id, stem: about[0], answer: f.text, wrong: wrongFacts(rs, s, 4, `${seed}|p3`, true), why, hint: tipHint, subject: s.name, qtype: 'compare', recall: `${s.name}에 대해 아는 것` })
      add({ form: 'who', level: 3, fam: f.id, stem: `다음 설명에 해당하는 ${josa(label, '은/는')}?\n“${f.text}”`, answer: s.name, wrong: wrongNames(rs, f, 4), why, hint: whoHint, subject: s.name, qtype: 'compare', recall: `${label}의 이름` })
      // 바르게 연결한 것: 한 짝만 맞고 나머지는 서로 어긋난 짝
      const pairFrom = rs.slice(0, 9)
      const pairs: Draft['wrong'] = []
      pairFrom.forEach((o, j) => {
        if (pairs.length >= 4) return
        const donor = [s, ...pairFrom].find((d, k) => d.name !== o.name && (k + j) % 2 === 0 && d.facts.some((x) => falseFor(o, x) && !x.text.includes(o.name) && x.id !== f.id)) ?? null
        const df = donor?.facts.find((x) => falseFor(o, x) && x.id !== f.id && !pairs.some((p) => p.text.endsWith(x.text)))
        if (donor && df) pairs.push({ text: `${o.name} - ${df.text}`, note: `“${df.text}”는 ${donor.name}의 내용이에요.`, owner: o.name })
      })
      if (i === 0) add({ form: 'pair', level: 3, fam: f.id, stem: '바르게 연결한 것은?', answer: `${s.name} - ${f.text}`, wrong: pairs, why, hint: tipHint, subject: s.name, qtype: 'compare' })
      // Level 4 — 자료를 읽고 누구(무엇)인지 추론한 뒤 다른 사실 고르기
      for (const [ci, c] of s.clues.entries()) {
        if (leaks(c.text, f.text)) continue
        add({ form: 'clue', level: 4, fam: f.id, stem: `다음 자료를 읽고 답하세요. ${kind.clue}`, source: c.text, answer: f.text, wrong: wrongFacts(rs, s, 4, `${seed}|c${ci}`, true), why: `자료에서 ${josa(s.name, '을/를')} 떠올려야 해요. ${why}`, hint: whoHint, subject: s.name, qtype: 'source', recall: `자료가 가리키는 ${label}` })
      }
      const rest = s.facts.filter((x) => x.id !== f.id && similar(x.text, f.text) < 0.5)
      if (rest.length >= 2) {
        const two = [rest[i % rest.length], rest[(i + 1) % rest.length]]
        add({ form: 'two', level: 4, fam: f.id, stem: `다음 두 가지와 관련된 ${label}을 떠올려 보세요. ${kind.clue}`.replace(`${label}을`, josa(label, '을/를')), source: two.map((x) => `- ${cap1(x.text)}`).join('\n'), answer: f.text, wrong: wrongFacts(rs, s, 4, `${seed}|t`, true), why: `두 가지 모두 ${s.name}의 내용이에요. ${why}`, hint: whoHint, subject: s.name, qtype: 'source', recall: `두 설명이 가리키는 ${label}` })
      }
    })
    // 옳지 않은 것 고르기 (사실이 4개 이상일 때)
    if (s.facts.length >= 4 && facts.length) {
      const four = pickBy(s.facts, 4, `${l.key}|not`, (x) => x.id)
      const bad = wrongFacts(rs, s, 1, `${l.key}|${s.name}|not`, false)[0]
      if (bad) add({ form: 'not', level: 3, fam: `${hash(`${s.name}|not`).toString(36)}`, stem: `${s.name}에 대한 설명으로 옳지 않은 것은?`, answer: bad.text, wrong: four.map((x) => ({ text: x.text, note: `${s.name}에 대한 맞는 설명이에요.` })), why: `“${bad.text}”는 ${bad.owner}의 내용이에요.`, hint: tipHint, subject: s.name, qtype: 'compare' })
    }
    // 사실이 하나뿐이면 자료를 보고 이름 맞히기
    if (s.facts.length < 2)
      for (const c of s.clues) {
        const f = s.facts[0]
        if (f) add({ form: 'clue', level: 4, fam: f.id, stem: `다음 자료가 설명하는 ${josa(label, '은/는')}?`, source: c.text, answer: s.name, wrong: wrongNames(rs, f, 4), why: `${s.name}: ${cap1(f.text)}`, hint: `첫소리 힌트: ${initials(s.name)}`, subject: s.name, qtype: 'source', recall: `자료가 가리키는 ${label}` })
      }
  }

  // Level 4 — <보기>에서 옳은 것만 고르기: 이름과 사실을 바르게 짝지은 것 2개 + 어긋난 짝 2개
  const own = l.who.map((w) => ix.subjects.get(`${w.k}|${w.n}`)!).flatMap((s) => s.facts.filter((f) => f.lesson === l.key).map((f) => ({ s, f })))
  if (own.length >= 2) {
    const MARK = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ']
    for (let n = 0; n < Math.min(4, own.length); n++) {
      const seed = `${l.key}|bogi${n}`
      const good = [own[n], ...pickBy(own.filter((x) => x !== own[n]), 1, seed, (x) => x.f.id)]
      const bad: { s: Subject; f: Fact; o: string }[] = []
      for (const s of [...new Set([...good.map((g) => g.s), ...own.map((x) => x.s)])]) {
        if (bad.length >= 2) break
        for (const w of wrongFacts(rivals(ix, s, l), s, 3, `${seed}${s.name}`, false)) {
          if (bad.length >= 2) break
          if (bad.some((b) => b.s === s && good.length > 1 && new Set(own.map((x) => x.s)).size > 1) || bad.some((b) => b.f.text === w.text) || good.some((g) => g.f.text === w.text)) continue
          bad.push({ s, f: { id: w.text, text: w.text, tags: [], lesson: '', key: w.text }, o: w.owner })
        }
      }
      if (bad.length < 2) continue
      const lines = pickBy([...good.map((g) => ({ ...g, ok: true, o: '' })), ...bad.map((b) => ({ ...b, ok: false }))], 4, seed, (x) => x.s.name + x.f.text)
      const ans = lines.map((x, i) => (x.ok ? MARK[i] : '')).filter(Boolean).join(', ')
      const combos = ['ㄱ, ㄴ', 'ㄱ, ㄷ', 'ㄱ, ㄹ', 'ㄴ, ㄷ', 'ㄴ, ㄹ', 'ㄷ, ㄹ'].filter((c) => c !== ans)
      const wrongLines = lines.map((x, i) => (x.ok ? '' : `${MARK[i]}은 ${x.o}의 내용이에요.`)).filter(Boolean).join(' ')
      add({ form: 'bogi', level: 4, fam: hash(`${l.key}|bogi|${own[n].f.id}`).toString(36), stem: '<보기>에서 옳은 것만을 있는 대로 고른 것은?', source: lines.map((x, i) => `${MARK[i]}. ${x.s.name}: ${cap1(x.f.text)}`).join('\n'), answer: ans, wrong: pickBy(combos, 4, seed, (x) => x).map((c) => ({ text: c, note: wrongLines })), why: `${ans}이 맞아요. ${wrongLines}`, hint: tipHint, qtype: 'mixed', recall: '맞는 보기의 기호' })
    }
  }

  // 둘의 공통점: 한쪽에만 맞는 사실들 사이에서 둘 다에 맞는 것 고르기
  for (const b of l.both ?? []) {
    const [A, B] = b.of.map((n) => ix.byName.get(n)?.[0])
    if (!A || !B) continue
    const seed = `${l.key}|${A.name}|${B.name}`
    const only = (s: Subject, o: Subject) => pickBy(s.facts.filter((f) => falseFor(o, f) && similar(f.text, b.t) < 0.45), 3, seed, (f) => f.id).map((f) => ({ text: f.text, note: `${s.name}에만 맞는 말이에요.`, owner: s.name }))
    const xa = only(A, B)
    const xb = only(B, A)
    // 둘 다에 맞지 않는 다른 대상의 사실 (사실이 하나뿐인 대상끼리 비교할 때 모자란 보기를 채움)
    const rest: Draft['wrong'] = []
    for (const o of rivals(ix, B, l)) {
      if (rest.length >= 4) break
      if (o.name === A.name || relatedTo.get(A.name)?.has(o.name)) continue
      const f = o.facts.find((x) => falseFor(A, x) && falseFor(B, x) && similar(x.text, b.t) < 0.45)
      if (f) rest.push({ text: f.text, note: `${o.name}에 대한 설명이에요.`, owner: o.name })
    }
    const wrong = [xa[0], xb[0], xa[1], xb[1], ...rest].filter((x) => !!x)
    const names = /[과와] /.test(`${A.name}${B.name}`) ? `${A.name}, ${B.name}` : `${josa(A.name, '과/와')} ${B.name}`
    const base = { form: 'both' as const, fam: hash(`both|${A.name}|${B.name}|${b.t}`).toString(36), stem: `${names}의 공통점으로 옳은 것은?`, answer: b.t, why: `둘의 공통점: ${cap1(b.t)}`, hint: `${A.name}에도, ${B.name}에도 맞는 말이어야 해요.`, subject: B.name, qtype: 'compare' as const, recall: '둘에 모두 맞는 것', two: [A.name, B.name] as [string, string] }
    add({ ...base, level: 2, wrong })
    add({ ...base, level: 3, stem: `다음 가운데 ${names}에 모두 맞는 것은?`, wrong })
  }

  // 핵심 용어 카드
  const unitCards = (outline?.cards ?? []).filter((c) => !c[1].includes(c[0]))
  for (const c of cards) {
    if (c[1].includes(c[0])) continue
    const seed = `${l.key}|${c[0]}`
    // 답의 종류가 드러나지 않도록 같은 종류의 용어를 보기로 씀: 같은 단원 → 같은 시대 → 앞뒤 시대 → 그래도 모자라면 같은 단원의 다른 용어
    const type = cardType(ix, c)
    const ok = (x: Card) => x[0] !== c[0] && !x[1].includes(x[0]) && !x[0].includes(c[0]) && !c[0].includes(x[0]) && similar(x[1], c[1]) < 0.6 && !relatedTo.get(c[0])?.has(x[0])
    const at = UNIT_ORDER.get(l.unit) ?? 0
    const same = cardsOfType(ix, type)
      .filter((x) => ok(x.card))
      .map((x) => ({ card: x.card, d: x.unit === l.unit ? 0 : 10 + Math.abs((UNIT_ORDER.get(x.unit) ?? 0) - at) + (hash(seed + x.card[0]) % 5) + ((UNIT_ORDER.get(x.unit) ?? 0) > at ? 3 : 0) + (hash(x.card[0]) % 3) }))
      .sort((a, b) => a.d - b.d || hash(seed + a.card[0]) - hash(seed + b.card[0]))
      .map((x) => x.card)
    const others = [...same, ...pickBy(unitCards.filter((x) => ok(x) && !same.includes(x)), 6, seed, (x) => x[0])].slice(0, 6)
    const names = others.map((x) => ({ text: x[0], note: cap1(`${x[0]}: ${x[1]}`), owner: x[0] }))
    const descs = others.filter((x) => !x[1].includes(c[0])).map((x) => ({ text: x[1], note: `${x[0]}에 대한 설명이에요.`, owner: x[0] }))
    const fam = hash(`card|${l.unit}|${c[0]}`).toString(36)
    const why = `${c[0]}: ${cap1(c[1])}`
    const h = `첫소리 힌트: ${initials(c[0])}`
    add({ form: 'term', level: 1, fam, stem: `“${c[1]}”\n이 설명에 알맞은 말은?`, answer: c[0], wrong: names, why, hint: h, subject: c[0], qtype: 'keyword' })
    add({ form: 'ox', level: 1, fam: `${fam}o`, root: fam, stem: `${c[0]}: ${cap1(c[1])}`, body: c[1], answer: 'O', wrong: [{ text: 'X', note: `맞는 설명이에요. ${why}` }], why, hint: tipHint, subject: c[0], qtype: 'keyword' })
    if (descs[0]) add({ form: 'ox', level: 1, fam: `${fam}x`, root: fam, stem: `${c[0]}: ${cap1(descs[0].text)}`, body: descs[0].text, answer: 'X', wrong: [{ text: 'O', note: `이 설명은 ${descs[0].owner}의 내용이에요.`, owner: descs[0].owner }], why: `이 설명은 ${descs[0].owner}의 내용이에요. ${why}`, hint: tipHint, subject: c[0], qtype: 'keyword' })
    add({ form: 'term', level: 2, fam, stem: `“${c[1]}”\n알맞은 말을 고르세요.`, answer: c[0], wrong: names.slice(1), why, hint: h, subject: c[0], qtype: 'keyword', recall: '알맞은 말' })
    add({ form: 'desc', level: 2, fam, stem: `${c[0]}에 대한 설명으로 알맞은 것은?`, answer: c[1], wrong: descs, why, hint: tipHint, subject: c[0], qtype: 'keyword', recall: `${c[0]}의 뜻` })
    if (c[2] >= 3) add({ form: 'term', level: 3, fam, stem: `“${c[1]}”\n다음 중 이 설명에 해당하는 것은?`, answer: c[0], wrong: names, why, hint: h, subject: c[0], qtype: 'keyword', recall: '알맞은 말' })
  }

  // 암기 줄 빈칸: 가린 말이 이름이나 용어일 때만 (문장 조각은 카드로만 복습)
  const known = [...new Set([...(ix.byUnit.get(l.unit) ?? []).flatMap((x) => [...x.who.map((w) => w.n), ...x.must.map((m) => mustParts(m).answer)]), ...unitCards.map((c) => c[0])])]
  for (const m of l.must) {
    const p = mustParts(m)
    if (!p.answer) continue
    const type = blankType(ix, l, p.answer)
    if (!type) continue
    const seed = `${l.key}|${p.answer}`
    const sentence = mustText(m)
    const pool = pickBy(
      known.filter((x) => x !== p.answer && !x.includes(p.answer) && !p.answer.includes(x) && blankType(ix, l, x) === type && !p.before.includes(x) && !p.after.includes(x)),
      8,
      seed,
      (x) => x,
    )
    const wrong = pool.map((x) => ({ text: x, note: `빈칸에 넣으면 틀린 말이 돼요. ${sentence}`, owner: x }))
    const fam = hash(`must|${m}`).toString(36)
    const stem = `빈칸에 들어갈 말은?\n${p.before}${DASH}${neutral(p.after)}`
    const base = { form: 'blank' as const, fam, stem, answer: p.answer, why: sentence, hint: `첫소리 힌트: ${initials(p.answer)}`, subject: p.answer, qtype: 'keyword' as const, recall: '빈칸에 들어갈 말' }
    add({ ...base, level: 1, wrong })
    add({ ...base, level: 2, wrong: wrong.slice(1) })
  }

  // 연표: 가장 먼저 일어난 일 · 순서 나열 · 두 사건 사이
  const step = UNIT_DEF_MAP.get(l.unit)?.step ?? 0
  const stepEvents = UNIT_DEFS.filter((u) => u.step === step).flatMap((u) => (OUTLINE[u.unit_key]?.events ?? []).filter((e) => !e[1].includes('→')).map((e) => ({ y: e[0], t: e[1].replace(/\s*\([^)]*\)$/, ''), u: u.unit_key })))
  const sorted = [...stepEvents].sort((a, b) => a.y - b.y)
  const fmt = (y: number) => (y < 0 ? `기원전 ${-y}년` : `${y}년`)
  for (const e of sorted.filter((x) => x.u === l.unit && l.years.includes(x.y))) {
    const seed = `${l.key}|${e.t}`
    const fam = hash(`ev|${e.t}`).toString(36)
    const later = pickBy(sorted.filter((x) => x.y > e.y && similar(x.t, e.t) < 0.7), 6, seed, (x) => x.t)
    const distinct = later.filter((x, i) => later.findIndex((z) => z.y === x.y) === i)
    if (distinct.length >= 2) add({ form: 'first', level: 2, fam, stem: '다음 중 가장 먼저 일어난 일은?', answer: e.t, wrong: distinct.slice(0, 2).map((x) => ({ text: x.t, note: `${fmt(x.y)}의 일이에요.` })), why: `${e.t}: ${fmt(e.y)}. ${distinct.slice(0, 2).map((x) => `${x.t}: ${fmt(x.y)}`).join(', ')}.`, hint: tipHint, qtype: 'order', recall: '일어난 순서' })
    // 네 사건 순서
    const near = [...sorted].filter((x) => x.y !== e.y).sort((a, b) => Math.abs(a.y - e.y) - Math.abs(b.y - e.y) || hash(seed + a.t) - hash(seed + b.t))
    const four = [e]
    for (const x of near) if (four.length < 4 && !four.some((z) => z.y === x.y || similar(z.t, x.t) > 0.7)) four.push(x)
    if (four.length === 4) {
      const shown = pickBy(four, 4, `${seed}|o`, (x) => x.t)
      const name = (x: (typeof four)[number]) => `(${'가나다라'[shown.indexOf(x)]})`
      const right = [...four].sort((a, b) => a.y - b.y).map(name)
      const perms = pickBy(permutations(right), 24, `${seed}|perm`, (p) => p.join('')).filter((p) => p.join() !== right.join())
      add({ form: 'order', level: 3, fam, stem: '일어난 순서대로 바르게 나열한 것은?', source: shown.map((x) => `${name(x)} ${x.t}`).join('\n'), answer: right.join(' - '), wrong: perms.slice(0, 4).map((p) => ({ text: p.join(' - '), note: '순서가 달라요.' })), why: [...four].sort((a, b) => a.y - b.y).map((x) => `${name(x)} ${x.t}(${fmt(x.y)})`).join(' → '), hint: tipHint, qtype: 'order', recall: '네 사건의 순서' })
    }
    const before = [...sorted].reverse().find((x) => x.y < e.y)
    const after = sorted.find((x) => x.y > e.y)
    if (before && after) {
      const outside = pickBy(sorted.filter((x) => (x.y < before.y || x.y > after.y) && similar(x.t, e.t) < 0.7), 8, `${seed}|b`, (x) => x.t).filter((x, i, xs) => xs.findIndex((z) => z.t === x.t) === i)
      add({ form: 'between', level: 4, fam, stem: '(가)와 (나) 사이에 있었던 일로 옳은 것은?', source: `(가) ${before.t}\n(나) ${after.t}`, answer: e.t, wrong: outside.map((x) => ({ text: x.t, note: `${fmt(x.y)}, ${x.y < before.y ? '(가)보다 앞선' : '(나)보다 뒤의'} 일이에요.` })), why: `(가) ${fmt(before.y)} → ${e.t} ${fmt(e.y)} → (나) ${fmt(after.y)}`, hint: tipHint, qtype: 'order', recall: '두 사건 사이의 일' })
    }
  }
  return out
}
function permutations(xs: string[]): string[][] {
  if (xs.length <= 1) return [xs]
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
}
/** 빈칸 답의 종류: 같은 종류의 말만 보기로 함께 냄 */
function blankType(ix: LessonIndex, l: Lesson, w: string): string | null {
  const s = ix.byName.get(w)
  if (s?.length) return `k:${kindGroup(s[0].kind)}`
  if (/^\d+년$/.test(w)) return 'year'
  if (OUTLINE[l.unit]?.cards.some((c) => c[0] === w)) return 'card'
  return null
}
const kindGroup = (k: string) => (k === '왕' || k === '인물' ? '사람' : k === '사건' || k === '전투' || k === '운동' ? '사건' : k === '단체' || k === '기구' || k === '학교' || k === '교육' ? '기관' : k === '제도' || k === '법' || k === '조약' ? '제도' : k)

/** 용어 카드가 무엇(사람·사건·기관·제도·유산…)인지 */
function cardType(ix: LessonIndex, c: Card): string {
  const k = ix.byName.get(c[0])?.[0]?.kind
  if (k) return kindGroup(k)
  const end = /(왕|나라|전투|싸움|대첩|사건|봉기|관청|기구|기관|제도|법|책|탑|불상|무덤|비석|그림|단체|군대|부대|조약|협정|운동|세력|승려|학자|장군|화가|사람|인물|돈|토기|무기|도구|집|건물|지역|선언|정책|전쟁|개헌|선거|종교|상인|학교|신문)$/.exec(c[1].trim())?.[1]
  if (!end) return '기타'
  const G: Record<string, string[]> = {
    사람: ['승려', '학자', '장군', '화가', '사람', '인물', '왕'],
    사건: ['전투', '싸움', '대첩', '사건', '봉기', '운동', '전쟁', '개헌', '선거', '선언'],
    기관: ['관청', '기구', '기관', '단체', '군대', '부대', '학교'],
    제도: ['제도', '법', '조약', '협정', '정책'],
    유산: ['탑', '불상', '무덤', '비석', '그림', '토기', '무기', '도구', '집', '돈', '건물', '책', '신문'],
  }
  return Object.entries(G).find(([, xs]) => xs.includes(end))?.[0] ?? end
}
const cardTypes = new WeakMap<LessonIndex, Map<string, { card: Card; unit: string }[]>>()
function cardsOfType(ix: LessonIndex, type: string): { card: Card; unit: string }[] {
  let m = cardTypes.get(ix)
  if (!m) {
    m = new Map()
    for (const [unit, o] of Object.entries(OUTLINE)) for (const card of o.cards) m.set(cardType(ix, card), [...(m.get(cardType(ix, card)) ?? []), { card, unit }])
    cardTypes.set(ix, m)
  }
  return m.get(type) ?? []
}

/** 난이도별로 사실과 묻는 방식이 고르게 섞이도록 고름 (O·X는 절반까지). [먼저 만든 만큼, 더 만든 변형] */
function choose(ds: Draft[], level: number): [Draft[], Draft[]] {
  const famN = new Map<string, number>()
  const formN = new Map<string, number>()
  const out: Draft[] = []
  const left = ds.filter((d) => d.level === level && d.form !== 'both')
  const famKey = (d: Draft) => d.fam.replace(/[ox]$/, '') // (예전에 만든 문제 구성이 바뀌지 않게 그대로 둠)
  const fill = (cap: number, maxOx: number, maxFam: number) => {
    while (left.length && out.length < cap) {
      let best = -1
      let bestScore = Infinity
      left.forEach((d, i) => {
        const f = famN.get(famKey(d)) ?? 0
        const g = formN.get(d.form) ?? 0
        if (d.form === 'ox' && g >= maxOx) return
        if (f >= maxFam) return
        const score = f * 10 + g * 3 + (hash(`${d.fam}${d.form}${level}`) % 100) / 100
        if (score < bestScore) {
          bestScore = score
          best = i
        }
      })
      if (best < 0) break
      const [d] = left.splice(best, 1)
      out.push(d)
      famN.set(famKey(d), (famN.get(famKey(d)) ?? 0) + 1)
      formN.set(d.form, (formN.get(d.form) ?? 0) + 1)
    }
  }
  fill(CAP[level], CAP[1] / 2, level === 1 ? 3 : 2)
  // 공통점 문제와 더 만든 변형은 위에서 고른 것에 더해서 (먼저 만들어 둔 문제의 구성이 바뀌지 않게)
  const n = out.length
  const both = ds.filter((d) => d.level === level && d.form === 'both').slice(0, 2)
  fill(CAP_MORE[level] - both.length, CAP_MORE[1] / 2, level === 1 ? 4 : 3)
  return [out.slice(0, n), [...both, ...out.slice(n)]]
}

export const GEN_SOURCE = '사이트가 검수한 사실 자료로 만든 문제'

function toQuestion(d: Draft, l: Lesson, c: Pick<KhConcept, 'concept_key' | 'unit_key' | 'step' | 'era' | 'topic' | 'importance'>): KhQuestion {
  const items = [{ text: d.answer, note: d.form === 'ox' ? '' : cap1(d.why), owner: d.subject }, ...d.wrong]
  // 저장된 순서에서 정답이 늘 첫 번째가 되지 않게 (화면에서는 한 번 더 섞음). O·X는 늘 O, X 순서
  const order = d.form === 'ox' ? [...items].sort((a, b) => a.text.localeCompare(b.text)) : pickBy(items, items.length, `${l.key}${d.fam}${d.form}${d.level}`, (x) => x.text)
  return {
    question_key: `g_${l.key}_${d.level}${d.form}_${hash(`${d.fam}|${d.form}|${d.source ?? ''}|${d.answer}`).toString(36)}`,
    concept_key: c.concept_key,
    related_concepts: [],
    unit_key: c.unit_key,
    step: c.step,
    era: c.era,
    topic: c.topic,
    level: d.level,
    importance: c.importance,
    qtype: d.qtype,
    stem: d.stem,
    source_text: d.source ?? null,
    image_url: null,
    image_alt: null,
    image_credit: null,
    image_license: null,
    image_source_url: null,
    choices: order.map((x) => x.text),
    answer: d.answer,
    hint: d.hint,
    explanation: d.why,
    choice_notes: order.map((x) => (x.text === d.answer && d.form !== 'ox' ? '' : x.note)),
    source_ref: GEN_SOURCE,
    source: 'site',
    active: true,
    form: d.form,
    fam: d.fam,
    root: d.root ?? d.fam,
    subject: d.subject,
    owners: order.map((x) => x.owner ?? null),
    recall: d.recall,
    body: d.body,
    two: d.two,
  }
}

// ───────── 등록 자료만 있는 개념(내장 설명이 없는 개념) ─────────
/** 단원 키워드(뜻풀이)로 만들 수 있는 만큼만 */
function fromKeywords(c: KhConcept, u: KhUnit | null): KhQuestion[] {
  const all = (u?.keywords ?? []).filter((k) => k.term && k.desc && !k.desc.includes(k.term))
  const mine = all.filter((k) => k.concept_key === c.concept_key)
  const l: Lesson = { key: c.concept_key.slice(0, 50), unit: c.unit_key, title: c.title, category: c.category, importance: c.importance, story: [], words: [], must: [], tip: c.summary, cards: [], years: [], who: [], mix: [], both: [] }
  const out: Draft[] = []
  for (const k of mine) {
    const others = pickBy(all.filter((x) => x.term !== k.term), 5, `${c.concept_key}|${k.term}`, (x) => x.term)
    const fam = hash(`kw|${k.term}`).toString(36)
    const names = others.map((x) => ({ text: x.term, note: cap1(`${x.term}: ${x.desc}`), owner: x.term }))
    const descs = others.map((x) => ({ text: x.desc, note: `${x.term}에 대한 설명이에요.`, owner: x.term }))
    const base = { fam, why: `${k.term}: ${cap1(k.desc)}`, subject: k.term, qtype: 'keyword' as const }
    const h = `첫소리 힌트: ${initials(k.term)}`
    if (names.length >= 1) out.push({ ...base, form: 'term', level: 1, stem: `“${k.desc}”\n이것은 무엇일까요?`, answer: k.term, wrong: names.slice(0, 1), hint: h })
    out.push({ ...base, form: 'ox', level: 1, fam: `${fam}o`, root: fam, stem: `${k.term}: ${cap1(k.desc)}`, body: k.desc, answer: 'O', wrong: [{ text: 'X', note: '맞는 설명이에요.' }], hint: c.summary })
    if (names.length >= 2) out.push({ ...base, form: 'term', level: 2, stem: `“${k.desc}”\n알맞은 말을 고르세요.`, answer: k.term, wrong: names.slice(0, 2), hint: h, recall: '알맞은 말' })
    if (descs.length >= 2) out.push({ ...base, form: 'desc', level: 2, stem: `${k.term}에 대한 설명으로 알맞은 것은?`, answer: k.desc, wrong: descs.slice(0, 2), hint: c.summary, recall: `${k.term}의 뜻` })
    if (names.length >= 4) out.push({ ...base, form: 'term', level: 3, stem: `“${k.desc}”\n다음 중 이 설명에 해당하는 것은?`, answer: k.term, wrong: names.slice(0, 4), hint: h, recall: '알맞은 말' })
  }
  return out.map((d) => toQuestion(d, l, c))
}

// ───────── 바깥에서 쓰는 것 ─────────
export interface Gen {
  of: (c: KhConcept, lessons: Lesson[], unit: KhUnit | null) => KhQuestion[]
}
export function makeGen(ix: LessonIndex): Gen {
  const cache = new Map<string, KhQuestion[]>()
  return {
    of(c, lessons, unit) {
      const id = `${c.concept_key}|${lessons.map((l) => l.key).join(',')}`
      const hit = cache.get(id)
      if (hit) return hit
      const out: KhQuestion[] = []
      const seenKey = new Set<string>()
      const seenText = new Set<string>()
      const add = (d: Draft, l: Lesson) => {
        const q = toQuestion(d, l, c)
        const text = `${q.stem}|${q.source_text ?? ''}|${q.answer}`
        if (new Set(q.choices).size !== q.choices.length || seenKey.has(q.question_key) || seenText.has(text)) return
        seenKey.add(q.question_key)
        seenText.add(text)
        out.push(q)
      }
      const sets = lessons.map((l) => {
        const ds = draftsOf(ix, l)
        return { l, by: [1, 2, 3, 4].map((lv) => choose(ds, lv)) }
      })
      for (const { l, by } of sets) for (const [first] of by) for (const d of first) add(d, l)
      for (const { l, by } of sets) for (const [, more] of by) for (const d of more) add(d, l)
      if (!lessons.length) out.push(...fromKeywords(c, unit))
      cache.set(id, out)
      return out
    },
  }
}

// ───────── 헷갈린 둘을 나란히 ─────────
/** 같은 주제의 사실끼리 맞대려고 쓰는 구분 (혼인 풍습은 혼인 풍습끼리, 수도는 수도끼리) */
const TOPICS = [
  /혼인|결혼|신부|신랑|서옥|민며느리|족외혼/,
  /제천|영고|동맹이라는|무천|계절제/,
  /무덤|고분|돌방|덧널|순장|장례|뼈를|상복/,
  /도둑|죄를|벌로|갚게|형벌|처벌|조법|율령/,
  /연호|칭호|나라 이름|국호/,
  /도읍|수도|천도|옮겼|옮겨/,
  /회의|왕을 뽑|군장|재상|사출도|읍군|삼로|천군/,
  /움집|막집|동굴|정착|옮겨 다녔|이동하며/,
  /토기|동검|도끼|돌칼|농기구|거울|찌르개|청자|자기/,
  /세금|군포|공납|토지|녹읍|관료전|과전|화폐|동전|시장|장시|무역|상인|특산물|바쳤|소금/,
  /불교|절을|탑|불상|승려|사찰|결사|종파/,
  /책을|편찬|지었다|펴냈|저술|역사서|신문|잡지|그림|글씨|지도를/,
  /학교|교육|태학|국학|국자감|서원|향교|유학|과거/,
  /의거|폭탄|저격|만세|시위|조직했|독립 선언|강령/,
  /조약|수교|사절|외교|동맹을 맺/,
  /정복|차지|공격|싸워|싸움|물리쳤|침입|멸망|전사|점령|쌓았|진압|봉기|난을/,
  /설치|두었|폐지|시행|실시|제도|기구|관청|부대|군대|개혁/,
]
const topicOf = (t: string) => TOPICS.findIndex((r) => r.test(t))
/** 이름으로 찾은 사실들 (없으면 핵심 용어의 뜻) */
export function factsOf(ix: LessonIndex, name: string): string[] {
  const xs = ix.byName.get(name)?.flatMap((s) => s.facts.map((f) => f.text)) ?? []
  if (xs.length) return xs
  const card = Object.values(OUTLINE).flatMap((o) => o.cards).find((c) => c[0] === name)
  return card ? [card[1]] : []
}
/** xs 가운데 t와 같은 주제의 사실 (없으면 null) */
export function sameTopic(xs: string[], t: string): string | null {
  const k = topicOf(t)
  const same = k < 0 ? [] : xs.filter((x) => topicOf(x) === k)
  return same.sort((a, b) => similar(b, t) - similar(a, t))[0] ?? null
}
export interface Mix {
  a: string
  b: string
  fa?: string | null // a에 대해 물은 사실
  fb?: string | null // 대신 고른 b의 사실
}
/**
 * 헷갈린 둘의 차이. text = 미리 적어 둔 한 줄 비교 (이름이나 바꿔 고른 사실에 나오는 말로 찾음),
 * rows = 같은 주제끼리 맞댄 사실 [a, b] — 첫 줄이 실제로 바꿔 고른 내용
 */
export function contrastOf(ix: LessonIndex, x: Mix, max = 1): { text: string | null; rows: [string, string][] } | null {
  if (!x.a || !x.b || x.a === x.b) return null
  const A = factsOf(ix, x.a)
  const B = factsOf(ix, x.b)
  // 바꿔 고른 사실과 같은 주제의 사실이 있으면 그것과 맞댐 (서옥제를 물었든 부경을 물었든, 민며느리제를 골랐으면 서옥제와 비교)
  const pair = x.fb ? sameTopic(A, x.fb) : null
  const fa = (x.fb && pair && (!x.fa || topicOf(x.fa) !== topicOf(x.fb)) ? pair : x.fa) || A[0]
  const fb = x.fb || (fa ? sameTopic(B, fa) : null) || B.find((t) => t !== fa)
  if (!fa || !fb) return null
  const rows: [string, string][] = [[fa, fb]]
  const restA = A.filter((t) => t !== fa)
  const restB = B.filter((t) => t !== fb)
  for (const t of [...restA]) {
    if (rows.length >= max) break
    const u = sameTopic(restB, t)
    if (!u) continue
    rows.push([t, u])
    restA.splice(restA.indexOf(t), 1)
    restB.splice(restB.indexOf(u), 1)
  }
  while (rows.length < max && restA.length && restB.length) rows.push([restA.shift()!, restB.shift()!])
  // 적어 둔 비교: 사실에 나오는 말(서옥·민며느리제)이 이름만 맞는 것보다 정확함. 앞 줄부터 찾음
  const near = (term: string, name: string, fact: string) => {
    const stem = term.length >= 3 && /[제법]$/.test(term) ? term.slice(0, -1) : term
    return stem.length >= 2 && fact.includes(stem) ? 3 : term === name || (term.length >= 2 && name.includes(term)) || (name.length >= 2 && term.includes(name)) ? 2 : 0
  }
  let text: string | null = null
  let best = 0
  rows.forEach(([p, q], k) => {
    for (const l of ix.lessons)
      for (const m of l.mix)
        for (const t of m.of)
          for (const u of m.of) {
            const v = t === u ? 0 : near(t, x.a, p)
            const w = v ? near(u, x.b, q) : 0
            if (w && v + w - k * 0.5 > best) {
              best = v + w - k * 0.5
              text = m.diff
            }
          }
  })
  return { text, rows }
}

/** 이름이나 사실 문장이 가리키는 대상 (확실할 때만) — 등록된 문제에서 헷갈린 상대를 찾을 때 */
export function ownerOf(ix: LessonIndex, text: string): string | null {
  const t = text.trim()
  if (ix.byName.has(t)) return t
  let best: { n: string; s: number } | null = null
  for (const s of ix.subjects.values())
    for (const f of s.facts) {
      const v = similar(f.text, t)
      if (v >= 0.62 && (!best || v > best.s)) best = { n: s.name, s: v }
    }
  return best?.n ?? null
}
/** name에 대한 검수된 사실 가운데 text와 같은 내용 (없으면 null). 등록된 문제의 글을 그대로 '사실'로 쓰지 않으려고 */
export const factLike = (ix: LessonIndex, name: string, text: string): string | null => factsOf(ix, name).find((f) => similar(f, text) >= 0.62) ?? null
/** 나란히 비교할 만한 둘인지: 나라와 관청처럼 종류가 다르면 비교하지 않음 */
export function comparable(ix: LessonIndex, a: string, b: string): boolean {
  const kinds = (n: string) => new Set((ix.byName.get(n) ?? []).map((s) => (['나라', '시대', '정부'].includes(s.kind) ? '시대' : kindGroup(s.kind))))
  const x = kinds(a)
  const y = kinds(b)
  return !x.size || !y.size || [...x].some((k) => y.has(k))
}
const nameLists = new WeakMap<LessonIndex, [find: string, name: string][]>()
/** 글에 나오는 대상 이름들 (나온 순서대로, 겹치면 긴 이름만) */
export function namesIn(ix: LessonIndex, text: string): string[] {
  let list = nameLists.get(ix)
  if (!list) {
    list = [...ix.byName.keys()].filter((n) => n.length >= 2).flatMap((n) => (n.endsWith('기 시대') ? [[n, n] as [string, string], [n.replace(' 시대', ''), n] as [string, string]] : [[n, n] as [string, string]])).sort((a, b) => b[0].length - a[0].length)
    nameLists.set(ix, list)
  }
  let rest = text
  const hit: { at: number; n: string }[] = []
  for (const [find, n] of list) {
    const at = rest.indexOf(find)
    if (at < 0) continue
    hit.push({ at, n })
    rest = rest.split(find).join('\u0000'.repeat(find.length))
  }
  return [...new Set(hit.sort((a, b) => a.at - b.at).map((h) => h.n))]
}
export const eraOf = (step: number) => STEP_MAP.get(step)?.short ?? ''
export type { Lesson, LessonSubject }
