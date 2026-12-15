-- =====================================================================
-- 10_mock_exam.sql — G-TELP 실전 모의고사 (회차별: 문법 26문항 + 독해 4지문 28문항)
--
--   새로 추가하는 것만 있어요. 기존 테이블·데이터는 건드리지 않아요.
--     mock_rounds      회차 (1행 = 모의고사 1회분)
--     mock_passages    독해 지문 (회차당 4개: 1 인물 · 2 기사 · 3 백과사전 · 4 비즈니스 편지)
--     mock_questions   문항 (문법 1~26, 독해 1~28 — 독해 n번은 지문 (n-1)/7+1)
--     mock_attempts    응시 기록 (답안·시간·채점 결과)
--     mock_round_status  회차별 등록 현황 확인용 뷰
--
--   문제 콘텐츠는 ChatGPT 등이 mock_rounds → mock_passages → mock_questions 순서로 INSERT 해요.
--   user_id는 비워 두면 로그인 사용자(또는 소유자 계정)로 자동 채워져요.
--
-- ▶ Supabase SQL Editor에서 한 번 실행하세요. 여러 번 실행해도 안전해요.
-- =====================================================================

-- [1] 회차
create table if not exists public.mock_rounds (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key       text not null check (round_key ~ '^[a-z0-9][a-z0-9_-]{1,39}$'),  -- 예: 'gtelp-01'
  round_no        int  not null check (round_no between 1 and 9999),                -- 화면 표시 순서 (1회, 2회 …)
  title           text not null check (length(btrim(title)) > 0),                 -- 예: 'G-TELP 실전 모의고사 1회'
  exam_type       text not null default 'gtelp_l2',
  grammar_minutes int  not null default 20 check (grammar_minutes between 5 and 120),
  reading_minutes int  not null default 40 check (reading_minutes between 5 and 120),
  description     text,
  source          text not null default 'chatgpt',
  active          boolean not null default true,                                    -- false면 목록에서 숨김
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, round_key)
);

-- [2] 독해 지문
create table if not exists public.mock_passages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key   text not null,
  passage_no  int  not null check (passage_no between 1 and 4),
  genre       text,                                                  -- 선택: biography / article / encyclopedia / letter
  title       text not null check (length(btrim(title)) > 0),
  body        text not null check (length(btrim(body)) > 0),        -- 영어 본문, 문단은 빈 줄로 구분
  translation text,                                                  -- 선택: 한국어 해석 (채점 후에만 표시)
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, round_key, passage_no),
  foreign key (user_id, round_key) references public.mock_rounds (user_id, round_key) on delete cascade on update cascade
);

-- 보기 4개: 모두 글자가 있고 서로 달라야 함
create or replace function public.mock_choices_ok(c jsonb) returns boolean
language plpgsql immutable as $$
declare e jsonb; seen text[] := '{}'; v text;
begin
  if c is null or jsonb_typeof(c) <> 'array' or jsonb_array_length(c) <> 4 then return false; end if;
  for e in select * from jsonb_array_elements(c) loop
    if jsonb_typeof(e) <> 'string' then return false; end if;
    v := btrim(e #>> '{}');
    if v = '' or v = any(seen) then return false; end if;
    seen := seen || v;
  end loop;
  return true;
end $$;

-- [3] 문항
create table if not exists public.mock_questions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key    text not null,
  section      text not null check (section in ('grammar','reading')),
  number       int  not null,                 -- 영역 안 번호: 문법 1~26, 독해 1~28
  passage_no   int,                           -- 독해만: 1~4 (비워 두면 번호로 자동 계산)
  qtype        text,                          -- 문제 유형 (아래 목록, 선택)
  stem         text not null check (length(btrim(stem)) > 0),   -- 문법: 빈칸 ___ 포함 지문 / 독해: 질문
  choices      jsonb not null check (public.mock_choices_ok(choices)),  -- ["보기 a","보기 b","보기 c","보기 d"] (a)~(d) 표시는 붙이지 않음
  answer       text not null check (answer in ('a','b','c','d')),      -- 정답 보기 기호
  explanation  text not null check (length(btrim(explanation)) > 0),   -- 해설: 정답 이유 + 오답 이유 (한국어)
  translation  text,                          -- 선택: 문항(문법 지문·독해 질문) 한국어 해석
  vocab_word   text,                          -- 선택: 어휘 문제의 대상 단어 (지문에서 강조 표시)
  paragraph_no int check (paragraph_no between 1 and 20),       -- 선택: 근거·어휘가 있는 문단 번호
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, round_key, section, number),
  check (
    (section = 'grammar' and number between 1 and 26 and passage_no is null and position('___' in stem) > 0
      and (qtype is null or qtype in ('tense_progressive','tense_perfect_prog','subj_past','subj_past_perfect','gerund_inf','suggest_demand','modal','conjunction','rel_pronoun')))
    or
    (section = 'reading' and number between 1 and 28 and passage_no = (number - 1) / 7 + 1
      and (qtype is null or qtype in ('main_idea','detail','inference','not_true','purpose','vocabulary')))
  ),
  foreign key (user_id, round_key) references public.mock_rounds (user_id, round_key) on delete cascade on update cascade,
  foreign key (user_id, round_key, passage_no) references public.mock_passages (user_id, round_key, passage_no) on delete cascade on update cascade
);
create index if not exists mock_questions_round_idx on public.mock_questions (user_id, round_key, section, number);

-- [4] 응시 기록
create table if not exists public.mock_attempts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key       text not null,              -- 회차를 지워도 기록은 남도록 외래키 없이 저장
  round_title     text,
  mode            text not null check (mode in ('full','grammar','reading')),  -- 전체(문법+독해) · 문법만 · 독해만
  status          text not null default 'in_progress' check (status in ('in_progress','submitted')),
  study_date      date not null default ((now() at time zone 'Asia/Seoul')::date),
  started_at      timestamptz not null default now(),
  duration_sec    int  not null check (duration_sec between 60 and 14400),
  answers         jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),  -- {"g1":"a","r12":"c"}
  flagged         jsonb not null default '[]'::jsonb check (jsonb_typeof(flagged) = 'array'),   -- ["g5","r3"] 나중에 다시 볼 문제
  current_key     text,
  submitted_at    timestamptz,
  auto_submitted  boolean not null default false,  -- 시간 종료로 자동 제출
  used_seconds    int,
  grammar_correct int, grammar_total int, grammar_score int,
  reading_correct int, reading_total int, reading_score int,
  total_score     int,                        -- 응시한 영역 점수의 평균
  result          jsonb,                      -- 채점 스냅샷: 문항별 정답·선택·정오, 지문·유형별 집계
  plan_task_id    uuid,                       -- 오늘의 학습 계획 항목에서 시작한 경우
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (status = 'in_progress' or submitted_at is not null)
);
create index if not exists mock_attempts_user_idx on public.mock_attempts (user_id, started_at desc);

-- updated_at 자동 갱신 · 입력값 정리 (정답 기호 소문자, 독해 지문 번호 자동 채움)
create or replace function public.mock_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_table_name = 'mock_questions' then
    new.answer := lower(regexp_replace(coalesce(new.answer, ''), '[\s().]', '', 'g'));
    if new.qtype is not null then new.qtype := lower(btrim(new.qtype)); end if;
    if new.section = 'reading' and new.passage_no is null and new.number between 1 and 28 then
      new.passage_no := (new.number - 1) / 7 + 1;
    end if;
  end if;
  return new;
end $$;

-- RLS(본인 행만) · 권한 · 소유자 자동 채움 · updated_at · Realtime
do $$
declare t text;
begin
  foreach t in array array['mock_rounds','mock_passages','mock_questions','mock_attempts'] loop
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
    execute format('drop trigger if exists trg_mock_touch on public.%I', t);
    execute format('create trigger trg_mock_touch before insert or update on public.%I for each row execute function public.mock_touch()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- [5] 회차별 등록 현황 (complete = true 여야 사이트에서 전체 응시 가능)
create or replace view public.mock_round_status with (security_invoker = true) as
select
  r.round_key,
  r.round_no,
  r.title,
  r.active,
  (select count(*) from public.mock_questions q where q.user_id = r.user_id and q.round_key = r.round_key and q.section = 'grammar')::int as grammar_questions,
  (select count(*) from public.mock_passages p where p.user_id = r.user_id and p.round_key = r.round_key)::int as passages,
  (select count(*) from public.mock_questions q where q.user_id = r.user_id and q.round_key = r.round_key and q.section = 'reading')::int as reading_questions,
  (select count(*) from public.mock_questions q where q.user_id = r.user_id and q.round_key = r.round_key and q.section = 'grammar') = 26
    and (select count(*) from public.mock_passages p where p.user_id = r.user_id and p.round_key = r.round_key) = 4
    and (select count(*) from public.mock_questions q where q.user_id = r.user_id and q.round_key = r.round_key and q.section = 'reading') = 28 as complete
from public.mock_rounds r;
grant select on public.mock_round_status to authenticated;

-- 확인: 새 테이블이 Realtime에 등록됐는지
select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'mock_%' order by 1;
