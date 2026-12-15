-- =====================================================================
-- 12_korean_history.sql — 한국사능력검정시험(심화) 학습 + 과목별 우선순위·목표 시간
--
--   새 테이블만 추가해요. 기존 지텔프·운동·모의고사·AI 학습 테이블과 데이터는 건드리지 않아요.
--
--   [콘텐츠 — ChatGPT가 추가]
--     kh_units        단원 (이야기식 설명 · 핵심 키워드 · 인물/사건 관계 · 타임라인 · 유물 이미지)
--     kh_concepts     핵심 개념 (숙달도·복습의 단위)
--     kh_questions    문제 (Level 1~4, 사료·이미지, 선택지별 해설, 출처)
--   [학습 기록 — 사이트가 저장]
--     kh_progress       개념별 숙달도 · 현재 난이도 · 간격 반복 단계(1·3·7·14일)
--     kh_attempts       문제 풀이 기록
--     kh_unit_progress  단원 학습 단계 (이야기 → 키워드 → 관계·타임라인 → 확인 문제)
--     kh_sessions       오늘의 학습 세션 (계획 · 진행 상태 · 학습 시간)
--     kh_settings       시험일 · 목표 점수 · 하루 학습 시간
--   [공통]
--     study_subject_prefs  과목별 우선순위 · 하루 목표 시간 · 일일 계획 자동 포함 여부
--   [확인용 뷰]
--     kh_content_status    단계별 단원·개념·레벨별 문제 수
--
-- ▶ Supabase SQL Editor에서 한 번 실행하세요. 여러 번 실행해도 안전해요.
-- =====================================================================

-- ───────── 콘텐츠 ─────────
create table if not exists public.kh_units (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unit_key     text not null check (unit_key ~ '^s([1-9]|10)_u[0-9]{1,2}$'),   -- 's{단계}_u{순서}' 예: 's1_u1'
  step         int  not null check (step between 1 and 10),
  seq          int  not null check (seq between 1 and 50),
  title        text not null check (length(btrim(title)) > 0),
  era          text not null check (length(btrim(era)) > 0),                  -- 시대 (예: '선사 시대')
  period       text,                                                          -- 시기 (예: '약 70만 년 전 ~ 기원전 8000년경')
  goal         text not null check (length(btrim(goal)) > 0),                 -- 이 단원을 마치면 할 수 있는 것
  est_minutes  int  not null default 12 check (est_minutes between 3 and 40),  -- 이야기+키워드+관계 읽는 시간
  story        text not null check (length(btrim(story)) > 0),                -- 이야기식 설명 (빈 줄로 문단, '- '로 목록, **굵게**)
  keywords     jsonb not null default '[]'::jsonb check (jsonb_typeof(keywords) = 'array'),   -- [{"term","desc","importance":1~3,"concept_key"}]
  relations    jsonb not null default '[]'::jsonb check (jsonb_typeof(relations) = 'array'),  -- [{"from","to","relation","desc"}]
  timeline     jsonb not null default '[]'::jsonb check (jsonb_typeof(timeline) = 'array'),   -- [{"year":-2333,"when":"기원전 2333년","label","desc","concept_key"}]
  images       jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array'),     -- [{"url","alt","caption","credit","license","source_url","concept_key"}]
  summary      jsonb not null default '[]'::jsonb check (jsonb_typeof(summary) = 'array'),    -- ["핵심 1", ...]
  source       text not null default 'chatgpt',
  batch        text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, unit_key)
);

create table if not exists public.kh_concepts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  concept_key  text not null check (concept_key ~ '^[a-z0-9_]{3,60}$'),   -- 영문 소문자_밑줄 예: 'gojoseon_8jo'
  unit_key     text not null,
  step         int  not null check (step between 1 and 10),
  era          text not null,
  topic        text not null,                                           -- 세부 주제 (예: '고조선의 사회')
  category     text not null check (category in ('정치','경제','사회','문화','유물·유적','인물','대외 관계')),
  title        text not null check (length(btrim(title)) > 0),
  summary      text not null check (length(btrim(summary)) > 0),       -- 1~3문장 핵심 설명
  keywords     jsonb not null default '[]'::jsonb check (jsonb_typeof(keywords) = 'array'),  -- ["8조법", "범금 8조"]
  importance   int  not null default 2 check (importance between 1 and 3),                   -- 시험 중요도 3 = 매우 자주
  related      jsonb not null default '[]'::jsonb check (jsonb_typeof(related) = 'array'),   -- 관련 개념 키
  image        jsonb check (image is null or jsonb_typeof(image) = 'object'),                -- {"url","alt","credit","license","source_url"}
  source       text not null default 'chatgpt',
  batch        text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, concept_key),
  foreign key (user_id, unit_key) references public.kh_units (user_id, unit_key) on delete cascade on update cascade
);

-- 선택지: 레벨별 개수(1→2, 2→3, 3→5, 4→5), 모두 글자가 있고 서로 달라야 함
create or replace function public.kh_choices_ok(c jsonb, lv int) returns boolean
language plpgsql immutable as $$
declare e jsonb; seen text[] := '{}'; v text; want int;
begin
  want := case lv when 1 then 2 when 2 then 3 else 5 end;
  if c is null or jsonb_typeof(c) <> 'array' or jsonb_array_length(c) <> want then return false; end if;
  for e in select * from jsonb_array_elements(c) loop
    if jsonb_typeof(e) <> 'string' then return false; end if;
    v := btrim(e #>> '{}');
    if v = '' or v = any(seen) then return false; end if;
    seen := seen || v;
  end loop;
  return true;
end $$;

create table if not exists public.kh_questions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key     text not null check (question_key ~ '^[a-z0-9_]{3,80}$'),   -- 예: 's1_u3_q01'
  concept_key      text not null,                                             -- 주 개념 (숙달도 반영)
  related_concepts jsonb not null default '[]'::jsonb check (jsonb_typeof(related_concepts) = 'array'),  -- 섞인 개념(혼합·비교 문제)
  unit_key         text not null,
  step             int  not null check (step between 1 and 10),
  era              text not null,
  topic            text not null,
  level            int  not null check (level between 1 and 4),               -- 1 개념 2지선다 · 2 키워드 3지선다 · 3 비교 5지선다 · 4 심화(사료·유물·순서) 5지선다
  importance       int  not null default 2 check (importance between 1 and 3),
  qtype            text not null check (qtype in ('concept','keyword','compare','source','artifact','order','mixed')),
  stem             text not null check (length(btrim(stem)) > 0),             -- 문제 본문
  source_text      text,                                                     -- 사료 (Level 4 사료 문제는 필수)
  image_url        text check (image_url is null or image_url ~ '^https://'),
  image_alt        text,
  image_credit     text,
  image_license    text,
  image_source_url text,
  choices          jsonb not null,
  answer           text not null,                                            -- 정답 선택지 문장 (글자까지 같게)
  hint             text not null check (length(btrim(hint)) > 0),
  explanation      text not null check (length(btrim(explanation)) > 0),     -- 정답 해설
  choice_notes     jsonb not null,                                           -- 선택지별 해설 (choices와 같은 순서·같은 개수)
  source_ref       text not null check (length(btrim(source_ref)) > 0),      -- 출처 (예: '자체 제작', '삼국지 위서 동이전 부여조 (번역·재구성)')
  source           text not null default 'chatgpt',
  batch            text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, question_key),
  check (public.kh_choices_ok(choices, level)),
  check (choices ? answer),
  check (jsonb_typeof(choice_notes) = 'array' and jsonb_array_length(choice_notes) = jsonb_array_length(choices)),
  check (qtype <> 'source' or source_text is not null),
  check (qtype <> 'artifact' or image_url is not null or source_text is not null),
  check (image_url is null or (image_credit is not null and image_source_url is not null and image_license is not null)),
  foreign key (user_id, unit_key) references public.kh_units (user_id, unit_key) on delete cascade on update cascade,
  foreign key (user_id, concept_key) references public.kh_concepts (user_id, concept_key) on delete cascade on update cascade
);
create index if not exists kh_questions_concept_idx on public.kh_questions (user_id, concept_key, level);

-- ───────── 학습 기록 ─────────
create table if not exists public.kh_progress (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  concept_key      text not null,
  level            int  not null default 1 check (level between 1 and 4),      -- 지금 출제할 난이도
  verified_level   int  not null default 0 check (verified_level between 0 and 4),  -- 새 변형 문제로 검증된 최고 레벨
  level_correct    jsonb not null default '[]'::jsonb,                          -- 현재 레벨에서 힌트 없이 맞힌 서로 다른 문제 키
  mastery          numeric(4,3) not null default 0 check (mastery between 0 and 1),
  box              int  not null default 0 check (box between 0 and 5),         -- 복습 단계 0 새 개념 · 1→1일 · 2→3일 · 3→7일 · 4→14일 · 5 장기(30일)
  next_review_on   date,
  attempts         int  not null default 0,
  correct          int  not null default 0,
  hints            int  not null default 0,
  wrong_streak     int  not null default 0,
  correct_streak   int  not null default 0,
  weak             boolean not null default false,
  last_question_key text,
  last_seen_at     timestamptz,
  last_wrong_at    timestamptz,
  first_learned_on date,
  updated_at       timestamptz not null default now(),
  unique (user_id, concept_key)
);

create table if not exists public.kh_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key text not null,
  concept_key  text not null,
  level        int  not null check (level between 1 and 4),
  correct      boolean not null,
  used_hint    boolean not null default false,
  chosen       text,
  mode         text not null check (mode in ('check','mixed','review','real','practice')),
  session_id   uuid,
  time_ms      int,
  study_date   date not null default ((now() at time zone 'Asia/Seoul')::date),
  answered_at  timestamptz not null default now()
);
create index if not exists kh_attempts_user_idx on public.kh_attempts (user_id, answered_at);

create table if not exists public.kh_unit_progress (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  unit_key     text not null,
  stage        int  not null default 0 check (stage between 0 and 4),   -- 0 시작 전 · 1 이야기 · 2 키워드 · 3 관계·타임라인 · 4 확인 문제 완료
  started_at   timestamptz,
  completed_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (user_id, unit_key)
);

create table if not exists public.kh_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  study_date   date not null default ((now() at time zone 'Asia/Seoul')::date),
  minutes      int  not null check (minutes between 5 and 180),
  plan         jsonb not null default '[]'::jsonb,       -- 오늘의 학습 항목
  state        jsonb not null default '{}'::jsonb,       -- 진행 위치 · 문제별 결과
  status       text not null default 'in_progress' check (status in ('in_progress','done')),
  seconds      int  not null default 0,                  -- 실제 학습 시간(화면을 보고 조작한 시간)
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  updated_at   timestamptz not null default now()
);
create index if not exists kh_sessions_user_idx on public.kh_sessions (user_id, study_date);

create table if not exists public.kh_settings (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_date      date,                                   -- 응시할 한능검 시험일 (비워 두면 미정)
  exam_round     text,                                   -- 예: '제82회'
  target_grade   text not null default '심화 3급',
  target_score   int  not null default 70 check (target_score between 40 and 100),
  daily_minutes  int  not null default 15 check (daily_minutes between 5 and 180),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id)
);

-- ───────── 과목별 우선순위 · 목표 시간 (지텔프 · 한국사 · AI 공통) ─────────
create table if not exists public.study_subject_prefs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_key   text not null check (subject_key in ('gtelp','korean_history','ai')),
  priority      int  not null check (priority between 1 and 9),       -- 1이 가장 먼저
  daily_minutes int  not null default 15 check (daily_minutes between 0 and 300),
  auto_plan     boolean not null default true,                         -- false면 일일 계획에서 빼고 수동으로만 시작
  updated_at    timestamptz not null default now(),
  unique (user_id, subject_key)
);

-- updated_at 자동 갱신
create or replace function public.kh_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- RLS(본인 행만) · 권한 · 소유자 자동 채움 · updated_at · Realtime
do $$
declare t text;
begin
  foreach t in array array['kh_units','kh_concepts','kh_questions','kh_progress','kh_attempts','kh_unit_progress','kh_sessions','kh_settings','study_subject_prefs'] loop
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
    if t <> 'kh_attempts' then
      execute format('drop trigger if exists trg_kh_touch on public.%I', t);
      execute format('create trigger trg_kh_touch before insert or update on public.%I for each row execute function public.kh_touch()', t);
    end if;
    if t in ('kh_units','kh_concepts','kh_questions','study_subject_prefs')
       and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- 단계별 콘텐츠 현황 (ChatGPT가 등록 후 확인)
create or replace view public.kh_content_status with (security_invoker = true) as
select
  u.step,
  count(distinct u.unit_key)::int as units,
  (select count(*) from public.kh_concepts c where c.user_id = u.user_id and c.step = u.step and c.active)::int as concepts,
  (select count(*) from public.kh_questions q where q.user_id = u.user_id and q.step = u.step and q.active and q.level = 1)::int as level1,
  (select count(*) from public.kh_questions q where q.user_id = u.user_id and q.step = u.step and q.active and q.level = 2)::int as level2,
  (select count(*) from public.kh_questions q where q.user_id = u.user_id and q.step = u.step and q.active and q.level = 3)::int as level3,
  (select count(*) from public.kh_questions q where q.user_id = u.user_id and q.step = u.step and q.active and q.level = 4)::int as level4
from public.kh_units u
where u.active
group by u.user_id, u.step;
grant select on public.kh_content_status to authenticated;

-- 개념별 문제 부족 확인 (레벨마다 2문제 이상이어야 '새 변형 문제'로 숙달을 검증할 수 있어요)
create or replace view public.kh_concept_coverage with (security_invoker = true) as
select
  c.step, c.unit_key, c.concept_key, c.title,
  count(q.*) filter (where q.level = 1)::int as level1,
  count(q.*) filter (where q.level = 2)::int as level2,
  count(q.*) filter (where q.level = 3)::int as level3,
  count(q.*) filter (where q.level = 4)::int as level4
from public.kh_concepts c
left join public.kh_questions q on q.user_id = c.user_id and q.concept_key = c.concept_key and q.active
where c.active
group by c.step, c.unit_key, c.concept_key, c.title;
grant select on public.kh_concept_coverage to authenticated;

select 'ok' as korean_history_tables;
