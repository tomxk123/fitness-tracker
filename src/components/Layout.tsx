import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  Dumbbell,
  TrendingUp,
  Footprints,
  Scale,
  Settings,
  Moon,
  Sun,
  LogOut,
  RefreshCw,
  Wifi,
  WifiOff,
  GraduationCap,
  BrainCircuit,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useData } from '../hooks/useData'
import { useTheme } from '../hooks/useTheme'
import { cx } from './ui'
import { fmtDateTimeKST } from '../lib/date'
import ErrorBoundary from './ErrorBoundary'

const NAV = [
  { to: '/', label: '대시보드', short: '홈', icon: LayoutDashboard, mobile: true },
  { to: '/study', label: '공부', short: '공부', icon: GraduationCap, mobile: true },
  { to: '/calendar', label: '훈련 캘린더', short: '캘린더', icon: CalendarDays, mobile: true },
  { to: '/strength', label: '근력운동', short: '근력', icon: Dumbbell, mobile: true },
  { to: '/overload', label: '점진적 과부하', short: '과부하', icon: TrendingUp, mobile: false },
  { to: '/running', label: '러닝', short: '러닝', icon: Footprints, mobile: true },
  { to: '/body', label: '신체 변화', short: '신체', icon: Scale, mobile: true },
  { to: '/ai', label: 'AI 개발 공부', short: 'AI', icon: BrainCircuit, mobile: true },
  { to: '/settings', label: '설정 · 연동', short: '설정', icon: Settings, mobile: false },
]

/** 공부 화면(한국사 · 영어 · 과목 관리) */
const isStudyPath = (p: string) => /^\/(study|history)(\/|$)/.test(p)
/** 문제 풀이·시험 중에는 메뉴를 숨기고 화면 전체를 씀 */
const isFocusPath = (p: string) => /^\/history\/(today|practice)$/.test(p) || /^\/history\/mock\/[^/]+$/.test(p)

function SyncBadge() {
  const { syncMode, lastSync, reload, error } = useData()
  const label =
    syncMode === 'realtime' ? '실시간' : syncMode === 'polling' ? '자동 재조회' : syncMode === 'offline' ? '오프라인' : '연결 중'
  const color =
    error || syncMode === 'offline'
      ? 'text-red-600 dark:text-red-400'
      : syncMode === 'realtime'
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-amber-600 dark:text-amber-400'
  return (
    <button
      onClick={() => reload()}
      className="btn-ghost px-2 py-1 text-xs"
      title={`마지막 동기화: ${lastSync ? fmtDateTimeKST(lastSync.toISOString()) : '-'} · 눌러서 새로 불러오기`}
    >
      {syncMode === 'offline' ? <WifiOff size={14} className={color} /> : <Wifi size={14} className={color} />}
      <span className={cx('hidden whitespace-nowrap sm:inline', color)}>{error ? '동기화 오류' : label}</span>
      <RefreshCw size={12} className="text-zinc-400" />
    </button>
  )
}

export default function Layout() {
  const { user, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  // PC 왼쪽 메뉴 숨기기/보이기 (화면 설정만 브라우저에 기억)
  const [navOpen, setNavOpen] = useState(() => {
    try {
      return localStorage.getItem('sidebar') !== 'hidden'
    } catch {
      return true
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('sidebar', navOpen ? 'shown' : 'hidden')
    } catch {
      /* 무시 */
    }
  }, [navOpen])
  useEffect(() => {
    // Ctrl/Cmd + B 로도 전환
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault()
        setNavOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const { error } = useData()
  const { pathname } = useLocation()
  const study = isStudyPath(pathname)
  const focus = isFocusPath(pathname)
  useEffect(() => {
    document.body.classList.toggle('st-area', study)
    return () => document.body.classList.remove('st-area')
  }, [study])
  const active = (to: string, isActive: boolean) => (to === '/study' ? study : isActive)

  return (
    <div className="flex min-h-full">
      {/* 데스크톱 사이드바 */}
      <aside className={cx('app-bar sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-zinc-200 bg-white px-3 py-4 dark:border-zinc-800 dark:bg-zinc-900', navOpen && 'md:flex')}>
        <div className="mb-6 flex items-center gap-2 px-2">
          <button className="btn-ghost order-last ml-auto p-1.5" onClick={() => setNavOpen(false)} aria-label="메뉴 숨기기" title="메뉴 숨기기 (Ctrl+B)">
            <PanelLeftClose size={18} />
          </button>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-7 w-7" />
          <div>
            <div className="text-sm font-bold leading-tight">Fitness Tracker</div>
            <div className="text-[11px] text-zinc-500">개인 운동 분석</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm',
                  active(n.to, isActive)
                    ? 'bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800/60',
                )
              }
            >
              <n.icon size={17} />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
          <div className="truncate px-2" title={user?.email}>{user?.email}</div>
          <div className="mt-2 flex gap-1">
            <button className="btn-ghost flex-1 px-2 py-1.5 text-xs" onClick={toggle}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? '라이트' : '다크'}
            </button>
            <button className="btn-ghost flex-1 px-2 py-1.5 text-xs" onClick={signOut}>
              <LogOut size={14} />
              로그아웃
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className={cx('app-bar sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-zinc-200 bg-white/85 px-4 py-2 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85', focus && 'hidden')}>
          <div className="flex items-center gap-2 md:hidden">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-6 w-6" />
            <span className="whitespace-nowrap text-sm font-bold">Fitness Tracker</span>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            {!navOpen && (
              <>
                <button className="btn-ghost p-1.5" onClick={() => setNavOpen(true)} aria-label="메뉴 보이기" title="메뉴 보이기 (Ctrl+B)">
                  <PanelLeftOpen size={18} />
                </button>
                <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-6 w-6" />
                <span className="whitespace-nowrap text-sm font-bold">Fitness Tracker</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            <SyncBadge />
            <NavLink to="/overload" className="btn-ghost p-1.5 md:hidden" aria-label="점진적 과부하">
              <TrendingUp size={18} />
            </NavLink>
            <NavLink to="/settings" className="btn-ghost p-1.5 md:hidden" aria-label="설정">
              <Settings size={18} />
            </NavLink>
            <button className="btn-ghost p-1.5 md:hidden" onClick={toggle} aria-label="테마 전환">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>
        {error && (
          <div className="border-b border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            데이터를 불러오지 못했습니다: {error}
          </div>
        )}
        <main className={focus ? 'st-focus w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 md:pb-8'}>
          <ErrorBoundary resetKey={pathname}>
            <Suspense fallback={<div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* 모바일 하단 탭 */}
      <nav aria-label="메뉴" className={cx('app-bar pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 md:hidden', focus && 'hidden')}>
        {NAV.filter((n) => n.mobile).map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            className={({ isActive }) =>
              cx('flex min-w-0 flex-col items-center gap-0.5 py-2 text-[12px] tracking-tight', active(n.to, isActive) ? (n.to === '/study' ? 'font-bold text-[color:var(--st-green)]' : 'font-bold text-blue-600 dark:text-blue-400') : 'text-zinc-500')
            }
          >
            <n.icon size={20} />
            {n.short}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
