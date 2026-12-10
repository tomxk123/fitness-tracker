-- =====================================================================
-- 07_study_plan.sql — 시험 목표 기반 적응형 학습 캘린더 (추가형: 기존 운동·지텔프·AI 테이블은 건드리지 않음)
--
-- 기존 구조 확인 결과와 추가 이유
--  · study_profile 은 시험을 1개(이름·날짜·목표 점수)만 저장 → 여러 시험·중요도·준비 상태·실제 결과를 위해 study_exams
--  · 날짜별 계획을 저장할 곳이 없음 → study_daily_plans (시험·날짜당 1행, 중복 생성 방지 unique)
--  · 계획 항목을 수정·고정·완료 표시하려면 항목 단위 행이 필요 → study_plan_tasks
--  · 자동 재계산 켜기/끄기, 평일·주말 시간, 쉬는 요일, 단계별 전략(날짜 구간·집중 유형·목표 정답 수) → study_plan_settings
--  · 문제 풀이·세션·모의고사·청취/독해 결과는 기존 study_attempts · study_sessions · study_records 를 그대로 사용
--
-- 공통: RLS(본인 행만), user_id 기본값 auth.uid(), 소유자 자동 채움 트리거(fill_owner_user_id), Realtime(기기 간 동기화)
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

-- [1] 시험 목표
create table if not exists public.study_exams (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_name         text not null,
  exam_type         text not null default 'gtelp' check (exam_type in ('gtelp','police','korean_history','other')),
  exam_date         date not null,
  target_score      numeric,                    -- 합격(최소) 목표
  stretch_score     numeric,                    -- 안정적인 실전 준비 목표
  max_score         numeric not null default 100,
  daily_min_minutes int  not null default 60 check (daily_min_minutes between 5 and 720),
  daily_max_minutes int  not null default 90 check (daily_max_minutes between 5 and 720),
  ai_daily_minutes  int  not null default 0  check (ai_daily_minutes between 0 and 240),
  priority          int  not null default 3  check (priority between 1 and 5),   -- 시험 중요도 (5 최우선)
  prep_status       text not null default 'preparing' check (prep_status in ('not_started','preparing','final','taken','cancelled')),
  result_score      numeric,                    -- 실제 시험 결과 (총점)
  result_sections   jsonb not null default '{}'::jsonb,  -- {"grammar": 80, "listening": 30, "reading": 40}
  result_passed     boolean,
  result_note       text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, exam_name, exam_date),
  check (daily_max_minutes >= daily_min_minutes)
);

-- [2] 자동 계획 설정 (시험마다 1행)
create table if not exists public.study_plan_settings (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id            uuid not null references public.study_exams(id) on delete cascade,
  auto_recalc        boolean not null default true,   -- 매일·세션 종료 후 자동 재계산
  weekday_minutes    int not null default 60 check (weekday_minutes between 0 and 720),
  weekend_minutes    int not null default 90 check (weekend_minutes between 0 and 720),
  rest_weekdays      int[] not null default '{}',     -- 쉬는 요일 (0=일 … 6=토)
  strategy           jsonb not null default '{}'::jsonb, -- {"phases":[{"key","title","from","to","focus_skills","targets"}], ...}
  last_recalc_at     timestamptz,
  last_recalc_on     date,                            -- 한국시간 기준 마지막 재계산 날짜
  last_recalc_reason text,                            -- daily · session · manual · settings
  updated_at         timestamptz not null default now(),
  unique (user_id, exam_id)
);

-- [3] 날짜별 학습 계획 (시험·날짜당 1행 → 중복 생성 방지)
create table if not exists public.study_daily_plans (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exam_id         uuid not null references public.study_exams(id) on delete cascade,
  plan_date       date not null,
  phase           text not null,                 -- foundation · practice · mock · eve · exam (또는 사용자 정의)
  goal_text       text,                          -- 오늘의 학습 목표
  planned_minutes int  not null default 0,       -- 시험 과목 예상 공부 시간
  ai_minutes      int  not null default 0,       -- AI 공부 일정
  status          text not null default 'planned' check (status in ('planned','done','partial','missed')),
  locked          boolean not null default false,  -- 사용자가 고정 → 자동 재계산에서 제외
  actual_seconds  int,                           -- 지난날 마감 시 실제 공부 시간 스냅샷
  actual_attempts int,
  actual_correct  int,
  basis           jsonb not null default '{}'::jsonb, -- 계획 근거 (취약 유형·정답률·복습·부족 시간 등)
  generated_at    timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, exam_id, plan_date)
);
create index if not exists study_daily_plans_idx on public.study_daily_plans (user_id, plan_date);

-- [4] 세부 학습 항목
create table if not exists public.study_plan_tasks (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id         uuid not null references public.study_daily_plans(id) on delete cascade,
  exam_id         uuid not null references public.study_exams(id) on delete cascade,
  plan_date       date not null,
  seq             int  not null,
  kind            text not null,                 -- review · focus · learn · mixed_review · wrong · grammar_set · mock · listening · reading · full_mock · formula · ai · exam · custom
  area            text not null default 'grammar' check (area in ('grammar','listening','reading','all','ai','other')),
  title           text not null,
  skills          text[] not null default '{}',  -- 학습할 문법 유형 키
  planned_minutes int  not null default 0,
  planned_count   int,                           -- 예정 문제 수
  target_correct  int,                           -- 목표 정답 수 (예: 문법 26문제 중 24개)
  status          text not null default 'todo' check (status in ('todo','done','skipped')),
  done_at         timestamptz,
  done_source     text check (done_source in ('auto','manual')),
  result          jsonb,                         -- {"correct": 8, "total": 26}
  source          text not null default 'auto' check (source in ('auto','manual')),
  locked          boolean not null default false,  -- 사용자가 수정·고정한 항목은 재계산에서 유지
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, plan_id, seq)
);
create index if not exists study_plan_tasks_idx on public.study_plan_tasks (user_id, plan_date);

do $$
declare t text;
begin
  foreach t in array array['study_exams','study_plan_settings','study_daily_plans','study_plan_tasks'] loop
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

-- 첫 번째 시험 목표 + 현재 G-TELP 학습 전략 (이미 있으면 넣지 않음)
insert into public.study_exams (exam_name, exam_type, exam_date, target_score, stretch_score, max_score,
                                daily_min_minutes, daily_max_minutes, ai_daily_minutes, priority, prep_status, notes)
values ('G-TELP Level 2', 'gtelp', date '2026-12-27', 43, 50, 100, 60, 90, 20, 5, 'preparing',
        '합격 목표 43점 이상 · 안정적인 실전 준비 목표 50점 이상 · 영어 하루 60~90분 · AI 공부 하루 20분 내외 병행')
on conflict (user_id, exam_name, exam_date) do nothing;

insert into public.study_plan_settings (exam_id, weekday_minutes, weekend_minutes, strategy)
select e.id, 60, 90, $j${
  "version": 1,
  "phases": [
    {"key": "foundation", "title": "취약 유형 보완 · 청취/독해 진단", "from": "2026-12-10", "to": "2026-12-15",
     "focus_skills": ["gerund_inf", "rel_pronoun", "tense_perfect_prog"], "mixed_review": true, "diagnose": true},
    {"key": "practice", "title": "문법 26문제 실전 · 반복 오답", "from": "2026-12-16", "to": "2026-12-21",
     "grammar_set": true, "targets": {"grammar_correct": 24, "grammar_total": 26, "listening_correct": 8, "listening_total": 26, "reading_correct": 8, "reading_total": 28}},
    {"key": "mock", "title": "전 영역 실전 모의고사 · 취약 영역 보완", "from": "2026-12-22", "to": "2026-12-25",
     "full_mock": true, "targets": {"total_score": 50}},
    {"key": "eve", "title": "핵심 문법 공식 · 오답 복습 (새 학습 최소화)", "from": "2026-12-26", "to": "2026-12-26"},
    {"key": "exam", "title": "시험 응시", "from": "2026-12-27", "to": "2026-12-27"}
  ]
}$j$::jsonb
from public.study_exams e
where e.exam_name = 'G-TELP Level 2' and e.exam_date = date '2026-12-27'
on conflict (user_id, exam_id) do nothing;

select e.exam_name, e.exam_date, e.target_score, e.stretch_score, s.weekday_minutes, s.weekend_minutes, jsonb_array_length(s.strategy->'phases') as phases
from public.study_exams e left join public.study_plan_settings s on s.exam_id = e.id order by e.exam_date;
