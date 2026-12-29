// content/lessons/*.txt (사람이 고치는 원본) → src/history/content/lessons.ts (사이트가 쓰는 자료) + stock.ts (개념별로 만들 수 있는 문제 수)
//   node scripts/build-lessons.mjs      ← 원본이나 문제 생성기(gen.ts)를 고치면 다시 실행
// 형식
//   @@ 단원키
//   # 개념키 | 제목 | 분류 | 중요도
//   원인: … / 사건: … / 결과: …      처음 배우는 사람을 위한 이야기 (**굵게**)
//   ? 어려운 말=쉬운 뜻 ; …
//   ! {가릴 말}이 하나 들어간 암기 줄 (최대 3)
//   * 기억하기 쉬운 한 줄
//   = 내장 요약(outline)의 카드 이름들      ^ 내장 연표의 연도들
//   [종류] 이름: 문장 | 문장 #태그 | #태그    그 대상에만 맞는 사실 (같은 태그끼리는 서로 오답으로 쓰지 않음)
//   ~ 짧은 말 | 짧은 말                       바로 위 사실들을 외우기 쉽게 줄인 말 (같은 순서). 화면에서는 '부여 → 12월 → 영고'처럼 이름을 앞에 붙임
//   > 이름| 이름 없이 추론하게 하는 단서
//   x A / B : 헷갈리는 둘의 차이
//   & A / B : 둘 다에 맞는 공통점
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, 'content/lessons')
const CATS = ['정치', '경제', '사회', '문화', '유물·유적', '인물', '대외 관계']
const errors = []
const lessons = []
let unit = ''
let cur = null
for (const f of readdirSync(dir).filter((x) => x.endsWith('.txt')).sort()) {
  readFileSync(join(dir, f), 'utf8')
    .split('\n')
    .forEach((raw, i) => {
      const l = raw.trim()
      const err = (m) => errors.push(`${f}:${i + 1} ${m} — ${l.slice(0, 60)}`)
      if (!l) return
      let m
      if (l.startsWith('@@ ')) unit = l.slice(3).trim()
      else if (l.startsWith('# ')) {
        const [key, title, category, imp] = l.slice(2).split('|').map((x) => x.trim())
        cur = { key, unit, title, category, importance: Number(imp), story: [], words: [], must: [], tip: '', cards: [], years: [], who: [], mix: [], both: [] }
        if (!/^[a-z0-9_]{3,60}$/.test(key)) err('개념 키 형식')
        if (!CATS.includes(category)) err('분류')
        if (![1, 2, 3].includes(cur.importance)) err('중요도')
        if (lessons.some((x) => x.key === key)) err('개념 키 중복')
        lessons.push(cur)
      } else if ((m = /^(원인|사건|결과): (.+)$/.exec(l))) {
        const n = { 원인: 0, 사건: 1, 결과: 2 }[m[1]]
        if (cur.story.length !== n) err('이야기 순서')
        cur.story.push(m[2])
      } else if (l.startsWith('? ')) {
        for (const w of l.slice(2).split(' ; ')) {
          const [a, ...b] = w.split('=')
          if (!b.length) err('낱말 풀이')
          cur.words.push([a.trim(), b.join('=').trim()])
        }
      } else if (l.startsWith('! ')) {
        const t = l.slice(2)
        if ((t.match(/\{/g) ?? []).length !== 1) err('암기 줄에는 {가릴 말}이 하나')
        cur.must.push(t)
      } else if (l.startsWith('* ')) cur.tip = l.slice(2)
      else if (l.startsWith('= ')) cur.cards.push(...l.slice(2).split(',').map((x) => x.trim()))
      else if (l.startsWith('^ ')) cur.years.push(...l.slice(2).split(',').map((x) => Number(x)))
      else if ((m = /^\[(.+?)\] (.+?): (.+)$/.exec(l))) {
        const also = [] // 문장 없이 표시만 적은 것: 다른 대상의 같은 표시 문장도 맞는 말이라 오답으로 쓰지 않음
        const says = []
        for (const x of m[3].split(' | ')) {
          const tags = [...x.matchAll(/#(\S+)/g)].map((t) => t[1])
          const text = x.replace(/\s*#\S+/g, '').trim()
          if (text) says.push([text, ...tags])
          else also.push(...tags)
        }
        for (const s of says) {
          if (s[0].includes(m[2])) err(`문장에 이름(${m[2]})이 들어 있음`)
          if (s[0].length > 62) err(`문장이 김 (${s[0].length})`)
        }
        cur.who.push({ k: m[1], n: m[2], s: says, c: [], ...(also.length ? { x: also } : {}) })
      } else if (l.startsWith('~ ')) {
        const w = cur.who.at(-1)
        const h = l.slice(2).split(' | ').map((x) => x.trim())
        if (!w || w.h) err('줄인 말은 사실 바로 아래에 한 줄')
        else if (h.length !== w.s.length) err(`줄인 말 ${h.length}개, 사실 ${w.s.length}개`)
        else {
          for (const x of h) if (!x || x.length > 32 || x.includes(w.n)) err(`줄인 말을 고치세요: ${x}`)
          w.h = h
        }
      } else if (l.startsWith('& ')) {
        const m2 = /^& (.+?) \/ (.+?) : (.+)$/.exec(l)
        if (!m2) err('공통점 형식')
        else cur.both.push({ of: [m2[1], m2[2]], t: m2[3] })
      } else if (l.startsWith('> ')) {
        const [name, ...rest] = l.slice(2).split('| ')
        const w = cur.who.find((x) => x.n === name)
        if (!w) err('단서의 주인을 찾지 못함')
        else {
          const text = rest.join('| ')
          if (text.includes(name)) err('단서에 이름이 들어 있음')
          w.c.push(text)
        }
      } else if (l.startsWith('x ')) {
        const at = l.lastIndexOf(' : ')
        if (at < 0) err('비교 형식')
        cur.mix.push({ of: l.slice(2, at).split(' / ').map((x) => x.trim()), diff: l.slice(at + 3).trim() })
      } else err('알 수 없는 줄')
    })
}
for (const x of lessons) {
  const e = (m) => errors.push(`${x.key}: ${m}`)
  if (x.story.length !== 3) e('이야기 3부분')
  if (!x.must.length || x.must.length > 3) e('암기 줄 1~3개')
  if (!x.words.length) e('낱말 풀이 없음')
  if (!x.tip) e('기억 한 줄 없음')
  if (!x.who.length) e('대상 없음')
  for (const w of x.who) if (!w.h) e(`${w.n}: 줄인 말(~)이 없음`)
}
const names = new Set(lessons.flatMap((x) => x.who.map((w) => w.n)))
for (const x of lessons) for (const b of x.both) for (const n of b.of) if (!names.has(n)) errors.push(`${x.key}: 공통점의 이름을 찾지 못함 — ${n}`)
if (errors.length) {
  console.error(errors.join('\n'))
  process.exit(1)
}
const units = new Set(lessons.map((x) => x.unit))
const out = `// 자동 생성 파일 — 원본은 content/lessons/*.txt, 만들기는 node scripts/build-lessons.mjs
// 51개 단원의 개념별 쉬운 설명과 사실 자료. 문제 생성기(../gen.ts)가 이 사실로 변형 문제를 만들어요.
export interface LessonSubject {
  k: string // 종류 (왕 · 나라 · 사건 …)
  n: string // 이름
  s: string[][] // [그 대상에만 맞는 문장, …겹침 표시]
  h: string[] // s와 같은 순서로, 외우기 쉽게 줄인 말 (이름 뒤에 화살표로 붙여 보여 줌)
  c: string[] // 이름 없이 추론하게 하는 단서
  x?: string[] // 이 대상에도 맞는 사실의 표시 (그 문장을 오답으로 쓰지 않음)
}
export interface Lesson {
  key: string
  unit: string
  title: string
  category: '정치' | '경제' | '사회' | '문화' | '유물·유적' | '인물' | '대외 관계'
  importance: number
  story: string[] // 원인 · 사건 · 결과
  words: string[][] // [어려운 말, 쉬운 뜻]
  must: string[] // {가릴 말}이 하나 들어 있는 암기 줄
  tip: string
  cards: string[] // 내장 요약의 카드 이름
  years: number[] // 내장 연표의 연도
  who: LessonSubject[]
  mix: { of: string[]; diff: string }[] // 헷갈리는 짝과 차이
  both: { of: string[]; t: string }[] // 두 대상에 모두 맞는 공통점
}
export const LESSONS: Lesson[] = JSON.parse(${JSON.stringify(JSON.stringify(lessons)).replace(/\u2028|\u2029/g, '')})
`
writeFileSync(join(root, 'src/history/content/lessons.ts'), out)
console.log(`단원 ${units.size} · 개념 ${lessons.length} · 대상 ${lessons.reduce((a, x) => a + x.who.length, 0)} · 사실 ${lessons.reduce((a, x) => a + x.who.reduce((b, w) => b + w.s.length, 0), 0)} · 단서 ${lessons.reduce((a, x) => a + x.who.reduce((b, w) => b + w.c.length, 0), 0)} · 비교 ${lessons.reduce((a, x) => a + x.mix.length, 0)} · 공통점 ${lessons.reduce((a, x) => a + x.both.length, 0)} · ${(out.length / 1024).toFixed(0)}KB`)

// 문제 생성기로 실제로 만들어 보고 개념별·난이도별 문제 수를 적어 둠 (DB의 kh_site_stock 에 올려 ChatGPT가 모자란 문제를 계산하는 데 씀)
const { createServer } = await import('vite')
const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
try {
  const { indexLessons, makeGen } = await vite.ssrLoadModule('/src/history/gen.ts')
  const { LESSONS } = await vite.ssrLoadModule('/src/history/content/lessons.ts')
  const gen = makeGen(indexLessons(LESSONS))
  const rows = LESSONS.map((l) => {
    const qs = gen.of({ concept_key: l.key, unit_key: l.unit, step: 1, era: '', topic: '', importance: 2 }, [l], null)
    return [l.key, [1, 2, 3, 4].map((lv) => qs.filter((q) => q.level === lv).length)]
  })
  writeFileSync(
    join(root, 'src/history/content/stock.ts'),
    `// 자동 생성 파일 — node scripts/build-lessons.mjs
// 사이트가 규칙으로 만드는 문제 수 [Level 1, 2, 3, 4]
export const SITE_STOCK: Record<string, number[]> = JSON.parse('${JSON.stringify(Object.fromEntries(rows))}')
`,
  )
  const sum = rows.reduce((a, [, n]) => a.map((x, i) => x + n[i]), [0, 0, 0, 0])
  console.log(`만들 수 있는 문제 ${sum.reduce((a, b) => a + b, 0)}개 (난이도 ${sum.join(' / ')})`)
} finally {
  await vite.close()
}
