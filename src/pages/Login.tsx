import { useState, type FormEvent } from 'react'
import { useAuth } from '../hooks/useAuth'
import { ErrorText, Field, Input } from '../components/ui'
import { AuthNotice, ForgotForm } from '../components/AccountForms'

export default function Login() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'in' | 'up' | 'forgot'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    setInfo(null)
    const r = mode === 'up' ? await signUp(email, password) : await signIn(email, password)
    setBusy(false)
    if (r === 'CONFIRM_EMAIL') setInfo('인증 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요.')
    else if (r) setErr(r)
  }

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="card w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="h-8 w-8" />
          <div>
            <h1 className="font-bold">Fitness Tracker</h1>
            <p className="text-xs text-zinc-500">로그인한 본인의 기록만 조회·수정됩니다</p>
          </div>
        </div>
        <div className="mb-3">
          <AuthNotice />
        </div>
        {mode === 'forgot' ? (
          <ForgotForm initialEmail={email} onBack={() => setMode('in')} />
        ) : (
        <>
        <form onSubmit={submit} className="space-y-3">
          <Field label="이메일">
            <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="비밀번호">
            <Input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <ErrorText>{err}</ErrorText>
          {info && <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700 dark:bg-blue-950/40 dark:text-blue-300">{info}</p>}
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? '처리 중…' : mode === 'in' ? '로그인' : '계정 만들기'}
          </button>
        </form>
        {mode === 'in' && (
          <button className="btn-ghost mt-3 w-full text-xs" onClick={() => { setErr(null); setInfo(null); setMode('forgot') }}>
            비밀번호를 잊으셨나요?
          </button>
        )}
        <button className="btn-ghost mt-1 w-full text-xs" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? '처음이신가요? 계정 만들기' : '이미 계정이 있나요? 로그인'}
        </button>
        </>
        )}
      </div>
    </div>
  )
}
