-- 13_study_coach.sql — 학습 코치(실전 숙련도·재학습·새 문제 필요량) 공유용 · 기존 테이블·기록은 지우거나 바꾸지 않음 (열·테이블·뷰 추가만)
-- 실행: Supabase SQL Editor 또는 ChatGPT(Supabase 연결)에서 한 번. 여러 번 실행해도 안전.
--
-- 바뀌는 것
--  1) study_attempts · kh_attempts 에 열 3개 추가 (모두 비어 있어도 되는 열 → 기존 행은 그대로)
--     confidence    : 답할 때 고른 확신도 sure(확실함) · unsure(헷갈림) · guess(찍음)
--     error_cause   : 오답·애매한 정답의 원인 concept · confusion · careless · time · guess_correct · unsure_correct
--     time_limit_ms : 시간 제한 연습이었으면 제한 시간(밀리초)
--  2) study_coach_state : 사이트가 계산한 개념별 상태(실전 숙련도·재학습 이유·복습일·새 문제 필요량)를 저장 → ChatGPT가 읽고 문제를 보충
--  3) 읽기 전용 뷰 3개 (본인 행만 보임, security_invoker)
--     study_coach_view          : 오늘 기준 개념별 상태 (우선순위 순)
--     study_coach_question_needs: 새 문제가 필요한 개념·레벨 (ChatGPT 매일 아침 보충 목록)
--     study_mock_wrong_items    : 회차 모의고사 + 이전 방식 문법 모의고사 오답 문항 (최근 90일)

-- 1) 확신도 · 오답 원인 · 시간 제한
alter table public.study_attempts add column if not exists confidence text check (confidence in ('sure','unsure','guess'));
alter table public.study_attempts add column if not exists error_cause text check (error_cause in ('concept','confusion','careless','time','guess_correct','unsure_correct'));
alter table public.study_attempts add column if not exists time_limit_ms int check (time_limit_ms is null or time_limit_ms between 1000 and 600000);

do $$
begin
  if to_regclass('public.kh_attempts') is not null then
    alter table public.kh_attempts add column if not exists confidence text check (confidence in ('sure','unsure','guess'));
    alter table public.kh_attempts add column if not exists error_cause text check (error_cause in ('concept','confusion','careless','time','guess_correct','unsure_correct'));
    alter table public.kh_attempts add column if not exists time_limit_ms int check (time_limit_ms is null or time_limit_ms between 1000 and 600000);
  end if;
end $$;

-- 2) 개념별 학습 상태 스냅샷 (사이트가 접속·학습할 때마다 갱신)
create table if not exists public.study_coach_state (
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject        text not null,            -- gtelp_grammar · gtelp_reading · korean_history · constitution · criminal_law · police_science
  concept_key    text not null,            -- 문법 유형 key, 독해 문항 유형, 한국사 개념 key …
  concept_title  text,
  state          text not null check (state in ('new','weak','learning','site_high','confirmed')),
  level          int check (level between 1 and 5),   -- 지금 출제하는 난이도
  target_level   int check (target_level between 1 and 5), -- 다음에 필요한 난이도 (새 문제를 만들 레벨)
  score          int check (score between 0 and 100),  -- 실전 숙련도 (null = 근거 부족 · 미측정)
  fresh_n        int not null default 0,   -- 처음 보는 문제 최근 10개
  fresh_rate     numeric(4,3),
  mock_n         int not null default 0,   -- 실전 모의고사 첫 응시 (60일)
  mock_rate      numeric(4,3),
  mixed_n        int not null default 0,   -- 유형 숨긴 혼합 새 문제 (30일)
  mixed_rate     numeric(4,3),
  practice_rate  numeric(4,3),             -- 유형을 알고 푼 연습 (30일)
  retention_rate numeric(4,3),             -- 며칠 뒤 다시 풀었을 때
  repeat_wrong   int not null default 0,   -- 2번 이상 틀리고 아직 못 맞힌 문제
  open_wrong     int not null default 0,
  due_on         date,                     -- 다음 복습일
  unseen         jsonb not null default '{}'::jsonb check (jsonb_typeof(unseen) = 'object'), -- 레벨별 아직 안 푼 문제 수 {"1":3,"2":0,…}
  need_new       int not null default 0,   -- 새로 필요한 문제 수
  need_levels    int[] not null default '{}',
  priority       numeric(4,3) not null default 0,
  reasons        text[] not null default '{}',
  next_action    text,
  error_causes   jsonb not null default '{}'::jsonb check (jsonb_typeof(error_causes) = 'object'), -- 최근 30일 원인별 횟수
  updated_at     timestamptz not null default now(),
  primary key (user_id, subject, concept_key)
);

do $$
begin
  alter table public.study_coach_state enable row level security;
  drop policy if exists own_rows on public.study_coach_state;
  create policy own_rows on public.study_coach_state for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  revoke all on public.study_coach_state from anon;
  revoke truncate, references, trigger on public.study_coach_state from authenticated;
  grant select, insert, update, delete on public.study_coach_state to authenticated;
  if to_regprocedure('public.fill_owner_user_id()') is not null then
    drop trigger if exists trg_fill_owner on public.study_coach_state;
    create trigger trg_fill_owner before insert or update on public.study_coach_state for each row execute function public.fill_owner_user_id();
  end if;
end $$;

-- 3) 뷰 (읽기 전용 · 본인 행만)
create or replace view public.study_coach_view with (security_invoker = true) as
select
  s.subject, s.concept_key, s.concept_title, s.state, s.level, s.target_level, s.score,
  s.fresh_n, s.fresh_rate, s.mock_n, s.mock_rate, s.mixed_n, s.mixed_rate, s.practice_rate, s.retention_rate,
  s.repeat_wrong, s.open_wrong, s.due_on,
  (s.due_on is not null and s.due_on <= (now() at time zone 'Asia/Seoul')::date) as due_now,
  s.unseen, s.need_new, s.need_levels, s.priority, s.reasons, s.next_action, s.error_causes, s.updated_at
from public.study_coach_state s
order by s.priority desc;
grant select on public.study_coach_view to authenticated;

create or replace view public.study_coach_question_needs with (security_invoker = true) as
select
  s.subject, s.concept_key, s.concept_title, s.state, s.level, s.target_level, s.need_new, s.need_levels,
  s.unseen, s.mock_rate, s.reasons, s.priority, s.updated_at
from public.study_coach_state s
where s.need_new > 0
order by (s.state = 'weak') desc, s.priority desc;
grant select on public.study_coach_question_needs to authenticated;

create or replace view public.study_mock_wrong_items with (security_invoker = true) as
select
  'round'::text as source, a.id as attempt_id, a.round_key, a.round_title,
  coalesce((a.submitted_at at time zone 'Asia/Seoul')::date, a.study_date) as exam_date,
  it->>'section' as section, (it->>'number')::int as number, it->>'qtype' as qtype,
  it->>'selected' as selected, it->>'answer' as answer
from public.mock_attempts a
cross join lateral jsonb_array_elements(coalesce(a.result->'items', '[]'::jsonb)) it
where a.status = 'submitted' and coalesce((it->>'correct')::boolean, false) = false
  and a.submitted_at >= now() - interval '90 days'
union all
select
  'legacy'::text, t.session_id, null, 'study_questions 문법 모의고사', t.study_date,
  'grammar', null, t.skill_key, t.selected, null
from public.study_attempts t
where t.mode = 'mock' and not t.correct and t.answered_at >= now() - interval '90 days';
grant select on public.study_mock_wrong_items to authenticated;

select 'ok' as study_coach;
