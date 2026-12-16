import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Circle, ExternalLink, Hammer } from 'lucide-react'
import { Badge, Card, Input, PageTitle, Progress, Textarea, cx } from '../components/ui'
import { fmtMD, toKstDate } from '../lib/date'
import { useAi, aiApi } from './useAi'
import { PROJECTS, stepInfo, type ProjectInfo } from './curriculum'
import { CommandLine } from './explain'
import { currentStep, projectRate } from './stats'
import { SaveStatus, useStudyClock } from './parts'
import type { AiProjectRow } from './types'

export default function AiProjects() {
  const ai = useAi()
  const { hash } = useLocation()
  const cur = currentStep(ai.catalog, ai.progress)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [hash, ai.loading])
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  return (
    <div className="space-y-4">
      <PageTitle
        title="실전 프로젝트"
        sub="배운 내용을 실제 도구로 써 보며 완성해요 (레벨 5 · 실전 적용)"
        action={
          <Link to="/ai" className="btn-ghost">
            <ArrowLeft size={16} />
            AI 공부 홈
          </Link>
        }
      />
      <p className="text-xs text-zinc-500">
        마일스톤은 직접 만들어 보고 동작을 확인한 뒤 완료로 표시하세요. 저장소·배포 주소와 메모를 남기면 다른 기기와 ChatGPT에서도 이어서 볼 수 있어요. 지금 학습 단계: STEP {cur}
      </p>
      <SaveStatus />
      <h2 className="pt-1 text-sm font-bold">AI 에이전트 도구 실습</h2>
      {PROJECTS.filter((p) => !p.optional).map((p) => (
        <ProjectCard key={p.key} p={p} row={ai.projects.get(p.key)} cur={cur} />
      ))}
      <h2 className="pt-3 text-sm font-bold">
        Python AI 앱 프로젝트 <span className="text-xs font-normal text-zinc-500">(선택 · 예전 기록 그대로)</span>
      </h2>
      {PROJECTS.filter((p) => p.optional).map((p) => (
        <ProjectCard key={p.key} p={p} row={ai.projects.get(p.key)} cur={cur} />
      ))}
    </div>
  )
}

function ProjectCard({ p, row, cur }: { p: ProjectInfo; row: AiProjectRow | undefined; cur: number }) {
  const ai = useAi()
  const [open, setOpen] = useState(!!row && row.status !== 'completed')
  const r = projectRate(p, row)
  const firstStep = Math.min(...p.milestones.map((m) => m.step || 99))
  const ready = firstStep === 99 || firstStep <= cur

  const save = (patch: Partial<AiProjectRow>) => {
    const base: AiProjectRow = row ?? { project_key: p.key, status: 'in_progress', milestones: {}, repo_url: null, demo_url: null, notes: null, completed_at: null, started_at: new Date().toISOString() }
    const next = { ...base, ...patch }
    const allDone = p.milestones.every((m) => next.milestones[m.key]?.done)
    next.status = allDone ? 'completed' : 'in_progress'
    next.completed_at = allDone ? (base.completed_at ?? new Date().toISOString()) : null
    ai.setLocalProject(next)
    ai.enqueue('프로젝트 기록', () => aiApi.upsertProject(next))
  }

  return (
    <section id={p.key} className="card scroll-mt-16">
      <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen((v) => !v)}>
        <Hammer size={20} className={r.done ? 'text-orange-500' : 'text-zinc-400'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">{p.title}</span>
            {row?.status === 'completed' ? <Badge tone="good">완성</Badge> : row ? <Badge tone="info">진행 중</Badge> : !ready ? <Badge>STEP {firstStep}부터</Badge> : null}
          </div>
          <div className="text-xs text-zinc-500">{p.desc}</div>
          <Progress value={r.rate} className="mt-2" color="var(--c-4)" />
        </div>
        <span className="text-sm tabular-nums text-zinc-500">
          {r.done}/{r.total}
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-zinc-100 p-4 dark:border-zinc-800">
          {open && row && <ProjectClock k={p.key} />}
          <ul className="space-y-2">
            {p.milestones.map((m) => {
              const st = row?.milestones?.[m.key]
              const locked = m.step > 0 && m.step > cur
              return (
                <li key={m.key} className={cx('rounded-lg border p-3', st?.done ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20' : 'border-zinc-200 dark:border-zinc-800')}>
                  <div className="flex items-start gap-2">
                    <button
                      className="mt-0.5"
                      aria-label={st?.done ? '완료 취소' : '완료로 표시'}
                      onClick={() => save({ milestones: { ...(row?.milestones ?? {}), [m.key]: st?.done ? { ...st, done: false, done_at: undefined } : { ...st, done: true, done_at: new Date().toISOString() } } })}
                    >
                      {st?.done ? <CheckCircle2 size={20} className="text-emerald-600" /> : <Circle size={20} className="text-zinc-300" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                        {m.title}
                        {m.step > 0 ? (
                          <Link to={`/ai/step/${m.step}`} className={cx('rounded px-1.5 text-[11px]', locked ? 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800' : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300')}>
                            STEP {m.step} {stepInfo(m.step).title}
                            {locked ? ' 학습 후' : ''}
                          </Link>
                        ) : (
                          <span className="rounded bg-zinc-100 px-1.5 text-[11px] text-zinc-500 dark:bg-zinc-800">추가 학습 주제</span>
                        )}
                      </div>
                      {m.commands && m.commands.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {m.commands.map((c) => (
                            <CommandLine key={c} cmd={c} />
                          ))}
                        </div>
                      )}
                      <ul className="mt-1.5 list-disc pl-4 text-xs text-zinc-600 dark:text-zinc-400">
                        {m.checklist.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                      {st?.done && st.done_at && <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">완료 {fmtMD(toKstDate(st.done_at)!)}</div>}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <ProjectFields row={row} onSave={save} />
        </div>
      )}
    </section>
  )
}

function ProjectClock({ k }: { k: string }) {
  useStudyClock('project', k) // 공부한 날 기록용 (화면에는 표시하지 않음)
  return null
}

function ProjectFields({ row, onSave }: { row: AiProjectRow | undefined; onSave: (p: Partial<AiProjectRow>) => void }) {
  const [repo, setRepo] = useState(row?.repo_url ?? '')
  const [demo, setDemo] = useState(row?.demo_url ?? '')
  const [notes, setNotes] = useState(row?.notes ?? '')
  const dirty = repo !== (row?.repo_url ?? '') || demo !== (row?.demo_url ?? '') || notes !== (row?.notes ?? '')
  return (
    <Card className="bg-zinc-50 dark:bg-zinc-900/50">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs text-zinc-500">
          GitHub 저장소
          <Input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="https://github.com/..." />
        </label>
        <label className="text-xs text-zinc-500">
          배포 주소
          <Input value={demo} onChange={(e) => setDemo(e.target.value)} placeholder="https://..." />
        </label>
      </div>
      <label className="mt-2 block text-xs text-zinc-500">
        메모 (막힌 점, 배운 점)
        <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button className="btn-primary" disabled={!dirty} onClick={() => onSave({ repo_url: repo.trim() || null, demo_url: demo.trim() || null, notes: notes.trim() || null })}>
          저장
        </button>
        {row?.repo_url && /^https?:\/\//.test(row.repo_url) && (
          <a href={row.repo_url} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
            저장소 <ExternalLink size={12} />
          </a>
        )}
        {row?.demo_url && /^https?:\/\//.test(row.demo_url) && (
          <a href={row.demo_url} target="_blank" rel="noreferrer" className="btn-ghost text-xs">
            배포 <ExternalLink size={12} />
          </a>
        )}
      </div>
    </Card>
  )
}
