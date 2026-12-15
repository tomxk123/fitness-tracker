// 계정: 비밀번호 변경 · 이메일(로그인 아이디) 변경 · 비밀번호 찾기 · 재설정 링크로 새 비밀번호 정하기
import { useState, type FormEvent } from 'react'
import { CheckCircle2, Info, KeyRound, X } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { ErrorText, Field, Input } from './ui'

function Ok({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
      <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
      {children}
    </p>
  )
}

/** 새 비밀번호 정하기 — 'change'는 현재 비밀번호 확인 후, 'recovery'는 재설정 링크로 들어온 경우 */
export function PasswordForm({ mode, onDone }: { mode: 'change' | 'recovery'; onDone?: () => void }) {
  const a = useAuth()
  const [cur, setCur] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [code, setCode] = useState('')
  const [needCode, setNeedCode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    if (pw.length < 6) return setErr('새 비밀번호는 6자 이상이어야 해요.')
    if (pw !== pw2) return setErr('새 비밀번호 두 칸이 서로 달라요.')
    if (mode === 'change' && pw === cur) return setErr('지금 쓰는 비밀번호와 같아요.')
    setBusy(true)
    try {
      if (mode === 'change' && !needCode) {
        const v = await a.verifyPassword(cur)
        if (v) return setErr(v)
      }
      const r = await a.setPassword(pw, needCode ? code.trim() : undefined)
      if (r === 'NEED_CODE') {
        const s = await a.sendCode()
        if (s) return setErr(s)
        setNeedCode(true)
        setInfo('보안 설정 때문에 인증 코드가 한 번 더 필요해요. 이메일로 보낸 6자리 코드를 입력하고 다시 저장하세요.')
        return
      }
      if (r) return setErr(r)
      setDone(true)
      setCur('')
      setPw('')
      setPw2('')
      onDone?.()
    } finally {
      setBusy(false)
    }
  }

  if (done) return <Ok>비밀번호를 바꿨어요. 다음 로그인부터 새 비밀번호를 쓰세요.</Ok>
  return (
    <form onSubmit={submit} className="space-y-3">
      {mode === 'change' && (
        <Field label="현재 비밀번호">
          <Input type="password" required autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} disabled={needCode} />
        </Field>
      )}
      <Field label="새 비밀번호 (6자 이상)">
        <Input type="password" required minLength={6} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
      <Field label="새 비밀번호 한 번 더">
        <Input type="password" required minLength={6} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </Field>
      {needCode && (
        <Field label="메일로 받은 인증 코드">
          <Input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
      )}
      {info && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">{info}</p>}
      <ErrorText>{err}</ErrorText>
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? '처리 중…' : '새 비밀번호 저장'}
      </button>
    </form>
  )
}

/** 이메일(로그인 아이디) 변경 */
export function EmailForm() {
  const a = useAuth()
  const [email, setEmail] = useState('')
  const [cur, setCur] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [result, setResult] = useState<'done' | 'pending' | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    try {
      const v = await a.verifyPassword(cur)
      if (v) return setErr(v)
      const r = await a.changeEmail(email)
      if (r === 'PENDING') return setResult('pending')
      if (r) return setErr(r)
      setResult('done')
    } finally {
      setBusy(false)
    }
  }

  if (result === 'done') return <Ok>{`이메일을 ${email.trim()}(으)로 바꿨어요. 다음 로그인부터 새 이메일을 쓰세요.`}</Ok>
  if (result === 'pending')
    return (
      <div className="space-y-2 text-sm">
        <Ok>확인 메일을 보냈어요.</Ok>
        <p>메일의 확인 링크를 눌러야 변경이 끝나요. 보안 설정에 따라 <b>지금 이메일과 새 이메일 두 곳</b>에 링크가 가고, 둘 다 눌러야 할 수도 있어요.</p>
        <p className="text-xs text-zinc-500">변경이 끝나기 전까지는 지금 이메일로 로그인돼요. 메일이 안 보이면 스팸함도 확인하세요. 운동·공부 기록은 계정에 그대로 남아요.</p>
      </div>
    )
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        로그인 아이디는 이메일 주소예요. 지금: <b>{a.user?.email}</b>
      </p>
      <Field label="새 이메일">
        <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="현재 비밀번호 (본인 확인)">
        <Input type="password" required autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
      </Field>
      <ErrorText>{err}</ErrorText>
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? '처리 중…' : '이메일 변경'}
      </button>
    </form>
  )
}

/** 로그인 화면: 비밀번호 찾기 (재설정 링크 메일 보내기) */
export function ForgotForm({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const a = useAuth()
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    const r = await a.sendReset(email)
    setBusy(false)
    if (r) setErr(r)
    else setSent(true)
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 font-semibold">
        <KeyRound size={18} /> 비밀번호 찾기
      </div>
      {sent ? (
        <div className="space-y-2 text-sm">
          <Ok>{`${email.trim()}(으)로 재설정 링크를 보냈어요.`}</Ok>
          <p>가입된 주소라면 몇 분 안에 메일이 와요. 링크를 누르면 이 사이트가 열리고 새 비밀번호를 정할 수 있어요.</p>
          <p className="text-xs text-zinc-500">메일이 안 오면 스팸함을 확인하세요. 메일 발송은 시간당 횟수 제한이 있어서, 여러 번 누르면 한동안 보내지지 않을 수 있어요.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">가입한 이메일을 넣으면 비밀번호 재설정 링크를 보내 드려요.</p>
          <Field label="이메일">
            <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <ErrorText>{err}</ErrorText>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? '보내는 중…' : '재설정 링크 보내기'}
          </button>
        </form>
      )}
      <button className="btn-ghost w-full text-xs" onClick={onBack}>
        로그인으로 돌아가기
      </button>
    </div>
  )
}

/** 재설정 링크로 들어왔을 때 — 새 비밀번호를 정하기 전에는 다른 화면으로 가지 않음 */
export function RecoveryScreen() {
  const a = useAuth()
  const [done, setDone] = useState(false)
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="card w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2 font-bold">
          <KeyRound size={18} /> 새 비밀번호 정하기
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{a.user?.email} 계정의 새 비밀번호를 입력하세요.</p>
        <PasswordForm mode="recovery" onDone={() => setDone(true)} />
        {done ? (
          <button className="btn-primary w-full" onClick={a.endRecovery}>
            사이트로 가기
          </button>
        ) : (
          <button className="btn-ghost w-full text-xs" onClick={async () => { await a.signOut(); a.endRecovery() }}>
            취소하고 로그아웃
          </button>
        )}
      </div>
    </div>
  )
}

/** 메일 링크를 누르고 들어왔을 때 결과 안내 */
export function AuthNotice() {
  const a = useAuth()
  if (!a.linkNotice && !a.linkError) return null
  return (
    <div className={a.linkError ? 'flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'flex items-start gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'}>
      <Info size={16} className="mt-0.5 shrink-0" />
      <span className="flex-1">{a.linkError ?? a.linkNotice}</span>
      <button onClick={a.clearLinkMessages} aria-label="닫기">
        <X size={15} />
      </button>
    </div>
  )
}
