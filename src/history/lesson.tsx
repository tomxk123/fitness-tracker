// 개념 학습 화면 부품: 이야기 · 키워드 · 관계 · 연표 · 유물 사진 · 내장 요약
import { Fragment, useState } from 'react'
import { ExternalLink, Eye, EyeOff } from 'lucide-react'
import { cx } from '../components/ui'
import { fmtYear } from './curriculum'
import { OUTLINE, type Card, type Outline } from './content/outline'
import type { KhImage, KhKeyword, KhRelation, KhTimelineItem, KhUnit } from './types'
import { Weight } from './ui'

// ───────── 본문: 빈 줄 문단 · '- ' 목록 · **굵게** ─────────
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
        p.startsWith('**') && p.endsWith('**') ? (
          <strong key={i} className="font-bold" style={{ boxShadow: 'inset 0 -0.45em 0 var(--st-greenbg)' }}>
            {p.slice(2, -2)}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  )
}
export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cx('st-body space-y-4', className)}>
      {text.split(/\n\s*\n/).map((b, i) => {
        const lines = b.split('\n')
        const items = lines.filter((l) => l.trim().startsWith('- '))
        const head = lines.filter((l) => !l.trim().startsWith('- '))
        return (
          <div key={i}>
            {head.length > 0 && (
              <p>
                {head.map((l, j) => (
                  <Fragment key={j}>
                    {j > 0 && <br />}
                    <Inline text={l} />
                  </Fragment>
                ))}
              </p>
            )}
            {items.length > 0 && <Bullets items={items.map((l) => l.trim().slice(2))} className="mt-2" />}
          </div>
        )
      })}
    </div>
  )
}
export function Bullets({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cx('space-y-2 rounded-xl p-4 text-[16px] leading-[1.7]', className)} style={{ background: 'var(--st-soft)' }}>
      {items.map((l, j) => (
        <li key={j} className="flex gap-2.5">
          <span className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: 'var(--st-green)' }} />
          <span>
            <Inline text={l} />
          </span>
        </li>
      ))}
    </ul>
  )
}

// ───────── 유물·유적 사진 (출처·이용 조건이 있는 것만) ─────────
export function ImageFigure({ img, className }: { img: Pick<KhImage, 'url' | 'alt' | 'credit' | 'license' | 'source_url'> & { caption?: string }; className?: string }) {
  const [failed, setFailed] = useState(false)
  if (!img.url || !img.credit || !img.source_url || failed) return null
  return (
    <figure className={cx('overflow-hidden rounded-xl border', className)} style={{ borderColor: 'var(--st-line)', background: 'var(--st-soft)' }}>
      <img src={img.url} alt={img.alt} loading="lazy" referrerPolicy="no-referrer" className="mx-auto max-h-72 w-auto object-contain" onError={() => setFailed(true)} />
      <figcaption className="st-sub space-y-0.5 px-3 py-2 text-[13px]">
        {img.caption && <div style={{ color: 'var(--st-ink)' }}>{img.caption}</div>}
        <div>
          {img.credit}, {img.license}{' '}
          <a href={img.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline">
            출처 <ExternalLink size={12} />
          </a>
        </div>
      </figcaption>
    </figure>
  )
}

// ───────── 핵심 키워드: 뜻을 먼저 떠올린 뒤 눌러서 확인 ─────────
export function KeywordCards({ items }: { items: Pick<KhKeyword, 'term' | 'desc' | 'importance'>[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  const all = open.size === items.length
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="st-sub text-[14px]">뜻을 떠올린 다음 눌러 보세요</span>
        <button className="st-link text-[14px]" onClick={() => setOpen(all ? new Set() : new Set(items.map((_, i) => i)))}>
          {all ? <EyeOff size={15} /> : <Eye size={15} />}
          {all ? '모두 가리기' : '모두 보기'}
        </button>
      </div>
      <ul>
        {items.map((k, i) => {
          const on = open.has(i)
          return (
            <li key={i} className="border-t first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
              <button aria-expanded={on} onClick={() => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set([...s, i])))} className="w-full py-3 text-left">
                <span className="flex items-center gap-2 text-[17px] font-bold">
                  {k.term}
                  <Weight n={k.importance ?? 2} />
                </span>
                {on ? (
                  <span className="mt-1 block text-[16px] leading-relaxed">{k.desc}</span>
                ) : (
                  <span className="st-sub mt-1 block text-[14px]">눌러서 뜻 확인</span>
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ───────── 인물·사건의 관계: 위에서 아래로 원인 → 까닭 → 결과 ─────────
export function LinkFlow({ items }: { items: KhRelation[] }) {
  if (!items.length) return null
  return (
    <ul className="space-y-4">
      {items.map((r, i) => (
        <li key={i} className="grid grid-cols-[18px_1fr] gap-x-3">
          <span className="mt-[7px] h-3 w-3 justify-self-center rounded-full border-[3px]" style={{ borderColor: 'var(--st-blue)' }} aria-hidden />
          <span className="text-[16px] font-bold leading-snug">{r.from}</span>
          <span className="w-[2px] justify-self-center" style={{ background: 'var(--st-line)' }} aria-hidden />
          <span className="st-sub py-1.5 text-[15px] leading-snug">
            {r.relation}
            {r.desc && <span className="mt-0.5 block text-[14px]">{r.desc}</span>}
          </span>
          <span className="mt-[7px] h-3 w-3 justify-self-center rounded-full" style={{ background: 'var(--st-green)' }} aria-hidden />
          <span className="text-[16px] font-bold leading-snug">{r.to}</span>
        </li>
      ))}
    </ul>
  )
}

// ───────── 연표 ─────────
export interface TimelineEntry {
  year: number
  when: string
  label: string
  desc?: string
  unitKey?: string
}
export const toEntries = (xs: KhTimelineItem[], unitKey?: string): TimelineEntry[] => xs.map((t) => ({ year: t.year, when: t.when ?? fmtYear(t.year), label: t.label, desc: t.desc, unitKey }))
export const outlineEntries = (key: string): TimelineEntry[] => (OUTLINE[key]?.events ?? []).map(([year, label, when]) => ({ year, when: when ?? fmtYear(year), label, unitKey: key }))
/** 단원의 연표: 등록된 자료가 있으면 그것, 없으면 내장 연표 */
export const unitEntries = (key: string, unit: KhUnit | null): TimelineEntry[] => (unit?.timeline.length ? toEntries(unit.timeline, key) : outlineEntries(key))

export function TimelineList({ items, hide }: { items: TimelineEntry[]; hide?: boolean }) {
  const [shown, setShown] = useState<Set<number>>(new Set())
  const xs = [...items].sort((a, b) => a.year - b.year)
  return (
    <ol className="relative ml-[7px] border-l-2 pl-5" style={{ borderColor: 'var(--st-line)' }}>
      {xs.map((t, i) => {
        const covered = hide && !shown.has(i)
        return (
          <li key={`${t.year}-${t.label}-${i}`} className="relative pb-4 last:pb-0">
            <span className="absolute -left-[27px] top-[7px] h-3 w-3 rounded-full border-[3px]" style={{ borderColor: 'var(--st-green)', background: 'var(--st-card)' }} aria-hidden />
            <div className="text-[15px] font-bold tabular-nums" style={{ color: 'var(--st-green)' }}>
              {t.when}
            </div>
            {covered ? (
              <button className="mt-1 min-h-[40px] w-full rounded-lg px-3 text-left text-[15px]" style={{ background: 'var(--st-soft)', color: 'var(--st-sub)' }} onClick={() => setShown((s) => new Set([...s, i]))}>
                무슨 일이 있었을까요? 눌러서 확인
              </button>
            ) : (
              <>
                <div className="text-[16px] font-semibold leading-snug">{t.label}</div>
                {t.desc && <div className="st-sub mt-0.5 text-[14px] leading-relaxed">{t.desc}</div>}
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export const outlineRelations = (o: Outline | undefined): KhRelation[] => (o?.links ?? []).map(([from, relation, to]) => ({ from, relation, to }))
export const outlineKeywords = (o: Outline | undefined): Pick<KhKeyword, 'term' | 'desc' | 'importance'>[] => (o?.cards ?? []).map(([term, desc, importance]) => ({ term, desc, importance }))

/** 단원의 빠른 요약 줄 (등록 자료의 한 줄 정리 → 없으면 내장 핵심 카드) */
export function quickLines(key: string, unit: KhUnit | null): { lines: string[]; builtin: boolean } {
  if (unit?.summary.length) return { lines: unit.summary, builtin: false }
  const o = OUTLINE[key]
  if (!o) return { lines: [], builtin: true }
  return { lines: [o.line, ...[...o.cards].sort((a: Card, b: Card) => b[2] - a[2]).slice(0, 7).map(([t, d]) => `**${t}** ${d}`)], builtin: true }
}

export function StoryView({ unit }: { unit: KhUnit }) {
  return (
    <div className="space-y-5">
      <p className="rounded-xl px-4 py-3 text-[15px] leading-relaxed" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
        <b>이 단원을 마치면</b> {unit.goal}
      </p>
      <Prose text={unit.story} />
      {unit.images.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {unit.images.map((img, i) => (
            <ImageFigure key={i} img={img} />
          ))}
        </div>
      )}
    </div>
  )
}
