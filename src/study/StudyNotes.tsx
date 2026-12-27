import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ChevronDown, RotateCcw, XCircle } from 'lucide-react'
import { useStudy, studyApi } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { Badge, Card, Empty, PageTitle, Segmented, cx } from '../components/ui'
import { fmtMD, todayKST } from '../lib/date'
import { CONCEPT_MAP, CURRICULUM, LEVEL_LABEL, QUESTION_MAP } from './content'
import { LETTERS, cleanChoice, qtypeLabel, READING_QTYPE_LABEL } from './mockRound'
import { mockApi } from './mockApi'
import { newId } from './attemptMeta'
import { remedialBlocks } from './engine'
import type { WrongNote } from './model'

interface Content {
  stem: string
  choices: string[]
  answer: string
  why: string
  ko?: string | null
  level?: number
  passage?: number | null
}

/** 회차 모의고사 문항 내용 (오답만, 회차별로 한 번 불러옴) */
function useRoundContent(notes: WrongNote[]) {
  const keys = useMemo(() => [...new Set(notes.filter((n) => n.round).map((n) => n.round!.key))].sort().join('|'), [notes])
  const [map, setMap] = useState<Map<string, Content>>(new Map())
  const [loaded, setLoaded] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!keys) return
    let alive = true
    ;(async () => {
      try {
        const m = new Map<string, Content>()
        for (const rk of keys.split('|')) {
          const [qs, key] = await Promise.all([mockApi.getQuestions(rk), mockApi.getKey(rk)])
          for (const q of qs) {
            const k = key.find((x) => x.section === q.section && x.number === q.number)
            const ik = `${q.section === 'grammar' ? 'g' : 'r'}${q.number}`
            const choices = q.choices.map((x, i) => `(${LETTERS[i]}) ${cleanChoice(x)}`)
            // 모의고사 정답·내 답은 기호(a~d)로 저장됨 → 보기 글자로 바꿔 보여 줌
            m.set(`round:${rk}:${ik}`, { stem: q.stem, choices, answer: k ? letterText(k.answer, choices) : '', why: k?.explanation ?? '', ko: k?.translation, passage: q.passage_no })
          }
        }
        if (alive) {
          setMap(m)
          setLoaded(keys)
        }
      } catch (e) {
        if (alive) setErr(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      alive = false
    }
  }, [keys])
  return { map, err, loaded: loaded === keys }
}

const letterText = (v: string | null, choices: string[]) => {
  if (!v) return ''
  const i = LETTERS.indexOf(v.trim().toLowerCase() as (typeof LETTERS)[number])
  return i >= 0 && choices[i] ? choices[i] : v
}

const contentOf = (n: WrongNote, round: Map<string, Content>): Content | null => {
  if (n.round) return round.get(n.questionId) ?? null
  const q = QUESTION_MAP.get(n.questionId)
  return q ? { stem: q.text.replace('___', '_____'), choices: q.choices, answer: q.answer, why: q.why, ko: q.ko, level: q.level } : null
}
const skillLabel = (n: WrongNote) => (n.section === 'reading' ? `독해 · ${READING_QTYPE_LABEL[n.skill.replace('reading:', '')] ?? n.skill.replace('reading:', '')}` : CONCEPT_MAP.get(n.skill)?.title ?? qtypeLabel('grammar', n.skill))

export default function StudyNotes() {
  const st = useStudy()
  const { start, startBlocks, busy } = useStartStudy()
  const [filter, setFilter] = useState<'open' | 'all'>('open')
  const [src, setSrc] = useState<'all' | 'mock' | 'site'>('all')
  const [skill, setSkill] = useState<string>('all')
  const [touched, setTouched] = useState<Set<string>>(new Set()) // 이 화면에서 다시 푼 문제는 해결돼도 결과를 볼 수 있게 남겨 둠
  const notes = st.model.notes
  const { map: round, err, loaded } = useRoundContent(notes)
  const list = notes.filter((n) => (filter === 'all' || !n.resolved || touched.has(n.questionId)) && (skill === 'all' || n.skill === skill) && (src === 'all' || (src === 'mock' ? n.fromMock : !n.fromMock)))
  const bySkill = CURRICULUM.map((c) => ({ c, n: notes.filter((x) => x.skill === c.key && !x.resolved).length, m: notes.filter((x) => x.skill === c.key && !x.resolved && x.fromMock).length })).filter((x) => x.n > 0)
  const readingOpen = notes.filter((n) => n.section === 'reading' && !n.resolved).length
  const skillOpts = [...new Set(notes.map((n) => n.skill))]

  return (
    <div className="space-y-4">
      <PageTitle
        title="오답노트"
        sub="연습 문제 · 기존 문법 모의고사 · 회차 모의고사 오답을 한곳에 · 다시 맞히면 '해결됨'"
        action={
          <Link to="/study/english" className="btn-ghost">
            <ArrowLeft size={16} />
            영어 학습
          </Link>
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'open', label: '미해결' }, { value: 'all', label: '전체' }]} />
        <Segmented value={src} onChange={setSrc} options={[{ value: 'all', label: '모두' }, { value: 'mock', label: '모의고사' }, { value: 'site', label: '연습' }]} />
        <select className="input w-auto py-1 text-xs" value={skill} onChange={(e) => setSkill(e.target.value)}>
          <option value="all">모든 유형</option>
          {skillOpts.map((k) => (
            <option key={k} value={k}>
              {k.startsWith('reading:') ? `독해 · ${READING_QTYPE_LABEL[k.slice(8)] ?? k.slice(8)}` : CONCEPT_MAP.get(k)?.title ?? k}
            </option>
          ))}
        </select>
      </div>
      {bySkill.length > 0 && (
        <Card title="유형별 미해결 오답" sub="같은 문제를 외우기보다, 같은 유형의 '새 문제'로 다시 확인하는 게 실전 실력에 효과적이에요">
          <div className="flex flex-wrap gap-2">
            {bySkill.map(({ c, n, m }) => (
              <button key={c.key} className="btn-outline px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => (m ? startBlocks(remedialBlocks(st.model, c.key), `오답 보완 · ${c.title}`, 15) : start('retry', c.key))}>
                {c.title} {n}개{m ? ` (모의고사 ${m})` : ''} · 새 문제로 보완
              </button>
            ))}
          </div>
          {readingOpen > 0 && <p className="mt-2 text-xs text-zinc-500">독해 오답 {readingOpen}개 — 아래에서 문항별 해설을 보고, 지문은 응시 결과 화면에서 다시 볼 수 있어요.</p>}
        </Card>
      )}
      {err && <p className="text-xs text-red-600">모의고사 문항을 불러오지 못했어요: {err}</p>}
      {list.length === 0 ? (
        <Empty>{filter === 'open' ? '미해결 오답이 없어요.' : '아직 틀린 문제가 없어요.'}</Empty>
      ) : (
        <div className="space-y-3">
          {list.map((n) => (
            <NoteCard key={n.questionId} n={n} c={contentOf(n, round)} missing={!!n.round && loaded} onTry={() => setTouched((x) => new Set(x).add(n.questionId))} />
          ))}
        </div>
      )}
    </div>
  )
}

function NoteCard({ n, c, missing, onTry }: { n: WrongNote; c: Content | null; missing: boolean; onTry: () => void }) {
  const st = useStudy()
  const [open, setOpen] = useState(false)
  const [retry, setRetry] = useState<{ order: string[]; picked: string | null } | null>(null)
  const today = todayKST()
  function pick(choice: string) {
    if (!c || !retry || retry.picked) return
    onTry()
    setRetry({ ...retry, picked: choice })
    setOpen(true)
    const correct = choice === c.answer
    const stored = n.round ? LETTERS[c.choices.indexOf(choice)] ?? choice : choice
    // 오답노트에서 다시 푼 기록 (같은 문제라 숙련도에는 넣지 않고 '해결' 여부에만 씀)
    const a = {
      id: newId(),
      session_id: null,
      study_date: today,
      subject: 'english',
      skill_key: n.skill,
      question_id: n.questionId,
      card_key: null,
      mode: 'weak' as const,
      level: c.level ?? 4,
      choice_count: c.choices.length,
      selected: stored,
      correct,
      used_hint: false,
      time_ms: null,
    }
    st.addLocalAttempts([{ ...a, answered_at: new Date().toISOString() }])
    st.enqueue('오답 다시 풀기', () => studyApi.insertAttempt(a))
  }
  return (
    <div className="card p-4">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <Badge>{skillLabel(n)}</Badge>
        {c?.level && !n.round && <Badge>{LEVEL_LABEL[c.level]}</Badge>}
        <Badge tone={n.fromMock ? 'warn' : 'neutral'}>{n.where}</Badge>
        <Badge tone="bad">{n.wrongCount}번 틀림</Badge>
        {n.resolved && <Badge tone="good">해결됨</Badge>}
        <span className="ml-auto text-xs text-zinc-500">{fmtMD(n.lastDate)}</span>
      </div>
      {!c ? (
        <p className="text-sm text-zinc-500">{missing ? '이 회차의 문항 내용을 찾을 수 없어요 (회차가 삭제되었거나 바뀜) — 기록은 그대로 남아 있어요.' : '문항 불러오는 중…'}</p>
      ) : (
        <>
          {n.section === 'reading' && c.passage && <div className="mb-1 text-xs text-zinc-500">독해 지문 {c.passage}</div>}
          <p className="text-[16px] leading-relaxed">{c.stem}</p>
          {retry ? (
            <div className="mt-3 space-y-2">
              {retry.order.map((x) => {
                const isAns = x === c.answer
                const isPick = x === retry.picked
                return (
                  <button
                    key={x}
                    disabled={!!retry.picked}
                    onClick={() => pick(x)}
                    className={cx(
                      'flex w-full items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-[15px]',
                      !retry.picked && 'border-zinc-200 bg-white hover:border-blue-400 dark:border-zinc-700 dark:bg-zinc-900',
                      retry.picked && isAns && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40',
                      retry.picked && isPick && !isAns && 'border-red-500 bg-red-50 dark:bg-red-950/40',
                      retry.picked && !isAns && !isPick && 'border-zinc-200 opacity-60 dark:border-zinc-800',
                    )}
                  >
                    <span className="flex-1">{x}</span>
                    {retry.picked && isAns && <CheckCircle2 size={18} className="text-emerald-600" />}
                    {retry.picked && isPick && !isAns && <XCircle size={18} className="text-red-600" />}
                  </button>
                )
              })}
              {retry.picked && <p className={cx('text-sm font-semibold', retry.picked === c.answer ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600')}>{retry.picked === c.answer ? '정답! 해결됨으로 바뀌어요.' : '아직 헷갈려요 — 해설을 다시 보세요.'}</p>}
            </div>
          ) : (
            <div className="mt-2 space-y-1 text-sm">
              {n.lastSelected !== c.answer && (
                <div className="flex items-center gap-1.5 text-red-600 dark:text-red-400">
                  <XCircle size={15} />내 답: {n.lastSelected ? (n.round ? letterText(n.lastSelected, c.choices) : n.lastSelected) : '(빈칸)'}
                </div>
              )}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {!retry && !n.resolved && (
              <button className="btn-outline px-2.5 py-1.5 text-xs" onClick={() => setRetry({ order: [...c.choices].sort(() => Math.random() - 0.5), picked: null })}>
                <RotateCcw size={13} /> 정답 보기 전에 다시 풀기
              </button>
            )}
            <button className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => setOpen((v) => !v)}>
              정답·해설 {open ? '닫기' : '보기'} <ChevronDown size={13} className={cx('transition-transform', open && 'rotate-180')} />
            </button>
            {n.round?.attemptId && (
              <Link to={`/study/exam/${n.round.attemptId}`} className="btn-ghost px-2.5 py-1.5 text-xs">
                응시 결과 화면
              </Link>
            )}
          </div>
          {open && (
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={15} />
                정답: {c.answer}
              </div>
              {c.ko && <p className="text-sm text-zinc-500">{c.ko}</p>}
              {c.why && <p className="rounded-lg bg-zinc-50 p-2.5 text-sm dark:bg-zinc-800/60">{c.why}</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
