import { useEffect, type ReactNode, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { X, TrendingUp, TrendingDown, Minus, Info, CheckCircle2, Circle, XCircle } from 'lucide-react'
import type { DayItemStatus, Trend } from '../lib/domain'
import type { SessionKind } from '../lib/types'

export function cx(...xs: (string | false | null | undefined)[]) {
  return xs.filter(Boolean).join(' ')
}

export function Card({ title, action, children, className, sub }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('card p-4', className)}>
      {(title || action) && (
        <header className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold">{title}</h2>}
            {sub && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{sub}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, unit, hint, tone }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-zinc-500 dark:text-zinc-400">{label}</div>
      <div className={cx('mt-0.5 text-2xl font-semibold tracking-tight', tone === 'good' && 'text-[color:var(--good)]', tone === 'bad' && 'text-[color:var(--bad)]')}>
        {value}
        {unit && <span className="ml-0.5 text-sm font-normal text-zinc-500">{unit}</span>}
      </div>
      {hint && <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">{hint}</div>}
    </div>
  )
}

export function Progress({ value, color = 'var(--c-strength)', className }: { value: number; color?: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100))
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

export const KIND_COLOR: Record<SessionKind, string> = {
  strength: 'var(--c-strength)',
  running: 'var(--c-run)',
  rest: 'var(--c-rest)',
  swimming: 'var(--c-5)',
  walking: 'var(--c-4)',
}

export function KindDot({ kind, className }: { kind: SessionKind | null; className?: string }) {
  return (
    <span
      className={cx('inline-block h-2.5 w-2.5 shrink-0 rounded-full', !kind && 'border border-dashed border-zinc-400', className)}
      style={kind ? { background: KIND_COLOR[kind] } : undefined}
    />
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'good' | 'bad' | 'warn' | 'info' }) {
  const t = {
    neutral: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    good: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    bad: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
    warn: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    info: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  }[tone]
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium', t)}>{children}</span>
}

export function TrendBadge({ trend }: { trend: Trend }) {
  switch (trend) {
    case 'up':
      return <Badge tone="good"><TrendingUp size={12} />향상</Badge>
    case 'down':
      return <Badge tone="bad"><TrendingDown size={12} />감소</Badge>
    case 'same':
      return <Badge><Minus size={12} />유지</Badge>
    case 'mixed':
      return <Badge tone="warn">혼합</Badge>
    case 'first':
      return <Badge tone="info">첫 기록</Badge>
    default:
      return <Badge>비교불가</Badge>
  }
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
      <Info size={13} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-500 dark:border-zinc-700">{children}</div>
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('input', props.className)} />
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx('input', props.className)} />
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={2} {...props} className={cx('input', props.className)} />
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('card max-h-[92vh] w-full overflow-y-auto rounded-b-none p-4 sm:rounded-xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">{title}</h2>
          <button className="btn-ghost p-1.5" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-lg bg-zinc-100 p-0.5 dark:bg-zinc-800">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium',
            value === o.value ? 'bg-white shadow-sm dark:bg-zinc-950' : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null
  return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{children}</p>
}

export function PageTitle({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export const STATUS_TEXT: Record<DayItemStatus, string> = { done: '완료', planned: '예정', missed: '미수행' }

export function StatusIcon({ status, size = 16 }: { status: DayItemStatus; size?: number }) {
  if (status === 'done') return <CheckCircle2 size={size} className="shrink-0 text-[color:var(--good)]" aria-label="완료" />
  if (status === 'missed') return <XCircle size={size} className="shrink-0 text-[color:var(--bad)]" aria-label="미수행" />
  return <Circle size={size} className="shrink-0 text-zinc-400" aria-label="예정" />
}

export function kindVar(k: string | null): string | undefined {
  if (!k) return undefined
  return k === 'strength' ? 'var(--c-strength)' : k === 'running' ? 'var(--c-run)' : k === 'rest' ? 'var(--c-rest)' : k === 'swimming' ? 'var(--c-5)' : 'var(--c-4)'
}
