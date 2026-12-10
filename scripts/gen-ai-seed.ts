// STEP 1 기본 콘텐츠를 Supabase 등록용 SQL로 만듭니다:  npx tsx scripts/gen-ai-seed.ts
import { writeFileSync, readFileSync } from 'node:fs'
import { BUILTIN_LESSONS, BUILTIN_QUESTIONS } from '../src/ai/step1'

const q = (v: unknown): string => {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') return String(v)
  if (typeof v === 'boolean') return v ? 'true' : 'false'
  const s = typeof v === 'string' ? v : JSON.stringify(v)
  if (s.includes('$v$')) throw new Error('dollar tag in content')
  return typeof v === 'string' ? `$v$${s}$v$` : `$v$${s}$v$::jsonb`
}

const lcols = ['lesson_key', 'step', 'seq', 'title', 'goal', 'concept_key', 'est_minutes', 'explanation', 'analogy', 'example_code', 'example_output', 'line_notes', 'summary', 'ref_docs', 'source'] as const
const qcols = ['question_key', 'lesson_key', 'concept_key', 'step', 'level', 'kind', 'purpose', 'prompt', 'code', 'choices', 'answer', 'accept', 'tests', 'starter', 'hint', 'explanation', 'source'] as const
const upd = (cols: readonly string[], skip: string) => cols.filter((c) => c !== skip).map((c) => `${c} = excluded.${c}`).join(', ')

let sql = `-- =====================================================================
-- 06_ai_seed.sql — AI 공부 탭 STEP 1 기본 콘텐츠 (단원 ${BUILTIN_LESSONS.length}개 · 문제 ${BUILTIN_QUESTIONS.length}개)
-- scripts/gen-ai-seed.ts 로 자동 생성 — 사이트의 기본 콘텐츠와 같은 내용입니다.
-- user_id는 소유자 트리거가 내 계정으로 채웁니다. 다시 실행하면 source='builtin' 행만 최신 내용으로 갱신합니다.
-- =====================================================================
`
for (const l of BUILTIN_LESSONS) {
  sql += `insert into public.ai_lessons (${lcols.join(', ')}) values (${lcols.map((c) => q((l as unknown as Record<string, unknown>)[c])).join(', ')})
  on conflict (user_id, lesson_key) do update set ${upd(lcols, 'lesson_key')}, updated_at = now() where ai_lessons.source = 'builtin';\n`
}
for (const x of BUILTIN_QUESTIONS) {
  sql += `insert into public.ai_questions (${qcols.join(', ')}) values (${qcols.map((c) => q((x as unknown as Record<string, unknown>)[c])).join(', ')})
  on conflict (user_id, question_key) do update set ${upd(qcols, 'question_key')} where ai_questions.source = 'builtin';\n`
}
sql += `\nselect (select count(*) from public.ai_lessons) as lessons, (select count(*) from public.ai_questions) as questions;\n`
writeFileSync('supabase/06_ai_seed.sql', sql)
writeFileSync('supabase/ai_setup_all.sql', readFileSync('supabase/05_ai_schema.sql', 'utf8') + '\n' + sql)
console.log('ok', sql.length)
