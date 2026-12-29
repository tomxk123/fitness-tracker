// 자동 암기 모드 — 설정, 문제마다 줄 시간, 한 번에 하나만 도는 시계
//  · 시계는 화면 하나에 하나뿐이고(useClock), 단계(생각 · 확인 · 해설)가 바뀌면 앞의 시계를 지운 다음 새로 시작함
//  · 화면을 벗어나면 멈추고, 화면이 꺼진 사이에 시간이 지나 버렸으면 답을 넘기지 않고 멈춘 상태로 돌아옴
import { useEffect, useRef, useState } from 'react'
import { readMs } from './core'
import type { Catalog } from './engine'
import type { AutoCfg, KhAttempt, KhQuestion, KhSession } from './types'

// ───────── 설정 ─────────
export const AUTO_DEFAULT: AutoCfg = { on: true, sec: { 1: 10, 2: 15, 3: 30 }, ok: 2, miss: 5, fit: true, at: '' }
/** 고를 수 있는 범위: [가장 짧게, 가장 길게, 한 번에 바뀌는 만큼] */
export const AUTO_RANGE = { 1: [5, 40, 1], 2: [5, 60, 1], 3: [10, 120, 5], ok: [1, 8, 1], miss: [3, 30, 1] } as const
const KEY = 'kh-auto-mode'
const num = (v: unknown, [lo, hi]: readonly [number, number, number], d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d)
/** 저장된 값을 확인해서 씀 (칸이 빠졌거나 범위를 벗어나면 처음 값으로) */
export function normAuto(x: unknown): AutoCfg | null {
  if (!x || typeof x !== 'object') return null
  const v = x as Partial<AutoCfg>
  const s = (v.sec ?? {}) as Partial<AutoCfg['sec']>
  return {
    on: v.on !== false,
    sec: { 1: num(s[1], AUTO_RANGE[1], 10), 2: num(s[2], AUTO_RANGE[2], 15), 3: num(s[3], AUTO_RANGE[3], 30) },
    ok: num(v.ok, AUTO_RANGE.ok, 2),
    miss: num(v.miss, AUTO_RANGE.miss, 5),
    fit: v.fit !== false,
    at: typeof v.at === 'string' ? v.at : '',
  }
}
export function loadAuto(): AutoCfg {
  try {
    return normAuto(JSON.parse(localStorage.getItem(KEY) ?? 'null')) ?? AUTO_DEFAULT
  } catch {
    return AUTO_DEFAULT
  }
}
export function storeAuto(c: AutoCfg) {
  try {
    localStorage.setItem(KEY, JSON.stringify(c))
  } catch {
    /* 저장 공간을 쓸 수 없으면 이번에만 */
  }
}
/** 이 기기와 학습 기록에 남은 설정 가운데 가장 나중에 바꾼 것 */
export function latestAuto(local: AutoCfg, sessions: KhSession[]): AutoCfg {
  let best = local
  for (const s of sessions) {
    const c = s.state?.auto
    if (c?.at && c.at > best.at) best = normAuto(c) ?? best
  }
  return best
}

// ───────── 문제마다 줄 시간 ─────────
/** 이 문제를 풀려면 읽어야 하는 글 */
export function askText(q: KhQuestion): string {
  const ox = q.choices.length === 2 && q.choices.includes('O') && q.choices.includes('X')
  return ox ? `${q.subject ?? ''} ${q.body ?? q.stem}` : [q.source_text ?? '', q.stem, ...q.choices].join(' ')
}
const THINK: Record<number, number> = { 1: 4000, 2: 5000, 3: 8000, 4: 20000 }
const LOOK = 4000 // 사진을 살펴보는 시간
/** 읽는 시간 + 떠올리는 시간 (ms) */
export const needMs = (q: KhQuestion) => readMs(askText(q)) + THINK[q.level] + (q.image_url ? LOOK : 0)
/** 생각할 시간(ms). 정한 시간을 기본으로, 글이 길어서 모자란 문제만 최대 두 배까지 늘림. pace = 내 풀이 속도 */
export function limitOf(q: KhQuestion, cfg: AutoCfg, pace = 1): number {
  const base = cfg.sec[Math.min(3, q.level) as 1 | 2 | 3] * 1000
  if (!cfg.fit) return base
  return Math.round(Math.min(base * 2, Math.max(base, needMs(q) * pace)) / 500) * 500
}
const pctl = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))]
/** 내 풀이 속도: 확신하고 맞힌 문제에서 (실제로 걸린 시간 ÷ 글 길이로 어림한 시간). 기록이 적으면 1 */
export function answerPace(attempts: KhAttempt[], cat: Catalog): number {
  const xs: number[] = []
  for (let i = attempts.length - 1; i >= 0 && xs.length < 60 && i >= attempts.length - 240; i--) {
    const a = attempts[i]
    if (!a.correct || a.confidence !== 'sure' || a.used_hint || a.level > 3 || !a.time_ms || a.time_ms < 800 || a.mode === 'real') continue
    const q = cat.qmap.get(a.question_key)
    if (q) xs.push(a.time_ms / needMs(q))
  }
  return xs.length < 15 ? 1 : Math.min(1.4, Math.max(0.8, pctl(xs, 0.8)))
}

export interface AutoTip {
  level: 1 | 2 | 3
  sec: number
  why: string
}
/** 내 기록으로 본 알맞은 시간. 시간 제한을 두고 푼 문제가 단계마다 20개 이상일 때만 */
export function autoTips(attempts: KhAttempt[], cfg: AutoCfg): AutoTip[] {
  const out: AutoTip[] = []
  for (const level of [1, 2, 3] as const) {
    const xs = attempts.filter((a) => a.level === level && a.time_limit_ms && a.mode !== 'real' && !a.question_key.startsWith('mock_')).slice(-40)
    const sure = xs.filter((a) => a.correct && a.confidence === 'sure' && !a.used_hint && a.time_ms).map((a) => a.time_ms! / 1000)
    if (xs.length < 20 || sure.length < 12) continue
    const cur = cfg.sec[level]
    const [lo, hi, step] = AUTO_RANGE[level]
    const fitStep = (v: number) => Math.min(hi, Math.max(lo, Math.ceil(v / step) * step))
    const out1 = xs.filter((a) => a.chosen == null && a.error_cause === 'time').length / xs.length
    const p85 = pctl(sure, 0.85)
    const mid = pctl(sure, 0.5)
    if (out1 >= 0.3 && mid >= cur * 0.65) out.push({ level, sec: fitStep(cur * 1.3), why: `답을 고른 문제도 보통 ${Math.round(mid)}초가 걸렸고, ${Math.round(out1 * 100)}%는 시간이 모자랐어요` })
    else if (out1 >= 0.12 && p85 <= cur * 0.6 && fitStep(p85 + 2) < cur) out.push({ level, sec: fitStep(p85 + 2), why: `아는 문제는 거의 ${Math.round(p85)}초 안에 골랐어요. 더 기다려도 떠오르는 일이 드물어요` })
  }
  return out
}

// ───────── 시계 ─────────
const TICK = 200
/** 이보다 늦게 울리면 화면이 꺼져 있던 것으로 봄 */
const LATE = 2500
export interface Clock {
  left: () => number
  spent: () => number
  total: () => number
  add: (ms: number) => void
  atLeast: (ms: number) => void // 남은 시간이 이보다 적으면 이만큼으로
}
/**
 * 남은 시간을 세는 시계 하나. id가 바뀌면 처음부터, run이 꺼지면 그 자리에서 멈춤.
 * onEnd는 id 하나에 한 번만 불림. onLate = 화면이 꺼져 있던 사이에 시간이 지나 버림
 */
export function useClock({ id, ms, run, onEnd, onLate, onTick }: { id: string | null; ms: number; run: boolean; onEnd: () => void; onLate: () => void; onTick?: (spent: number, total: number) => void }): Clock {
  const c = useRef({ id: null as string | null, total: 0, used: 0, from: null as number | null, done: true })
  const fn = useRef({ onEnd, onLate, onTick })
  fn.current = { onEnd, onLate, onTick }
  const [ver, setVer] = useState(0)
  const api = useRef<Clock>(null as unknown as Clock)
  api.current ??= {
    spent: () => c.current.used + (c.current.from != null ? performance.now() - c.current.from : 0),
    left: () => Math.max(0, c.current.total - api.current.spent()),
    total: () => c.current.total,
    add: (x) => {
      if (c.current.done) return
      c.current.total += x
      setVer((n) => n + 1)
    },
    atLeast: (x) => {
      const more = x - api.current.left()
      if (more > 0 && !c.current.done) {
        c.current.total += more
        setVer((n) => n + 1)
      }
    },
  }
  useEffect(() => {
    const s = c.current
    if (s.id !== id) c.current = { id, total: ms, used: 0, from: null, done: id == null }
    const me = c.current
    const paint = () => fn.current.onTick?.(Math.min(me.total, api.current.spent()), me.total)
    if (me.done) return
    paint()
    if (!run) return
    me.from = performance.now()
    let timer: ReturnType<typeof setTimeout>
    const stop = () => {
      clearInterval(iv)
      clearTimeout(timer)
      if (me.from != null) me.used = Math.min(me.total, me.used + performance.now() - me.from)
      me.from = null
    }
    const arm = () => (timer = setTimeout(ring, Math.max(0, me.total - api.current.spent())))
    const ring = () => {
      const over = api.current.spent() - me.total
      if (over < -3) return arm() // 조금 일찍 울림
      stop()
      if (over > LATE) return fn.current.onLate()
      me.done = true
      paint()
      fn.current.onEnd()
    }
    const iv = setInterval(paint, TICK)
    arm()
    return stop
    // ms는 id가 정해질 때 한 번만 씀
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, run, ver])
  return api.current
}

/** 지금 이 화면을 보고 있는지 */
export function useOnScreen(onHide?: () => void): boolean {
  const [on, setOn] = useState(() => document.visibilityState === 'visible')
  const f = useRef(onHide)
  f.current = onHide
  useEffect(() => {
    const vis = () => {
      const v = document.visibilityState === 'visible'
      setOn(v)
      if (!v) f.current?.()
    }
    const gone = () => {
      f.current?.()
    }
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('pagehide', gone)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('pagehide', gone)
    }
  }, [])
  return on
}

/** 손을 대지 않아도 휴대폰 화면이 꺼지지 않게 (지원하는 기기에서만) */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let asking = false
    let stop = false
    const get = async () => {
      if (stop || lock || asking || document.visibilityState !== 'visible') return
      asking = true
      try {
        const l = await navigator.wakeLock.request('screen')
        if (stop) await l.release()
        else {
          lock = l
          l.addEventListener('release', () => (lock = null))
        }
      } catch {
        /* 배터리 절약 모드 등으로 거절되면 그대로 */
      } finally {
        asking = false
      }
    }
    get()
    document.addEventListener('visibilitychange', get)
    return () => {
      stop = true
      document.removeEventListener('visibilitychange', get)
      lock?.release().catch(() => {})
    }
  }, [on])
}

// ───────── 자리를 비웠는지 ─────────
let quiet = 0 // 손을 대지 않은 채 이어서 시간이 다 된 횟수
if (typeof window !== 'undefined') {
  const touch = () => {
    quiet = 0
  }
  for (const e of ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const) window.addEventListener(e, touch, { passive: true, capture: true })
}
/** 손을 대지 않고 시간이 다 됨. 두 번 이어지면 true (자리를 비운 것으로 보고 멈춤) */
export const idleAfterTimeout = () => ++quiet >= 2

const INTRO = 'kh-auto-intro'
/** 처음 한 번만 보여 주는 안내 */
export const introSeen = () => {
  try {
    return localStorage.getItem(INTRO) === '1'
  } catch {
    return true
  }
}
export const markIntro = () => {
  try {
    localStorage.setItem(INTRO, '1')
  } catch {
    /* 무시 */
  }
}
