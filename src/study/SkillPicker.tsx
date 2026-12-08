import { useEffect, useMemo, useState } from 'react'
import { BookOpen, CalendarClock, CheckCircle2, Copy, Play, Sparkles } from 'lucide-react'
import { useStudy } from './useStudy'
import { useStartStudy } from './useStartStudy'
import { Badge, Card, ErrorText, Modal, Progress, cx } from '../components/ui'
import { fmtMD, todayKST } from '../lib/date'
import { CONCEPT_MAP, CURRICULUM, EXPECTED_CHOICES, LEVEL_LABEL } from './content'
import { basicRate, examRate, skillInventory, skillKey, skillScore } from './engine'
import { buildSkillGptPrompt } from './gptPrompt'

const STATUS: Record<string, { label: string; tone: 'neutral' | 'info' | 'good' | 'warn' }> = {
  new: { label: '시작 전', tone: 'neutral' },
  learning: { label: '학습 중', tone: 'info' },
  reviewing: { label: '복습 중', tone: 'warn' },
  mastered: { label: '숙달', tone: 'good' },
}

const LOW = 3 // 현재 레벨에서 남은 문제가 이보다 적으면 ChatGPT 요청 권장

/** 공부 탭: 9개 문법 유형을 직접 골라 공부 */
export default function SkillPicker() {
  const st = useStudy()
  const { startSkill, busy, err } = useStartStudy()
  const [open, setOpen] = useState<string | null>(null)
  const today = todayKST()
  const answered = useMemo(() => new Set(st.attempts.map((a) => a.question_id)), [st.attempts])

  useEffect(() => {
    if (window.location.hash === '#skills') document.getElementById('skills')?.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <section id="skills" className="scroll-mt-16">
      <Card title="유형별 선택 학습" sub="원하는 문법 유형을 골라 바로 공부해요 · 숙련도 = 레벨 35% + 최근 정답률 45% + 며칠 뒤 기억률 20%">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {CURRICULUM.map((c, i) => {
            const p = st.progress.get(skillKey(c.key))
            const inv = skillInventory(c.key, answered)
            const lvl = p?.level ?? 1
            const atLevel = inv.byLevel[lvl - 1]
            const low = atLevel.remaining < LOW
            const s = STATUS[p?.status ?? 'new']
            const due = p?.next_review_on && p.next_review_on <= today
            return (
              <div key={c.key} className="flex flex-col rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
                <button className="text-left" onClick={() => setOpen(c.key)}>
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 text-xs text-zinc-400">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug">{c.title}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {p?.weak && <Badge tone="bad">취약</Badge>}
                        {due && <Badge tone="warn">오늘 복습</Badge>}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold tabular-nums">{skillScore(p)}</div>
                      <div className="text-[10px] text-zinc-400">숙련도</div>
                    </div>
                  </div>
                  <Progress value={skillScore(p) / 100} className="mt-2" color={p?.weak ? 'var(--c-4)' : 'var(--c-strength)'} />
                  <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
                    <dt>현재 레벨</dt>
                    <dd className="text-right text-zinc-700 dark:text-zinc-300">{lvl} · {LEVEL_LABEL[lvl]}</dd>
                    <dt>남은 문제</dt>
                    <dd className={cx('text-right', low ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-zinc-700 dark:text-zinc-300')}>
                      {atLevel.remaining}개 (전체 {inv.remainingAll}/{inv.total})
                    </dd>
                    <dt>복습 예정</dt>
                    <dd className="text-right text-zinc-700 dark:text-zinc-300">{p?.next_review_on ? fmtMD(p.next_review_on) : '-'}</dd>
                    {inv.gptTotal > 0 && (
                      <>
                        <dt>ChatGPT 문제</dt>
                        <dd className="text-right text-zinc-700 dark:text-zinc-300">{inv.gptFresh}개 안 풂 / {inv.gptTotal}</dd>
                      </>
                    )}
                  </dl>
                </button>
                <div className="mt-3 flex gap-1.5">
                  <button className="btn-primary flex-1 py-2" disabled={busy} onClick={() => startSkill(c.key)}>
                    <Play size={14} /> {p && p.status !== 'new' ? '학습' : '개념부터 시작'}
                  </button>
                  <button className={cx('btn-outline px-2.5 py-2 text-xs', low && 'border-amber-400 text-amber-700 dark:text-amber-400')} onClick={() => setOpen(c.key)}>
                    {low ? '문제 부족' : '상세'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        <ErrorText>{err}</ErrorText>
      </Card>
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? CONCEPT_MAP.get(open)!.title : ''} wide>
        {open && <SkillDetail skill={open} answered={answered} />}
      </Modal>
    </section>
  )
}

function SkillDetail({ skill, answered }: { skill: string; answered: Set<string> }) {
  const st = useStudy()
  const { startSkill, busy, err } = useStartStudy()
  const [copied, setCopied] = useState(false)
  const [showPrompt, setShowPrompt] = useState(false)
  const c = CONCEPT_MAP.get(skill)!
  const p = st.progress.get(skillKey(skill))
  const inv = skillInventory(skill, answered)
  const lvl = p?.level ?? 1
  const today = todayKST()
  const prompt = useMemo(() => buildSkillGptPrompt(skill, st.progress, st.attempts, today), [skill, st.progress, st.attempts, today])
  const br = basicRate(p)
  const er = examRate(p)
  const low = inv.byLevel[lvl - 1].remaining < LOW

  // 시작에 성공하면 세션 화면으로 이동하며 이 창도 닫혀요
  const go = (opts: Parameters<typeof startSkill>[1]) => startSkill(skill, opts)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">현재 레벨</div><div className="text-lg font-semibold">{lvl}</div><div className="text-[10px] text-zinc-500">{LEVEL_LABEL[lvl]}</div></div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">숙련도</div><div className="text-lg font-semibold">{skillScore(p)}</div></div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">기초 / 실전</div><div className="text-sm font-semibold">{br != null ? `${Math.round(br * 100)}%` : '-'} / {er != null ? `${Math.round(er * 100)}%` : '-'}</div></div>
        <div className="rounded-lg bg-zinc-50 py-2 dark:bg-zinc-800/60"><div className="text-zinc-500">복습 예정</div><div className="text-sm font-semibold">{p?.next_review_on ? fmtMD(p.next_review_on) : '-'}</div></div>
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-zinc-500">레벨별 문제 (남은 문제 / 전체)</div>
        <div className="grid grid-cols-4 gap-1.5 text-center text-xs">
          {inv.byLevel.map((l) => (
            <div key={l.level} className={cx('rounded-lg border p-2', l.level === lvl ? 'border-blue-400 bg-blue-50 dark:bg-blue-950/30' : 'border-zinc-200 dark:border-zinc-800')}>
              <div className="font-semibold">레벨 {l.level}</div>
              <div className="text-[10px] text-zinc-500">보기 {EXPECTED_CHOICES[l.level]}개</div>
              <div className="mt-1 text-base font-bold tabular-nums">{l.remaining}<span className="text-xs font-normal text-zinc-400">/{l.total}</span></div>
              {l.gpt > 0 && <div className="text-[10px] text-amber-600">ChatGPT {l.gpt}</div>}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/40">
        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300"><BookOpen size={14} /> 개념 미리보기</div>
        <p className="text-sm">{c.explain[0]}</p>
        <ul className="mt-2 space-y-0.5 text-sm font-medium">
          {c.formula.slice(0, 2).map((f) => <li key={f}>{f}</li>)}
        </ul>
        <div className="mt-2 text-sm">{c.examples[0].en} <span className="text-zinc-500">— {c.examples[0].ko}</span></div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button className="btn-primary py-3" disabled={busy} onClick={() => go({})}>
          <Play size={16} /> 이 유형 학습 (8문제)
        </button>
        <button className="btn-outline py-3" disabled={busy} onClick={() => go({ concept: true })}>
          <BookOpen size={16} /> 개념 설명부터 보고 학습
        </button>
        <button className="btn-outline py-3" disabled={busy || inv.gptTotal === 0} onClick={() => go({ gptOnly: true })}>
          <Sparkles size={16} /> ChatGPT 문제만 풀기 ({inv.gptFresh}/{inv.gptTotal})
        </button>
        <button
          className={cx('btn-outline py-3', low && 'border-amber-400 text-amber-700 dark:text-amber-400')}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            } catch {
              setShowPrompt(true)
            }
          }}
        >
          {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />} {copied ? '복사됨 — ChatGPT에 붙여넣기' : `ChatGPT 문제 요청 복사 (레벨 ${lvl})`}
        </button>
      </div>
      {low && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <CalendarClock size={14} className="mt-0.5 shrink-0" />
          현재 레벨에서 안 푼 문제가 {inv.byLevel[lvl - 1].remaining}개 남았어요. 요청문을 ChatGPT에 보내면 이 유형·레벨에 맞는 새 문제가 바로 추가돼요. (그 전에는 이미 푼 문제를 다시 섞어서 내요)
        </p>
      )}
      <button className="text-xs text-zinc-500 underline" onClick={() => setShowPrompt((v) => !v)}>{showPrompt ? '요청문 닫기' : '요청문 보기'}</button>
      {showPrompt && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-3 text-[12px] dark:bg-zinc-800">{prompt}</pre>}
      <ErrorText>{err}</ErrorText>
    </div>
  )
}
