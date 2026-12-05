import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as
  | string
  | undefined

export const supabaseConfigured = Boolean(url && key)

if (key && /service_role|sb_secret_/.test(key)) {
  // 프론트엔드에 비밀 키가 들어가는 사고를 막기 위한 안전장치
  throw new Error('Service Role / Secret 키는 프론트엔드에서 사용할 수 없습니다. Publishable 키를 사용하세요.')
}

export const supabase = createClient(url ?? 'http://invalid.local', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  realtime: { params: { eventsPerSecond: 5 } },
})
