// 공부 화면 공통 부품 (색·모양은 study.css)
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Check, CircleDashed, CloudOff, Loader2, RotateCw, Star, X } from 'lucide-react'
import { cx } from '../components/ui'
import { KH_STEPS } from './curriculum'
import { UNIT_STATUS_LABEL, type Skill, type UnitStatus, type UnitView } from './model'
import { useHistory } from './useHistory'

export function Panel({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx('st-panel', className)}>
      {children}
    </section>
  )
}
export function PanelHead({ title, right, sub }: { title: ReactNode; right?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="st-h">{title}</h2>
        {sub && <p className="st-sub mt-0.5 text-[14px] leading-relaxed">{sub}</p>}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </header>
  )
}

/** 공부 화면 안의 이동 */
const TABS = [
  { to: '/study', label: '오늘', end: true },
  { to: '/history/roadmap', label: '로드맵' },
  { to: '/history/timeline', label: '연표' },
  { to: '/history/notes', label: '복습 노트' },
  { to: '/history/mock', label: '모의고사' },
]
export function StudyTabs() {
  return (
    <nav aria-label="공부 메뉴" className="st-slide -mx-4 mb-4 overflow-x-auto border-b px-4" style={{ borderColor: 'var(--st-line)' }}>
      <ul className="flex min-w-max gap-5">
        {TABS.map((t) => (
          <li key={t.to}>
            <NavLink
              to={t.to}
              end={t.end}
              className={({ isActive }) => cx('flex min-h-[46px] items-center border-b-[3px] text-[16px]', isActive ? 'font-bold' : 'st-sub border-transparent font-medium')}
              style={({ isActive }) => (isActive ? { borderColor: 'var(--st-green)', color: 'var(--st-ink)' } : undefined)}
            >
              {t.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** 저장 상태 — 문제가 있을 때만 보임 */
export function SaveLine() {
  const h = useHistory()
  const [slow, setSlow] = useState(false)
  const waiting = h.save.pending > 0
  useEffect(() => {
    if (!waiting) return setSlow(false)
    const t = setTimeout(() => setSlow(true), 2500)
    return () => clearTimeout(t)
  }, [waiting])
  if (h.save.error)
    return (
      <div role="alert" className="st-tag-red mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[14px]">
        <span className="flex-1">{h.save.error}</span>
        <button className="min-h-[36px] font-semibold underline" onClick={h.retrySave}>
          다시 저장
        </button>
      </div>
    )
  if (h.save.offline)
    return (
      <div role="status" className="st-tag-amber mb-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[14px]">
        <CloudOff size={16} className="shrink-0" />
        <span className="flex-1">인터넷 연결이 끊겼어요. 푼 답안은 이 기기에 저장해 두었고, 연결되면 자동으로 올라가요.</span>
        <button className="min-h-[36px] font-semibold underline" onClick={h.retrySave}>
          지금 저장
        </button>
      </div>
    )
  if (waiting && slow)
    return (
      <div role="status" className="st-sub mb-2 flex items-center gap-1.5 text-[13px]">
        <Loader2 size={13} className="animate-spin" /> 저장하는 중
      </div>
    )
  return null
}

export function Meter({ parts, label, className }: { parts: { value: number; color: string }[]; label: string; className?: string }) {
  return (
    <div role="img" aria-label={label} className={cx('flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full', className)} style={{ background: 'var(--st-soft)' }}>
      {parts.map((p, i) => (p.value > 0 ? <span key={i} className="h-full" style={{ width: `${Math.min(100, p.value * 100)}%`, background: p.color }} /> : null))}
    </div>
  )
}

// ───────── 정답률과 실제 실력의 차이 ─────────
/** 푼 문제를 나눔: 확신 정답 · 헷갈린 정답 · 찍은 정답 · 오답 · 못 고름(있을 때만). 무늬와 숫자로도 구별. big = 확신·찍음을 크게 */
export function SkillBar({ skill: k, big }: { skill: Skill; big?: boolean }) {
  const all = {
    sure: { label: '확신 정답', n: k.sure, bg: 'var(--st-green)' },
    unsure: { label: '헷갈린 정답', n: k.unsure, bg: 'var(--st-learned2)' },
    guess: { label: '찍은 정답', n: k.guess, bg: 'repeating-linear-gradient(135deg, var(--st-ambermark) 0 4px, var(--st-amberbg) 4px 7px)' },
    wrong: { label: '오답', n: k.wrong, bg: 'var(--st-red)' },
    blank: { label: '못 고름', n: k.blank, bg: 'var(--st-blank)' }, // 시간이 다 됨 · ‘모르겠어요’
  }
  const bar = [all.sure, all.unsure, all.guess, all.wrong, all.blank]
  const pct = (n: number) => Math.round((n / Math.max(1, k.n)) * 100)
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label={bar.map((r) => `${r.label} ${pct(r.n)}%`).join(', ')}>
        {bar.map((r) => (r.n > 0 ? <span key={r.label} className="h-full" style={{ flex: r.n, background: r.bg }} /> : null))}
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-0.5">
        {[all.sure, all.guess, all.unsure, all.wrong, ...(k.blank ? [all.blank] : [])].map((r, i) => (
          <div key={r.label} className="flex items-center gap-2 text-[15px]">
            <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: r.bg }} aria-hidden />
            <dt className={cx('min-w-0 flex-1 whitespace-nowrap', !(big && i < 2) && 'st-sub')}>{r.label}</dt>
            <dd className={cx('font-bold tabular-nums', big && i < 2 && 'text-[20px] leading-tight')}>{pct(r.n)}%</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

// ───────── 단원 상태 표시 (모양 + 색 + 글자로 구분) ─────────
export function StatusMark({ status, mastered, size = 22 }: { status: UnitStatus; mastered?: boolean; size?: number }) {
  const s = { width: size, height: size }
  if (mastered)
    return (
      <span className="grid shrink-0 place-items-center rounded-full" style={{ ...s, background: 'var(--st-green)', color: 'var(--st-ongreen)', boxShadow: '0 0 0 2px var(--st-card), 0 0 0 4px var(--st-green)' }} aria-hidden>
        <Check size={size * 0.62} strokeWidth={3.2} />
      </span>
    )
  if (status === 'done')
    return (
      <span className="grid shrink-0 place-items-center rounded-full" style={{ ...s, background: 'var(--st-green)', color: 'var(--st-ongreen)' }} aria-hidden>
        <Check size={size * 0.62} strokeWidth={3.2} />
      </span>
    )
  if (status === 'review')
    return (
      <span className="grid shrink-0 place-items-center rounded-full" style={{ ...s, background: 'var(--st-amberbg)', color: 'var(--st-amber)' }} aria-hidden>
        <RotateCw size={size * 0.62} strokeWidth={2.8} />
      </span>
    )
  if (status === 'learning')
    return (
      <span className="relative shrink-0 overflow-hidden rounded-full border-[2.5px]" style={{ ...s, borderColor: 'var(--st-green)' }} aria-hidden>
        <span className="absolute inset-y-0 left-0 w-1/2" style={{ background: 'var(--st-green)' }} />
      </span>
    )
  if (status === 'todo') return <span className="shrink-0 rounded-full border-[2.5px]" style={{ ...s, borderColor: 'var(--st-sub)' }} aria-hidden />
  return <CircleDashed size={size} className="shrink-0" style={{ color: 'var(--st-sub)' }} aria-hidden />
}
export const statusText = (u: Pick<UnitView, 'status' | 'mastered'>) => (u.mastered ? '숙달' : UNIT_STATUS_LABEL[u.status])

/** 시험 중요도 별표 (3 자주 나옴 · 2 보통 · 1 참고). 출제 횟수를 센 값이 아니라 사이트·자료에 적힌 기준 */
export const weightLabel = (n: number) => (n >= 3 ? '시험에 자주 나와요' : n === 2 ? '중요도 보통' : '참고로 알아 두기')
export function Weight({ n }: { n: number }) {
  const label = `중요도 별 ${Math.min(3, Math.max(1, n))}개, ${weightLabel(n)}`
  return (
    <span className="inline-flex shrink-0 items-center gap-px" role="img" aria-label={label} title={label}>
      {[1, 2, 3].map((i) => (
        <Star key={i} size={14} strokeWidth={0} fill={i <= n ? 'var(--st-ambermark)' : 'var(--st-line)'} aria-hidden />
      ))}
    </span>
  )
}

/**
 * 연표 눈금자 — 51개 단원을 시대순 눈금으로. 배운 단원은 절반, 숙달한 단원은 끝까지 채워짐
 * (네이비 바탕 위에서만 사용)
 */
const ERA_LABELS: { steps: number[]; label: string; narrow?: boolean }[] = [
  { steps: [1], label: '선사' },
  { steps: [2], label: '삼국' },
  { steps: [3], label: '남북국', narrow: true },
  { steps: [4], label: '고려' },
  { steps: [5, 6], label: '조선' },
  { steps: [7], label: '개항기' },
  { steps: [8], label: '일제' },
  { steps: [9], label: '현대' },
  { steps: [10], label: '통합', narrow: true },
]
export function EraRuler({ units, currentKey }: { units: UnitView[]; currentKey: string | null }) {
  const cur = units.find((u) => u.key === currentKey)
  const learned = units.filter((u) => u.learned).length
  const mastered = units.filter((u) => u.mastered).length
  return (
    <div role="img" aria-label={`전체 ${units.length}단원 중 ${learned}단원 학습, ${mastered}단원 숙달${cur ? `, 다음은 ${cur.title}` : ''}`}>
      <div className="flex items-end gap-[6px]">
        {KH_STEPS.map((s) => {
          const xs = units.filter((u) => u.def.step === s.step)
          return (
            <div key={s.step} className="flex items-end gap-[2px]" style={{ flex: xs.length }}>
              {xs.map((u) => {
                const fill = u.mastered ? 100 : u.learned ? 58 : u.stage > 0 ? 30 : u.previewed ? 12 : 0
                const isCur = u.key === currentKey
                return (
                  <span key={u.key} className="relative block flex-1 overflow-hidden rounded-[2px]" style={{ height: isCur ? 34 : 26, background: isCur ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.2)' }}>
                    {fill > 0 && <span className="absolute inset-x-0 bottom-0" style={{ height: `${fill}%`, background: u.status === 'review' ? 'var(--st-ambermark)' : 'var(--st-go)' }} />}
                  </span>
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-[6px] text-[11.5px] leading-none" style={{ color: 'var(--st-on2)' }}>
        {ERA_LABELS.map((e, i) => {
          const n = units.filter((u) => e.steps.includes(u.def.step)).length
          const on = cur ? e.steps.includes(cur.def.step) : false
          // 칸이 좁은 시대 이름은 옆 이름과 겹치므로 지금 배우는 시대일 때만 적음
          const prevOn = i > 0 && cur ? ERA_LABELS[i - 1].steps.includes(cur.def.step) : false
          const hide = !on && ((e.narrow ?? false) || (prevOn && ERA_LABELS[i - 1].narrow))
          return (
            <span key={e.label} className={cx('whitespace-nowrap', on && 'font-bold')} style={{ flex: `${n} 1 0`, minWidth: 0, color: on ? 'var(--st-on)' : undefined }}>
              {hide ? '' : e.label}
            </span>
          )
        })}
      </div>
    </div>
  )
}

/** 아래에서 올라오는 창 (넓은 화면에서는 가운데) */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !box.current) return
      // 창 안에서만 옮겨 다님
      const xs = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, summary')]
      if (!xs.length) return
      const edge = e.shiftKey ? xs[0] : xs[xs.length - 1]
      if (document.activeElement === edge || document.activeElement === box.current) {
        e.preventDefault()
        ;(e.shiftKey ? xs[xs.length - 1] : xs[0]).focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const scroll = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = scroll
      before?.focus?.()
    }
  }, [])
  return (
    <div className="st-area fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" style={{ background: 'rgba(10,20,40,.45)' }} onClick={onClose}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="pb-safe max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl outline-none sm:max-w-md sm:rounded-2xl" style={{ background: 'var(--st-card)', color: 'var(--st-ink)' }} onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b py-1.5 pl-5 pr-2" style={{ background: 'var(--st-card)', borderColor: 'var(--st-line)' }}>
          <h2 className="text-[18px] font-bold">{title}</h2>
          <button className="min-h-[44px] rounded-xl px-3 text-[16px] font-bold" style={{ color: 'var(--st-green)' }} onClick={onClose}>
            완료
          </button>
        </div>
        <div className="px-5 pb-5 pt-1">{children}</div>
      </div>
    </div>
  )
}
/** 켜고 끄기 */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="grid h-11 w-14 shrink-0 place-items-center">
      <span className="flex h-[30px] w-[50px] items-center rounded-full p-[3px] transition-colors" style={{ background: on ? 'var(--st-green)' : 'var(--st-off)' }}>
        <span className="h-6 w-6 rounded-full transition-transform" style={{ background: '#fff', transform: on ? 'translateX(20px)' : 'none' }} />
      </span>
    </button>
  )
}

/** 화면 전체를 쓰는 집중 화면 (문제 풀이·시험): 위 진행 표시 · 본문 · 아래 고정 버튼 */
export function Focus({ top, bottom, children, wide }: { top: ReactNode; bottom?: ReactNode; children: ReactNode; wide?: boolean }) {
  const w = wide ? 'max-w-3xl' : 'max-w-2xl'
  return (
    <div className="flex min-h-[100dvh] flex-col" style={{ background: 'var(--st-card)' }}>
      <div className="sticky top-0 z-20 border-b" style={{ background: 'var(--st-card)', borderColor: 'var(--st-line)' }}>
        <div className={cx('mx-auto px-4 pb-2.5 pt-2', w)}>{top}</div>
      </div>
      <div className={cx('mx-auto w-full flex-1 px-4 pb-6 pt-4', w)}>{children}</div>
      {bottom && (
        <div className="pb-safe sticky bottom-0 z-20 border-t" style={{ background: 'var(--st-card)', borderColor: 'var(--st-line)' }}>
          <div className={cx('mx-auto px-4 py-3', w)}>{bottom}</div>
        </div>
      )}
    </div>
  )
}
export function ExitButton({ onClick, label = '나가기' }: { onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} aria-label={label} title={label} className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ color: 'var(--st-sub)' }}>
      <X size={22} />
    </button>
  )
}

export function LoadingPage() {
  return (
    <div className="flex items-center justify-center gap-2 p-12 text-[15px]" style={{ color: 'var(--st-sub)' }}>
      <Loader2 size={18} className="animate-spin" /> 불러오는 중
    </div>
  )
}
export function Problem({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="st-page">
      <Panel className="mx-auto max-w-xl">
        <h2 className="st-h">{title}</h2>
        {children && <div className="st-sub mt-2 text-[15px] leading-relaxed">{children}</div>}
        {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
      </Panel>
    </div>
  )
}
/** 표가 없거나 연결이 안 될 때의 공통 안내. 문제가 없으면 null */
export function useGate(): ReactNode | null {
  const h = useHistory()
  if (h.loading) return <LoadingPage />
  if (h.error && !h.ready)
    return (
      <Problem
        title="학습 기록을 불러오지 못했어요"
        action={
          <button className="st-btn" onClick={() => h.reload(true)}>
            다시 불러오기
          </button>
        }
      >
        인터넷 연결을 확인한 뒤 다시 불러와 주세요. ({h.error})
      </Problem>
    )
  if (!h.ready)
    return (
      <Problem
        title="한국사 학습 표가 아직 없어요"
        action={
          <Link to="/study" className="st-btn">
            공부 화면에서 설정하기
          </Link>
        }
      >
        Supabase에 한국사 학습 표를 한 번 만들어야 해요.
      </Problem>
    )
  return null
}
