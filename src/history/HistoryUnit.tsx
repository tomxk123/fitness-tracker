// 단원 다시 보기 — 핵심 요약이 맨 위, 개념마다 쉬운 이야기와 암기 줄, 그 아래 키워드·관계·연표
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cx } from '../components/ui'
import { fmtMD } from '../lib/date'
import { STEP_MAP } from './curriculum'
import { OUTLINE } from './content/outline'
import { STATUS_LABEL, UNIT_STATUS_LABEL, type CM } from './model'
import { MustLines, PlainConcept, Story, Tip } from './learn'
import { Bullets, ImageFigure, KeywordCards, LinkFlow, StoryView, TimelineList, outlineKeywords, outlineRelations, quickLines, unitEntries } from './lesson'
import { useHistory } from './useHistory'
import { Panel, PanelHead, Problem, StatusMark, StudyTabs, Weight, useGate, weightLabel } from './ui'

/** 개념의 상태 한 단어 */
const stateOf = (m: CM): { text: string; tone: string } => (m.status === 'mastered' ? { text: STATUS_LABEL.mastered, tone: 'st-tag-green' } : m.weak ? { text: STATUS_LABEL.weak, tone: 'st-tag-red' } : m.memorized ? { text: '외움', tone: 'st-tag-green' } : { text: STATUS_LABEL[m.status], tone: '' })

/** 네 단계 가운데 통과한 단계 */
function LevelSteps({ m }: { m: CM }) {
  return (
    <span className="flex w-[72px] shrink-0 gap-[3px]" role="img" aria-label={`4단계 중 ${m.verified}단계 통과`}>
      {[1, 2, 3, 4].map((l) => (
        <span key={l} className="h-2 flex-1 rounded-[3px]" style={{ background: l <= m.verified ? 'var(--st-green)' : 'var(--st-line)' }} />
      ))}
    </span>
  )
}

function ConceptRow({ m, start }: { m: CM; start: boolean }) {
  const { catalog: cat } = useHistory()
  const [open, setOpen] = useState(start)
  const lessons = cat.lessonsOf.get(m.key) ?? []
  const st = stateOf(m)
  const left = Math.ceil(m.gate.need - m.gate.got)
  return (
    <li className="border-t first:border-t-0" style={{ borderColor: 'var(--st-line)' }}>
      <button aria-expanded={open} className="flex min-h-[60px] w-full items-center gap-3 py-3 text-left" onClick={() => setOpen((v) => !v)}>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold leading-snug">{m.c.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
            {m.attempts > 0 && <LevelSteps m={m} />}
            <span className="st-sub">{!m.attempts ? '아직 안 배웠어요' : m.verified >= 4 ? '실전 단계까지 통과' : `${m.level}단계 통과까지 확신 정답 ${Math.max(1, left)}개`}</span>
            {m.due && <span className="st-sub tabular-nums">{fmtMD(m.due)} 복습</span>}
          </span>
        </span>
        <span className={cx('st-tag', st.tone)}>{st.text}</span>
        <ChevronDown size={20} className={cx('shrink-0 transition-transform', open && 'rotate-180')} style={{ color: 'var(--st-sub)' }} aria-hidden />
      </button>
      {open && (
        <div className="space-y-5 pb-5">
          {lessons.length ? (
            lessons.map((l) => (
              <div key={l.key} className="space-y-4">
                {lessons.length > 1 && <h3 className="text-[18px] font-bold">{l.title}</h3>}
                <Story lesson={l} compact />
                <MustLines lines={l.must} />
                <Tip text={l.tip} />
              </div>
            ))
          ) : (
            <PlainConcept c={m.c} cat={cat} />
          )}
          {m.c.image && <ImageFigure img={m.c.image} />}
          <Link to={`/history/practice?concept=${m.key}`} className="st-btn w-full">
            이 개념 문제 풀기
          </Link>
        </div>
      )}
    </li>
  )
}

export default function HistoryUnit() {
  const { key = '' } = useParams()
  const [params] = useSearchParams()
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
      {quick.length > 0 && (
        <Panel>
          <PanelHead title="핵심 요약" />
          <Bullets items={quick} />
          {u.ready && (
            <div className="mt-4 grid grid-cols-[1.4fr_1fr] gap-2">
              <Link to={`/history/practice?unit=${key}`} className="st-btn-main px-2">
                이 단원 문제 풀기
              </Link>
              <Link to={`/history/practice?cards=${key}`} className="st-btn px-2">
                암기카드
              </Link>
            </div>
          )}
        </Panel>
      )}
      {u.concepts.length > 0 && (
        <Panel>
          <PanelHead title={`개념 ${u.concepts.length}개`} sub="누르면 쉬운 이야기와 외울 것이 펼쳐져요" />
          <ul>
            {u.concepts.map((m) => (
              <ConceptRow key={m.key} m={m} start={params.get('concept') === m.key} />
            ))}
          </ul>
        </Panel>
      )}
      {u.unit && u.unit.source !== 'site' && (
        <details className="st-panel group">
          <summary className="flex min-h-[32px] items-center text-[17px] font-bold">
            단원 전체 이야기
            <ChevronDown size={20} className="ml-auto transition-transform group-open:rotate-180" style={{ color: 'var(--st-sub)' }} aria-hidden />
          </summary>
          <div className="mt-3">
            <StoryView unit={u.unit} />
          </div>
        </details>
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
      {u.unit?.source && u.unit.source !== 'builtin' && u.unit.source !== 'chatgpt' && u.unit.source !== 'site' && <p className="st-sub text-[13px]">참고: {u.unit.source}</p>}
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
