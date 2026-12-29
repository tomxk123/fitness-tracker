// 개념 하나씩 배우는 화면 부품: 이야기(원인 → 사건 → 결과) · 낱말 풀이 · 가리고 떠올리기 · 암기카드 · 둘 비교
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from '../components/ui'
import { idleAfterTimeout, useAwake, useClock, useOnScreen } from './auto'
import { readMs } from './core'
import type { Catalog } from './engine'
import { contrastOf, mustParts, mustText, type Lesson, type Mix } from './gen'
import { OUTLINE } from './content/outline'
import { Focus, SaveLine } from './ui'
import type { CardRef, KhConcept } from './types'

// ───────── 이야기 ─────────
/** 이 글에서 아직 풀이하지 않은 어려운 말 가운데 가장 먼저 나오는 것 */
function firstWord(text: string, words: string[][], shown: Set<string>): { at: number; w: string[] } | null {
  let hit: { at: number; w: string[] } | null = null
  for (const w of words) {
    if (shown.has(w[0])) continue
    const at = text.indexOf(w[0])
    if (at >= 0 && (!hit || at < hit.at || (at === hit.at && w[0].length > hit.w[0].length))) hit = { at, w }
  }
  return hit
}
/** **굵게** 표시와, 처음 나오는 어려운 말 바로 뒤의 쉬운 뜻 */
function Told({ text, words, shown }: { text: string; words: string[][]; shown: Set<string> }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((seg, i) => {
        if (seg.startsWith('**') && seg.endsWith('**')) {
          // 굵은 말은 끊지 않고, 뜻은 그 뒤에
          const body = seg.slice(2, -2)
          const hits: string[][] = []
          for (let h = firstWord(body, words, shown); h; h = firstWord(body, words, shown)) {
            shown.add(h.w[0])
            hits.push(h.w)
          }
          return (
            <Fragment key={i}>
              <strong className="font-bold" style={{ boxShadow: 'inset 0 -0.42em 0 var(--st-greenbg)' }}>
                {body}
              </strong>
              {hits.map((w) => (
                <Gloss key={w[0]} text={w[0] === body ? w[1] : `${w[0]}: ${w[1]}`} />
              ))}
            </Fragment>
          )
        }
        const nodes: ReactNode[] = []
        let rest = seg
        for (let h = firstWord(rest, words, shown); h; h = firstWord(rest, words, shown)) {
          shown.add(h.w[0])
          const end = h.at + h.w[0].length
          nodes.push(<Fragment key={nodes.length}>{rest.slice(0, end)}</Fragment>, <Gloss key={`g${nodes.length}`} text={h.w[1]} />)
          rest = rest.slice(end)
        }
        return (
          <Fragment key={i}>
            {nodes}
            {rest}
          </Fragment>
        )
      })}
    </>
  )
}
const Gloss = ({ text }: { text: string }) => (
  <span className="text-[14px]" style={{ color: 'var(--st-blue)' }}>
    ({text})
  </span>
)

const STEPS = ['왜 그랬을까', '무슨 일이 있었나', '그래서 어떻게 됐나']
export function Story({ lesson, compact }: { lesson: Lesson; compact?: boolean }) {
  const shown = new Set<string>() // 위에서부터 그리면서 이미 풀이한 말
  const all = lesson.story.join(' ').replace(/\*\*/g, '')
  const left = lesson.words.filter((w) => !all.includes(w[0])) // 이야기에 나오지 않은 말은 아래에 따로
  return (
    <div>
      <ol>
        {lesson.story.map((t, i) => (
          <li key={i} className="grid grid-cols-[18px_1fr] gap-x-3">
            <span className="flex flex-col items-center" aria-hidden>
              <span className="mt-[6px] h-3 w-3 shrink-0 rounded-full" style={i === 1 ? { background: 'var(--st-green)' } : { border: '3px solid var(--st-green)' }} />
              {i < 2 && <span className="mt-1 w-[2px] flex-1" style={{ background: 'var(--st-line)' }} />}
            </span>
            <div className={cx(i < 2 && (compact ? 'pb-3' : 'pb-5'))}>
              <h3 className="text-[15px] font-bold" style={{ color: 'var(--st-greenink)' }}>
                {STEPS[i]}
              </h3>
              <p className={cx('mt-1', compact ? 'text-[16px] leading-[1.75]' : 'st-body')}>{Told({ text: t, words: lesson.words, shown })}</p>
            </div>
          </li>
        ))}
      </ol>
      {left.length > 0 && (
        <p className="st-sub mt-3 text-[15px] leading-relaxed">
          {left.map((w, i) => (
            <span key={w[0]}>
              {i > 0 && ', '}
              <b style={{ color: 'var(--st-ink)' }}>{w[0]}</b> {w[1]}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

/** 꼭 외울 것: 핵심어를 가려 두고, 떠올린 다음 눌러서 확인 */
export function MustLines({ lines, open: startOpen }: { lines: string[]; open?: boolean }) {
  const [open, setOpen] = useState<Set<number>>(new Set(startOpen ? lines.map((_, i) => i) : []))
  return (
    <ol className="space-y-2">
      {lines.map((m, i) => {
        const p = mustParts(m)
        const on = open.has(i)
        return (
          <li key={i}>
            <button aria-expanded={on} onClick={() => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set([...s, i])))} className="w-full rounded-xl px-4 py-3 text-left text-[17px] leading-[1.7]" style={{ background: 'var(--st-soft)' }}>
              {p.before}
              {on ? (
                <b className="-mx-0.5 rounded px-0.5" style={{ background: 'var(--st-greenbg)', color: 'var(--st-greenink)' }}>
                  {p.answer}
                </b>
              ) : (
                <span className="whitespace-nowrap rounded-md border-b-2 px-3 text-[14px] font-semibold" style={{ borderColor: 'var(--st-green)', color: 'var(--st-sub)', background: 'var(--st-card)' }}>
                  눌러서 확인
                </span>
              )}
              {p.after}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function Tip({ text }: { text: string }) {
  return (
    <p className="rounded-xl border-l-4 px-4 py-3 text-[16px] font-semibold leading-relaxed" style={{ borderColor: 'var(--st-ambermark)', background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
      {text}
    </p>
  )
}

/** 개념 설명 한 쪽 */
export function LessonPage({ lesson, unitTitle, flow, again }: { lesson: Lesson; unitTitle?: string; flow?: string; again?: boolean }) {
  return (
    <article>
      {flow && (
        <div className="mb-5 rounded-xl px-4 py-3" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
          <p className="text-[15px] font-bold">{again ? '지난 단원' : '새 단원'}, {unitTitle}</p>
          <p className="mt-0.5 text-[15px] leading-relaxed">{flow}</p>
        </div>
      )}
      <h1 className="mb-4 text-[24px] font-bold leading-snug">{lesson.title}</h1>
      <Story lesson={lesson} />
      <h2 className="st-h mb-2 mt-7">꼭 외울 것</h2>
      <p className="st-sub mb-2 text-[15px]">{again ? '가린 말을 떠올린 다음 눌러 보세요' : '방금 읽은 내용이에요. 가린 말을 먼저 떠올린 다음 눌러 보세요'}</p>
      <MustLines lines={lesson.must} />
      <h2 className="st-h mb-2 mt-7">기억할 한 줄</h2>
      <Tip text={lesson.tip} />
    </article>
  )
}
/** 내장 설명이 없는 개념(새로 등록된 개념): 등록된 요약과 키워드로 */
export function PlainConcept({ c, cat }: { c: KhConcept; cat: Catalog }) {
  const kws = (cat.unitMap.get(c.unit_key)?.keywords ?? []).filter((k) => k.concept_key === c.concept_key)
  return (
    <article>
      <h1 className="mb-3 text-[24px] font-bold leading-snug">{c.title}</h1>
      <p className="st-body">{c.summary}</p>
      {kws.length > 0 ? (
        <dl className="mt-5">
          {kws.map((k) => (
            <div key={k.term} className="border-t py-3 first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
              <dt className="text-[17px] font-bold">{k.term}</dt>
              <dd className="mt-0.5 text-[16px] leading-relaxed">{k.desc}</dd>
            </div>
          ))}
        </dl>
      ) : c.keywords.length > 0 ? (
        <p className="st-sub mt-4 text-[16px]">꼭 기억할 말: {c.keywords.join(', ')}</p>
      ) : null}
    </article>
  )
}
export const flowLine = (unitKey: string) => OUTLINE[unitKey]?.line ?? ''

// ───────── 헷갈린 둘을 나란히 ─────────
/** 같은 주제끼리 맞댄 두 칸짜리 비교. 첫 줄 = 실제로 바꿔 고른 내용 */
export function SideBySide({ cat, mix, rows = 1 }: { cat: Catalog; mix: Mix; rows?: number }) {
  const d = useMemo(() => (cat.ix ? contrastOf(cat.ix, mix, rows) : null), [cat, mix, rows])
  if (!d) return null
  return (
    <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--st-line)' }}>
      <div className="grid grid-cols-2 text-[16px] font-bold leading-snug">
        <span className="px-3 py-2" style={{ background: 'var(--st-greenbg)', color: 'var(--st-greenink)' }}>
          {mix.a}
        </span>
        <span className="px-3 py-2" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
          {mix.b}
        </span>
      </div>
      {d.rows.map(([x, y]) => (
        <div key={x + y} className="grid grid-cols-2 border-t text-[15px] leading-[1.6]" style={{ borderColor: 'var(--st-line)' }}>
          <span className="px-3 py-2.5">{x}</span>
          <span className="border-l px-3 py-2.5" style={{ borderColor: 'var(--st-line)' }}>
            {y}
          </span>
        </div>
      ))}
    </div>
  )
}
/** 미리 적어 둔 한 줄 비교 (없으면 null) */
export const diffText = (cat: Catalog, mix: Mix, rows = 1) => (cat.ix ? (contrastOf(cat.ix, mix, rows)?.text ?? null) : null)

export function CompareStep({ cat, mix, header, nextLabel, onDone }: { cat: Catalog; mix: Mix; header: ReactNode; nextLabel: string; onDone: () => void }) {
  const text = diffText(cat, mix, 4)
  return (
    <Focus
      top={header}
      bottom={
        <button className="st-btn-main w-full" onClick={onDone}>
          {nextLabel}
        </button>
      }
    >
      <SaveLine />
      <h1 className="text-[24px] font-bold leading-snug">
        {mix.a}, {mix.b}
      </h1>
      <p className="st-sub mb-4 mt-1 text-[16px]">지난번에 서로 바꿔 고른 적이 있어요. 나란히 놓고 차이를 보세요.</p>
      {text && (
        <p className="mb-4 rounded-xl border-l-4 px-4 py-3 text-[17px] font-semibold leading-[1.7]" style={{ borderColor: 'var(--st-ambermark)', background: 'var(--st-amberbg)', color: 'var(--st-amber)' }}>
          {text}
        </p>
      )}
      <SideBySide cat={cat} mix={mix} rows={4} />
      <p className="st-sub mt-5 text-[15px]">바로 다음에 둘을 구별하는 문제가 나와요.</p>
    </Focus>
  )
}

// ───────── 암기카드 ─────────
interface Face {
  id: string
  kind: 'must' | 'term'
  front: ReactNode
  back: ReactNode
  tip: string | null
  title: string
  ms: [front: number, back: number] // 앞면과 뒷면을 읽는 데 걸리는 시간
}
export const cardId = (c: CardRef) => c.join('|')
export function faceOf(cat: Catalog, ref: CardRef): Face | null {
  const [key, kind, id] = ref
  const c = cat.conceptMap.get(key)
  if (!c) return null
  if (kind === 'must') {
    const [i, j] = id.split('.').map(Number)
    const l = cat.lessonsOf.get(key)?.[i]
    const m = l?.must[j]
    if (!l || !m) return null
    const p = mustParts(m)
    return {
      id: cardId(ref),
      kind,
      title: l.title,
      front: (
        <>
          {p.before}
          <span className="inline-block min-w-[4.5em] border-b-[3px] align-baseline" style={{ borderColor: 'var(--st-green)' }}>
            &nbsp;
          </span>
          {p.after}
        </>
      ),
      back: (
        <>
          {p.before}
          <b className="-mx-0.5 rounded px-0.5" style={{ background: 'var(--st-greenbg)', color: 'var(--st-greenink)' }}>
            {p.answer}
          </b>
          {p.after}
        </>
      ),
      tip: l.tip,
      ms: [readMs(p.before + p.after), readMs(p.answer + l.tip)],
    }
  }
  const k = cat.unitMap.get(c.unit_key)?.keywords.find((x) => x.term === id)
  return k ? { id: cardId(ref), kind, title: c.title, front: k.term, back: `${k.term}: ${k.desc}`, tip: null, ms: [readMs(k.term), readMs(k.desc)] } : null
}

/** 카드 넘기기: 떠올리기 → 확인 → 스스로 표시. 못 떠올린 카드는 끝에 한 번 더. auto = 기다리면 저절로 뒤집히고 넘어감 */
export function CardsStep({ cat, cards, results, header, nextLabel, onResult, onDone, auto }: { cat: Catalog; cards: CardRef[]; results: Record<string, boolean>; header: (count: string) => ReactNode; nextLabel: string; onResult: (id: string, ok: boolean) => void; onDone: () => void; auto?: boolean }) {
  const faces = useMemo(() => cards.map((c) => faceOf(cat, c)).filter((f): f is Face => !!f), [cat, cards])
  const [again, setAgain] = useState<string[]>([]) // 못 떠올려서 끝에 다시 볼 카드
  const [step, setStep] = useState(() => {
    const i = faces.findIndex((f) => !(f.id in results))
    return i < 0 ? faces.length : i
  })
  const list = useMemo(() => [...faces, ...again.map((id) => faces.find((f) => f.id === id)!).filter(Boolean)], [faces, again])
  const f = list[step]
  useAwake(!!auto && !!f)
  if (!f) {
    const ok = faces.filter((x) => results[x.id]).length
    const missed = faces.filter((x) => results[x.id] === false)
    return (
      <Focus top={header('')} bottom={<button className="st-btn-main w-full" onClick={onDone}>{nextLabel}</button>}>
        <SaveLine />
        <h1 className="text-[24px] font-bold leading-snug">{faces.length ? `${faces.length}장 중 ${ok}장을 떠올렸어요` : '볼 카드가 없어요'}</h1>
        {missed.length > 0 && (
          <>
            <p className="st-sub mt-2 text-[16px]">아래 내용은 눈으로 한 번 더 보고 넘어가세요. 내일 복습에서 다시 만나요.</p>
            <ul className="mt-4 space-y-2">
              {missed.map((x) => (
                <li key={x.id} className="rounded-xl px-4 py-3 text-[17px] leading-[1.7]" style={{ background: 'var(--st-soft)' }}>
                  {x.back}
                </li>
              ))}
            </ul>
          </>
        )}
      </Focus>
    )
  }
  const repeat = step >= faces.length
  const mark = (ok: boolean) => {
    if (!repeat) {
      onResult(f.id, ok)
      if (!ok) setAgain((a) => (a.includes(f.id) ? a : [...a, f.id]))
    }
    setStep(step + 1)
  }
  return <OneCard key={step} f={f} header={header(`${step + 1} / ${list.length}`)} repeat={repeat} auto={!!auto} onMark={mark} />
}

function OneCard({ f, header, repeat, auto, onMark }: { f: Face; header: ReactNode; repeat: boolean; auto: boolean; onMark: (ok: boolean) => void }) {
  const [shown, setShown] = useState(false)
  const [claim, setClaim] = useState(false) // 뒤집기 전에 ‘떠올렸어요’를 눌렀는지
  const [stay, setStay] = useState(false)
  const seen = useOnScreen(() => setStay(true))
  const done = useRef(false)
  const bar = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    window.scrollTo({ top: 0 }) // 요즘 브라우저는 Promise를 돌려주므로 그대로 반환하면 안 됨
  }, [])
  const mark = (ok: boolean) => {
    if (done.current) return // 저절로 넘어가는 것과 누르는 것이 겹쳐도 한 번만
    done.current = true
    onMark(ok)
  }
  const flip = (ok: boolean) => {
    if (shown) return
    setClaim(ok)
    setShown(true)
  }
  useClock({
    id: auto ? (shown ? 'back' : 'front') : null,
    ms: !shown ? Math.max(5000, f.ms[0] + 3000) : claim ? 2500 : Math.max(4000, f.ms[1] + 2000),
    run: seen && !stay,
    onTick: (spent, total) => {
      if (bar.current) bar.current.style.transform = `scaleX(${total ? Math.max(0, 1 - spent / total) : 0})`
    },
    onLate: () => setStay(true),
    onEnd: () => {
      if (shown) return mark(claim)
      if (idleAfterTimeout()) setStay(true)
      flip(false)
    },
  })
  const running = auto && !stay
  return (
    <Focus
      top={
        <>
          {header}
          {auto && (
            <div className={cx('mt-2.5 h-[7px] overflow-hidden rounded-full', stay && 'invisible')} style={{ background: 'var(--st-soft)' }} aria-hidden>
              <span ref={bar} className="block h-full w-full origin-left rounded-full" style={{ background: shown ? 'var(--st-learned2)' : 'var(--st-time)', transition: 'transform .2s linear' }} />
            </div>
          )}
        </>
      }
      bottom={
        <div>
          {auto && <p className="st-sub mb-2 text-center text-[14px]">{!running ? '멈췄어요. 직접 눌러 주세요' : shown ? '더 보고 싶으면 카드를 누르세요' : '기다리면 저절로 뒤집혀요'}</p>}
          {shown ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="st-btn min-h-[52px]" onClick={() => mark(false)}>
                {claim ? '틀렸어요' : '못 떠올렸어요'}
              </button>
              <button className="st-btn-main" onClick={() => mark(true)}>
                {claim ? '맞아요, 다음' : '떠올렸어요'}
              </button>
            </div>
          ) : auto ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="st-btn min-h-[52px]" onClick={() => flip(false)}>
                모르겠어요
              </button>
              <button className="st-btn-main" onClick={() => flip(true)}>
                떠올렸어요
              </button>
            </div>
          ) : (
            <button className="st-btn-main w-full" onClick={() => flip(false)}>
              답 확인하기
            </button>
          )}
        </div>
      }
    >
      <SaveLine />
      <button className="grid min-h-[42dvh] w-full place-items-center rounded-2xl border-2 px-6 py-8 text-center" style={{ borderColor: shown ? 'var(--st-green)' : 'var(--st-line)', background: 'var(--st-card)' }} onClick={() => (shown ? setStay(true) : flip(false))} aria-live="polite">
        <span>
          <span className="st-sub block text-[15px]">{repeat ? '한 번 더' : f.title}</span>
          <span className="mt-3 block text-[22px] font-semibold leading-[1.7]" style={{ wordBreak: 'keep-all' }}>
            {shown ? f.back : f.front}
          </span>
          {shown && f.tip && <span className="mt-4 block text-[16px] leading-relaxed" style={{ color: 'var(--st-amber)' }}>{f.tip}</span>}
          {!shown && <span className="st-sub mt-5 block text-[15px]">{f.kind === 'must' ? '빈칸에 들어갈 말을 떠올려 보세요' : '뜻을 떠올려 보세요'}</span>}
        </span>
      </button>
      <p className="st-sub mt-3 text-center text-[14px]">스스로 표시한 결과라 외운 개념 수에는 넣지 않아요</p>
    </Focus>
  )
}

/** 접었다 펴는 쉬운 설명 (문제 해설 안에서) */
export function LessonAgain({ lesson, open }: { lesson: Lesson; open?: boolean }) {
  return (
    <details className="group rounded-xl border" style={{ borderColor: 'var(--st-line)' }} open={open}>
      <summary className="flex min-h-[48px] items-center gap-2 px-4 text-[16px] font-semibold">
        쉬운 설명 다시 보기
        <ChevronDown size={18} className="ml-auto transition-transform group-open:rotate-180" style={{ color: 'var(--st-sub)' }} aria-hidden />
      </summary>
      <div className="px-4 pb-4">
        <Story lesson={lesson} compact />
        <ul className="mt-3 space-y-1.5 text-[16px] leading-relaxed">
          {lesson.must.map((m) => (
            <li key={m} className="flex gap-2.5">
              <span className="mt-[0.65em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--st-green)' }} aria-hidden />
              {mustText(m)}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
