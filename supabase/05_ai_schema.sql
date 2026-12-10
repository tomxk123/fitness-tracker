-- =====================================================================
-- 05_ai_schema.sql — AI 개발 공부 탭 전용 테이블 (추가형: 기존 운동·지텔프 테이블은 건드리지 않음)
-- 기존과 같은 방식: Supabase Auth + RLS(본인 행만), user_id 기본값 auth.uid(),
-- 소유자 자동 채움 트리거(fill_owner_user_id, 02 파일에서 생성), Realtime 게시.
-- ChatGPT(서버 연동)가 user_id 없이 넣어도 트리거가 내 계정으로 채웁니다.
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

-- [1] 학습 콘텐츠: 단원 하나 = 쉬운 설명 → 비유 → 코드 예제 → 한 줄씩 설명 → 요약
create table if not exists public.ai_lessons (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_key     text not null,                       -- 's1_l1' (STEP 1의 1번째 단원)
  step           int  not null check (step between 1 and 12),
  seq            int  not null default 1,             -- 단계 안에서의 순서
  title          text not null,
  goal           text not null,                       -- 이 단원을 마치면 할 수 있는 것
  concept_key    text not null,                       -- 'py_vars' — 문제·진도·복습을 묶는 개념 키
  est_minutes    int  not null default 15 check (est_minutes between 3 and 120),
  explanation    text not null,                       -- 쉬운 개념 설명 (빈 줄로 문단 구분, `코드`, '- ' 목록)
  analogy        text not null,                       -- 실생활 비유
  example_code   text not null,                       -- 실제 Python 코드 예제
  example_output text,                                -- 실행 결과
  line_notes     jsonb not null check (jsonb_typeof(line_notes) = 'array'),  -- [{"code": "한 줄", "note": "설명"}]
  summary        jsonb not null check (jsonb_typeof(summary) = 'array'),     -- ["핵심 1", "핵심 2"]
  ref_docs       jsonb not null default '[]'::jsonb,  -- [{"title","url","checked_on"}] 참고한 공식 문서
  source         text not null default 'chatgpt',     -- 'builtin' | 'chatgpt'
  batch          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, lesson_key)
);

-- [2] 연습 문제: 레벨 1 개념 · 2 코드 읽기 · 3 빈칸/오류 수정 · 4 직접 구현 · 5 실전 적용
create table if not exists public.ai_questions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key text not null default ('q_' || replace(gen_random_uuid()::text, '-', '')),
  lesson_key   text not null,
  concept_key  text not null,
  step         int  not null check (step between 1 and 12),
  level        int  not null check (level between 1 and 5),
  kind         text not null check (kind in ('choice','short','code')),  -- 객관식 · 단답(빈칸) · 코드 작성(자동 채점)
  purpose      text not null default 'check' check (purpose in ('check','review','practice')), -- 단원 확인 · 다음날 복습 · 추가 연습/다른 예시
  prompt       text not null,
  code         text,                                  -- 문제에 함께 보여줄 코드 (빈칸은 ___)
  choices      jsonb,                                 -- choice: ["보기1", ...] 2~5개, answer 포함
  answer       text not null,                         -- choice/short: 정답, code: 모범 답안 코드
  accept       jsonb not null default '[]'::jsonb,    -- short: 함께 인정할 답
  tests        text,                                  -- code: 채점용 assert 코드 (브라우저 격리 환경에서 실행)
  starter      text,                                  -- code: 시작 코드
  hint         text,
  explanation  text not null,                         -- 해설
  source       text not null default 'chatgpt',
  batch        text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (user_id, question_key),
  check (kind <> 'choice' or (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 5 and choices ? answer)),
  check (kind <> 'code' or tests is not null)
);
create index if not exists ai_questions_concept_idx on public.ai_questions (user_id, concept_key, level);

-- [3] 진도·이해도: 개념별(concept:키) 레벨·숙련도, 단원별(lesson:키) 진행 위치·완료
create table if not exists public.ai_progress (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key             text not null,                      -- 'concept:py_vars' | 'lesson:s1_l1'
  kind            text not null check (kind in ('concept','lesson')),
  step            int  not null default 1,
  level           int  not null default 1 check (level between 1 and 5),
  mastery         numeric not null default 0 check (mastery between 0 and 1),  -- 최근 정답 가중 평균
  attempts        int  not null default 0,
  correct         int  not null default 0,
  hint_count      int  not null default 0,
  streak          int  not null default 0,            -- 연속 정답
  wrong_streak    int  not null default 0,            -- 연속 오답
  weak            boolean not null default false,     -- 취약 개념
  status          text not null default 'new' check (status in ('new','learning','completed','mastered')),
  lesson_stage    int  not null default 0,            -- 단원 이어하기 위치 (0 개념 … 7 다음날 복습)
  completed_at    timestamptz,
  last_studied_at timestamptz,
  updated_at      timestamptz not null default now(),
  unique (user_id, key)
);

-- [4] 문제 풀이 기록
create table if not exists public.ai_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key text not null,
  lesson_key   text,
  concept_key  text not null,
  step         int,
  level        int,
  kind         text,
  mode         text not null check (mode in ('lesson','review','practice','retry')),
  answer       text,                                  -- 내가 쓴 답 (코드 문제는 작성한 코드)
  correct      boolean not null,
  self_graded  boolean not null default false,        -- 코드 실행 불가 시 스스로 채점한 경우
  used_hint    boolean not null default false,
  time_ms      int,
  study_date   date not null default (now() at time zone 'Asia/Seoul')::date,
  answered_at  timestamptz not null default now()
);
create index if not exists ai_attempts_user_idx on public.ai_attempts (user_id, answered_at desc);

-- [5] 복습 일정: 개념별 1일 → 3일 → 7일 → 14일 간격, 틀리면 1일부터 다시
create table if not exists public.ai_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_key    text not null,                          -- 'concept:py_vars'
  concept_key text not null,
  lesson_key  text,
  stage       int  not null default 1 check (stage between 1 and 4),  -- 1:+1일 2:+3일 3:+7일 4:+14일
  due_on      date not null,
  status      text not null default 'pending' check (status in ('pending','done')),
  last_result boolean,
  reason      text,                                   -- 'lesson' | 'wrong' | 'spaced'
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, item_key)
);
create index if not exists ai_reviews_due_idx on public.ai_reviews (user_id, status, due_on);

-- [6] 실전 프로젝트 진행 기록 (마일스톤 완료 여부는 milestones jsonb)
create table if not exists public.ai_projects (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_key  text not null,                         -- 'chatbot', 'summarizer', 'pdf_qa', 'personal_rag', 'tool_agent', 'assistant'
  status       text not null default 'in_progress' check (status in ('not_started','in_progress','completed')),
  milestones   jsonb not null default '{}'::jsonb,    -- {"m1": {"done": true, "done_at": "...", "note": "..."}}
  repo_url     text,
  demo_url     text,
  notes        text,
  started_at   timestamptz not null default now(),
  completed_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (user_id, project_key)
);

-- [7] 학습 시간 기록 (화면을 보며 실제로 공부한 시간만)
create table if not exists public.ai_study_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  study_date date not null default (now() at time zone 'Asia/Seoul')::date,
  activity   text not null check (activity in ('lesson','review','practice','project')),
  ref_key    text,                                    -- 단원 키·개념 키·프로젝트 키
  seconds    int  not null check (seconds between 1 and 14400),
  started_at timestamptz,
  ended_at   timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ai_study_logs_user_idx on public.ai_study_logs (user_id, study_date);

-- RLS · 권한 · 소유자 트리거 · Realtime
do $$
declare t text;
begin
  foreach t in array array['ai_lessons','ai_questions','ai_progress','ai_attempts','ai_reviews','ai_projects','ai_study_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if to_regprocedure('public.fill_owner_user_id()') is not null then
      execute format('drop trigger if exists trg_fill_owner on public.%I', t);
      execute format('create trigger trg_fill_owner before insert or update on public.%I for each row execute function public.fill_owner_user_id()', t);
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ChatGPT·사이트에서 오답 노트를 한 번에 조회하는 뷰 (호출한 사용자 권한으로 실행 → RLS 그대로 적용)
create or replace view public.ai_wrong_answers with (security_invoker = true) as
select a.answered_at, a.study_date, a.mode, a.question_key, a.lesson_key, a.concept_key, a.step, a.level, a.kind,
       q.prompt, q.code, a.answer as my_answer, q.answer as correct_answer, q.explanation, a.user_id
from public.ai_attempts a
left join public.ai_questions q on q.user_id = a.user_id and q.question_key = a.question_key
where not a.correct;
revoke all on public.ai_wrong_answers from anon;
grant select on public.ai_wrong_answers to authenticated;

select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'ai_%' order by 1;
