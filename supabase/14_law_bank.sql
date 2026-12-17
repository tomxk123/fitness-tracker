-- 14_law_bank.sql — 헌법 · 형사법 · 경찰학 문제은행 (공통 구조) · 기존 테이블·기록은 건드리지 않고 새 테이블만 추가
-- 실행: Supabase SQL Editor 또는 ChatGPT(Supabase 연결)에서 한 번. 여러 번 실행해도 안전.
-- 세 과목을 같은 구조로 담아, 사이트의 공통 학습 엔진(처음 보는 문제 기준 숙련도 · 확신도 · 간격 복습)을 그대로 씀.
--
--  qb_concepts  : 개념 (조문·판례·숫자 암기 단위)
--  qb_questions : 문제 (OX · 4지선다 · 사례 적용 · 판례 · 숫자 · 조문)
--  qb_attempts  : 풀이 기록 (확신도·오답 원인·시간 제한 포함)
--  qb_progress  : 개념별 학습 상태 (레벨·복습 단계·다음 복습일)
--  뷰 qb_coverage : 과목·개념·레벨별 문제 수 (ChatGPT가 부족한 곳을 채울 때 확인)

create table if not exists public.qb_concepts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_key    text not null check (subject_key in ('constitution','criminal_law','police_science')),
  concept_key    text not null,
  area           text,                    -- 예: 기본권 총론 · 형법 총론 · 형사소송법 · 경찰행정법
  title          text not null,
  summary        text,                    -- 쉬운 한국어 핵심 정리
  law_refs       text[] not null default '{}',       -- 예: {'헌법 제37조 제2항'}
  precedent_refs text[] not null default '{}',       -- 예: {'헌재 2019헌바4'}
  numbers        jsonb not null default '[]'::jsonb check (jsonb_typeof(numbers) = 'array'), -- 숫자 암기 [{"label":"국회의원 임기","value":"4년"}]
  importance     int not null default 2 check (importance between 1 and 3),
  sort_order     int not null default 0,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, concept_key)
);

create table if not exists public.qb_questions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key   text not null default ('qb-' || replace(gen_random_uuid()::text, '-', '')),
  subject_key    text not null check (subject_key in ('constitution','criminal_law','police_science')),
  concept_key    text not null,
  level          int  not null check (level between 1 and 4),  -- 1 기초 · 2 기본 응용 · 3 실전형 · 4 유형 숨긴 혼합·고난도
  qtype          text not null check (qtype in ('ox','choice','case','precedent','number','statute')),
  stem           text not null,
  choices        jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 5),
  answer         text not null,
  explanation    text not null,
  choice_notes   jsonb not null default '[]'::jsonb check (jsonb_typeof(choice_notes) = 'array'), -- 선택지별 해설 (choices와 같은 순서)
  law_ref        text,
  precedent_ref  text,
  source_ref     text,                    -- 출처 (기출 연도·자체 제작 등)
  batch          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, question_key),
  check (choices ? answer),                                   -- 정답은 보기 중 하나와 글자까지 같아야 함
  check (qtype <> 'ox' or (jsonb_array_length(choices) = 2 and choices ? 'O' and choices ? 'X'))
);

create table if not exists public.qb_attempts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_key    text not null,
  question_key   text not null,
  concept_key    text not null,
  level          int  not null,
  mode           text not null check (mode in ('learn','review','mixed','mock','timed')),
  correct        boolean not null,
  used_hint      boolean not null default false,
  chosen         text,
  confidence     text check (confidence in ('sure','unsure','guess')),
  error_cause    text check (error_cause in ('concept','confusion','careless','time','guess_correct','unsure_correct')),
  time_ms        int,
  time_limit_ms  int,
  session_id     uuid,
  study_date     date not null default ((now() at time zone 'Asia/Seoul')::date),
  answered_at    timestamptz not null default now()
);
create index if not exists qb_attempts_user_idx on public.qb_attempts (user_id, answered_at);

create table if not exists public.qb_progress (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_key    text not null,
  concept_key    text not null,
  level          int not null default 1 check (level between 1 and 4),
  box            int not null default 0 check (box between 0 and 5),   -- 간격 복습 단계 (0·1·3·7·14·30일)
  next_review_on date,
  mastery        numeric(4,3) not null default 0,
  weak           boolean not null default false,
  attempts       int not null default 0,
  correct        int not null default 0,
  last_seen_at   timestamptz,
  updated_at     timestamptz not null default now(),
  unique (user_id, concept_key)
);

do $$
declare t text;
begin
  foreach t in array array['qb_concepts','qb_questions','qb_attempts','qb_progress'] loop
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
    if t in ('qb_concepts','qb_questions')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 과목·개념·레벨별 문제 수 (레벨마다 아직 안 푼 문제가 있어야 '처음 보는 문제'로 실력을 잴 수 있음)
create or replace view public.qb_coverage with (security_invoker = true) as
select
  c.subject_key, c.area, c.concept_key, c.title, c.importance,
  count(q.*) filter (where q.level = 1)::int as level1,
  count(q.*) filter (where q.level = 2)::int as level2,
  count(q.*) filter (where q.level = 3)::int as level3,
  count(q.*) filter (where q.level = 4)::int as level4,
  count(q.*) filter (where q.qtype = 'ox')::int as ox,
  count(q.*) filter (where q.qtype in ('case','precedent'))::int as case_precedent
from public.qb_concepts c
left join public.qb_questions q on q.user_id = c.user_id and q.concept_key = c.concept_key and q.active
where c.active
group by c.subject_key, c.area, c.concept_key, c.title, c.importance;
grant select on public.qb_coverage to authenticated;

select 'ok' as law_bank;
