-- =====================================================================
-- 03_study_schema.sql — 경찰공무원 준비(학습 관리) 테이블 (추가형: 기존 운동 테이블은 건드리지 않음)
-- 운동 테이블과 같은 방식: Supabase Auth + RLS(본인 행만), user_id 기본값 auth.uid(),
-- 소유자 자동 채움 트리거(fill_owner_user_id, 02 파일에서 생성), Realtime 게시.
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

-- [1] 학습 설정: 시험일·목표 점수·하루 목표 시간
create table if not exists public.study_profile (
  user_id             uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  exam_name           text not null default '2027 경찰공무원(순경) 공채',
  exam_date           date,
  gtelp_target_score  int  not null default 50,
  gtelp_exam_date     date,
  daily_goal_minutes  int  not null default 20 check (daily_goal_minutes between 3 and 240),
  updated_at          timestamptz not null default now()
);

-- [2] 학습 상태: 문법 유형(skill)·암기 카드(card)별 레벨, 숙련도, 간격 복습 일정
create table if not exists public.study_progress (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key               text not null,                 -- 'skill:suggest_demand', 'card:postpone'
  kind              text not null check (kind in ('skill','card')),
  subject           text not null default 'english',
  level             int  not null default 1 check (level between 1 and 4),   -- 1: 2지선다 … 4: 실전형
  mastery           numeric not null default 0 check (mastery between 0 and 1), -- 최근 정답 가중 평균
  basic_attempts    int  not null default 0,       -- 기초 학습(개념·복습·약점) 풀이 수
  basic_correct     int  not null default 0,
  exam_attempts     int  not null default 0,       -- 실전(혼합·모의고사) 풀이 수 — 별도 관리
  exam_correct      int  not null default 0,
  hint_count        int  not null default 0,
  streak            int  not null default 0,       -- 연속 정답(힌트 없이)
  wrong_streak      int  not null default 0,       -- 연속 오답
  review_stage      int  not null default 0,       -- 0 미시작, 1:+1일, 2:+3일, 3:+7일, 4:+14일, 5:+30일
  next_review_on    date,
  retention_checks  int  not null default 0,       -- 며칠 뒤 복습에서의 기억 확인 횟수
  retention_correct int  not null default 0,
  weak              boolean not null default false,
  status            text not null default 'new' check (status in ('new','learning','reviewing','mastered')),
  introduced_at     timestamptz,
  last_seen_at      timestamptz,
  updated_at        timestamptz not null default now(),
  unique (user_id, key)
);
create index if not exists study_progress_review_idx on public.study_progress (user_id, next_review_on);

-- [3] 학습 세션: 모드, 실제 공부 시간, 이어하기용 진행 상태
create table if not exists public.study_sessions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  study_date      date not null default (now() at time zone 'Asia/Seoul')::date,
  mode            text not null check (mode in ('daily','m3','m5','m10','m30','m60','retry','gpt')),
  planned_minutes int,
  active_seconds  int  not null default 0,
  status          text not null default 'active' check (status in ('active','completed','abandoned')),
  state           jsonb not null default '{}'::jsonb,
  answered        int  not null default 0,
  correct         int  not null default 0,
  started_at      timestamptz not null default now(),
  last_active_at  timestamptz not null default now(),
  ended_at        timestamptz
);
create index if not exists study_sessions_user_idx on public.study_sessions (user_id, started_at desc);

-- [4] 문제별 답안 기록: 정오답, 힌트, 난이도, 선택지 수, 풀이 시간
create table if not exists public.study_attempts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id    uuid references public.study_sessions(id) on delete set null,
  study_date    date not null default (now() at time zone 'Asia/Seoul')::date,
  answered_at   timestamptz not null default now(),
  subject       text not null default 'english',
  skill_key     text not null,
  question_id   text not null,
  card_key      text,
  mode          text not null check (mode in ('learn','review','weak','practice','mock','card')),
  level         int,
  choice_count  int,
  selected      text,
  correct       boolean not null,
  used_hint     boolean not null default false,
  time_ms       int
);
create index if not exists study_attempts_user_idx on public.study_attempts (user_id, answered_at desc);

-- [5] 외부·초기 기록: 사이트 밖에서 푼 기록, 실제 시험 점수 등
create table if not exists public.study_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recorded_on date not null,
  subject     text not null default 'english',
  category    text not null,      -- practice_total / practice_grammar / practice_reading / practice_listening / basic_skill / official_score
  label       text,
  attempts    int,
  correct     int,
  score       numeric,
  notes       text,
  created_at  timestamptz not null default now()
);

-- [6] ChatGPT가 만들어 넣는 추가 문제 (사이트가 자동으로 출제에 섞어 씀)
create table if not exists public.study_questions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  skill_key  text not null,                      -- gerund_inf, suggest_demand, subj_past, subj_past_perfect, rel_pronoun, conjunction, tense_progressive, tense_perfect_prog, modal
  level      int  not null check (level between 1 and 4), -- 1: 보기 2개, 2: 보기 3개, 3: 보기 4개, 4: 실전형 긴 문장 보기 4개
  text       text not null check (position('___' in text) > 0),
  choices    jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 4),
  answer     text not null,
  hint       text,
  why        text not null,
  ko         text,
  card       text,
  source     text not null default 'chatgpt',
  batch      text,
  active     boolean not null default true,
  created_at timestamptz not null default now(),
  check (choices ? answer)
);
create index if not exists study_questions_user_idx on public.study_questions (user_id, skill_key, level);

-- RLS · 권한 · 소유자 트리거 · Realtime
do $$
declare t text;
begin
  foreach t in array array['study_profile','study_progress','study_sessions','study_attempts','study_records','study_questions'] loop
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

select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'study_%' order by 1;
