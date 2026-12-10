import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, PlayCircle } from 'lucide-react'
import { Badge, Card, PageTitle } from '../components/ui'
import { todayKST } from '../lib/date'
import { useAi } from './useAi'
import { PROJECTS, STEPS } from './curriculum'
import { lk } from './engine'
import { buildLessonPrompt } from './gptPrompt'
import { CopyButton } from './AiHome'

const STAGE = ['개념', '비유', '코드', '한 줄씩', '확인 문제', '실습', '요약', '복습']

export default function AiStep() {
  const { n } = useParams()
  const ai = useAi()
  const step = Math.max(1, Math.min(12, Number(n) || 1))
  const s = STEPS[step - 1]
  const lessons = ai.catalog.lessons.filter((l) => l.step === step)
  const prompt = buildLessonPrompt(step, ai.catalog, todayKST())
  const projects = PROJECTS.filter((p) => p.steps.includes(step))
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  return (
    <div className="space-y-4">
      <PageTitle
        title={`STEP ${step}. ${s.title}`}
        sub={s.goal}
        action={
          <Link to="/ai" className="btn-ghost">
            <ArrowLeft size={16} />
            AI 공부 홈
          </Link>
        }
      />
      <Card title="이 단계에서 배우는 것">
        <div className="flex flex-wrap gap-1.5">
          {s.topics.map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
      </Card>

      <Card title={`단원 ${lessons.length}개`} sub="한 단원 = 개념 → 비유 → 코드 → 한 줄씩 → 확인 문제 → 실습 → 요약 → 다음날 복습">
        {lessons.length === 0 ? (
          <p className="text-sm text-zinc-500">아직 이 단계의 단원이 없어요. 아래 요청문을 ChatGPT에 붙여넣으면 최신 공식 문서를 확인해 단원과 문제를 Supabase에 추가해요.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {lessons.map((l) => {
              const p = ai.progress.get(lk(l.lesson_key))
              const done = p?.status === 'completed'
              const started = !done && (p?.lesson_stage ?? 0) > 0
              return (
                <li key={l.lesson_key}>
                  <Link to={`/ai/lesson/${l.lesson_key}`} className="flex items-center gap-3 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    {done ? <CheckCircle2 className="shrink-0 text-emerald-600" size={20} /> : started ? <PlayCircle className="shrink-0 text-blue-600" size={20} /> : <Circle className="shrink-0 text-zinc-300" size={20} />}
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">
                        {l.seq}. {l.title}
                      </div>
                      <div className="truncate text-xs text-zinc-500">
                        {done ? '완료' : started ? `${STAGE[p!.lesson_stage]}까지 진행` : `약 ${l.est_minutes}분`} · {l.goal}
                      </div>
                    </div>
                    {l.source !== 'builtin' && <Badge tone="info">ChatGPT</Badge>}
                    <ChevronRight size={16} className="text-zinc-400" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
        <div className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <CopyButton text={prompt} label={lessons.length ? '다음 단원 만들기 요청문 복사' : '첫 단원 만들기 요청문 복사'} />
          <details className="mt-2">
            <summary className="cursor-pointer text-xs text-zinc-500">요청문 보기</summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>
          </details>
        </div>
      </Card>

      {projects.length > 0 && (
        <Card title="이 단계와 연결된 실전 프로젝트">
          <ul className="space-y-1 text-sm">
            {projects.map((p) => (
              <li key={p.key}>
                <Link to={`/ai/projects#${p.key}`} className="underline">
                  {p.title}
                </Link>{' '}
                <span className="text-zinc-500">— {p.desc}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex justify-between">
        {step > 1 ? (
          <Link to={`/ai/step/${step - 1}`} className="btn-ghost">
            <ArrowLeft size={15} /> STEP {step - 1}
          </Link>
        ) : (
          <span />
        )}
        {step < 12 && (
          <Link to={`/ai/step/${step + 1}`} className="btn-ghost">
            STEP {step + 1} <ChevronRight size={15} />
          </Link>
        )}
      </div>
    </div>
  )
}
