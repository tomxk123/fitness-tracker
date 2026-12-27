// 단원 다시 보기 — 핵심 요약이 맨 위, 이야기·키워드·관계·연표·개념별 숙달도
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cx } from '../components/ui'
import { fmtMD } from '../lib/date'
import { STEP_MAP } from './curriculum'
import { OUTLINE } from './content/outline'
import { STATUS_LABEL, UNIT_STATUS_LABEL } from './model'
import { Bullets, ImageFigure, KeywordCards, LinkFlow, StoryView, TimelineList, outlineKeywords, outlineRelations, quickLines, unitEntries } from './lesson'
import { useHistory } from './useHistory'
import { Meter, Panel, PanelHead, Problem, StatusMark, StudyTabs, Weight, useGate, weightLabel } from './ui'

export default function HistoryUnit() {
  const { key = '' } = useParams()
  const h = useHistory()
  const gate = useGate()
  if (gate) return <>{gate}</>
  const { units } = h.model
  const i = units.findIndex((u) => u.key === key)
  const u = units[i]
  if (!u)
    return (
      <Problem
        title="단원을 찾을 수 없어요"
        action={
          <Link to="/history/roadmap" className="st-btn">
            로드맵으로
          </Link>
        }
      />
    )
  const step = STEP_MAP.get(u.def.step)
  const o = OUTLINE[key]
  const quick = quickLines(key, u.unit)
  const keywords = u.unit?.keywords.length ? u.unit.keywords : outlineKeywords(o)
  const relations = u.unit?.relations.length ? u.unit.relations : outlineRelations(o)
  const entries = unitEntries(key, u.unit)
  const prev = units[i - 1]
  const next = units[i + 1]
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <StudyTabs />
      <div>
        <Link to={`/history/roadmap?open=${key}`} className="st-sub text-[15px] underline-offset-4 hover:underline">
          {step?.title}
        </Link>
        <h1 className="mt-0.5 text-[26px] font-bold leading-tight">{u.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px]">
          <span className="inline-flex items-center gap-1.5">
            <StatusMark status={u.status} mastered={u.mastered} size={19} />
            <span className={cx(u.mastered && 'ml-1')}>{u.mastered ? '숙달' : UNIT_STATUS_LABEL[u.status]}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Weight n={u.def.weight} /> {weightLabel(u.def.weight)}
          </span>
          {u.unit?.period && <span className="st-sub">{u.unit.period}</span>}
        </p>
      </div>
      {!u.ready && (
        <p className="rounded-2xl px-4 py-3 text-[15px] leading-relaxed" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
          단원 자료가 아직 등록되지 않아 사이트에 들어 있는 핵심 요약을 보여 드려요. 자료가 올라오면 이야기와 문제가 자동으로 열려요.
        </p>
      )}
      {quick.lines.length > 0 && (
        <Panel>
          <PanelHead title="핵심 요약" />
          <Bullets items={quick.lines} />
          {u.ready && (
            <Link to={`/history/practice?unit=${key}`} className="st-btn-main mt-4 w-full">
              이 단원 문제 풀기
            </Link>
          )}
        </Panel>
      )}
      {u.unit && (
        <Panel>
          <PanelHead title="이야기로 이해하기" />
          <StoryView unit={u.unit} />
        </Panel>
      )}
      {keywords.length > 0 && (
        <Panel>
          <PanelHead title="핵심 키워드" />
          <KeywordCards items={keywords} />
        </Panel>
      )}
      {relations.length > 0 && (
        <Panel>
          <PanelHead title="인물과 사건의 관계" />
          <LinkFlow items={relations} />
        </Panel>
      )}
      {entries.length > 0 && (
        <Panel>
          <PanelHead title="연표" right={<Link to={`/history/timeline?era=${Math.min(9, u.def.step)}`} className="st-link min-h-0">시대 전체</Link>} />
          <TimelineList items={entries} />
        </Panel>
      )}
      {u.concepts.length > 0 && (
        <Panel>
          <PanelHead title="개념별 숙달도" sub="누르면 그 개념만 풀 수 있어요" />
          <ul>
            {u.concepts.map((m) => (
              <li key={m.key} className="border-t first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
                <Link to={`/history/practice?concept=${m.key}`} className="block py-3">
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-[16px] font-semibold">{m.c.title}</span>
                    <span className={cx('st-tag', m.status === 'mastered' ? 'st-tag-green' : m.status === 'weak' ? 'st-tag-red' : '')}>{STATUS_LABEL[m.status]}</span>
                  </span>
                  <Meter className="mt-2" label={`숙달도 ${Math.round(m.mastery * 100)}%`} parts={[{ value: m.mastery, color: m.status === 'weak' ? 'var(--st-red)' : 'var(--st-green)' }]} />
                  <span className="st-sub mt-1.5 block text-[14px]">
                    {m.attempts ? `Level ${m.verified || 1}까지 확인, ` : ''}
                    {m.reasons[0] ?? m.c.summary}
                    {m.due ? `, ${fmtMD(m.due)} 복습` : ''}
                  </span>
                </Link>
                {m.c.image && <ImageFigure img={m.c.image} className="mb-3" />}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {u.unit?.source && u.unit.source !== 'builtin' && u.unit.source !== 'chatgpt' && <p className="st-sub text-[13px]">참고: {u.unit.source}</p>}
      <nav className="grid grid-cols-2 gap-2" aria-label="앞뒤 단원">
        {prev ? (
          <Link to={`/history/unit/${prev.key}`} className="st-btn !justify-start text-left">
            <ChevronLeft size={18} className="shrink-0" />
            <span className="truncate">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/history/unit/${next.key}`} className="st-btn !justify-end text-right">
            <span className="truncate">{next.title}</span>
            <ChevronRight size={18} className="shrink-0" />
          </Link>
        )}
      </nav>
    </div>
  )
}
