import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from '../lib/supabase'

interface AuthCtx {
  session: Session | null
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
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

function ko(msg: string): string {
  for (const [re, t] of KO_ERRORS) if (re.test(msg)) return t
  return msg
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabaseConfigured)

  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const value: AuthCtx = {
    session,
    user: session?.user ?? null,
    loading,
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error ? ko(error.message) : null
    },
    async signUp(email, password) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin + import.meta.env.BASE_URL },
      })
      if (error) return ko(error.message)
      if (!data.session) return 'CONFIRM_EMAIL'
      return null
    },
    async signOut() {
      await supabase.auth.signOut()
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
