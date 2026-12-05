-- =====================================================================
-- 01_additive_schema.sql  (추가형 변경만: 기존 테이블/컬럼/데이터를 삭제·변경하지 않음)
-- Supabase 대시보드 → SQL Editor 에 붙여넣고 Run.
-- 여러 번 실행해도 안전하도록 IF NOT EXISTS / 존재 확인을 사용했습니다.
-- 이 파일을 실행하지 않아도 웹사이트는 작동하지만, 아래 기능이 '추정/기본값' 모드로 동작합니다.
-- =====================================================================

-- ---------------------------------------------------------------------
-- [1] exercise_catalog : 종목별 메타데이터
--  이유) strength_logs 에는 '덤벨 한 손 기준 / 바벨 총중량' 구분, 운동 부위,
--        더블 프로그레션 목표(반복 범위·RIR·증량 단위) 컬럼이 없습니다.
--        같은 종목은 매번 같은 기준이므로 로그마다가 아니라 종목 단위로 저장합니다.
--        → ChatGPT가 strength_logs 를 지금처럼 넣어도 그대로 연동됩니다.
-- ---------------------------------------------------------------------
create table if not exists public.exercise_catalog (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise      text not null,                        -- strength_logs.exercise 와 같은 이름
  muscle_group  text check (muscle_group in ('chest','back','shoulders','biceps','triceps','legs','core','other')),
  load_basis    text check (load_basis in ('per_hand','total','single_dumbbell','machine','bodyweight')),
  rep_min       int  check (rep_min > 0),
  rep_max       int  check (rep_max > 0),
  target_rir    numeric check (target_rir >= 0),      -- 이 RIR 이상 남기고 rep_max 달성 시 증량
  increment_kg  numeric check (increment_kg > 0),
  notes         text,
  created_at    timestamptz not null default now(),
  unique (user_id, exercise)
);
alter table public.exercise_catalog enable row level security;
drop policy if exists own_rows on public.exercise_catalog;
create policy own_rows on public.exercise_catalog for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- [2] user_settings : 목표 체중, 주간 훈련 구성, 8주 블록 시작일
--  이유) 77kg 목표, 주 3/2/2 구성, 8주 프로젝트 시작일을 저장할 숫자 컬럼이 없습니다.
--        (training_goals 는 텍스트 목표용이라 계산에 쓰기 어렵습니다.)
-- ---------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id               uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  target_weight_kg      numeric default 77,
  weekly_strength       int not null default 3,
  weekly_running        int not null default 2,
  weekly_rest           int not null default 2,
  block_start_date      date,
  block_weeks           int not null default 8,
  updated_at            timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists own_rows on public.user_settings;
create policy own_rows on public.user_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- [3] running_logs.run_type : 러닝 종류 (E런/T런/인터벌/롱런/레이스)
--  이유) 러닝 종류를 저장할 컬럼이 없습니다. NULL 허용이라 기존 행에 영향 없음.
-- ---------------------------------------------------------------------
alter table public.running_logs add column if not exists run_type text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'running_logs_run_type_check') then
    alter table public.running_logs add constraint running_logs_run_type_check
      check (run_type in ('easy','tempo','interval','long','race'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- [4] training_plans.kind : 계획의 운동 종류
--  이유) 캘린더에서 근력/러닝/휴식 색상 구분과 '휴식도 달성'으로 계산하려면
--        계획의 종류가 필요합니다. workout_sessions.kind 와 같은 값 집합. NULL 허용.
-- ---------------------------------------------------------------------
alter table public.training_plans add column if not exists kind text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'training_plans_kind_check') then
    alter table public.training_plans add constraint training_plans_kind_check
      check (kind in ('strength','running','swimming','walking','rest'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- [5] training_goals.category : 목표 분류 (대회 D-day 계산용)
--  이유) 대회 기록(race_records)은 공식 기록이 필수(NOT NULL)라 미래 대회를 넣을 수 없습니다.
--        '다음 대회'는 category='race' 인 목표의 target_date 로 계산합니다. NULL 허용.
-- ---------------------------------------------------------------------
alter table public.training_goals add column if not exists category text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'training_goals_category_check') then
    alter table public.training_goals add constraint training_goals_category_check
      check (category in ('race','weight','strength','running','health','other'));
  end if;
end $$;

-- ---------------------------------------------------------------------
-- [6] Realtime 게시 등록
--  이유) 현재 supabase_realtime 게시에 등록된 테이블이 없어 변경 이벤트가 전송되지 않습니다.
--        등록하면 ChatGPT가 넣은 기록이 새로고침 없이 바로 반영됩니다. (RLS는 그대로 적용됨)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['workout_sessions','strength_logs','running_logs','training_plans',
                           'body_metrics','race_records','training_goals','exercise_catalog','user_settings']
  loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- [7] 새 테이블 권한을 기존 테이블과 같은 수준으로 (anon 접근 제거, 로그인 사용자는 CRUD만)
-- ---------------------------------------------------------------------
revoke all on public.exercise_catalog, public.user_settings from anon;
revoke truncate, references, trigger on public.exercise_catalog, public.user_settings from authenticated;

-- 확인용
select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1;
