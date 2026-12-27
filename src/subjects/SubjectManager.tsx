// 과목과 시험 목표 — 지금 공부하는 과목 · 지텔프 보관/다시 열기 · AI · 다음 과목(헌법·형사법·경찰학)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { diffDays, fmtFull, todayKST } from '../lib/date'
import { useStudy, studyApi } from '../study/useStudy'
import { mockHistory } from '../study/model'
import { isOpenExam } from '../study/goals'
import { EXAM_GOAL, MINUTE_LABEL, MINUTE_MODES } from '../history/curriculum'
import { useHistory } from '../history/useHistory'
import { Panel, PanelHead, SaveLine, StudyTabs, useGate } from '../history/ui'
import { useEnglishStatus } from './english'

export default function SubjectManager() {
  const gate = useGate()
  if (gate) return <>{gate}</>
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <StudyTabs />
        <SaveLine />
        <h1 className="text-[24px] font-bold leading-tight">과목과 시험 목표</h1>
      </div>
      <HistoryGoal />
      <English />
      <Panel>
        <PanelHead title="AI 개발 공부" sub="계획에 자동으로 넣지 않고, 원할 때 직접 시작해요" />
        <Link to="/ai" className="st-btn w-full">
          AI 공부 열기
        </Link>
      </Panel>
      <NextSubjects />
    </div>
  )
}

function HistoryGoal() {
  const h = useHistory()
  const st = useStudy()
  const g = h.goal
  const [f, setF] = useState({ exam_date: g.exam_date ?? '', exam_round: g.exam_round ?? '', target_score: String(g.target_score), weekday: g.daily_minutes, weekend: g.weekend_minutes ?? 120 })
  const [msg, setMsg] = useState<string | null>(null)
  const exam = st.exams.filter((e) => e.exam_type === 'korean_history').sort((a, b) => b.exam_date.localeCompare(a.exam_date))[0]
  const left = g.exam_date ? diffDays(g.exam_date, h.today) : null
  const save = async () => {
    const score = Math.round(Number(f.target_score))
    if (!f.exam_date) return setMsg('시험일을 고르세요.')
    if (!(score >= 60 && score <= 100)) return setMsg('목표 점수는 60점에서 100점 사이로 적어 주세요.')
    h.saveGoal({ exam_date: f.exam_date, exam_round: f.exam_round.trim() || null, target_score: score, target_grade: '심화 3급', daily_minutes: f.weekday, weekend_minutes: f.weekend })
    // 시험 목표 표(study_exams)에도 같은 값으로
    try {
      const row = await studyApi.saveExam({
        ...(exam ? { id: exam.id } : { exam_type: 'korean_history', max_score: 100, ai_daily_minutes: 0, result_sections: {} }),
        exam_name: `한국사능력검정시험 심화${f.exam_round.trim() ? ` ${f.exam_round.trim()}` : ''}`,
        exam_date: f.exam_date,
        target_score: EXAM_GOAL.pass_score,
        stretch_score: score,
        daily_min_minutes: Math.min(f.weekday, f.weekend),
        daily_max_minutes: Math.max(f.weekday, f.weekend),
        priority: 5,
        prep_status: 'preparing',
      })
      st.setLocalExam(row)
      setMsg('저장했어요. 남은 날짜에 맞춰 하루 분량을 다시 나눴어요.')
    } catch {
      setMsg('학습 목표는 저장했어요. 시험 목록에는 반영하지 못했어요.')
    }
  }
  const chips = (label: string, k: 'weekday' | 'weekend') => (
    <fieldset>
      <legend className="text-[16px] font-semibold">{label}</legend>
      <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {MINUTE_MODES.map((m) => (
          <button key={m} type="button" aria-pressed={f[k] === m} onClick={() => setF({ ...f, [k]: m })} className="min-h-[48px] rounded-xl border-2 text-[16px] font-semibold tabular-nums" style={f[k] === m ? { borderColor: 'var(--st-green)', background: 'var(--st-greenbg)', color: 'var(--st-greenink)' } : { borderColor: 'var(--st-line)' }}>
            {m}분
          </button>
        ))}
      </div>
      <p className="st-sub mt-1 text-[14px]">{MINUTE_LABEL[f[k]]} 학습</p>
    </fieldset>
  )
  return (
    <Panel>
      <PanelHead title="한국사능력검정시험 심화" sub={left != null && left >= 0 ? `지금 공부하는 과목이에요. 시험까지 ${left}일 남았어요` : '지금 공부하는 과목이에요'} />
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[16px] font-semibold">
            시험일
            <input type="date" className="st-input" value={f.exam_date} onChange={(e) => setF({ ...f, exam_date: e.target.value })} />
          </label>
          <label className="text-[16px] font-semibold">
            회차
            <input className="st-input" value={f.exam_round} onChange={(e) => setF({ ...f, exam_round: e.target.value })} placeholder="제82회" />
          </label>
        </div>
        <label className="block text-[16px] font-semibold">
          목표 점수
          <input type="number" inputMode="numeric" min={60} max={100} className="st-input" value={f.target_score} onChange={(e) => setF({ ...f, target_score: e.target.value })} />
          <span className="st-sub text-[14px] font-normal">합격선은 60점(3급), 70점부터 2급, 80점부터 1급이에요</span>
        </label>
        {chips('평일에 공부할 시간', 'weekday')}
        {chips('주말에 공부할 시간', 'weekend')}
        <button className="st-btn-main w-full" onClick={save}>
          저장하기
        </button>
        {msg && (
          <p role="status" className="text-[15px]" style={{ color: 'var(--st-green)' }}>
            {msg}
          </p>
        )}
      </div>
    </Panel>
  )
}

function English() {
  const st = useStudy()
  const e = useEnglishStatus()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setErr(null)
    try {
      await f()
    } catch (x) {
      setErr(`바꾸지 못했어요. ${x instanceof Error ? x.message : String(x)}`)
    } finally {
      setBusy(false)
    }
  }
  const last = st.exams.filter((x) => x.exam_type === 'gtelp' && x.prep_status === 'taken').sort((a, b) => b.exam_date.localeCompare(a.exam_date))[0]
  const rounds = mockHistory(st.mockAttempts, st.sessions, st.records).length
  return (
    <Panel>
      <PanelHead title="영어 (지텔프)" right={<span className={`st-tag ${e.archived ? 'st-tag-green' : 'st-tag-blue'}`}>{e.archived ? '응시 완료, 보관 중' : '공부 중'}</span>} />
      <p className="st-sub text-[15px] leading-relaxed">
        {e.archived ? `${last ? `${fmtFull(last.exam_date)} 시험을 마쳤어요. ` : ''}메인 화면에서는 숨기고 기록은 모두 보관해요.` : '시험을 봤다면 보관하세요. 메인 화면에서 숨기고 자동 계획도 멈춰요. 기록은 지워지지 않아요.'}
      </p>
      <p className="mt-2 text-[15px]">
        보관된 기록: 푼 문제 {st.totalAttempts.toLocaleString('ko-KR')}개, 모의고사 결과 {rounds}건
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Link to="/study/english" className="st-btn">
          영어 학습 열기
        </Link>
        {e.archived ? (
          <button className="st-btn" disabled={busy || e.loading} onClick={() => run(e.restore)}>
            다시 공부하기로 바꾸기
          </button>
        ) : (
          <button className="st-btn-main" disabled={busy || e.loading} onClick={() => run(e.archive)}>
            응시 완료로 보관하기
          </button>
        )}
      </div>
      {!e.archived && !e.open.length && (
        <p className="st-sub mt-3 text-[15px]">
          다음 시험일을{' '}
          <Link to="/study/plan" className="font-semibold underline">
            영어 시험 목표
          </Link>
          에 등록하면 날짜별 계획이 다시 만들어져요.
        </p>
      )}
      {err && (
        <p role="alert" className="mt-2 text-[15px]" style={{ color: 'var(--st-red)' }}>
          {err}
        </p>
      )}
    </Panel>
  )
}

const LAW = [
  { key: 'constitution', label: '헌법' },
  { key: 'criminal_law', label: '형사법' },
  { key: 'police_science', label: '경찰학' },
]
/** 한국사 다음 과목: 문제은행(14_law_bank.sql)에 실제로 등록된 수만 보여 줌 */
function NextSubjects() {
  const st = useStudy()
  const [rows, setRows] = useState<Record<string, { concepts: number; questions: number }> | null | 'none'>(null)
  useEffect(() => {
    let alive = true
    supabase.from('qb_coverage').select('subject_key,level1,level2,level3,level4').then((r) => {
      if (!alive) return
      if (r.error) return setRows('none')
      const m: Record<string, { concepts: number; questions: number }> = {}
      for (const x of (r.data ?? []) as { subject_key: string; level1: number; level2: number; level3: number; level4: number }[]) {
        const y = m[x.subject_key] ?? { concepts: 0, questions: 0 }
        m[x.subject_key] = { concepts: y.concepts + 1, questions: y.questions + x.level1 + x.level2 + x.level3 + x.level4 }
      }
      setRows(m)
    })
    return () => {
      alive = false
    }
  }, [])
  const police = st.exams.find((e) => e.exam_type === 'police' && isOpenExam(e, todayKST()))?.exam_date ?? st.profile.exam_date
  return (
    <Panel>
      <PanelHead title="한국사 다음에 공부할 과목" sub={police ? `경찰 필기시험 ${fmtFull(police)}, ${diffDays(police, todayKST())}일 남음` : undefined} />
      <ul>
        {LAW.map((s) => {
          const r = rows && rows !== 'none' ? rows[s.key] : undefined
          return (
            <li key={s.key} className="st-row">
              <span className="min-w-0 flex-1 text-[16px] font-semibold">{s.label}</span>
              <span className="st-sub text-[15px]">{rows == null ? '' : r ? `개념 ${r.concepts}개, 문제 ${r.questions}개 등록` : '자료 등록 전'}</span>
            </li>
          )
        })}
      </ul>
      <p className="st-sub mt-2 text-[15px] leading-relaxed">문제은행 구조와 난이도·복습 방식은 한국사와 같아요. 한국사 시험이 끝나면 이 과목들을 같은 화면으로 이어 붙일 수 있어요.</p>
      <Link to="/study" className="st-link">
        공부 화면으로 <ChevronRight size={17} />
      </Link>
    </Panel>
  )
}
