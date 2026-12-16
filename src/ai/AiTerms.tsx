// AI 핵심 용어 모아 보기 — 단원 설명의 '용어 풀이'를 단계별로 모아 뜻 떠올리기 연습
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { Card, Empty, PageTitle, cx } from '../components/ui'
import { useAi } from './useAi'
import { isOptionalLesson, stepInfo } from './curriculum'
import { parseExplanation, TermCards, type Term } from './explain'

export default function AiTerms() {
  const ai = useAi()
  const [quiz, setQuiz] = useState(false)
  const [withOptional, setWithOptional] = useState(false)
  const groups = useMemo(() => {
    const m = new Map<number, { terms: Term[]; lessons: string[] }>()
    for (const l of ai.catalog.lessons) {
      if (!withOptional && isOptionalLesson(l)) continue
      const terms = parseExplanation(l.explanation).terms
      if (!terms.length) continue
      const g = m.get(l.step) ?? { terms: [], lessons: [] }
      for (const t of terms) if (!g.terms.some((x) => x.term === t.term)) g.terms.push(t)
      g.lessons.push(l.lesson_key)
      m.set(l.step, g)
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [ai.catalog, withOptional])
  if (ai.loading) return <div className="p-8 text-center text-sm text-zinc-500">불러오는 중…</div>
  const total = groups.reduce((s, [, g]) => s + g.terms.length, 0)
  return (
    <div className="space-y-4">
      <PageTitle
        title="AI 핵심 용어"
        sub={`단원 설명의 '용어 풀이'를 모았어요 · ${total}개`}
        action={
          <Link to="/ai" className="btn-ghost">
            <ArrowLeft size={16} />
            AI 공부 홈
          </Link>
        }
      />
      <div className="flex flex-wrap gap-2">
        <button className={cx('btn-outline', quiz && 'border-blue-500 text-blue-700 dark:text-blue-300')} onClick={() => setQuiz((v) => !v)}>
          {quiz ? <EyeOff size={15} /> : <Eye size={15} />} {quiz ? '뜻 가리기 켜짐 — 눌러서 확인' : '뜻 가리고 떠올려 보기'}
        </button>
        <label className="flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-400">
          <input type="checkbox" checked={withOptional} onChange={(e) => setWithOptional(e.target.checked)} />
          선택 학습(Python 문법·LangChain) 용어도 보기
        </label>
      </div>
      {groups.length === 0 ? (
        <Empty>아직 모을 용어가 없어요. 단원 설명에 '## 용어 풀이' 구역이 있으면 여기에 모여요. (단계 화면의 '설명을 더 쉽게 고쳐 달라는 요청문'으로 추가할 수 있어요)</Empty>
      ) : (
        groups.map(([step, g]) => (
          <Card key={`${step}-${quiz}`} title={`STEP ${step}. ${stepInfo(step).title}`} sub={`${g.terms.length}개`}>
            <TermCards terms={g.terms} quiz={quiz} />
          </Card>
        ))
      )}
    </div>
  )
}
