import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronRight, Circle, ExternalLink, PlayCircle, SkipForward } from 'lucide-react'
import { Badge, Card, PageTitle } from '../components/ui'
import { todayKST } from '../lib/date'
import { useAi } from './useAi'
import { isOptionalLesson, PROJECTS, STEP_COUNT, stepInfo } from './curriculum'
import { lk } from './engine'
import { buildLessonPrompt, buildRewritePrompt } from './gptPrompt'
import { CopyButton } from './AiHome'

const STAGE = ['개념', '비유', '예제', '한 줄씩', '확인 문제', '실습', '정리', '복습']

export default function AiStep() {
  const { n } = useParams()
  const ai = useAi()
  const step = Math.max(1, Math.min(STEP_COUNT, Number(n) || 1))
  const s = stepInfo(step)
  const lessons = ai.catalog.lessons.filter((l) => l.step === step)
  const prompt = buildLessonPrompt(step, ai.catalog, todayKST())
  const projects = PROJECTS.filter((p) => p.steps.includes(step))
  const needRewrite = lessons.filter((l) => l.source !== 'builtin' && !/^##\s/m.test(l.explanation))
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
      {s.optional && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-zinc-300 p-3 text-sm dark:border-zinc-700">
          <Badge>선택 학습</Badge>
          <span className="min-w-0 flex-1 text-zinc-600 dark:text-zinc-400">
            필요할 때 골라서 공부해요. 이 단계를 마치지 않아도 다음 단계로 진행할 수 있고, 필수 진도율에도 들어가지 않아요.{step === 1 && ' C#·Java를 다뤄 봤다면 모르는 문법이 나올 때만 찾아보면 돼요.'}
          </span>
          <Link to={`/ai/step/${step + 1}`} className="btn-outline px-2.5 py-1 text-xs">
            <SkipForward size={14} /> 건너뛰고 STEP {step + 1}로
          </Link>
        </div>
      )}
      <Card title="이 단계에서 배우는 것" sub={s.practice === 'tools' ? '개념 이해 → 용어 → 확인 문제 → 내 컴퓨터에서 도구 실습 (코드 실행 대신 터미널 명령어·체크리스트)' : '쉬운 설명 → 예제 보기·고쳐 보기 → 결과 예측·오류 찾기 문제 (직접 작성은 선택)'}>
        <div className="flex flex-wrap gap-1.5">
          {s.topics.map((t) => (
            <Badge key={t}>{t}</Badge>
          ))}
        </div>
        {s.refs && s.refs.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {s.refs.map((r) => (
              <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-blue-700 underline dark:text-blue-300">
                {r.title} <ExternalLink size={11} />
              </a>
            ))}
          </div>
        )}
      </Card>

      <Card title={`단원 ${lessons.length}개`} sub="한 단원 = 쉬운 설명 → 비유 → 예제 → 한 줄씩 → 확인 문제 → 실습 → 정리 → 다음날 복습">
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
                    {!s.optional && isOptionalLesson(l) && <Badge>선택</Badge>}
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
          {needRewrite.length > 0 && (
            <div className="mt-2">
              <CopyButton text={buildRewritePrompt(needRewrite.map((l) => l.lesson_key), todayKST())} label={`설명을 더 쉽게 고쳐 달라는 요청문 (${needRewrite.length}개 단원)`} />
              <p className="mt-1 text-[11px] text-zinc-500">왜 필요한지·언제 쓰는지·실제 개발·흐름도·용어·실습 체크리스트 구역이 없는 단원이에요. 진도와 풀이 기록은 그대로 두고 설명만 고쳐요.</p>
            </div>
          )}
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
        {step < STEP_COUNT && (
          <Link to={`/ai/step/${step + 1}`} className="btn-ghost">
            STEP {step + 1} <ChevronRight size={15} />
          </Link>
        )}
      </div>
    </div>
  )
}
