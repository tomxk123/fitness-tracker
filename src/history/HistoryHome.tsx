// 한국사능력검정시험 — 오늘 할 일 한눈에 · 버튼 하나로 시작
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ChevronRight, Copy, Database, Landmark, Play, RotateCcw, Settings2, Sparkles, Target } from 'lucide-react'
import { Badge, Card, ErrorText, Hint, PageTitle, Progress, cx } from '../components/ui'
import { diffDays, fmtMD, todayKST } from '../lib/date'
import { KH_STEPS, MINUTE_MODES, STEP_MAP } from './curriculum'
import { buildPlan, pace, planMinutes, planSummary, readiness, realAccuracy, statusOf, STATUS_LABEL } from './engine'
import { buildMorePrompt, buildUnitPrompt, thinConcepts } from './gptPrompt'
import { DEFAULT_SETTINGS, khApi, todaySessions, useHistory } from './useHistory'
import { MasteryBar, SaveStatus, Timeline } from './parts'
import { syncHistoryMinutes, useSubjectPrefs } from '../subjects/prefs'
import { NextSubject } from '../subjects/SubjectHub'
import KH_SQL from '../../supabase/12_korean_history.sql?raw'
import type { KhSettings } from './types'

const STAGE_LABEL = ['시작 전', '이야기 읽음', '키워드 익힘', '관계·타임라인', '완료']

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null)
  return {
    copied,
    copy: async (key: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text)
        setCopied(key)
        setTimeout(() => setCopied(null), 2000)
        return true
      } catch {
        return false
      }
    },
  }
}

function SetupCard() {
  const { copied, copy } = useCopy()
  const [show, setShow] = useState(false)
  return (
    <Card title={<span className="flex items-center gap-1.5"><Database size={16} />한국사 학습 테이블 설정이 필요해요</span>}>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        한국사 단원·문제·진도를 저장할 테이블이 아직 없어요. Supabase → SQL Editor에서 <code>supabase/12_korean_history.sql</code>을 한 번 실행하거나, Supabase에 연결된 ChatGPT에 아래 SQL 실행을 부탁하세요. 지텔프·운동·모의고사·AI 학습 테이블은 바뀌지 않아요.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="btn-primary" onClick={async () => (await copy('sql', KH_SQL)) || setShow(true)}>
          {copied === 'sql' ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied === 'sql' ? 'SQL 복사됨' : 'SQL 복사'}
        </button>
        <button className="text-xs text-zinc-500 underline" onClick={() => setShow((v) => !v)}>{show ? 'SQL 닫기' : 'SQL 보기'}</button>
      </div>
      {show && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre rounded-lg bg-zinc-100 p-3 text-[11px] dark:bg-zinc-800">{KH_SQL}</pre>}
      <p className="mt-2 text-[11px] text-zinc-500">실행 후 새로고침하면 STEP 1 기본 학습 자료가 자동으로 등록되고 바로 시작할 수 있어요.</p>
    </Card>
  )
}

export default function HistoryHome() {
  const h = useHistory()
  const nav = useNavigate()
  const sp = useSubjectPrefs()
  const [openStep, setOpenStep] = useState<number | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const { copied, copy } = useCopy()
  const today = todayKST()
  const settings = h.settings ?? DEFAULT_SETTINGS
  const minutes = sp.ready ? sp.pref('korean_history').daily_minutes : settings.daily_minutes
  const cat = h.catalog
  const pc = useMemo(() => pace(h.settings, cat, h.unitProg, today, minutes), [h.settings, cat, h.unitProg, today, minutes])
  const plan = useMemo(() => buildPlan({ cat, progress: h.progress, unitProg: h.unitProg, attempts: h.attempts, minutes, today, daysLeft: pc.daysLeft, behind: pc.behind }), [cat, h.progress, h.unitProg, h.attempts, minutes, today, pc.daysLeft, pc.behind])
  const rd = useMemo(() => readiness(cat, h.progress, today), [cat, h.progress, today])
  const real = realAccuracy(h.attempts)
  const todays = todaySessions(h.sessions, today)
  const open = todays.find((s) => s.status === 'in_progress')
  const doneToday = todays.filter((s) => s.status === 'done')
  const doneSec = todays.reduce((a, s) => a + s.seconds, 0)
  const todayAtt = h.attempts.filter((a) => a.study_date === today)
  const weak = cat.concepts.filter((c) => h.progress.get(c.concept_key)?.weak).slice(0, 6)

  if (h.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>

  async function setMinutes(m: number) {
    const row: KhSettings = { ...settings, daily_minutes: m }
    h.setLocalSettings(row)
    h.enqueue('한국사 설정', () => khApi.saveSettings(row))
    syncHistoryMinutes(m)
  }

  const summary = planSummary(plan, cat)
  const thin = thinConcepts(cat)

  return (
    <div className="space-y-4">
      <PageTitle
        title="한국사능력검정시험"
        sub={`${settings.target_grade} 이상 · 목표 ${settings.target_score}점${settings.exam_date ? ` · ${settings.exam_round ? `${settings.exam_round} ` : ''}${fmtMD(settings.exam_date)} 시험 D-${diffDays(settings.exam_date, today)}` : ''}`}
        action={
          <button className="btn-ghost text-xs" onClick={() => setShowSettings((v) => !v)}>
            <Settings2 size={15} /> 설정
          </button>
        }
      />
      {!h.ready ? (
        <SetupCard />
      ) : (
        <>
          <SaveStatus />
          {h.error && <ErrorText>{h.error}</ErrorText>}

          {/* 오늘의 한국사 */}
          <section className="card overflow-hidden">
            <div className="p-5 text-white" style={{ background: '#a16207' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm opacity-95">
                <span className="flex items-center gap-1.5"><Landmark size={16} />오늘의 한국사</span>
                <div className="inline-flex rounded-lg bg-white/15 p-0.5">
                  {MINUTE_MODES.map((m) => (
                    <button key={m} onClick={() => setMinutes(m)} className={cx('rounded-md px-2.5 py-1 text-xs font-semibold', minutes === m ? 'bg-white text-amber-800' : 'text-white/90')}>
                      {m}분
                    </button>
                  ))}
                </div>
              </div>
              {doneToday.length > 0 && !open ? (
                <div className="mt-2 text-[15px] font-semibold">오늘 {Math.round(doneSec / 60)}분 학습 완료 · {todayAtt.length}문제 중 {todayAtt.filter((a) => a.correct).length}개 정답</div>
              ) : plan.length === 0 ? (
                <div className="mt-2 text-[15px] font-semibold">오늘 복습할 개념이 없고 새 단원 자료도 없어요 — 아래 요청문으로 다음 단원을 추가하세요</div>
              ) : (
                <ul className="mt-2 space-y-0.5 text-[15px]">
                  {summary.map((l) => (
                    <li key={l} className="flex gap-2"><span className="opacity-70">•</span>{l}</li>
                  ))}
                </ul>
              )}
              <button
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-4 text-lg font-bold text-amber-800 shadow-sm hover:bg-amber-50 disabled:opacity-60"
                disabled={!open && plan.length === 0}
                onClick={() => nav(open ? '/history/today' : '/history/today?start=1')}
              >
                <Play size={22} />
                {open ? '이어서 하기' : doneToday.length ? `${minutes}분 더 공부하기` : `오늘의 한국사 시작 (약 ${Math.max(planMinutes(plan), 1)}분)`}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
              <div>
                <div className="text-xs text-zinc-500">합격 준비 진행률</div>
                <div className="text-xl font-bold">{rd.pct}%</div>
                <Progress value={rd.pct / 100} color="#a16207" />
              </div>
              <div>
                <div className="text-xs text-zinc-500">오늘 복습 예정</div>
                <div className="text-xl font-bold">{rd.due}<span className="text-sm font-normal text-zinc-500">개념</span></div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">숙달 · 취약</div>
                <div className="text-xl font-bold">{rd.mastered}<span className="text-sm font-normal text-zinc-500"> · </span><span className={cx(rd.weak > 0 && 'text-red-500')}>{rd.weak}</span></div>
              </div>
              <div>
                <div className="text-xs text-zinc-500">심화 실전 정답률</div>
                <div className="text-xl font-bold">{real ? `${real.acc}%` : <span className="text-sm font-normal text-zinc-500">미측정</span>}</div>
                <div className="text-[11px] text-zinc-500">{real ? `최근 Level 4 ${real.n}문제` : 'Level 4 10문제 이상부터'}</div>
              </div>
            </div>
            {doneToday.length > 0 && !open && (
              <div className="px-4 pb-4">
                <NextSubject after="korean_history" />
              </div>
            )}
          </section>

          {/* 시험일 · 페이스 */}
          <Card>
            {pc.daysLeft == null ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Target size={16} className="text-amber-600" />
                <span className="flex-1">시험일을 정하면 남은 기간에 맞춰 하루 분량과 복습 비중을 조절해요.</span>
                <button className="btn-outline" onClick={() => setShowSettings(true)}>시험일 정하기</button>
              </div>
            ) : (
              <div className="space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Target size={16} className="text-amber-600" />
                  <b>D-{pc.daysLeft}</b>
                  <span className="text-zinc-500">· 단원 {pc.doneUnits}/{pc.totalUnits} 완료</span>
                  {pc.behind ? <Badge tone="warn">진도가 늦어요</Badge> : <Badge tone="good">페이스 충분</Badge>}
                </div>
                <p className="text-xs text-zinc-500">
                  남은 단원을 마치고 마지막 7일 총복습을 하려면 하루 약 {pc.needPerDay}분이 필요해요.{' '}
                  {pc.behind ? `지금은 ${minutes}분 — ${pc.recommend}분 모드를 권해요. 지텔프 시험이 끝나면 늘려 보세요.` : `지금 ${minutes}분으로 충분해요.`}
                  {pc.daysLeft <= 14 && ' 시험 14일 이내라 복습·실전 비중을 높였어요.'}
                </p>
              </div>
            )}
          </Card>

          {showSettings && <SettingsCard onClose={() => setShowSettings(false)} />}

          {/* 시대별 학습 지도 */}
          <Card title="시대별 학습 지도" sub="단계를 누르면 단원 목록 · 막대는 그 단계의 준비도">
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {KH_STEPS.map((s) => {
                const r = rd.steps.find((x) => x.step === s.step)!
                const units = cat.units.filter((u) => u.step === s.step)
                return (
                  <button
                    key={s.step}
                    onClick={() => setOpenStep(openStep === s.step ? null : s.step)}
                    className={cx('w-32 shrink-0 rounded-xl border p-2.5 text-left', openStep === s.step ? 'border-2' : 'border-zinc-200 dark:border-zinc-800')}
                    style={openStep === s.step ? { borderColor: s.color } : undefined}
                  >
                    <div className="text-[10px] font-semibold" style={{ color: s.color }}>STEP {s.step}</div>
                    <div className="truncate text-sm font-semibold">{s.short}</div>
                    <div className="truncate text-[10px] text-zinc-500">{s.years}</div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div className="h-full" style={{ width: `${r.pct}%`, background: s.color }} />
                    </div>
                    <div className="mt-1 text-[10px] text-zinc-500">{units.length ? `단원 ${units.filter((u) => (h.unitProg.get(u.unit_key)?.stage ?? 0) >= 4).length}/${units.length} · ${r.pct}%` : '자료 대기'}</div>
                  </button>
                )
              })}
            </div>
            {openStep != null && <StepDetail step={openStep} />}
          </Card>

          {/* 취약 개념 */}
          <Card title="취약 개념" sub="틀리면 자동으로 표시되고, 새 변형 문제를 맞히면 풀려요" action={weak.length > 0 ? <Link to="/history/practice?weak=1" className="btn-outline px-2.5 py-1 text-xs"><RotateCcw size={13} />약점만 다시 풀기</Link> : undefined}>
            {weak.length === 0 ? (
              <p className="text-sm text-zinc-500">지금 취약한 개념이 없어요.</p>
            ) : (
              <ul className="space-y-1.5">
                {weak.map((c) => (
                  <li key={c.concept_key} className="flex items-center gap-2 text-sm">
                    <AlertTriangle size={14} className="text-red-500" />
                    <Link to={`/history/practice?concept=${c.concept_key}`} className="min-w-0 flex-1 truncate hover:underline">{c.title}</Link>
                    <MasteryBar value={h.progress.get(c.concept_key)?.mastery ?? 0} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* ChatGPT로 자료 추가 */}
          <Card title={<span className="flex items-center gap-1.5"><Sparkles size={15} className="text-amber-500" />ChatGPT로 다음 단원 추가</span>} sub="요청문을 복사해 ChatGPT에 보내면 Supabase에 바로 등록되고, 이 화면에 자동으로 나타나요">
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={() => copy('unit', buildUnitPrompt(cat, today))}>
                {copied === 'unit' ? <CheckCircle2 size={15} /> : <Copy size={15} />} {copied === 'unit' ? '복사됨 — ChatGPT에 붙여넣기' : '다음 단원 요청문 복사'}
              </button>
              {thin.length > 0 && (
                <button className="btn-outline" onClick={() => copy('more', buildMorePrompt(cat, today))}>
                  {copied === 'more' ? <CheckCircle2 size={15} /> : <Copy size={15} />} 변형 문제 보충 요청문 ({thin.length}개념)
                </button>
              )}
            </div>
            <Hint>자료가 있는 단원: {cat.units.length}개 · 개념 {cat.concepts.length}개 · 문제 {cat.questions.length}개{cat.invalid.length ? ` · 형식 오류로 숨긴 문제 ${cat.invalid.length}개` : ''}</Hint>
            {cat.invalid.length > 0 && (
              <ul className="mt-1 text-xs text-red-600">
                {cat.invalid.slice(0, 5).map((x) => (
                  <li key={x.key}>{x.key}: {x.reason}</li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  )
}

function StepDetail({ step }: { step: number }) {
  const h = useHistory()
  const s = STEP_MAP.get(step)!
  const units = h.catalog.units.filter((u) => u.step === step)
  const tl = units.flatMap((u) => u.timeline)
  return (
    <div className="mt-3 space-y-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
      <div className="text-sm font-semibold">STEP {s.step}. {s.title}</div>
      {units.length === 0 ? (
        <p className="text-sm text-zinc-500">아직 이 단계의 자료가 없어요. 위 단원을 마치면 'ChatGPT로 다음 단원 추가'로 요청하세요.</p>
      ) : (
        <ul className="space-y-1.5">
          {units.map((u) => {
            const stage = h.unitProg.get(u.unit_key)?.stage ?? 0
            const cs = h.catalog.conceptsOfUnit.get(u.unit_key) ?? []
            const m = cs.length ? cs.reduce((a, c) => a + (h.progress.get(c.concept_key)?.mastery ?? 0), 0) / cs.length : 0
            return (
              <li key={u.unit_key}>
                <Link to={`/history/unit/${u.unit_key}`} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  {stage >= 4 ? <CheckCircle2 size={16} className="text-emerald-600" /> : <span className="h-4 w-4 rounded-full border-2" style={{ borderColor: s.color }} />}
                  <span className="min-w-0 flex-1 truncate text-sm">{u.seq}. {u.title}</span>
                  <span className="text-[11px] text-zinc-500">{STAGE_LABEL[stage]}</span>
                  <MasteryBar value={m} />
                  <ChevronRight size={15} className="text-zinc-400" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {tl.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-semibold text-zinc-500">타임라인</div>
          <Timeline items={tl} color={s.color} />
        </div>
      )}
      {units.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {h.catalog.concepts
            .filter((c) => c.step === step)
            .map((c) => {
              const st = statusOf(h.progress.get(c.concept_key))
              return (
                <Link key={c.concept_key} to={`/history/practice?concept=${c.concept_key}`} className={cx('rounded-full border px-2 py-0.5', st === 'mastered' ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : st === 'weak' ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200' : st === 'new' ? 'border-zinc-200 text-zinc-500 dark:border-zinc-700' : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200')}>
                  {c.title} · {STATUS_LABEL[st]}
                </Link>
              )
            })}
        </div>
      )}
    </div>
  )
}

function SettingsCard({ onClose }: { onClose: () => void }) {
  const h = useHistory()
  const cur = h.settings ?? DEFAULT_SETTINGS
  const [f, setF] = useState<KhSettings>(cur)
  return (
    <Card title="한국사 시험 설정" action={<button className="text-xs text-zinc-500 underline" onClick={onClose}>닫기</button>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="text-xs text-zinc-500">응시할 시험일</span>
          <input className="input mt-1" type="date" value={f.exam_date ?? ''} onChange={(e) => setF({ ...f, exam_date: e.target.value || null })} />
        </label>
        <label className="text-sm">
          <span className="text-xs text-zinc-500">회차 (선택, 예: 제82회)</span>
          <input className="input mt-1" value={f.exam_round ?? ''} onChange={(e) => setF({ ...f, exam_round: e.target.value || null })} />
        </label>
        <label className="text-sm">
          <span className="text-xs text-zinc-500">목표 등급</span>
          <select className="input mt-1" value={f.target_grade} onChange={(e) => setF({ ...f, target_grade: e.target.value })}>
            {['심화 3급', '심화 2급', '심화 1급'].map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="text-xs text-zinc-500">목표 점수</span>
          <input className="input mt-1" type="number" min={60} max={100} value={f.target_score} onChange={(e) => setF({ ...f, target_score: Number(e.target.value) })} />
        </label>
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">심화: 60점 이상 3급 · 70점 이상 2급 · 80점 이상 1급. 시험일은 국사편찬위원회 한국사능력검정시험 누리집에서 확인하세요.</p>
      <div className="mt-3 flex justify-end">
        <button
          className="btn-primary"
          onClick={() => {
            h.setLocalSettings(f)
            h.enqueue('한국사 설정', () => khApi.saveSettings(f))
            onClose()
          }}
        >
          저장
        </button>
      </div>
    </Card>
  )
}
