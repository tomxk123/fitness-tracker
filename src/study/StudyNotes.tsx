import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { Badge, Card, Empty, PageTitle, Segmented } from '../components/ui'
import { fmtMD } from '../lib/date'
import { CONCEPT_MAP, CURRICULUM, LEVEL_LABEL, QUESTION_MAP } from './content'
import { wrongNotes } from './stats'

export default function StudyNotes() {
  const st = useStudy()
  const { start, busy } = useStartStudy()
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [skill, setSkill] = useState<string>('all')
  const notes = useMemo(() => wrongNotes(st.attempts), [st.attempts])
  const list = notes.filter((n) => (filter === 'all' || !n.resolved) && (skill === 'all' || n.skill === skill))
  const bySkill = CURRICULUM.map((c) => ({ c, n: notes.filter((x) => x.skill === c.key && !x.resolved).length })).filter((x) => x.n > 0)

  return (
    <div className="space-y-4">
      <PageTitle
        title="오답노트"
        sub="틀린 문제와 해설 · 다시 맞히면 '해결됨'으로 바뀌어요 (최근 120일)"
        action={<Link to="/study" className="btn-ghost"><ArrowLeft size={16} />학습 대시보드</Link>}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'open', label: '미해결' }, { value: 'all', label: '전체' }]} />
        <select className="input w-auto py-1 text-xs" value={skill} onChange={(e) => setSkill(e.target.value)}>
          <option value="all">모든 유형</option>
          {CURRICULUM.map((c) => (
            <option key={c.key} value={c.key}>{c.title}</option>
          ))}
        </select>
      </div>
      {bySkill.length > 0 && (
        <Card title="유형별 미해결 오답">
          <div className="flex flex-wrap gap-2">
            {bySkill.map(({ c, n }) => (
              <button key={c.key} className="btn-outline px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => start('retry', c.key)}>
                {c.title} {n}개 · 다시 풀기
              </button>
            ))}
          </div>
        </Card>
      )}
      {list.length === 0 ? (
        <Empty>{filter === 'open' ? '미해결 오답이 없어요.' : '아직 틀린 문제가 없어요.'}</Empty>
      ) : (
        <div className="space-y-3">
          {list.map((n) => {
            const q = QUESTION_MAP.get(n.questionId)!
            return (
              <div key={n.questionId} className="card p-4">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <Badge>{CONCEPT_MAP.get(n.skill)?.title}</Badge>
                  <Badge>{LEVEL_LABEL[q.level]}</Badge>
                  <Badge tone="bad">{n.wrongCount}번 틀림</Badge>
                  {n.resolved && <Badge tone="good">해결됨</Badge>}
                  <span className="ml-auto text-xs text-zinc-500">{fmtMD(n.lastDate)}</span>
                </div>
                <p className="text-[16px] leading-relaxed">{q.text.replace('___', '_____')}</p>
                {q.ko && <p className="mt-1 text-sm text-zinc-500">{q.ko}</p>}
                <div className="mt-2 space-y-1 text-sm">
                  {n.lastSelected && n.lastSelected !== q.answer && (
                    <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400"><XCircle size={15} />내 답: {n.lastSelected}</div>
                  )}
                  <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"><CheckCircle2 size={15} />정답: {q.answer}</div>
                </div>
                <p className="mt-2 rounded-lg bg-zinc-50 p-2.5 text-sm dark:bg-zinc-800/60">{q.why}</p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
