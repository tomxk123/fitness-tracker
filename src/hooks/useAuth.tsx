import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AuthError, Session, User } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '../lib/supabase'

/** 메일 링크(비밀번호 재설정 · 이메일 변경 확인)를 눌러 들어왔는지 — 주소 뒤 # 부분은 로그인 처리 후 지워지므로 처음에 읽어 둠 */
const LINK = (() => {
  if (typeof window === 'undefined') return { recovery: false, notice: null as string | null, error: null as string | null }
  const p = new URLSearchParams(window.location.hash.replace(/^#/, '') || window.location.search.replace(/^\?/, ''))
  const type = p.get('type')
  const code = p.get('error_code')
  const msg = p.get('message') ?? ''
  let error: string | null = null
  if (p.get('error') || code) error = code === 'otp_expired' ? '메일 링크가 만료됐거나 이미 사용됐어요. 다시 요청해 주세요.' : `메일 링크를 처리하지 못했어요: ${p.get('error_description') ?? code}`
  let notice: string | null = null
  if (/confirmation link accepted/i.test(msg)) notice = '이 주소는 확인됐어요. 다른 이메일 주소로 온 확인 링크도 눌러야 이메일 변경이 끝나요.'
  else if (type === 'email_change') notice = '이메일(로그인 아이디)이 변경됐어요. 이제 새 이메일로 로그인하세요.'
  else if (type === 'signup') notice = '이메일 인증이 끝났어요.'
  return { recovery: type === 'recovery', notice, error }
})()

interface AuthCtx {
  session: Session | null
  user: User | null
  loading: boolean
  /** 비밀번호 재설정 링크로 들어와 새 비밀번호를 정해야 하는 상태 */
  recovery: boolean
  endRecovery: () => void
  linkNotice: string | null
  linkError: string | null
  clearLinkMessages: () => void
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  /** 비밀번호 재설정 메일 보내기 */
  sendReset: (email: string) => Promise<string | null>
  /** 현재 비밀번호 확인 (다시 로그인해 확인) */
  verifyPassword: (password: string) => Promise<string | null>
  /** 새 비밀번호 저장 — 'NEED_CODE'면 메일로 받은 인증 코드가 필요 */
  setPassword: (password: string, nonce?: string) => Promise<string | null>
  /** 인증 코드 메일 보내기 */
  sendCode: () => Promise<string | null>
  /** 이메일 변경 — 'PENDING'이면 확인 링크를 눌러야 완료 */
  changeEmail: (email: string) => Promise<string | null>
}

const Ctx = createContext<AuthCtx | null>(null)

const KO_ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, '이메일 또는 비밀번호가 올바르지 않습니다.'],
  [/email not confirmed/i, '이메일 인증이 완료되지 않았습니다. 받은 메일의 인증 링크를 눌러 주세요.'],
  [/user already registered/i, '이미 가입된 이메일입니다. 로그인해 주세요.'],
  [/password should be at least/i, '비밀번호가 너무 짧습니다(최소 6자).'],
  [/signups? not allowed|signup is disabled/i, '회원가입이 비활성화되어 있습니다.'],
  [/rate limit/i, '요청이 너무 많습니다. 잠시 후 다시 시도하세요.'],
]
const KO_CODES: Record<string, string> = {
  invalid_credentials: '비밀번호가 올바르지 않아요.',
  same_password: '지금 쓰는 비밀번호와 같아요. 다른 비밀번호를 입력하세요.',
  weak_password: '비밀번호가 너무 약해요. 더 길게, 영문·숫자를 섞어 주세요.',
  reauthentication_not_valid: '인증 코드가 올바르지 않거나 만료됐어요. 코드를 다시 받아 주세요.',
  email_exists: '이미 다른 계정이 쓰고 있는 이메일이에요.',
  user_already_exists: '이미 다른 계정이 쓰고 있는 이메일이에요.',
  email_address_invalid: '사용할 수 없는 이메일 주소예요.',
  email_address_not_authorized: '이 주소로는 메일을 보낼 수 없어요. Supabase 기본 메일은 Supabase 조직 구성원 주소로만 보내져요 — 별도 메일 발송(SMTP) 설정이 필요해요.',
  over_email_send_rate_limit: '메일 발송 한도를 넘었어요. 1시간쯤 뒤에 다시 시도하세요.',
  over_request_rate_limit: '요청이 너무 많아요. 잠시 후 다시 시도하세요.',
  otp_expired: '링크나 코드가 만료됐어요. 다시 요청해 주세요.',
  session_not_found: '로그인이 만료됐어요. 다시 로그인한 뒤 시도하세요.',
}

function ko(msg: string): string {
  for (const [re, t] of KO_ERRORS) if (re.test(msg)) return t
  return msg
}
function koErr(e: AuthError): string {
  return (e.code && KO_CODES[e.code]) || ko(e.message)
}
const home = () => window.location.origin + import.meta.env.BASE_URL

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [recovery, setRecovery] = useState(LINK.recovery)
  const [linkNotice, setLinkNotice] = useState<string | null>(LINK.notice)
  const [linkError, setLinkError] = useState<string | null>(LINK.error)

  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value: AuthCtx = {
    session,
    user: session?.user ?? null,
    loading,
    recovery,
    endRecovery: () => setRecovery(false),
    linkNotice,
    linkError,
    clearLinkMessages: () => {
      setLinkNotice(null)
      setLinkError(null)
    },
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error ? koErr(error) : null
    },
    async signUp(email, password) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: home() },
      })
      if (error) return koErr(error)
      if (!data.session) return 'CONFIRM_EMAIL'
      return null
    },
    async signOut() {
      await supabase.auth.signOut()
    },
    async sendReset(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: home() })
      return error ? koErr(error) : null
    },
    async verifyPassword(password) {
      const email = session?.user.email
      if (!email) return '로그인 정보를 찾을 수 없어요. 다시 로그인해 주세요.'
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (!error) return null
      return error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message) ? '현재 비밀번호가 올바르지 않아요.' : koErr(error)
    },
    async setPassword(password, nonce) {
      const { error } = await supabase.auth.updateUser(nonce ? { password, nonce } : { password })
      if (!error) return null
      if (error.code === 'reauthentication_needed' || error.code === 'reauth_nonce_missing') return 'NEED_CODE'
      return koErr(error)
    },
    async sendCode() {
      const { error } = await supabase.auth.reauthenticate()
      return error ? koErr(error) : null
    },
    async changeEmail(email) {
      const next = email.trim().toLowerCase()
      if (next === session?.user.email?.toLowerCase()) return '지금 쓰는 이메일과 같아요.'
      const { data, error } = await supabase.auth.updateUser({ email: next }, { emailRedirectTo: home() })
      if (error) return koErr(error)
      return data.user?.email?.toLowerCase() === next ? null : 'PENDING'
    },
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('AuthProvider 필요')
  return c
}
