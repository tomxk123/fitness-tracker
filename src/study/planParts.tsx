import { useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { ErrorText, Field, Hint, Input, Modal } from '../components/ui'
import { fmtMD } from '../lib/date'
import { studyApi, useStudy } from './useStudy'
import { SECTION_LABEL, SECTION_TOTAL, type Section } from './planner'
import type { PlanTask } from './goals'
import type { StudyRecord } from './types'

// ───────── 교재·기출로 푸는 항목용 타이머 (새로고침·재접속해도 이어서) ─────────
const tkey = (id: string) => `plan-timer:${id}`
function readTimer(id: string): { acc: number; startedAt: number | null } {
  try {
    return JSON.parse(localStorage.getItem(tkey(id)) ?? '') as { acc: number; startedAt: number | null }
  } catch {
    return { acc: 0, startedAt: null }
  }
}
function writeTimer(id: string, v: { acc: number; startedAt: number | null }) {
  try {
    localStorage.setItem(tkey(id), JSON.stringify(v))
  } catch {
    /* 저장 불가 */
  }
}
export const timerSeconds = (id: string) => {
  const t = readTimer(id)
  return Math.round(t.acc + (t.startedAt ? (Date.now() - t.startedAt) / 1000 : 0))
}

export function TaskTimer({ taskId, minutes }: { taskId: string; minutes: number }) {
  const [t, setT] = useState(() => readTimer(taskId))
  const [, tick] = useState(0)
  useEffect(() => {
    const i = setInterval(() => tick((x) => x + 1), 1000)
    return () => clearInterval(i)
  }, [])
  const sec = Math.round(t.acc + (t.startedAt ? (Date.now() - t.startedAt) / 1000 : 0))
  const set = (v: typeof t) => {
    setT(v)
    writeTimer(taskId, v)
  }
  const mm = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
  return (
    <div className="flex items-center gap-2">
      <span className={`text-2xl font-bold tabular-nums ${sec > minutes * 60 ? 'text-red-600' : ''}`}>{mm}</span>
      <span className="text-xs text-zinc-500">/ {minutes}:00</span>
      {t.startedAt ? (
        <button className="btn-outline px-2.5 py-1.5" onClick={() => set({ acc: sec, startedAt: null })}>
          <Pause size={14} /> 일시정지
        </button>
      ) : (
        <button className="btn-primary px-2.5 py-1.5" onClick={() => set({ acc: t.acc, startedAt: Date.now() })}>
          <Play size={14} /> {t.acc ? '계속' : '타이머 시작'}
        </button>
      )}
      {sec > 0 && (
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => set({ acc: 0, startedAt: null })} aria-label="타이머 초기화">
          <RotateCcw size={13} />
        </button>
      )}
    </div>
  )
}

// ───────── 청취·독해·전 영역 결과 입력 → study_records + 계획 항목 완료 ─────────

export function ResultForm({ task, onClose, grammarPrefill, onSaved }: { task: PlanTask | null; onClose: () => void; grammarPrefill?: { correct: number; total: number } | null; onSaved?: () => void }) {
  return (
    <Modal open={!!task} onClose={onClose} title="결과 입력">
      {task && <ResultFields key={task.id} task={task} onClose={onClose} grammarPrefill={grammarPrefill ?? null} onSaved={onSaved} />}
    </Modal>
  )
}

function ResultFields({ task, onClose, grammarPrefill, onSaved }: { task: PlanTask; onClose: () => void; grammarPrefill: { correct: number; total: number } | null; onSaved?: () => void }) {
  const st = useStudy()
  const sections: Section[] = task.kind === 'full_mock' ? ['grammar', 'listening', 'reading'] : [task.kind as Section]
  const [vals, setVals] = useState<Record<string, { c: string; t: string }>>(
    Object.fromEntries(sections.map((s) => [s, s === 'grammar' && grammarPrefill ? { c: String(grammarPrefill.correct), t: String(grammarPrefill.total) } : { c: '', t: String(SECTION_TOTAL[s]) }])),
  )
  const [label, setLabel] = useState(task.kind === 'full_mock' ? `전 영역 모의고사 ${fmtMD(task.plan_date)}` : `${SECTION_LABEL[sections[0]]} ${task.title.includes('진단') ? '진단' : '실전'} ${fmtMD(task.plan_date)}`)
  const [mins, setMins] = useState(() => String(Math.round(timerSeconds(task.id) / 60) || ''))
  const [err, setErr] = useState<string | null>(null)
  const saving = useRef(false)
  const save = () => {
    if (saving.current) return
    const rows: Omit<StudyRecord, 'id'>[] = []
    const res: Record<string, { correct: number; total: number }> = {}
    for (const s of sections) {
      const c = Number(vals[s].c)
      const t = Number(vals[s].t)
      if (vals[s].c === '' || !(t > 0 && c >= 0 && c <= t)) return setErr(`${SECTION_LABEL[s]}: 맞힌 수와 전체 문항 수를 확인하세요.`)
      res[s] = { correct: c, total: t }
      rows.push({ recorded_on: task.plan_date, subject: 'english', category: task.kind === 'full_mock' ? `mock_${s}` : `practice_${s}`, label, attempts: t, correct: c, score: Math.round((c / t) * 100), notes: `학습 계획에서 입력 · ${task.title}` })
    }
    saving.current = true
    const seconds = Math.max(0, Math.round(Number(mins || 0) * 60))
    const one = sections.length === 1 ? res[sections[0]] : null
    st.enqueue('결과 저장', async () => {
      for (const r of rows) st.addLocalRecord(await studyApi.addRecord(r))
      await studyApi.updateTask(task.id, { status: 'done', done_at: new Date().toISOString(), done_source: 'manual', result: one ? { ...one, seconds } : { sections: res, seconds } })
      try {
        localStorage.removeItem(tkey(task.id))
      } catch {
        /* 무시 */
      }
      await st.reloadPlan()
      st.requestRecalc() // 결과에 맞춰 남은 일정 재계산
    })
    onSaved?.()
    onClose()
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-zinc-500">교재·기출로 푼 결과를 입력하면 영역별 실력(청취·독해 측정)과 남은 일정에 반영돼요.</p>
      <Field label="이름">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} />
      </Field>
      {sections.map((s) => (
        <div key={s} className="grid grid-cols-3 items-end gap-2">
          <div className="pb-2 text-sm font-medium">{SECTION_LABEL[s]}</div>
          <Field label="맞힌 수">
            <Input type="number" inputMode="numeric" value={vals[s].c} onChange={(e) => setVals({ ...vals, [s]: { ...vals[s], c: e.target.value } })} />
          </Field>
          <Field label="전체 문항">
            <Input type="number" inputMode="numeric" value={vals[s].t} onChange={(e) => setVals({ ...vals, [s]: { ...vals[s], t: e.target.value } })} />
          </Field>
        </div>
      ))}
      <Field label="실제 공부 시간 (분)">
        <Input type="number" inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} placeholder="타이머를 썼다면 자동으로 채워져요" />
      </Field>
      {grammarPrefill && <Hint>문법은 오늘 푼 사이트 모의고사 결과로 채웠어요.</Hint>}
      {task.target_correct != null && sections.length === 1 && <Hint>목표: {task.target_correct}개 이상</Hint>}
      <ErrorText>{err}</ErrorText>
      <button className="btn-primary w-full" onClick={save}>
        저장하고 계획에 반영
      </button>
    </div>
  )
}
