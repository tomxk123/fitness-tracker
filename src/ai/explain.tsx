// 쉬운 설명 화면 — 설명 글을 구역별로 나눠 보여 주기
//
// ChatGPT·기본 콘텐츠의 explanation 작성 규칙 (구역 제목은 '## '로 시작):
//   (첫 부분)            쉬운 한국어 설명
//   ## 왜 필요할까?      이 개념이 없으면 생기는 불편
//   ## 언제 쓸까?        쓰는 상황
//   ## 실제 개발에서는   실제 프로젝트에서 쓰는 모습
//   ## 용어 풀이         - **용어**: 쉬운 뜻 (비유)
//   ## 흐름              A → B → C  (한 줄 = 한 흐름, 여러 줄 가능)
//   ## 실습 체크리스트   - [ ] 할 일
// 구역이 없는 예전 글은 그대로 문단으로 보여 줘요.
import { useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, BookOpenCheck, Briefcase, CheckSquare, Clock3, Copy, HelpCircle, Square, Workflow } from 'lucide-react'
import { cx } from '../components/ui'
import { Inline, Prose } from './parts'

export type SectionKind = 'why' | 'when' | 'practice' | 'terms' | 'flow' | 'checklist' | 'other'
export interface Section {
  kind: SectionKind
  title: string
  body: string
}
export interface Term {
  term: string
  desc: string
}
export interface Parsed {
  intro: string
  sections: Section[]
  terms: Term[]
  flows: string[][]
  checklist: string[]
}

function kindOf(title: string): SectionKind {
  const t = title.replace(/\s/g, '')
  if (/왜/.test(t)) return 'why'
  if (/언제/.test(t)) return 'when'
  if (/실제|실무|현업|프로젝트에서/.test(t)) return 'practice'
  if (/용어/.test(t)) return 'terms'
  if (/흐름|그림|순서도|구조/.test(t)) return 'flow'
  if (/체크|실습/.test(t)) return 'checklist'
  return 'other'
}

const TERM_RE = /^\s*[-*•]\s*\*\*(.+?)\*\*\s*(?:\(([^)]*)\))?\s*[:：—–-]\s*(.+)$/
const CHECK_RE = /^\s*[-*•]?\s*\[( |x|X)\]\s*(.+)$/
const splitFlow = (line: string) =>
  line
    .split(/\s*(?:→|->|⇒|=>)\s*/)
    .map((x) => x.trim())
    .filter(Boolean)

export function parseExplanation(text: string): Parsed {
  const out: Parsed = { intro: '', sections: [], terms: [], flows: [], checklist: [] }
  const parts = text.split(/^##\s+/m)
  out.intro = parts[0].trim()
  for (const raw of parts.slice(1)) {
    const nl = raw.indexOf('\n')
    const title = (nl < 0 ? raw : raw.slice(0, nl)).trim()
    const body = (nl < 0 ? '' : raw.slice(nl + 1)).trim()
    const kind = kindOf(title)
    out.sections.push({ kind, title, body })
    const lines = body.split('\n')
    if (kind === 'terms') for (const l of lines) {
      const m = TERM_RE.exec(l)
      if (m) out.terms.push({ term: m[2] ? `${m[1]} (${m[2]})` : m[1], desc: m[3].trim() })
    }
    if (kind === 'flow') for (const l of lines) if (/→|->|⇒|=>/.test(l)) out.flows.push(splitFlow(l.replace(/^\s*[-*•]\s*/, '')))
    if (kind === 'checklist') for (const l of lines) {
      const m = CHECK_RE.exec(l)
      if (m) out.checklist.push(m[2].trim())
      else if (/^\s*([-*•]|\d+[.)])\s+/.test(l)) out.checklist.push(l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').trim())
    }
  }
  // 구역 밖에 있는 체크 항목·흐름 줄도 모으기
  for (const l of out.intro.split('\n')) {
    const m = CHECK_RE.exec(l)
    if (m && !out.checklist.includes(m[2].trim())) out.checklist.push(m[2].trim())
  }
  return out
}

const SECTION_STYLE: Record<SectionKind, { icon: typeof HelpCircle; box: string; title: string }> = {
  why: { icon: HelpCircle, box: 'border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30', title: 'text-violet-800 dark:text-violet-300' },
  when: { icon: Clock3, box: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/30', title: 'text-sky-800 dark:text-sky-300' },
  practice: { icon: Briefcase, box: 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30', title: 'text-emerald-800 dark:text-emerald-300' },
  terms: { icon: BookOpenCheck, box: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30', title: 'text-amber-800 dark:text-amber-300' },
  flow: { icon: Workflow, box: 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900', title: 'text-zinc-800 dark:text-zinc-200' },
  checklist: { icon: CheckSquare, box: 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900', title: 'text-zinc-800 dark:text-zinc-200' },
  other: { icon: BookOpenCheck, box: 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900', title: 'text-zinc-800 dark:text-zinc-200' },
}

/** 개념 설명 화면: 쉬운 설명 → 왜/언제/실제 개발 → 흐름도 → 용어 (체크리스트는 실습 단계에서) */
export function ExplainView({ text, hideChecklist = true }: { text: string; hideChecklist?: boolean }) {
  const p = parseExplanation(text)
  return (
    <div className="space-y-3">
      {p.intro && <Prose text={p.intro} />}
      {p.sections.map((s, i) => {
        if (s.kind === 'checklist' && hideChecklist)
          return (
            <p key={i} className="rounded-lg bg-zinc-100 px-3 py-2 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <CheckSquare size={13} className="mr-1 inline" />
              실습 체크리스트 {p.checklist.length}개는 '실습' 단계에서 하나씩 체크해요.
            </p>
          )
        const st = SECTION_STYLE[s.kind]
        const Icon = st.icon
        return (
          <section key={i} className={cx('rounded-xl border p-4', st.box)}>
            <h3 className={cx('mb-2 flex items-center gap-1.5 text-sm font-bold', st.title)}>
              <Icon size={16} /> {s.title}
            </h3>
            {s.kind === 'flow' && p.flows.length ? (
              <div className="space-y-3">
                {p.flows.map((f, j) => (
                  <FlowDiagram key={j} nodes={f} />
                ))}
                <FlowCaptions body={s.body} />
              </div>
            ) : s.kind === 'terms' && p.terms.length ? (
              <TermCards terms={p.terms} />
            ) : (
              <Prose text={s.body} className="text-[14.5px]" />
            )}
          </section>
        )
      })}
    </div>
  )
}

function FlowCaptions({ body }: { body: string }) {
  const rest = body
    .split('\n')
    .filter((l) => !/→|->|⇒|=>/.test(l))
    .join('\n')
    .trim()
  return rest ? <Prose text={rest} className="text-[13.5px] text-zinc-600 dark:text-zinc-400" /> : null
}

/** 흐름도: 상자와 화살표 (넓은 화면 가로, 좁은 화면 세로) */
export function FlowDiagram({ nodes }: { nodes: string[] }) {
  return (
    <ol className="flex flex-col items-stretch gap-1 sm:flex-row sm:flex-wrap sm:items-center" aria-label={nodes.join(' 다음 ')}>
      {nodes.map((n, i) => (
        <li key={i} className="flex flex-col items-center gap-1 sm:flex-row">
          <span className="w-full rounded-lg border-2 border-blue-200 bg-blue-50 px-3 py-2 text-center text-[13.5px] font-medium text-blue-900 sm:w-auto dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100">
            <Inline text={n} />
          </span>
          {i < nodes.length - 1 && (
            <>
              <ArrowDown size={16} className="shrink-0 text-blue-400 sm:hidden" />
              <ArrowRight size={16} className="hidden shrink-0 text-blue-400 sm:block" />
            </>
          )}
        </li>
      ))}
    </ol>
  )
}

/** 용어 카드: 먼저 뜻을 떠올려 보고 눌러서 확인 */
export function TermCards({ terms, quiz = false }: { terms: Term[]; quiz?: boolean }) {
  const [open, setOpen] = useState<Set<number>>(new Set())
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {terms.map((t, i) => {
        const shown = !quiz || open.has(i)
        return (
          <li key={i}>
            <button
              className={cx('w-full rounded-lg border bg-white p-3 text-left dark:bg-zinc-900', shown ? 'border-amber-200 dark:border-amber-900' : 'border-dashed border-zinc-300 dark:border-zinc-700')}
              onClick={() => quiz && setOpen((s) => new Set(s).add(i))}
            >
              <div className="text-sm font-bold">
                <Inline text={t.term} />
              </div>
              <div className={cx('mt-1 text-[13.5px] leading-relaxed', shown ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-400')}>{shown ? <Inline text={t.desc} /> : '눌러서 뜻 확인 — 먼저 떠올려 보세요'}</div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** 복사 버튼이 붙은 명령어 한 줄 */
export function CommandLine({ cmd, note }: { cmd: string; note?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
      <div className="flex items-center gap-2 px-3 py-2">
        <span className="select-none font-mono text-[13px] text-emerald-400">$</span>
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[13px] text-zinc-100">{cmd}</code>
        <button
          className="flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-white"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(cmd)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            } catch {
              /* 복사 불가 */
            }
          }}
          aria-label={`${cmd} 복사`}
        >
          <Copy size={12} /> {copied ? '복사됨' : '복사'}
        </button>
      </div>
      {note && <p className="border-t border-zinc-800 px-3 py-1.5 text-[12.5px] text-zinc-300">{note}</p>}
    </div>
  )
}

/** 실습 체크리스트 — 체크 상태는 이 기기에 저장 (기록·진도에는 영향 없음) */
export function Checklist({ items, storageKey, onAllDone }: { items: string[]; storageKey: string; onAllDone?: (v: boolean) => void }) {
  const [done, setDone] = useState<Set<number>>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as number[]
      return new Set(Array.isArray(v) ? v : [])
    } catch {
      return new Set()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...done]))
    } catch {
      /* 저장 불가 */
    }
    onAllDone?.(items.length > 0 && items.every((_, i) => done.has(i)))
  }, [done, storageKey, items, onAllDone])
  return (
    <ul className="space-y-2">
      {items.map((t, i) => {
        const on = done.has(i)
        return (
          <li key={i}>
            <button
              className={cx('flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-[14.5px]', on ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30' : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900')}
              onClick={() =>
                setDone((s) => {
                  const n = new Set(s)
                  if (n.has(i)) n.delete(i)
                  else n.add(i)
                  return n
                })
              }
            >
              {on ? <CheckSquare size={19} className="mt-0.5 shrink-0 text-emerald-600" /> : <Square size={19} className="mt-0.5 shrink-0 text-zinc-400" />}
              <span className={cx('min-w-0 flex-1', on && 'text-zinc-500 line-through decoration-zinc-300')}>
                <Inline text={t} />
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
