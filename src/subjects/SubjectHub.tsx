// 오늘의 공부 — 과목별 우선순위 순서로 무엇을 할지 안내 · 다음 과목 이어서 · 우선순위/목표 시간 설정
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUp, CheckCircle2, Hand, Play, Settings2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { todayKST } from '../lib/date'
import { Badge, ErrorText, Modal, cx } from '../components/ui'
import { useStudy, studyApi } from '../study/useStudy'
import { usePlan } from '../study/planHooks'
import { SUBJECT_META, useSubjectPrefs, type SubjectKey, type SubjectPref } from './prefs'
import { aiDates, gtelpDates, khDates } from './studyDays'

interface SubjectToday {
  key: SubjectKey
  pref: SubjectPref
  target: number // 오늘 목표(분)
  done: boolean
  started: boolean
  note: string
  available: boolean // 테이블·계획이 있어 시작할 수 있는지
}

// 한국사·AI 오늘 학습 시간 (각 과목 데이터와 분리된 간단 조회)
function useOtherToday() {
  const [s, setS] = useState<{ kh: { sec: number; done: boolean; studied: boolean; ready: boolean }; ai: { sec: number; studied: boolean; ready: boolean } }>({ kh: { sec: 0, done: false, studied: false, ready: false }, ai: { sec: 0, studied: false, ready: false } })
  const load = useCallback(async () => {
    const today = todayKST()
    const [k, ka, a, aa] = await Promise.all([
      supabase.from('kh_sessions').select('study_date,seconds,status').eq('study_date', today),
      supabase.from('kh_attempts').select('study_date').eq('study_date', today).limit(1),
      supabase.from('ai_study_logs').select('study_date,seconds').eq('study_date', today),
      supabase.from('ai_attempts').select('study_date').eq('study_date', today).limit(1),
    ])
    const rows = <T,>(r: { error: unknown; data: unknown }) => (r.error ? [] : (r.data as T[]))
    const ks = rows<{ study_date: string; seconds: number; status: string }>(k)
    const al = rows<{ study_date: string; seconds: number }>(a)
    setS({
      kh: { sec: ks.reduce((x, r) => x + (r.seconds ?? 0), 0), done: ks.some((r) => r.status === 'done'), studied: khDates(rows<{ study_date: string }>(ka), ks).has(today), ready: !k.error },
      ai: { sec: al.reduce((x, r) => x + (r.seconds ?? 0), 0), studied: aiDates(al, rows<{ study_date: string }>(aa)).has(today), ready: !a.error },
    })
  }, [])
  useEffect(() => {
    load()
    const onVis = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])
  return s
}

export function useSubjectToday(): { list: SubjectToday[]; next: (after?: SubjectKey) => SubjectToday | undefined; aiManual: boolean } {
  const st = useStudy()
  const plan = usePlan()
  const { prefs, aiManual } = useSubjectPrefs()
  const other = useOtherToday()
  const today = plan.today
  const tasks = plan.todayPlan ? plan.tasksOf(plan.todayPlan.id).filter((t) => t.status !== 'skipped' && !(aiManual && t.kind === 'ai')) : []
  const gDone = tasks.filter((t) => t.status === 'done' || (!['listening', 'reading', 'full_mock', 'exam', 'custom'].includes(t.kind) && plan.evalOf(t).p >= 1)).length
  const gStudied = gDone > 0 || gtelpDates(st.sessions, st.attempts, st.mockAttempts).has(today)
  const list: SubjectToday[] = prefs.map((pref) => {
    if (pref.subject_key === 'gtelp') {
      const target = plan.todayPlan?.planned_minutes ?? pref.daily_minutes
      return { key: 'gtelp', pref, target, done: tasks.length > 0 && gDone === tasks.length, started: gStudied, note: plan.todayPlan ? `${gDone}/${tasks.length} 항목${gStudied ? ' · 오늘 공부 ✓' : ''}` : st.planReady ? '오늘 계획 없음' : '계획 설정 필요', available: !!plan.todayPlan }
    }
    if (pref.subject_key === 'korean_history') {
      return { key: 'korean_history', pref, target: pref.daily_minutes, done: other.kh.done, started: other.kh.sec > 30, note: !other.kh.ready ? '설정 필요' : other.kh.done ? '오늘 공부 ✓' : other.kh.studied ? '오늘 공부 ✓ · 하는 중' : other.kh.sec > 30 ? '하는 중' : '오늘 아직', available: true }
    }
    const studied = other.ai.studied
    return { key: 'ai', pref, target: pref.daily_minutes, done: studied, started: other.ai.sec > 30, note: studied ? '오늘 공부 ✓' : '오늘 아직', available: true }
  })
  return {
    list,
    aiManual,
    next: (after) => list.find((s) => s.pref.auto_plan && !s.done && s.key !== after && s.available),
  }
}

/** 한 과목을 끝낸 뒤 '다음 과목' 이어 하기 */
export function NextSubject({ after }: { after: SubjectKey }) {
  const nav = useNavigate()
  const { next, list, aiManual } = useSubjectToday()
  const n = next(after)
  const ai = list.find((s) => s.key === 'ai')
  if (n)
    return (
      <button className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold text-white shadow-sm hover:opacity-95" style={{ background: SUBJECT_META[n.key].color }} onClick={() => nav(SUBJECT_META[n.key].start)}>
        <Play size={18} /> 다음 과목: {SUBJECT_META[n.key].label} {n.target}분 시작
        <ArrowRight size={18} />
      </button>
    )
  return (
    <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
      <div className="flex items-center gap-1.5 font-semibold">
        <CheckCircle2 size={16} /> 오늘 계획한 과목을 모두 마쳤어요
      </div>
      {aiManual && ai && !ai.done && (
        <Link to="/ai" className="mt-1 inline-flex items-center gap-1 text-xs underline">
          <Hand size={12} /> 여유가 있으면 AI 개발 공부도 원할 때 시작할 수 있어요
        </Link>
      )}
    </div>
  )
}

/** 공부 탭 맨 위: 과목별 오늘 할 일 */
export function SubjectHub() {
  const nav = useNavigate()
  const { list, next } = useSubjectToday()
  const [edit, setEdit] = useState(false)
  const now = next()
  return (
    <section className="card p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">오늘의 공부 순서</h2>
          <p className="text-xs text-zinc-500">우선순위대로 하나씩 — 끝나면 다음 과목으로 이어져요</p>
        </div>
        <button className="btn-ghost px-2 text-xs" onClick={() => setEdit(true)}>
          <Settings2 size={14} /> 우선순위·목표 시간
        </button>
      </header>
      <ul className="space-y-2">
        {list.map((s, i) => {
          const m = SUBJECT_META[s.key]
          const isNow = now?.key === s.key
          return (
            <li key={s.key} className={cx('flex items-center gap-3 rounded-xl border p-3', isNow ? 'border-2' : 'border-zinc-200 dark:border-zinc-800')} style={isNow ? { borderColor: m.color } : undefined}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: m.color }}>
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{m.label}</span>
                  {s.done ? <Badge tone="good">완료</Badge> : !s.pref.auto_plan ? <Badge>수동 · 원할 때</Badge> : isNow ? <Badge tone="info">지금 할 과목</Badge> : s.started ? <Badge tone="warn">진행 중</Badge> : null}
                </div>
                <div className="text-xs text-zinc-500">
                  목표 {s.target}분 · {s.note}
                </div>
              </div>
              <button className={cx(isNow ? 'btn-primary' : 'btn-outline', 'shrink-0')} onClick={() => nav(s.done ? m.home : m.start)}>
                {s.done ? '보기' : s.started ? '이어서' : '시작'}
              </button>
            </li>
          )
        })}
      </ul>
      {edit && <PrefsEditor onClose={() => setEdit(false)} />}
    </section>
  )
}

function PrefsEditor({ onClose }: { onClose: () => void }) {
  const st = useStudy()
  const plan = usePlan()
  const sp = useSubjectPrefs()
  const [rows, setRows] = useState<SubjectPref[]>(sp.prefs)
  const settings = plan.exam ? st.planSettings.find((s) => s.exam_id === plan.exam!.id) : undefined
  const [wd, setWd] = useState(settings?.weekday_minutes ?? 60)
  const [we, setWe] = useState(settings?.weekend_minutes ?? 90)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const move = (i: number, d: number) => setRows((r) => {
    const n = [...r]
    const j = i + d
    if (j < 0 || j >= n.length) return r
    ;[n[i], n[j]] = [n[j], n[i]]
    return n
  })
  const set = (k: SubjectKey, patch: Partial<SubjectPref>) => setRows((r) => r.map((x) => (x.subject_key === k ? { ...x, ...patch } : x)))
  async function save() {
    setBusy(true)
    setErr(null)
    try {
      await sp.save(rows)
      const kh = rows.find((r) => r.subject_key === 'korean_history')!
      await supabase.from('kh_settings').upsert({ daily_minutes: kh.daily_minutes }, { onConflict: 'user_id' })
      if (settings && plan.exam && (wd !== settings.weekday_minutes || we !== settings.weekend_minutes)) {
        await studyApi.saveSettings({ ...settings, exam_id: plan.exam.id, weekday_minutes: wd, weekend_minutes: we })
        await st.reloadPlan()
        st.requestRecalc()
      }
      onClose()
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open onClose={onClose} title="과목별 우선순위 · 목표 시간">
      <div className="space-y-3 text-sm">
        {!sp.ready && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">과목 설정을 저장할 테이블이 아직 없어요. 한국사 화면의 'SQL 복사'로 12번 SQL을 한 번 실행하면 저장돼요.</p>}
        <ul className="space-y-2">
          {rows.map((r, i) => {
            const m = SUBJECT_META[r.subject_key]
            return (
              <li key={r.subject_key} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: m.color }}>
                    {i + 1}
                  </span>
                  <span className="flex-1 font-semibold">{m.label}</span>
                  <button className="btn-ghost px-1.5" disabled={i === 0} onClick={() => move(i, -1)} aria-label="위로">
                    <ArrowUp size={15} />
                  </button>
                  <button className="btn-ghost px-1.5" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="아래로">
                    <ArrowDown size={15} />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                  {r.subject_key === 'gtelp' ? (
                    settings ? (
                      <span className="flex flex-wrap items-center gap-1.5">
                        평일 <input className="input w-16 py-1" type="number" min={10} max={300} value={wd} onChange={(e) => setWd(Number(e.target.value))} />분 · 주말 <input className="input w-16 py-1" type="number" min={10} max={300} value={we} onChange={(e) => setWe(Number(e.target.value))} />분
                        <span className="text-zinc-500">(지텔프 학습 계획에 반영)</span>
                      </span>
                    ) : (
                      <Link to="/study/plan" className="underline">지텔프 시험 목표를 먼저 설정하세요</Link>
                    )
                  ) : (
                    <span className="flex items-center gap-1.5">
                      하루 목표
                      {r.subject_key === 'korean_history' ? (
                        <select className="input w-24 py-1" value={r.daily_minutes} onChange={(e) => set(r.subject_key, { daily_minutes: Number(e.target.value) })}>
                          {[15, 30, 60].map((x) => (
                            <option key={x} value={x}>{x}분</option>
                          ))}
                        </select>
                      ) : (
                        <>
                          <input className="input w-16 py-1" type="number" min={0} max={300} value={r.daily_minutes} onChange={(e) => set(r.subject_key, { daily_minutes: Number(e.target.value) })} />분
                        </>
                      )}
                    </span>
                  )}
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={r.auto_plan} onChange={(e) => set(r.subject_key, { auto_plan: e.target.checked })} />
                    오늘 계획에 자동 포함
                  </label>
                </div>
              </li>
            )
          })}
        </ul>
        <p className="text-xs text-zinc-500">자동 포함을 끈 과목은 '오늘의 공부 순서'에서 건너뛰고, 원할 때 직접 시작해요. AI 개발 공부는 기본으로 수동이에요.</p>
        <ErrorText>{err}</ErrorText>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline" onClick={onClose}>취소</button>
          <button className="btn-primary" disabled={busy || !sp.ready} onClick={save}>저장</button>
        </div>
      </div>
    </Modal>
  )
}
