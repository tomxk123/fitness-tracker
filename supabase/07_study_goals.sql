-- =====================================================================
-- 07_study_goals.sql — 시험 목표 · 날짜별 학습 계획 (추가형: 기존 테이블·데이터는 건드리지 않음)
--
-- 왜 필요한가
--  · study_profile 은 시험을 1개만 저장할 수 있어서, 여러 시험 목표(이름·날짜·목표 점수·하루 공부 시간·
--    중요도·준비 상태·실제 결과)를 따로 관리하려면 별도 테이블이 필요합니다 → study_goals
--  · 오늘 계획이 공부하는 도중에 바뀌지 않도록, 그리고 다른 기기·ChatGPT에서도 같은 계획을 보고
--    지난날의 '계획 대비 실적'을 확인할 수 있도록 날짜별 계획을 저장합니다 → study_plan_days
--
-- 기존과 같은 방식: RLS(본인 행만), user_id 기본값 auth.uid(), 소유자 자동 채움 트리거, Realtime.
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

create table if not exists public.study_goals (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_name         text not null,                                   -- 'G-TELP Level 2'
  exam_type         text not null default 'gtelp' check (exam_type in ('gtelp','police','korean_history','other')),
  exam_date         date not null,
  target_score      numeric,                                         -- 합격(최소) 목표: 43
  stretch_score     numeric,                                         -- 안정적인 실전 준비 목표: 50
  max_score         numeric not null default 100,
  daily_min_minutes int  not null default 60 check (daily_min_minutes between 5 and 720),   -- 하루 공부 가능 시간(최소)
  daily_max_minutes int  not null default 90 check (daily_max_minutes between 5 and 720),   -- 하루 공부 가능 시간(최대)
  ai_daily_minutes  int  not null default 0  check (ai_daily_minutes between 0 and 240),    -- 병행하는 AI 공부 시간
  priority          int  not null default 3  check (priority between 1 and 5),              -- 시험 중요도 (5 가장 중요)
  prep_status       text not null default 'preparing' check (prep_status in ('not_started','preparing','final','taken','cancelled')),
  result_score      numeric,                                         -- 실제 시험 결과
  result_passed     boolean,
  result_note       text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check (daily_max_minutes >= daily_min_minutes)
);
create index if not exists study_goals_user_idx on public.study_goals (user_id, exam_date);

create table if not exists public.study_plan_days (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id         uuid not null references public.study_goals(id) on delete cascade,
  plan_date       date not null,
  phase           text not null,                      -- foundation · focus · final · eve · exam
  planned_minutes int  not null default 0,            -- 영어(시험 과목) 계획 시간
  ai_minutes      int  not null default 0,            -- 병행 AI 공부 계획 시간
  items           jsonb not null default '[]'::jsonb, -- [{kind, title, minutes, skills, qids, ...}]
  basis           jsonb not null default '{}'::jsonb, -- 계획을 만든 근거(취약 유형·정답률·복습 수 등)
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, goal_id, plan_date)
);

do $$
declare t text;
begin
  foreach t in array array['study_goals','study_plan_days'] loop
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

-- 첫 번째 시험 목표 (이미 있으면 넣지 않음)
insert into public.study_goals (exam_name, exam_type, exam_date, target_score, stretch_score, max_score,
                                daily_min_minutes, daily_max_minutes, ai_daily_minutes, priority, prep_status, notes)
select 'G-TELP Level 2', 'gtelp', date '2026-12-27', 43, 50, 100, 60, 90, 20, 5, 'preparing',
       '합격 목표 43점 이상 · 안정적인 실전 준비 목표 50점 이상 · 영어 하루 60~90분 · AI 공부 하루 20분 내외 병행'
where not exists (select 1 from public.study_goals where exam_name = 'G-TELP Level 2' and exam_date = date '2026-12-27');

select exam_name, exam_date, target_score, stretch_score, daily_min_minutes, daily_max_minutes, ai_daily_minutes, priority, prep_status
from public.study_goals order by exam_date;
