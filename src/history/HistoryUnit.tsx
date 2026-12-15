// 단원 다시 보기 — 이야기 · 키워드 · 관계 · 타임라인 · 개념별 숙달도
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ListChecks } from 'lucide-react'
import { Badge, Card } from '../components/ui'
import { STEP_MAP } from './curriculum'
import { statusOf, STATUS_LABEL } from './engine'
import { useHistory } from './useHistory'
import { ImageFigure, KeywordCards, MasteryBar, Prose, RelationsView, StoryCard, Timeline } from './parts'

export default function HistoryUnit() {
  const { key = '' } = useParams()
  const h = useHistory()
  if (h.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  const unit = h.catalog.unitMap.get(key)
  if (!unit)
    return (
      <div className="space-y-3 p-4 text-sm">
        <p>단원을 찾을 수 없어요.</p>
        <Link to="/history" className="btn-outline">한국사 홈</Link>
      </div>
    )
  const step = STEP_MAP.get(unit.step)
  const concepts = h.catalog.conceptsOfUnit.get(unit.unit_key) ?? []
  const stage = h.unitProg.get(unit.unit_key)?.stage ?? 0
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link to="/history" className="btn-ghost px-2 text-xs">
          <ArrowLeft size={14} /> 한국사 홈
        </Link>
        <Link to={`/history/practice?unit=${unit.unit_key}`} className="btn-primary">
          <ListChecks size={15} /> 이 단원 문제 풀기
        </Link>
      </div>
      <div>
        <div className="text-xs font-semibold" style={{ color: step?.color }}>
          STEP {unit.step} · {step?.title}
        </div>
        <h1 className="text-xl font-bold">
          {unit.seq}. {unit.title}
        </h1>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {stage >= 4 ? <Badge tone="good">학습 완료</Badge> : stage > 0 ? <Badge tone="warn">학습 중</Badge> : <Badge>아직 시작 전 — 오늘의 한국사에서 순서대로 배워요</Badge>}
        </div>
      </div>
      <Card>
        <StoryCard unit={unit} />
      </Card>
      {unit.keywords.length > 0 && (
        <Card title="핵심 키워드">
          <KeywordCards items={unit.keywords} />
        </Card>
      )}
      {(unit.relations.length > 0 || unit.timeline.length > 0) && (
        <Card title="관계 · 타임라인">
          <div className="space-y-4">
            <RelationsView items={unit.relations} />
            {unit.timeline.length > 0 && <Timeline items={unit.timeline} color={step?.color} />}
          </div>
        </Card>
      )}
      {unit.summary.length > 0 && (
        <Card title="한 줄 정리">
          <Prose text={unit.summary.map((x) => `- ${x}`).join('\n')} />
        </Card>
      )}
      <Card title="개념별 숙달도" sub="개념을 누르면 그 개념만 연습해요">
        <ul className="space-y-2">
          {concepts.map((c) => {
            const p = h.progress.get(c.concept_key)
            const st = statusOf(p)
            return (
              <li key={c.concept_key}>
                <Link to={`/history/practice?concept=${c.concept_key}`} className="flex items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.title}</span>
                    <span className="block truncate text-xs text-zinc-500">{c.summary}</span>
                  </span>
                  <Badge tone={st === 'mastered' ? 'good' : st === 'weak' ? 'bad' : 'neutral'}>{STATUS_LABEL[st]}</Badge>
                  <span className="w-8 text-right text-[11px] text-zinc-500">L{p?.level ?? 1}</span>
                  <MasteryBar value={p?.mastery ?? 0} />
                </Link>
                {c.image && <ImageFigure img={c.image} className="mt-1" />}
              </li>
            )
          })}
        </ul>
      </Card>
      {unit.source && <p className="text-[11px] text-zinc-500">참고: {unit.source}</p>}
    </div>
  )
}
