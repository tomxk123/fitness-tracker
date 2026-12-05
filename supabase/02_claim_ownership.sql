-- =====================================================================
-- 02_claim_ownership.sql  — 웹사이트에서 회원가입(계정 생성)을 마친 "후" 실행
-- 1) user_id 가 비어 있는 기존 기록(ChatGPT가 저장한 기록)을 내 계정으로 연결
-- 2) 앞으로 ChatGPT가 user_id 없이 넣는 기록도 자동으로 내 계정으로 채우는 트리거 설치
--
-- ▶ 아래 v_email 한 곳만 본인 로그인 이메일로 바꾸고 전체 실행하세요.
-- ▶ 먼저 맨 아래 [미리보기] 쿼리만 실행해서 몇 건이 연결될지 확인해도 됩니다.
-- =====================================================================
do $$
declare
  v_email text := 'YOUR_EMAIL@example.com';   -- ← 본인 이메일로 변경
  v_uid   uuid;
  t       text;
begin
  select id into v_uid from auth.users where lower(email) = lower(v_email);
  if v_uid is null then
    raise exception '해당 이메일의 Auth 사용자가 없습니다. 웹사이트에서 먼저 회원가입하세요: %', v_email;
  end if;

  -- (1) 소유권 연결: user_id 가 NULL 인 행만 갱신 (다른 사람 소유 행은 건드리지 않음)
  --     strength_logs / running_logs 는 user_id 가 없고 세션(workout_sessions) 소유자를 따라갑니다.
  foreach t in array array['workout_sessions','training_plans','body_metrics','race_records','training_goals'] loop
    execute format('update public.%I set user_id = $1 where user_id is null', t) using v_uid;
  end loop;

  -- (2) 소유자 자동 채움 트리거: user_id 가 NULL 로 들어오면 auth.uid(), 그것도 없으면(서버/ChatGPT 연동) 소유자 계정
  execute format($f$
    create or replace function public.fill_owner_user_id()
    returns trigger language plpgsql security definer set search_path = public as $b$
    begin
      if new.user_id is null then
        new.user_id := coalesce(auth.uid(), %L::uuid);
      end if;
      return new;
    end $b$;$f$, v_uid);

  foreach t in array array['workout_sessions','training_plans','body_metrics','race_records','training_goals',
                           'exercise_catalog','user_settings'] loop
    continue when to_regclass('public.' || t) is null;   -- 01 파일을 실행하지 않은 경우 건너뜀
    execute format('drop trigger if exists trg_fill_owner on public.%I', t);
    execute format('create trigger trg_fill_owner before insert or update on public.%I
                    for each row execute function public.fill_owner_user_id()', t);
  end loop;

  raise notice '완료: % 계정으로 연결했습니다.', v_email;
end $$;

-- 트리거 함수는 일반 사용자가 직접 호출할 필요가 없습니다.
revoke all on function public.fill_owner_user_id() from public, anon, authenticated;

-- [미리보기/검증] 아직 소유자가 없는 행 수 (실행 후 모두 0 이어야 정상)
select 'workout_sessions' t, count(*) from public.workout_sessions where user_id is null
union all select 'training_plans', count(*) from public.training_plans where user_id is null
union all select 'body_metrics',   count(*) from public.body_metrics   where user_id is null
union all select 'race_records',   count(*) from public.race_records   where user_id is null
union all select 'training_goals', count(*) from public.training_goals where user_id is null;
