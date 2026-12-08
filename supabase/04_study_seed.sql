-- =====================================================================
-- 04_study_seed.sql — 지텔프 초기 학습 기록 (2026-12-08 기준, 사용자가 제공한 기록 그대로)
-- 소유자 트리거가 user_id 를 계정으로 채웁니다. 이미 넣었다면 다시 넣지 않습니다.
-- =====================================================================
do $$
declare v_uid uuid;
begin
  select id into v_uid from auth.users order by created_at limit 1;
  if v_uid is null then raise exception 'Auth 사용자가 없습니다.'; end if;

  if not exists (select 1 from public.study_records where user_id = v_uid and recorded_on = '2026-12-08') then
    insert into public.study_records (user_id, recorded_on, category, label, attempts, correct, notes) values
      (v_uid, '2026-12-08', 'practice_total',     '실전형 전체',      34, 21, '자체 제작 문제 기준 · 실제 시험 예상 점수 아님'),
      (v_uid, '2026-12-08', 'practice_grammar',   '실전형 문법',      30, 18, '자체 제작 문제 기준'),
      (v_uid, '2026-12-08', 'practice_reading',   '실전형 독해·어휘',  4,  3, '자체 제작 문제 기준'),
      (v_uid, '2026-12-08', 'practice_listening', '실전형 청취',    null, null, '미평가'),
      (v_uid, '2026-12-08', 'basic_skill',        '동명사와 to부정사', 17, 16, '힌트 있는 기초 문제부터 4지선다 응용까지 단계적으로 진행');
  end if;

  -- 문법 유형 상태
  insert into public.study_progress (user_id, key, kind, level, mastery, basic_attempts, basic_correct, review_stage, next_review_on, weak, status, introduced_at, last_seen_at)
  values
    (v_uid, 'skill:gerund_inf', 'skill', 4, 0.85, 17, 16, 1, '2026-12-09', true, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'skill:suggest_demand', 'skill', 1, 0, 0, 0, 0, null, true, 'new', null, null),
    (v_uid, 'skill:rel_pronoun',    'skill', 1, 0, 0, 0, 0, null, true, 'new', null, null),
    (v_uid, 'skill:conjunction',    'skill', 1, 0, 0, 0, 0, null, true, 'new', null, null),
    (v_uid, 'skill:subj_past',      'skill', 1, 0, 0, 0, 0, null, true, 'new', null, null)
  on conflict (user_id, key) do nothing;

  -- 학습 완료한 핵심 단어(암기 카드): 다음 날 복습, postpone 은 최우선(오늘)
  insert into public.study_progress (user_id, key, kind, level, mastery, review_stage, next_review_on, weak, status, introduced_at, last_seen_at)
  values
    (v_uid, 'card:enjoy',    'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'card:consider', 'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'card:avoid',    'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'card:finish',   'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'card:postpone', 'card', 1, 0.4, 1, '2026-12-08', true,  'learning',  '2026-12-08', '2026-12-08'),
    (v_uid, 'card:decide',   'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08'),
    (v_uid, 'card:hope',     'card', 1, 0.8, 1, '2026-12-09', false, 'reviewing', '2026-12-08', '2026-12-08')
  on conflict (user_id, key) do nothing;

  insert into public.study_profile (user_id) values (v_uid) on conflict (user_id) do nothing;
end $$;

select key, level, status, next_review_on, weak from public.study_progress order by kind desc, key;
