import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, Copy, Pencil, Plus, XCircle } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useData } from '../hooks/useData'
import { Badge, Card, ErrorText, Field, Hint, Input, Modal, PageTitle } from '../components/ui'
import { CatalogForm, GoalForm } from '../components/forms'
import { EmailForm, PasswordForm } from '../components/AccountForms'
import { saveSettings } from '../lib/api'
import { fmtDateTimeKST } from '../lib/date'
import { numOrNull } from '../lib/format'
import { loadBasisOf, muscleGroupOf } from '../lib/domain'
import { GOAL_CATEGORY_LABEL, LOAD_BASIS_LABEL, MUSCLE_LABEL, type Capabilities, type TrainingGoal } from '../lib/types'

const CAP_INFO: { key: keyof Capabilities; label: string; why: string }[] = [
  { key: 'exerciseCatalog', label: 'exercise_catalog 테이블', why: '종목별 부위 · 덤벨 한 손/바벨 총중량 구분 · 더블 프로그레션 목표' },
  { key: 'userSettings', label: 'user_settings 테이블', why: '목표 체중 · 주간 구성 · 8주 블록 시작일 저장' },
  { key: 'runType', label: 'running_logs.run_type 컬럼', why: 'E런/T런/인터벌/롱런/레이스 직접 지정' },
  { key: 'planKind', label: 'training_plans.kind 컬럼', why: '캘린더 색상 · 휴식 계획 달성 계산' },
  { key: 'goalCategory', label: 'training_goals.category 컬럼', why: '대회 목표 구분 → D-day' },
]

function CopyBlock({ text }: { text: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="relative">
      <pre className="max-h-72 overflow-auto rounded-lg bg-zinc-100 p-3 pr-12 text-[11px] leading-relaxed dark:bg-zinc-800">{text}</pre>
      <button
        className="btn-ghost absolute right-1.5 top-1.5 p-1.5"
        aria-label="복사"
        onClick={async () => {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        }}
      >
        {done ? <CheckCircle2 size={15} className="text-[color:var(--good)]" /> : <Copy size={15} />}
      </button>
    </div>
  )
}

export default function Settings() {
  const { user, signOut } = useAuth()
  const d = useData()
  const [goalEdit, setGoalEdit] = useState<{ goal?: TrainingGoal } | null>(null)
  const [catEdit, setCatEdit] = useState<string | null>(null)
  const [accountEdit, setAccountEdit] = useState<'email' | 'password' | null>(null)
  const exercises = useMemo(() => [...new Set(d.strength.map((l) => l.exercise.trim()))].sort(), [d.strength])
  const allCaps = Object.values(d.caps).every(Boolean)

  const counts = [
    ['운동 세션', d.sessions.length],
    ['근력 로그', d.strength.length],
    ['러닝 로그', d.running.length],
    ['훈련 계획', d.plans.length],
    ['신체 기록', d.body.length],
    ['대회 기록', d.races.length],
    ['운동 목표', d.goals.length],
  ] as const

  const claimSql = `-- supabase/02_claim_ownership.sql 의 v_email 을 아래처럼 바꿔 실행
v_email text := '${user?.email ?? 'YOUR_EMAIL'}';`

  return (
    <div className="space-y-4">
      <PageTitle title="설정 · 연동" sub="계정 · 동기화 · 데이터 소유권 · 목표" />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="계정">
          <div className="space-y-1 text-sm">
            <div><span className="text-zinc-500">이메일 (로그인 아이디)</span> {user?.email}</div>
            {user?.new_email && <div className="text-xs text-amber-700 dark:text-amber-300">변경 대기 중: {user.new_email} — 메일의 확인 링크를 누르면 바뀌어요</div>}
            <div className="break-all text-xs text-zinc-500">user_id: {user?.id}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-outline" onClick={() => setAccountEdit('email')}>이메일 변경</button>
            <button className="btn-outline" onClick={() => setAccountEdit('password')}>비밀번호 변경</button>
            <button className="btn-ghost" onClick={signOut}>로그아웃</button>
          </div>
        </Card>

        <Card title="동기화 상태">
          <div className="space-y-1 text-sm">
            <div>
              방식:{' '}
              {d.syncMode === 'realtime' ? <Badge tone="good">Supabase Realtime 구독 중</Badge> : d.syncMode === 'polling' ? <Badge tone="warn">재조회(20초)</Badge> : d.syncMode === 'offline' ? <Badge tone="bad">오프라인</Badge> : <Badge>연결 중</Badge>}
            </div>
            <div className="text-xs text-zinc-500">마지막 동기화: {d.lastSync ? fmtDateTimeKST(d.lastSync.toISOString()) : '-'} · 탭 복귀 시 자동 재조회 · 실시간 연결 중에도 60초마다 확인</div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
            {counts.map(([k, v]) => (
              <div key={k} className="rounded-lg bg-zinc-50 py-1.5 dark:bg-zinc-800/60">
                <div className="text-zinc-500">{k}</div>
                <div className="font-semibold">{v}</div>
              </div>
            ))}
          </div>
          <button className="btn-outline mt-3" onClick={() => d.reload()}>지금 새로 불러오기</button>
        </Card>
      </div>

      <Card title="기존 데이터 소유권 연결" sub="ChatGPT가 저장한 기록은 user_id가 비어 있어 로그인해도 보이지 않습니다(RLS).">
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>이 사이트에서 계정을 만들고 로그인합니다. (완료)</li>
          <li>Supabase 대시보드 → <b>SQL Editor</b>에서 프로젝트의 <code>supabase/02_claim_ownership.sql</code>을 열고 이메일만 바꿔 실행합니다.
            <div className="mt-1.5"><CopyBlock text={claimSql} /></div>
          </li>
          <li>user_id가 <b>비어 있는 행만</b> 내 계정으로 연결되고, 이후 ChatGPT가 user_id 없이 넣는 기록도 트리거가 자동으로 내 계정으로 채웁니다.</li>
          <li>개인용이므로 Authentication → Sign In / Providers에서 <b>새 회원가입을 꺼 두는 것</b>을 권장합니다.</li>
        </ol>
        {d.sessions.length === 0 && <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">현재 이 계정으로 조회되는 운동 세션이 0건입니다 → 위 단계를 진행하세요.</p>}
      </Card>

      <Card title="데이터베이스 확장 상태" sub={allCaps ? '모든 추가 기능이 활성화되었습니다.' : 'supabase/01_additive_schema.sql 실행 시 활성화됩니다. 기존 테이블·데이터는 변경하지 않습니다.'}>
        <ul className="space-y-2">
          {CAP_INFO.map((c) => (
            <li key={c.key} className="flex items-start gap-2 text-sm">
              {d.caps[c.key] ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[color:var(--good)]" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-zinc-400" />}
              <div>
                <div className="font-medium">{c.label}</div>
                <div className="text-xs text-zinc-500">{c.why}{!d.caps[c.key] && ' — 미적용 시 이름/제목 기반 추정 또는 기본값 사용'}</div>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <SettingsForm key={JSON.stringify(d.settings)} />

      <Card title="운동 목표 · 대회" action={<button className="btn-outline px-2 py-1 text-xs" onClick={() => setGoalEdit({})}><Plus size={14} />추가</button>}>
        {d.goals.length === 0 ? (
          <p className="text-sm text-zinc-500">등록된 목표가 없습니다. 대회는 목표일(대회일)을 넣으면 대시보드에 D-day가 표시됩니다.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {d.goals.map((g) => (
              <li key={g.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    {g.title}
                    {g.category && <Badge tone="info">{GOAL_CATEGORY_LABEL[g.category]}</Badge>}
                    {!g.active && <Badge>종료</Badge>}
                  </div>
                  <div className="text-xs text-zinc-500">{g.target_date ?? '목표일 없음'}{g.details ? ` · ${g.details}` : ''}</div>
                </div>
                <button className="btn-ghost p-1.5" aria-label="수정" onClick={() => setGoalEdit({ goal: g })}><Pencil size={14} /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="종목 설정" sub="부위 · 중량 기준 · 더블 프로그레션 목표">
        {exercises.length === 0 ? (
          <p className="text-sm text-zinc-500">근력 기록이 생기면 종목이 표시됩니다.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="border-y border-zinc-100 dark:border-zinc-800">
                <tr>
                  <th className="th pl-4">종목</th>
                  <th className="th">부위</th>
                  <th className="th">중량 기준</th>
                  <th className="th">목표 반복 · RIR · 증량</th>
                  <th className="th pr-4" />
                </tr>
              </thead>
              <tbody>
                {exercises.map((n) => {
                  const row = d.catalogMap.get(n)
                  const g = muscleGroupOf(n, d.catalogMap)
                  const b = loadBasisOf(n, d.catalogMap, d.strength.filter((l) => l.exercise.trim() === n).map((l) => l.notes))
                  return (
                    <tr key={n} className="border-b border-zinc-50 last:border-0 dark:border-zinc-800/50">
                      <td className="td pl-4 font-medium">{n}</td>
                      <td className="td">{g.value ? MUSCLE_LABEL[g.value] : '-'}{g.source === 'name' && <span className="text-[10px] text-zinc-400"> (추정)</span>}</td>
                      <td className="td">{b.value ? LOAD_BASIS_LABEL[b.value] : '-'}{b.source === 'notes' && <span className="text-[10px] text-zinc-400"> (메모)</span>}</td>
                      <td className="td text-xs">{row?.rep_min && row?.rep_max ? `${row.rep_min}–${row.rep_max}회 · RIR≥${row.target_rir ?? 1} · +${row.increment_kg ?? '-'}kg` : <span className="text-zinc-400">기본값</span>}</td>
                      <td className="td pr-4 text-right">
                        <button className="btn-ghost p-1.5" disabled={!d.caps.exerciseCatalog} aria-label="편집" onClick={() => setCatEdit(n)}><Pencil size={14} /></button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {!d.caps.exerciseCatalog && <div className="mt-3"><Hint>편집하려면 01_additive_schema.sql 실행이 필요합니다.</Hint></div>}
      </Card>

      <Modal open={!!accountEdit} onClose={() => setAccountEdit(null)} title={accountEdit === 'email' ? '이메일(로그인 아이디) 변경' : '비밀번호 변경'}>
        {accountEdit === 'email' ? <EmailForm /> : accountEdit === 'password' ? <PasswordForm mode="change" /> : null}
      </Modal>
      <Modal open={!!goalEdit} onClose={() => setGoalEdit(null)} title={goalEdit?.goal ? '목표 수정' : '목표 추가'}>
        {goalEdit && <GoalForm goal={goalEdit.goal} onDone={() => setGoalEdit(null)} />}
      </Modal>
      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title={`종목 설정 · ${catEdit ?? ''}`}>
        {catEdit && <CatalogForm exercise={catEdit} row={d.catalogMap.get(catEdit)} onDone={() => setCatEdit(null)} />}
      </Modal>
    </div>
  )
}

function SettingsForm() {
  const { user } = useAuth()
  const d = useData()
  const s = d.settings
  const [tw, setTw] = useState(String(s.target_weight_kg ?? ''))
  const [ws, setWs] = useState(String(s.weekly_strength))
  const [wr, setWr] = useState(String(s.weekly_running))
  const [wrest, setWrest] = useState(String(s.weekly_rest))
  const [start, setStart] = useState(s.block_start_date ?? '')
  const [weeks, setWeeks] = useState(String(s.block_weeks))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const disabled = !d.caps.userSettings

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    setOk(false)
    try {
      await saveSettings(user!.id, {
        target_weight_kg: numOrNull(tw),
        weekly_strength: numOrNull(ws) ?? 3,
        weekly_running: numOrNull(wr) ?? 2,
        weekly_rest: numOrNull(wrest) ?? 2,
        block_start_date: start || null,
        block_weeks: numOrNull(weeks) ?? 8,
      })
      await d.reload()
      setOk(true)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="목표 · 주간 구성 · 8주 블록" sub={disabled ? '현재 요청서 값(77kg, 주 3/2/2, 8주)을 기본으로 사용 중 — 저장하려면 user_settings 테이블이 필요합니다.' : undefined}>
      <form onSubmit={submit} className="space-y-3">
        <fieldset disabled={disabled} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          <Field label="목표 체중(kg)"><Input inputMode="decimal" value={tw} onChange={(e) => setTw(e.target.value)} /></Field>
          <Field label="근력 주 n회"><Input inputMode="numeric" value={ws} onChange={(e) => setWs(e.target.value)} /></Field>
          <Field label="러닝 주 n회"><Input inputMode="numeric" value={wr} onChange={(e) => setWr(e.target.value)} /></Field>
          <Field label="완전휴식 주 n회"><Input inputMode="numeric" value={wrest} onChange={(e) => setWrest(e.target.value)} /></Field>
          <Field label="블록 시작일"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="블록 길이(주)"><Input inputMode="numeric" value={weeks} onChange={(e) => setWeeks(e.target.value)} /></Field>
        </fieldset>
        <ErrorText>{err}</ErrorText>
        <div className="flex items-center justify-end gap-2">
          {ok && <span className="text-xs text-[color:var(--good)]">저장했습니다.</span>}
          <button className="btn-primary" disabled={busy || disabled}>{busy ? '저장 중…' : '저장'}</button>
        </div>
      </form>
    </Card>
  )
}
