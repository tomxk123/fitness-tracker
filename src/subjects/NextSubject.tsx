import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { todayKST } from '../lib/date'

/** 영어 학습을 마친 뒤: 오늘 한국사를 아직 안 했으면 이어서 */
export function NextSubject() {
  const [done, setDone] = useState<boolean | null>(null)
  useEffect(() => {
    let alive = true
    supabase
      .from('kh_sessions')
      .select('status')
      .eq('study_date', todayKST())
      .eq('status', 'done')
      .limit(1)
      .then((r) => alive && setDone(r.error ? null : (r.data ?? []).length > 0))
    return () => {
      alive = false
    }
  }, [])
  if (done == null) return null
  if (done)
    return (
      <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        <CheckCircle2 size={16} /> 오늘은 한국사까지 모두 마쳤어요
      </div>
    )
  return (
    <Link to="/study" className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-base font-bold" style={{ background: 'var(--st-green)', color: 'var(--st-ongreen)' }}>
      한국사 이어서 공부하기 <ArrowRight size={18} />
    </Link>
  )
}
