// 풀거나 실습하는 동안 언제든 펼쳐 보는 참고 자료 · 예제를 고쳐서 실행해 보는 연습장
import { useState } from 'react'
import { BookMarked, ChevronDown, ExternalLink, Loader2, Play, RotateCcw } from 'lucide-react'
import { cx } from '../components/ui'
import { stepInfo } from './curriculum'
import { CommandLine, parseExplanation, TermCards } from './explain'
import { detectLang, shellCommands } from './lang'
import { CodeBlock, CodeEditor, OutputBox, PyNote } from './parts'
import { runPython, type RunResult } from './pyRunner'
import type { AiLesson } from './types'

export function LessonReference({ lesson, defaultOpen = false }: { lesson: AiLesson; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const lang = detectLang(lesson.example_code)
  const p = parseExplanation(lesson.explanation)
  const refs = [...lesson.ref_docs, ...(stepInfo(lesson.step).refs ?? []).filter((r) => !lesson.ref_docs.some((d) => d.url === r.url))]
  return (
    <section className="rounded-xl border border-blue-200 bg-blue-50/60 dark:border-blue-900 dark:bg-blue-950/20">
      <button className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold text-blue-900 dark:text-blue-200" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <BookMarked size={16} />
        예제·참고 자료 보기
        <span className="text-xs font-normal text-blue-700/80 dark:text-blue-300/80">— 풀면서 봐도 돼요</span>
        <ChevronDown size={16} className={cx('ml-auto transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-blue-200 p-3 dark:border-blue-900">
          {lang === 'shell' ? (
            <div className="space-y-1.5">
              {shellCommands(lesson.example_code).map((c, i) => (
                <CommandLine key={i} cmd={c} />
              ))}
            </div>
          ) : (
            <CodeBlock code={lesson.example_code} />
          )}
          {lesson.example_output && <OutputBox text={lesson.example_output} title={lang === 'shell' ? '터미널 출력 예시' : '실행 결과'} />}
          {lesson.line_notes.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-medium text-zinc-600 dark:text-zinc-400">한 줄씩 설명 {lesson.line_notes.length}개</summary>
              <ul className="mt-2 space-y-1.5 text-[13px]">
                {lesson.line_notes.map((n, i) => (
                  <li key={i}>
                    <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[12px] text-zinc-100">{n.code}</code>
                    <span className="ml-1.5 text-zinc-700 dark:text-zinc-300">{n.note}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {p.terms.length > 0 && (
            <details>
              <summary className="cursor-pointer text-xs font-medium text-zinc-600 dark:text-zinc-400">용어 {p.terms.length}개</summary>
              <div className="mt-2">
                <TermCards terms={p.terms} />
              </div>
            </details>
          )}
          {lesson.summary.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5 text-[13px] text-zinc-700 dark:text-zinc-300">
              {lesson.summary.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
          {refs.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
              {refs.map((r, i) => (
                <a key={i} href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 underline dark:text-blue-300">
                  {r.title} <ExternalLink size={11} />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

/** 예제를 그대로 불러와 고쳐 보며 실행 — 기록에는 남기지 않는 연습장 */
export function Sandbox({ code, title, hint }: { code: string; title: string; hint?: string }) {
  const [open, setOpen] = useState(false)
  const [src, setSrc] = useState(code)
  const [res, setRes] = useState<RunResult | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <button className="flex w-full items-center gap-2 text-left text-sm font-semibold" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Play size={15} /> {title}
        <ChevronDown size={16} className={cx('ml-auto transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="mt-3 space-y-2">
          {hint && <p className="text-xs text-zinc-500">{hint}</p>}
          <CodeEditor value={src} onChange={setSrc} rows={6} />
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary"
              disabled={busy || !src.trim()}
              onClick={async () => {
                setBusy(true)
                setRes(await runPython(src))
                setBusy(false)
              }}
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} 실행
            </button>
            <button className="btn-ghost" onClick={() => { setSrc(code); setRes(null) }}>
              <RotateCcw size={14} /> 예제로 되돌리기
            </button>
          </div>
          {res && <OutputBox text={res.stdout} error={res.ok ? null : res.phase === 'load' ? res.error : `${res.line ? `${res.line}번째 줄 · ` : ''}${res.error}`} />}
          <PyNote />
        </div>
      )}
    </section>
  )
}
