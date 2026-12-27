// 복습 노트 — 오늘 복습 · 약한 개념 · 반복해서 틀린 문제 · 오답 원인
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight } from 'lucide-react'
import { cx } from '../components/ui'
import type { ErrorCause } from '../learn/core'
import { diffDays, fmtMD } from '../lib/date'
import { STATUS_LABEL } from './model'
import { mockReviewDue } from './plan'
import { useHistory } from './useHistory'
import { Panel, PanelHead, SaveLine, StudyTabs, useGate } from './ui'

const CAUSES: { key: ErrorCause; label: string; how: string }[] = [
  { key: 'concept', label: '개념을 몰랐음', how: '설명을 다시 보고, 한 단계 쉬운 새 문제부터' },
  { key: 'confusion', label: '비슷한 것과 헷갈림', how: '두 개념을 나란히 비교한 뒤 새 변형 문제로' },
  { key: 'careless', label: '잘못 읽음', how: '같은 함정이 있는 새 문제로 한 번 더' },
  { key: 'time', label: '시간 부족', how: '시간을 재면서 같은 난이도로' },
  { key: 'guess_correct', label: '찍어서 맞힘', how: '숙달로 세지 않고 새 문제로 다시 확인' },
  { key: 'unsure_correct', label: '헷갈렸지만 맞힘', how: '절반만 인정하고 며칠 안에 다시 확인' },
]

export default function ReviewNotes() {
  const h = useHistory()
  const gate = useGate()
  const { model, today, attempts, mockAttempts, catalog } = h
  const [open, setOpen] = useState<string | null>(null) // 펼친 오답
  const [more, setMore] = useState<string[]>([]) // 끝까지 펼친 목록
  const causes = useMemo(() => {
    const m = new Map<ErrorCause, number>()
    for (const a of attempts) if (a.error_cause) m.set(a.error_cause, (m.get(a.error_cause) ?? 0) + 1)
    return m
  }, [attempts])
  // 마지막 답이 틀린 문제 (두 번 이상 틀린 것 먼저)
  const wrong = useMemo(() => {
    const rows: { key: string; n: number; last: string }[] = []
    const by = new Map<string, { n: number; last: string; ok: boolean }>()
    for (const a of attempts) {
      const x = by.get(a.question_key) ?? { n: 0, last: '', ok: true }
      by.set(a.question_key, { n: x.n + (a.correct ? 0 : 1), last: a.correct ? x.last : a.study_date, ok: a.correct })
    }
    for (const [key, v] of by) if (!v.ok && catalog.qmap.has(key)) rows.push({ key, n: v.n, last: v.last })
    return rows.sort((a, b) => b.n - a.n || b.last.localeCompare(a.last))
  }, [attempts, catalog])
  const mockDue = useMemo(() => mockReviewDue(mockAttempts, attempts, today), [mockAttempts, attempts, today])
  if (gate) return <>{gate}</>
  const weakLater = model.weak.filter((m) => !model.due.some((d) => d.key === m.key)) // 오늘 복습에 없는 약한 개념만 따로
  const upcoming = model.list.filter((m) => m.box > 0 && m.due && m.due > today).sort((a, b) => a.due!.localeCompare(b.due!))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <StudyTabs />
        <SaveLine />
        <h1 className="text-[24px] font-bold leading-tight">{model.due.length ? `오늘 복습할 개념이 ${model.due.length}개예요` : '오늘 복습할 개념이 없어요'}</h1>
        <p className="st-sub mt-1.5 text-[16px] leading-relaxed">복습은 ‘오늘의 학습’에 자동으로 들어가요. 처음 배운 다음 날, 3일 뒤, 7일 뒤로 간격이 늘어나고, 시험 뒤로 넘어가는 복습은 시험 전 일주일 안으로 당겨요.</p>
      </div>

      {(model.due.length > 0 || mockDue.length > 0) && (
        <Panel>
          <PanelHead title="오늘 복습" />
          {mockDue.length > 0 && <p className="mb-2 text-[16px]">모의고사에서 틀리거나 찍은 문제 {mockDue.length}개도 오늘 다시 풀어요.</p>}
          <ul>
            {model.due.slice(0, more.includes('due') ? 999 : 6).map((m) => (
              <li key={m.key}>
                <Link to={`/history/practice?concept=${m.key}`} className="st-row">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold">{m.c.title}</span>
                    <span className="st-sub block text-[14px]">{m.reasons[0] ?? (m.due && diffDays(today, m.due) > 0 ? `복습일이 ${diffDays(today, m.due)}일 지났어요` : '복습일이에요')}</span>
                  </span>
                  {m.weak && <span className="st-tag st-tag-red">취약</span>}
                  <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          {model.due.length > 6 && !more.includes('due') && (
            <button className="st-link" onClick={() => setMore((x) => [...x, 'due'])}>
              {model.due.length - 6}개 더 보기
            </button>
          )}
        </Panel>
      )}

      <Panel>
        <PanelHead title="약한 개념" sub="틀린 뒤 처음 보는 문제를 확실하게 맞히면 사라져요" />
        {model.weak.length ? (
          <>
            {weakLater.length < model.weak.length && (
              <p className="text-[16px] leading-relaxed">
                {weakLater.length ? `약한 개념 ${model.weak.length}개 중 ${model.weak.length - weakLater.length}개는` : `약한 개념 ${model.weak.length}개는 모두`} 오늘 복습에 들어 있어요.
              </p>
            )}
            <ul>
              {weakLater.map((m) => (
                <li key={m.key}>
                  <Link to={`/history/practice?concept=${m.key}`} className="st-row">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold">{m.c.title}</span>
                      <span className="st-sub block text-[14px]">{m.reasons.join(', ') || STATUS_LABEL[m.status]}</span>
                    </span>
                    <ChevronRight size={18} style={{ color: 'var(--st-sub)' }} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/history/practice?weak=1" className="st-btn-main mt-3 w-full">
              약한 개념만 풀기
            </Link>
          </>
        ) : (
          <p className="st-sub text-[16px]">{model.studied ? '지금 표시된 약한 개념은 없어요.' : '문제를 풀기 시작하면 약한 개념이 자동으로 모여요.'}</p>
        )}
      </Panel>

      {wrong.length > 0 && (
        <Panel>
          <PanelHead title="아직 못 맞힌 문제" sub={`${wrong.length}문제. 두 번 이상 틀린 문제가 먼저 나와요`} />
          <ul>
            {wrong.slice(0, more.includes('wrong') ? 999 : 5).map((w) => {
              const q = catalog.qmap.get(w.key)!
              const on = open === w.key
              return (
                <li key={w.key} className="border-t first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
                  <button aria-expanded={on} className="flex w-full items-start gap-3 py-3 text-left" onClick={() => setOpen(on ? null : w.key)}>
                    <span className="min-w-0 flex-1">
                      <span className={cx('block text-[16px] font-semibold leading-relaxed', !on && 'line-clamp-2')}>{q.stem}</span>
                      <span className="st-sub block text-[14px]">
                        {catalog.conceptMap.get(q.concept_key)?.title ?? '모의고사'}, {fmtMD(w.last)}
                        {w.n >= 2 ? `, ${w.n}번 틀림` : ''}
                      </span>
                    </span>
                    <ChevronDown size={18} className={cx('mt-1 shrink-0', on && 'rotate-180')} style={{ color: 'var(--st-sub)' }} aria-hidden />
                  </button>
                  {on && (
                    <div className="pb-4 text-[16px] leading-relaxed">
                      {q.source_text && <p className="st-sub mb-2 whitespace-pre-line text-[15px]">{q.source_text}</p>}
                      <p className="font-bold" style={{ color: 'var(--st-green)' }}>
                        정답 {q.answer}
                      </p>
                      <p className="mt-1">{q.explanation}</p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          {wrong.length > 5 && !more.includes('wrong') && (
            <button className="st-link" onClick={() => setMore((x) => [...x, 'wrong'])}>
              {wrong.length - 5}개 더 보기
            </button>
          )}
        </Panel>
      )}

      {causes.size > 0 && (
        <Panel>
          <PanelHead title="왜 틀렸을까" sub="원인마다 다시 배우는 방법이 달라요" />
          <ul>
            {CAUSES.filter((c) => causes.get(c.key)).map((c) => (
              <li key={c.key} className="st-row">
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold">{c.label}</span>
                  <span className="st-sub block text-[14px]">{c.how}</span>
                </span>
                <span className="text-[17px] font-bold tabular-nums">{causes.get(c.key)}번</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {upcoming.length > 0 && (
        <Panel>
          <PanelHead title="다가오는 복습" />
          <ul>
            {upcoming.slice(0, more.includes('up') ? 999 : 6).map((m) => (
              <li key={m.key} className="st-row text-[16px]">
                <span className="min-w-0 flex-1 truncate">{m.c.title}</span>
                <span className="st-sub text-[15px] tabular-nums">{fmtMD(m.due!)}</span>
              </li>
            ))}
          </ul>
          {upcoming.length > 6 && !more.includes('up') && (
            <button className="st-link" onClick={() => setMore((x) => [...x, 'up'])}>
              {upcoming.length - 6}개 더 보기
            </button>
          )}
        </Panel>
      )}
    </div>
  )
}
