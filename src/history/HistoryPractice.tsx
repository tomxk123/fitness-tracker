// 자유 연습 — 단원 / 개념 / 약점만. 개념마다 지금 레벨과 한 단계 위 문제를 '안 본 변형' 위주로
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw, Trophy } from 'lucide-react'
import { pickQuestion, seenMap, statusOf, STATUS_LABEL } from './engine'
import { useHistory } from './useHistory'
import { MasteryBar, QuizRunner, SaveStatus, type Answered } from './parts'
import { Badge } from '../components/ui'

const MAX_Q = 12

export default function HistoryPractice() {
  const h = useHistory()
  const [params] = useSearchParams()
  const unit = params.get('unit')
  const concept = params.get('concept')
  const weakOnly = params.get('weak') === '1'
  const [round, setRound] = useState(0)

  const { title, concepts } = useMemo(() => {
    const cat = h.catalog
    if (concept) return { title: cat.conceptMap.get(concept)?.title ?? concept, concepts: cat.conceptMap.has(concept) ? [concept] : [] }
    if (unit) return { title: cat.unitMap.get(unit)?.title ?? unit, concepts: (cat.conceptsOfUnit.get(unit) ?? []).map((c) => c.concept_key) }
    if (weakOnly) return { title: '약점만 다시 풀기', concepts: cat.concepts.filter((c) => h.progress.get(c.concept_key)?.weak).map((c) => c.concept_key) }
    return { title: '연습', concepts: [] as string[] }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [concept, unit, weakOnly, h.catalog, round])

  // 문제 고르기는 시작할 때 한 번 (풀면서 진도가 바뀌어도 묶음은 그대로)
  const keys = useMemo(() => {
    const seen = seenMap(h.attempts)
    const out: string[] = []
    const used = new Set<string>()
    const perConcept = concepts.length === 1 ? 6 : concepts.length <= 3 ? 3 : 2
    for (let i = 0; i < perConcept && out.length < MAX_Q; i++) {
      for (const c of concepts) {
        if (out.length >= MAX_Q) break
        const p = h.progress.get(c)
        const lv = Math.min(4, (p?.level ?? 1) + (i % 2))
        const q = pickQuestion(h.catalog, c, lv, seen, used, p?.last_question_key)
        if (q) {
          out.push(q.question_key)
          used.add(q.question_key)
        }
      }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [concepts, round])

  const [results, setResults] = useState<Record<string, Answered>>({})
  const [extra, setExtra] = useState<string[]>([])
  const [done, setDone] = useState(false)

  if (h.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  if (!h.ready)
    return (
      <div className="space-y-3 p-4 text-sm">
        <p>한국사 학습 테이블이 아직 없어요.</p>
        <Link to="/history" className="btn-primary">한국사 홈에서 설정하기</Link>
      </div>
    )

  const restart = () => {
    setResults({})
    setExtra([])
    setDone(false)
    setRound((r) => r + 1)
  }
  const rs = Object.values(results)
  const correct = rs.filter((r) => r.correct).length

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2">
        <Link to={unit ? `/history/unit/${unit}` : '/history'} className="btn-ghost px-2 text-xs">
          <ArrowLeft size={14} /> 돌아가기
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-base font-bold">연습 · {title}</h1>
      </div>
      <SaveStatus />
      {keys.length === 0 ? (
        <div className="card p-5 text-sm text-zinc-500">{weakOnly ? '지금 취약한 개념이 없어요.' : '풀 수 있는 문제가 없어요.'}</div>
      ) : done ? (
        <section className="card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Trophy className="text-amber-500" />
            <h2 className="text-lg font-bold">
              {rs.length}문제 중 {correct}개 정답 ({rs.length ? Math.round((correct / rs.length) * 100) : 0}%)
            </h2>
          </div>
          <ul className="space-y-1.5">
            {concepts.map((c) => {
              const p = h.progress.get(c)
              const st = statusOf(p)
              return (
                <li key={c} className="flex items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{h.catalog.conceptMap.get(c)?.title}</span>
                  <Badge tone={st === 'mastered' ? 'good' : st === 'weak' ? 'bad' : 'neutral'}>{STATUS_LABEL[st]}</Badge>
                  <span className="w-8 text-right text-[11px] text-zinc-500">L{p?.level ?? 1}</span>
                  <MasteryBar value={p?.mastery ?? 0} />
                </li>
              )
            })}
          </ul>
          <div className="grid grid-cols-2 gap-2">
            <button className="btn-outline" onClick={restart}>
              <RotateCcw size={15} /> 새 문제로 한 번 더
            </button>
            <Link to="/history" className="btn-primary">한국사 홈</Link>
          </div>
          <p className="text-[11px] text-zinc-500">연습에서 푼 결과도 숙달도·레벨에 반영돼요. 복습 날짜는 '오늘의 한국사' 복습에서 맞혀야 늘어나요.</p>
        </section>
      ) : (
        <section className="card p-4 sm:p-5">
          <QuizRunner key={round} keys={keys} extra={extra} mode="practice" sessionId={null} results={results} onResult={(k, r) => setResults((x) => ({ ...x, [k]: r }))} onAddExtra={(k) => setExtra((x) => [...x, k])} onDone={() => setDone(true)} />
        </section>
      )}
    </div>
  )
}
