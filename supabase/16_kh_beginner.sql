-- =====================================================================
-- 16_kh_beginner.sql — 한국사 초보자 학습 시스템: 문제 보유량 기준 변경과 ChatGPT가 채울 것 계산
--
--   기존 테이블과 기록은 지우거나 바꾸지 않아요. 추가하거나 고치는 것은 아래뿐이에요.
--
--   [표 1개 추가]  kh_site_stock   사이트가 규칙으로 만드는 변형 문제의 '개수'만 적는 표 (개념마다 1행)
--       왜 필요한가: 1~3단계 변형 문제는 브라우저에서 만들어져 DB에 없어요. 개수를 적어 두지 않으면
--                    아래 뷰가 '문제가 모자라다'고 잘못 계산해서 ChatGPT가 이미 있는 문제를 또 만들게 돼요.
--   [뷰 3개 고침]  kh_concept_status   목표 보유량 1단계 8 · 2단계 8 · 3단계 5 · 4단계 4 기준으로 모자란 수를 계산
--                  kh_question_needs   약한 개념 → 배운 개념 → 곧 배울 단원 순서로 먼저 채울 것을 정함
--                  kh_unit_status      사이트 자료가 있는 단원은 '자료 준비 중'으로 세지 않음
--                  (열은 뒤에 추가만 하므로 이 뷰를 쓰던 곳은 그대로 동작해요)
--   [함수 1개 고침] kh_chatgpt_todo()   오늘 만들 문제 수(daily_quota)를 남은 날짜로 계산해서 함께 돌려줌
--
-- ▶ 먼저 15_kh_upgrade.sql 이 실행되어 있어야 해요. 여러 번 실행해도 안전해요.
-- ▶ 실행한 뒤 사이트의 공부 탭을 한 번 열면 51단원의 개념 목록과 문제 개수가 자동으로 올라가요.
-- =====================================================================

do $$
begin
  if to_regclass('public.kh_question_needs') is null then raise exception '15_kh_upgrade.sql 을 먼저 실행하세요'; end if;
end $$;

-- ───────── 1) 사이트가 만드는 문제 수 ─────────
create table if not exists public.kh_site_stock (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  concept_key text not null check (concept_key ~ '^[a-z0-9_]{3,60}$'),
  level1      int  not null default 0 check (level1 >= 0),   -- 사이트가 만들 수 있는 1단계 문제 수
  level2      int  not null default 0 check (level2 >= 0),
  level3      int  not null default 0 check (level3 >= 0),
  level4      int  not null default 0 check (level4 >= 0),
  alias_of    text,                                          -- 같은 내용이라 다른 개념과 합쳐 배우는 경우 그 개념 (문제도 그쪽으로 셈)
  updated_at  timestamptz not null default now(),
  primary key (user_id, concept_key)
);
do $$
begin
  alter table public.kh_site_stock enable row level security;
  drop policy if exists own_rows on public.kh_site_stock;
  create policy own_rows on public.kh_site_stock for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  revoke all on public.kh_site_stock from anon;
  revoke truncate, references, trigger on public.kh_site_stock from authenticated;
  grant select, insert, update, delete on public.kh_site_stock to authenticated;
  if to_regprocedure('public.fill_owner_user_id()') is not null then
    drop trigger if exists trg_fill_owner on public.kh_site_stock;
    create trigger trg_fill_owner before insert or update on public.kh_site_stock for each row execute function public.fill_owner_user_id();
  end if;
  drop trigger if exists trg_kh_touch on public.kh_site_stock;
  create trigger trg_kh_touch before insert or update on public.kh_site_stock for each row execute function public.kh_touch();
end $$;

-- ───────── 2) 개념별 상태 (열 순서는 그대로, 뒤에 site1~4 · alias_of 추가) ─────────
create or replace view public.kh_concept_status with (security_invoker = true) as
with home as (
  -- 합쳐서 배우는 개념의 문제는 기준 개념의 문제로 셈
  select c.user_id, c.concept_key, coalesce(s.alias_of, c.concept_key) as base_key
  from public.kh_concepts c left join public.kh_site_stock s on s.user_id = c.user_id and s.concept_key = c.concept_key
), q as (
  select x.user_id, h.base_key as concept_key,
    count(*) filter (where x.level = 1)::int t1, count(*) filter (where x.level = 2)::int t2,
    count(*) filter (where x.level = 3)::int t3, count(*) filter (where x.level = 4)::int t4,
    count(*) filter (where x.level = 1 and not x.seen)::int u1, count(*) filter (where x.level = 2 and not x.seen)::int u2,
    count(*) filter (where x.level = 3 and not x.seen)::int u3, count(*) filter (where x.level = 4 and not x.seen)::int u4
  from (
    select k.user_id, k.concept_key, k.level, exists (select 1 from public.kh_attempts a where a.user_id = k.user_id and a.question_key = k.question_key) as seen
    from public.kh_questions k where k.active
  ) x
  join home h on h.user_id = x.user_id and h.concept_key = x.concept_key
  group by 1, 2
), per_q as (
  select a.user_id, a.concept_key, a.question_key, max(a.level) as level,
    count(*)::int n, count(*) filter (where a.correct)::int ok, count(*) filter (where not a.correct)::int wrong,
    (array_agg(a.correct order by a.answered_at desc))[1] last_ok,
    (array_agg(a.correct and not a.used_hint and coalesce(a.confidence, 'sure') = 'sure' order by a.answered_at))[1] first_solid,
    max(a.answered_at) last_at, max(a.answered_at) filter (where not a.correct) last_wrong_at
  from public.kh_attempts a where a.question_key not like 'mock\_%' group by 1, 2, 3
), att as (
  select user_id, concept_key, sum(n)::int attempts, sum(ok)::int correct, count(*)::int first_seen, count(*) filter (where first_solid)::int first_solid,
    count(*) filter (where not last_ok)::int open_wrong, count(*) filter (where not last_ok and wrong >= 2)::int repeat_wrong, max(last_wrong_at) last_wrong_at,
    -- 사이트가 만든 문제(g_로 시작) 가운데 이미 푼 수
    count(*) filter (where question_key like 'g\_%' and level = 1)::int g1, count(*) filter (where question_key like 'g\_%' and level = 2)::int g2,
    count(*) filter (where question_key like 'g\_%' and level = 3)::int g3, count(*) filter (where question_key like 'g\_%' and level = 4)::int g4
  from per_q group by 1, 2
), b0 as (
  select c.user_id, c.step, c.unit_key, c.concept_key, c.title, c.importance,
    coalesce(s.state, case when coalesce(p.attempts, 0) = 0 then 'new' when p.weak then 'weak' else 'learning' end) as state,
    coalesce(s.level, p.level, 1) as level,
    coalesce(p.verified_level, 0) as verified_level,
    coalesce(p.mastery, 0) as mastery,
    coalesce(att.attempts, 0) as attempts, coalesce(att.correct, 0) as correct,
    coalesce(att.first_seen, 0) as first_seen, coalesce(att.first_solid, 0) as first_solid,
    coalesce(att.open_wrong, 0) as open_wrong, coalesce(att.repeat_wrong, 0) as repeat_wrong, att.last_wrong_at,
    p.next_review_on, (p.next_review_on is not null and p.next_review_on <= (now() at time zone 'Asia/Seoul')::date) as due_now,
    coalesce(q.t1, 0) t1, coalesce(q.t2, 0) t2, coalesce(q.t3, 0) t3, coalesce(q.t4, 0) t4,
    coalesce(q.u1, 0) u1, coalesce(q.u2, 0) u2, coalesce(q.u3, 0) u3, coalesce(q.u4, 0) u4,
    -- 사이트를 아직 한 번도 열지 않아 개수가 없으면, 1~3단계는 사이트가 채운다고 봄
    coalesce(k.level1, e.d1) s1, coalesce(k.level2, e.d2) s2, coalesce(k.level3, e.d3) s3, coalesce(k.level4, 0) s4,
    coalesce(att.g1, 0) g1, coalesce(att.g2, 0) g2, coalesce(att.g3, 0) g3, coalesce(att.g4, 0) g4,
    k.alias_of, s.reasons, s.next_action
  from public.kh_concepts c
  cross join lateral (select case when any_stock then 0 else 8 end d1, case when any_stock then 0 else 8 end d2, case when any_stock then 0 else 5 end d3
                      from (select exists (select 1 from public.kh_site_stock z where z.user_id = c.user_id) as any_stock) y) e
  left join q on q.user_id = c.user_id and q.concept_key = c.concept_key
  left join att on att.user_id = c.user_id and att.concept_key = c.concept_key
  left join public.kh_site_stock k on k.user_id = c.user_id and k.concept_key = c.concept_key
  left join public.kh_progress p on p.user_id = c.user_id and p.concept_key = c.concept_key
  left join public.study_coach_state s on s.user_id = c.user_id and s.subject = 'korean_history' and s.concept_key = c.concept_key
  where c.active
), b as (
  -- 아직 안 푼 문제: 등록된 문제 + 사이트가 만드는 문제
  select b0.*, u1 + greatest(0, s1 - g1) as n1, u2 + greatest(0, s2 - g2) as n2, u3 + greatest(0, s3 - g3) as n3, u4 + greatest(0, s4 - g4) as n4 from b0
)
select b.step, b.unit_key, b.concept_key, b.title, b.importance, b.state, b.level, b.verified_level, b.mastery,
  b.attempts, b.correct, case when b.attempts > 0 then round(100.0 * b.correct / b.attempts, 1) end as accuracy,
  b.first_seen, b.first_solid,
  b.open_wrong, b.repeat_wrong, b.last_wrong_at, b.next_review_on, b.due_now,
  b.t1 as level1, b.t2 as level2, b.t3 as level3, b.t4 as level4,   -- DB에 등록된 문제 수
  b.n1 as unseen1, b.n2 as unseen2, b.n3 as unseen3, b.n4 as unseen4,
  -- 새로 필요한 문제: 1~3단계는 (등록 + 사이트)가 8 · 8 · 5에 모자란 만큼.
  -- 4단계는 사료 원문 · 유물 문제라 등록된 것만 세어 배운 개념 4개, 아직 안 배운 개념 2개까지. 약한 개념은 지금 단계의 안 푼 문제가 3개는 되도록
  case when b.alias_of is not null then 0 else greatest(0, 8 - b.t1 - b.s1, case when b.state = 'weak' and b.level = 1 then 3 - b.n1 else 0 end) end as need1,
  case when b.alias_of is not null then 0 else greatest(0, 8 - b.t2 - b.s2, case when b.state = 'weak' and b.level = 2 then 3 - b.n2 else 0 end) end as need2,
  case when b.alias_of is not null then 0 else greatest(0, 5 - b.t3 - b.s3, case when b.state = 'weak' and b.level = 3 then 3 - b.n3 else 0 end) end as need3,
  case when b.alias_of is not null then 0 else greatest(0, (case when b.attempts > 0 then 4 else 2 end) - b.t4, case when b.state = 'weak' and b.level = 4 then 3 - b.n4 else 0 end) end as need4,
  b.reasons, b.next_action, b.user_id,
  b.s1 as site1, b.s2 as site2, b.s3 as site3, b.s4 as site4,       -- 사이트가 만드는 문제 수
  b.alias_of
from b;

-- ───────── 3) 새로 만들 문제 (먼저 채울 순서대로) ─────────
create or replace view public.kh_question_needs with (security_invoker = true) as
with turns as (
  -- 아직 못 마친 단원이 몇 번째로 배울 차례인지
  select o.user_id, c.unit_key, row_number() over (partition by o.user_id order by c.step, c.seq)::int as turn
  from public.kh_curriculum c
  cross join (select distinct user_id from public.kh_concepts) o
  left join public.kh_unit_progress p on p.user_id = o.user_id and p.unit_key = c.unit_key
  where coalesce(p.stage, 0) < 4
)
select c.unit_key, c.concept_key, c.title, v.level, v.need, v.unseen, c.state, c.repeat_wrong, c.due_now, c.next_review_on, c.importance, c.reasons, c.user_id,
  v.have, v.site,
  (case when c.state = 'weak' then 100 else 0 end
    + case when c.attempts > 0 then 40 + 6 * least(c.verified_level, 3) else 0 end
    + 8 * least(c.repeat_wrong, 3) + 4 * c.importance
    + case when c.attempts = 0 and t.turn is not null then greatest(0, 32 - 2 * t.turn) else 0 end)::int as priority,
  case when c.state = 'weak' then '약한 개념' when c.attempts > 0 then '배운 개념' when t.turn <= 10 then '곧 배울 단원' else '나중에 배울 단원' end as why
from public.kh_concept_status c
left join turns t on t.user_id = c.user_id and t.unit_key = c.unit_key
cross join lateral (values (1, c.need1, c.unseen1, c.level1, c.site1), (2, c.need2, c.unseen2, c.level2, c.site2), (3, c.need3, c.unseen3, c.level3, c.site3), (4, c.need4, c.unseen4, c.level4, c.site4)) v(level, need, unseen, have, site)
where v.need > 0
order by priority desc, c.concept_key, v.level;

-- ───────── 4) 단원별 상태 ─────────
create or replace view public.kh_unit_status with (security_invoker = true) as
with owner as (
  select user_id from public.kh_units union select user_id from public.kh_settings union select user_id from public.kh_unit_progress
), k as (
  select user_id, unit_key, count(*)::int concepts, count(*) filter (where attempts > 0)::int studied, count(*) filter (where state in ('site_high','confirmed'))::int mastered,
    count(*) filter (where state = 'weak')::int weak, count(*) filter (where due_now)::int due,
    sum(level1)::int l1, sum(level2)::int l2, sum(level3)::int l3, sum(level4)::int l4,
    sum(site1 + site2 + site3 + site4)::int site, sum(need1 + need2 + need3 + need4)::int need
  from public.kh_concept_status where alias_of is null group by 1, 2
)
select c.step, c.seq, c.unit_key, coalesce(u.title, c.title) as title, c.scope, c.weight,
  case when coalesce(p.stage, 0) >= 4 then (case when coalesce(k.weak, 0) > 0 or coalesce(k.due, 0) * 2 >= greatest(2, coalesce(k.concepts, 0)) then '복습 필요' else '완료' end)
       when coalesce(p.stage, 0) > 0 then '학습 중'
       when u.unit_key is not null and coalesce(k.l1, 0) + coalesce(k.l2, 0) + coalesce(k.l3, 0) + coalesce(k.l4, 0) + coalesce(k.site, 0) > 0 then '미학습'
       else '자료 준비 중' end as state,
  coalesce(p.stage, 0) as stage, p.completed_at,
  (u.unit_key is not null) as has_unit, coalesce(k.concepts, 0) as concepts,
  coalesce(k.l1, 0) as level1, coalesce(k.l2, 0) as level2, coalesce(k.l3, 0) as level3, coalesce(k.l4, 0) as level4,
  coalesce(k.studied, 0) as studied, coalesce(k.mastered, 0) as mastered, coalesce(k.weak, 0) as weak, coalesce(k.due, 0) as due,
  (u.unit_key is null or coalesce(k.concepts, 0) = 0 or coalesce(k.l1, 0) + coalesce(k.l2, 0) + coalesce(k.site, 0) = 0) as need_material,
  o.user_id,
  coalesce(k.site, 0) as site_questions, coalesce(k.need, 0) as need_questions
from public.kh_curriculum c
cross join owner o
left join public.kh_units u on u.user_id = o.user_id and u.unit_key = c.unit_key and u.active
left join public.kh_unit_progress p on p.user_id = o.user_id and p.unit_key = c.unit_key
left join k on k.user_id = o.user_id and k.unit_key = c.unit_key
order by c.step, c.seq;

do $$
declare v text;
begin
  foreach v in array array['kh_concept_status','kh_question_needs','kh_unit_status'] loop
    execute format('revoke all on public.%I from anon', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop;
end $$;

-- ───────── 5) 오늘 채울 것 한 번에 보기: select public.kh_chatgpt_todo(); ─────────
--   daily_quota = (앞으로 필요한 문제 수) ÷ (시험 13일 전까지 남은 날 × 0.8), 하루 20~40개.
--   0.8은 예약 실행이 닷새에 한 번쯤 빠지는 것까지 본 여유. 모의고사를 만드는 날과 시험 직전 나흘은 10개, 시험이 지나면 0개
create or replace function public.kh_chatgpt_todo() returns jsonb
language sql stable security invoker set search_path = public as $$
  with me as (
    select coalesce(auth.uid(), (select user_id from kh_settings order by created_at limit 1), (select user_id from kh_units order by created_at limit 1)) as id
  ), st as (
    select * from kh_settings where user_id = (select id from me)
  ), d as (
    select (now() at time zone 'Asia/Seoul')::date as today, (select exam_date from st) as exam
  ), u as (
    select * from kh_unit_status where user_id = (select id from me)
  ), c as (
    select * from kh_concept_status where user_id = (select id from me) and alias_of is null
  ), mk as (
    select
      (select count(*) from kh_mock_round_status where user_id = (select id from me) and kind = 'original' and ready and taken = 0)::int as untaken,
      (select count(*) from kh_mock_round_status where user_id = (select id from me) and kind = 'original' and not ready)::int as unfinished
  ), mk2 as (
    -- 기출·실전 구간(시험 30~3일 전)에는 안 푼 모의고사가 2회분 있도록
    select mk.*, (unfinished = 0 and untaken < 2 and d.exam - d.today between 3 and 30) as make_round from mk, d
  ), load as (
    select (coalesce(sum(greatest(0, 4 - level4)), 0) + coalesce(sum(need1 + need2 + need3), 0))::int as total,
      greatest(5, coalesce(max(d.exam) - 13 - max(d.today) + 1, 40)) as days
    from c, d
  ), quota as (
    select total, days, case when d.exam < d.today then 0 when d.exam - d.today < 5 or mk2.make_round or mk2.unfinished > 0 then 10
      else least(40, greatest(20, ceil(total / (days * 0.8))))::int end as n from load, mk2, d
  ), ranked as (
    select n.*, sum(n.need) over (order by n.priority desc, n.concept_key, n.level rows between unbounded preceding and current row) - n.need as before
    from kh_question_needs n where n.user_id = (select id from me)
  ), today_needs as (
    select r.unit_key, r.concept_key, r.title, r.level, least(r.need, quota.n - r.before)::int as need, r.have, r.site, r.state, r.why, r.repeat_wrong, r.reasons, r.priority
    from ranked r, quota where r.before < quota.n
  )
  select jsonb_build_object(
    'today', (select today from d),
    'exam', (select jsonb_build_object('date', exam_date, 'round', exam_round, 'd_day', exam_date - (select today from d), 'target_score', target_score) from st),
    'site_ready', exists (select 1 from kh_site_stock where user_id = (select id from me)),
    'daily_quota', (select n from quota),
    'quota_basis', (select jsonb_build_object('needed_until_done', total, 'days', days) from quota),
    'progress', (select jsonb_build_object('units_total', count(*), 'units_done', count(*) filter (where stage >= 4), 'studying', count(*) filter (where stage between 1 and 3), 'ready_ahead', count(*) filter (where stage < 4 and not need_material),
      'concepts_total', (select count(*) from c), 'concepts_studied', (select count(*) from c where attempts > 0), 'concepts_weak', (select count(*) from c where state = 'weak')) from u),
    'next_units', (select coalesce(jsonb_agg(jsonb_build_object('unit_key', unit_key, 'step', step, 'seq', seq, 'title', title, 'scope', scope, 'weight', weight) order by turn), '[]'::jsonb) from kh_next_units where user_id = (select id from me) and turn <= 5),
    'question_needs', (select coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object(
        'already', (select coalesce(jsonb_agg(left(regexp_replace(k.stem, '\s+', ' ', 'g'), 70)), '[]'::jsonb) from kh_questions k where k.user_id = (select id from me) and k.concept_key = t.concept_key and k.level = t.level and k.active),
        'often_chosen_wrong', (select coalesce(jsonb_agg(w.chosen), '[]'::jsonb) from (select a.chosen from kh_attempts a where a.user_id = (select id from me) and a.concept_key = t.concept_key and not a.correct and a.chosen is not null and a.chosen not in ('O', 'X') group by a.chosen order by count(*) desc, max(a.answered_at) desc limit 3) w)
      ) order by t.priority desc, t.concept_key, t.level), '[]'::jsonb) from today_needs t),
    'weak_concepts', (select coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) from (select unit_key, concept_key, title, level, accuracy, repeat_wrong, next_review_on, reasons, next_action from c where state = 'weak' order by repeat_wrong desc, importance desc limit 10) w),
    'review_due', (select count(*) from c where due_now),
    'mock', jsonb_build_object(
      'ready_untaken', (select untaken from mk2),
      'make_round', (select make_round from mk2),
      'unfinished_rounds', (select coalesce(jsonb_agg(jsonb_build_object('round_key', round_key, 'questions', questions, 'points', points, 'missing', missing_numbers)), '[]'::jsonb) from kh_mock_round_status where user_id = (select id from me) and kind = 'original' and not ready),
      'last_scores', (select coalesce(jsonb_agg(jsonb_build_object('date', study_date, 'title', round_title, 'score', score)), '[]'::jsonb) from (select study_date, round_title, score from kh_mock_attempts where user_id = (select id from me) and status = 'submitted' and score is not null order by started_at desc limit 3) s),
      'weak_areas', (select coalesce(jsonb_agg(jsonb_build_object('step', step, 'era', era, 'unit_key', unit_key, 'unit', unit_title, 'correct', correct, 'n', n, 'lost_points', lost_points)), '[]'::jsonb) from (select * from kh_mock_weak_areas where user_id = (select id from me) and accuracy < 70 limit 10) a)
    )
  )
$$;
revoke all on function public.kh_chatgpt_todo() from public, anon;
grant execute on function public.kh_chatgpt_todo() to authenticated;

select 'ok' as kh_beginner;
