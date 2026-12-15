// 실전 모의고사 DB 읽기·쓰기 (mock_* 테이블, RLS로 본인 행만)
import { supabase } from '../lib/supabase'
import { todayKST } from '../lib/date'
import { modeMinutes, type MockAttempt, type MockKeyRow, type MockPassage, type MockQuestion, type MockRound, type RMode } from './mockRound'

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export const mockApi = {
  async createAttempt(r: Pick<MockRound, 'round_key' | 'title' | 'grammar_minutes' | 'reading_minutes'>, mode: RMode, planTaskId: string | null = null): Promise<MockAttempt> {
    // 시작 시각은 기기 시계 기준 (남은 시간 계산과 같은 시계를 쓰도록)
    return check(
      await supabase
        .from('mock_attempts')
        .insert({ round_key: r.round_key, round_title: r.title, mode, duration_sec: modeMinutes(r, mode) * 60, study_date: todayKST(), started_at: new Date().toISOString(), plan_task_id: planTaskId })
        .select('*')
        .single(),
    ) as MockAttempt
  },
  async getAttempt(id: string): Promise<MockAttempt | null> {
    return check(await supabase.from('mock_attempts').select('*').eq('id', id).maybeSingle()) as MockAttempt | null
  },
  async getRound(key: string): Promise<MockRound | null> {
    return check(await supabase.from('mock_rounds').select('*').eq('round_key', key).maybeSingle()) as MockRound | null
  },
  async getPassages(key: string): Promise<MockPassage[]> {
    return check(await supabase.from('mock_passages').select('id,round_key,passage_no,genre,title,body,translation').eq('round_key', key).order('passage_no')) as MockPassage[]
  },
  /** 시험 화면용: 정답·해설은 불러오지 않음 */
  async getQuestions(key: string): Promise<MockQuestion[]> {
    return check(await supabase.from('mock_questions').select('id,round_key,section,number,passage_no,qtype,stem,choices,vocab_word,paragraph_no').eq('round_key', key)) as MockQuestion[]
  },
  /** 채점·해설용 (제출 후에만 호출) */
  async getKey(key: string): Promise<MockKeyRow[]> {
    return check(await supabase.from('mock_questions').select('section,number,answer,explanation,translation').eq('round_key', key)) as MockKeyRow[]
  },
  async saveProgress(id: string, patch: Pick<MockAttempt, 'answers' | 'flagged' | 'current_key'>) {
    check(await supabase.from('mock_attempts').update(patch).eq('id', id).eq('status', 'in_progress'))
  },
  async submit(id: string, patch: Partial<MockAttempt>): Promise<MockAttempt> {
    return check(await supabase.from('mock_attempts').update(patch).eq('id', id).select('*').single()) as MockAttempt
  },
}
