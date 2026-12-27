-- =====================================================================
-- 15_kh_upgrade.sql — 한국사 심화 실전 모의고사 + ChatGPT가 조회할 학습 현황
--
--   기존 테이블과 기록은 지우거나 바꾸지 않아요. 추가하는 것은 아래뿐이에요.
--   [열 1개]   kh_settings.weekend_minutes  주말 학습 시간 (평일 60분, 주말 120분을 따로 저장하려고)
--   [표 3개]   kh_mock_rounds · kh_mock_questions · kh_mock_attempts
--              50문항 · 5지선다 · 문항별 배점의 실전 모의고사 (기존 mock_* 표는 지텔프 4지선다 전용이라 담을 수 없음)
--              학습용 문제(kh_questions)와 평가용 문제를 완전히 분리
--   [중복 방지] 같은 지문·자료·정답의 문제가 두 번 등록되지 않게 하는 색인과 검사
--   [조회용 뷰] kh_curriculum         51개 단원 기준표 (단원 번호 · 이름 · 범위 · 중요도)
--              kh_unit_status        단원별 자료 유무 · 문제 수 · 학습 상태
--              kh_next_units         다음에 자료가 필요한 단원 (순서대로)
--              kh_concept_status     개념별 숙달도 · 약점 · 반복 오답 · 복습 예정일 · 난이도별 안 푼 문제 수
--              kh_question_needs     새로 필요한 변형 문제 (개념 · 난이도 · 개수)
--              kh_mock_round_status  모의고사 회차별 등록 상태 (문항 수 · 배점 · 빠진 번호)
--              kh_mock_weak_areas    실전 모의고사에서 약한 시대 · 단원
--              kh_mock_wrong_items   실전 모의고사에서 틀리거나 찍은 문항
--   [함수 1개]  kh_chatgpt_todo()     위 내용을 한 번에 돌려주는 '오늘 채울 것' 목록
--
-- ▶ 먼저 12_korean_history.sql, 13_study_coach.sql 이 실행되어 있어야 해요.
-- ▶ Supabase SQL Editor 또는 Supabase에 연결된 ChatGPT에서 한 번 실행하세요. 여러 번 실행해도 안전해요.
-- =====================================================================

do $$
begin
  if to_regclass('public.kh_questions') is null then raise exception '12_korean_history.sql 을 먼저 실행하세요'; end if;
  if to_regclass('public.study_coach_state') is null then raise exception '13_study_coach.sql 을 먼저 실행하세요'; end if;
end $$;

-- ───────── 1) 주말 학습 시간 ─────────
alter table public.kh_settings add column if not exists weekend_minutes int check (weekend_minutes is null or weekend_minutes between 5 and 180);

create index if not exists kh_attempts_question_idx on public.kh_attempts (user_id, question_key);   -- 아래 조회용 뷰를 빠르게

-- ───────── 2) 실전 모의고사 ─────────
create table if not exists public.kh_mock_rounds (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key       text not null check (round_key ~ '^[a-z0-9][a-z0-9-]{1,40}$'),     -- 예: 'gpt-01' · 기출 답안 채점은 'past-80'
  title           text not null check (length(btrim(title)) > 0),                     -- 예: '실전 모의고사 1회'
  kind            text not null default 'original' check (kind in ('original','past')), -- original 새로 만든 문제 · past 공식 기출의 정답표만
  duration_min    int  not null default 80 check (duration_min between 10 and 180),
  total_questions int  not null default 50 check (total_questions between 1 and 50),
  total_points    int  not null default 100 check (total_points between 1 and 100),
  note            text,
  source          text not null default 'chatgpt',
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, round_key)
);

create table if not exists public.kh_mock_questions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key        text not null,
  question_no      int  not null check (question_no between 1 and 50),
  points           int  not null check (points between 1 and 3),                       -- 회차 전체: 1점 10 · 2점 30 · 3점 10문항 = 100점
  step             int  check (step between 1 and 10),                                 -- 시대(단계) — 응시 중에는 숨기고 결과 분석에만 사용
  unit_key         text,
  concept_key      text,                                                              -- 등록된 개념이면 적기 (틀리면 그 개념이 복습에 들어감)
  category         text check (category in ('정치','경제','사회','문화','유물·유적','인물','대외 관계')),
  topic            text,
  qtype            text check (qtype in ('concept','keyword','compare','source','artifact','order','mixed')),
  stem             text,
  source_text      text,
  image_url        text check (image_url is null or image_url ~ '^https://'),
  image_alt        text,
  image_credit     text,
  image_license    text,
  image_source_url text,
  choices          jsonb not null default '[]'::jsonb,                                 -- 서로 다른 선택지 5개
  answer           int  not null check (answer between 1 and 5),                       -- 정답 번호
  explanation      text,
  choice_notes     jsonb not null default '[]'::jsonb,                                 -- 선택지별 해설 5개 (같은 순서)
  source_ref       text,
  answer_only      boolean not null default false,                                    -- 공식 기출의 정답·배점만 적은 행
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (user_id, round_key, question_no),
  foreign key (user_id, round_key) references public.kh_mock_rounds (user_id, round_key) on delete cascade on update cascade,
  constraint kh_mock_questions_full check (
    answer_only or (
      coalesce(length(btrim(stem)), 0) > 0
      and public.kh_choices_ok(choices, 4)
      and coalesce(length(btrim(explanation)), 0) > 0
      and jsonb_typeof(choice_notes) = 'array' and jsonb_array_length(choice_notes) = 5
      and step is not null and unit_key is not null and category is not null
      and coalesce(length(btrim(source_ref)), 0) > 0
    )
  ),
  constraint kh_mock_questions_image check (image_url is null or (image_credit is not null and image_license is not null and image_source_url is not null))
);

create table if not exists public.kh_mock_attempts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  round_key      text not null,
  round_title    text not null,
  kind           text not null default 'original' check (kind in ('original','past')),
  status         text not null default 'in_progress' check (status in ('in_progress','submitted')),
  started_at     timestamptz not null default now(),
  duration_sec   int  not null check (duration_sec between 600 and 10800),
  submitted_at   timestamptz,
  auto_submitted boolean not null default false,                                      -- 시간이 끝나 자동으로 제출됨
  used_seconds   int  check (used_seconds is null or used_seconds >= 0),
  answers        jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),  -- {"1":3,"2":5}
  guessed        jsonb not null default '[]'::jsonb check (jsonb_typeof(guessed) = 'array'),   -- 찍었다고 표시한 문항 번호
  flagged        jsonb not null default '[]'::jsonb check (jsonb_typeof(flagged) = 'array'),
  times          jsonb not null default '{}'::jsonb check (jsonb_typeof(times) = 'object'),    -- 문항별 걸린 시간(밀리초)
  current_no     int,
  correct        int,
  total          int,
  score          int  check (score is null or score between 0 and 100),
  result         jsonb,                                                              -- 채점 결과 {"items":[{"no","step","unit_key","concept_key","correct","guessed","points","ms",…}]}
  study_date     date not null default ((now() at time zone 'Asia/Seoul')::date),
  session_id     uuid,
  updated_at     timestamptz not null default now()
);
create index if not exists kh_mock_attempts_user_idx on public.kh_mock_attempts (user_id, started_at desc);

do $$
declare t text;
begin
  foreach t in array array['kh_mock_rounds','kh_mock_questions','kh_mock_attempts'] loop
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
    execute format('drop trigger if exists trg_kh_touch on public.%I', t);
    execute format('create trigger trg_kh_touch before insert or update on public.%I for each row execute function public.kh_touch()', t);
  end loop;
end $$;

-- ───────── 3) 중복 문제 방지 ─────────
-- 띄어쓰기와 문장 부호를 빼고 비교. 지문 + 자료 + 정답이 같으면 같은 문제로 봄
create or replace function public.kh_norm(t text) returns text
language sql immutable parallel safe as $$
  select translate(regexp_replace(lower(coalesce(t, '')), '\s', '', 'g'), '.,!?…·:;''"“”‘’「」『』()（）[]<>~-', '')
$$;

do $$
declare n int;
begin
  if to_regclass('public.kh_questions_no_dup') is null then
    select count(*) into n from (
      select 1 from public.kh_questions group by user_id, md5(public.kh_norm(stem) || '|' || public.kh_norm(source_text) || '|' || public.kh_norm(answer)) having count(*) > 1
    ) d;
    if n = 0 then
      create unique index kh_questions_no_dup on public.kh_questions (user_id, md5(public.kh_norm(stem) || '|' || public.kh_norm(source_text) || '|' || public.kh_norm(answer)));
    else
      raise notice '이미 등록된 문제 중 같은 문제가 %쌍 있어 중복 방지 색인을 만들지 않았어요. 한쪽의 지문을 고친 뒤 다시 실행하세요.', n;
    end if;
  end if;
end $$;
create index if not exists kh_mock_questions_dup_idx on public.kh_mock_questions (user_id, md5(public.kh_norm(stem) || '|' || public.kh_norm(source_text)));

-- 학습용 문제와 평가용 문제가 겹치지 않게 (모의고사 문제끼리도)
create or replace function public.kh_mock_no_dup() returns trigger
language plpgsql set search_path = public as $$
declare hit text;
begin
  if new.answer_only or new.stem is null then return new; end if;
  select q.question_key into hit from kh_questions q
   where q.user_id = new.user_id and kh_norm(q.stem) = kh_norm(new.stem) and kh_norm(q.source_text) = kh_norm(new.source_text)
     and kh_norm(q.answer) = kh_norm(new.choices ->> (new.answer - 1)) limit 1;
  if hit is not null then
    raise exception '%번 문제가 학습용 문제 %와 같아요. 실전 모의고사에는 처음 보는 문제만 넣어 주세요.', new.question_no, hit;
  end if;
  select m.round_key || ' ' || m.question_no || '번' into hit from kh_mock_questions m
   where m.user_id = new.user_id and m.id <> new.id
     and md5(kh_norm(m.stem) || '|' || kh_norm(m.source_text)) = md5(kh_norm(new.stem) || '|' || kh_norm(new.source_text))
     and kh_norm(m.choices ->> (m.answer - 1)) = kh_norm(new.choices ->> (new.answer - 1)) limit 1;
  if hit is not null then
    raise exception '%번 문제가 이미 등록된 모의고사 문제(%)와 같아요.', new.question_no, hit;
  end if;
  return new;
end $$;
drop trigger if exists trg_kh_mock_no_dup on public.kh_mock_questions;
create trigger trg_kh_mock_no_dup before insert or update of stem, source_text, choices, answer on public.kh_mock_questions for each row execute function public.kh_mock_no_dup();

-- ───────── 4) 조회용 뷰 (읽기 전용 · 로그인한 사람은 본인 것만) ─────────
-- 51개 단원 기준표: ChatGPT는 이 unit_key 와 이름으로 자료를 등록해요
create or replace view public.kh_curriculum with (security_invoker = true) as
select * from (values
  ('s1_u1', 1, 1, '구석기와 신석기 시대', '뗀석기·간석기, 이동 생활과 정착 생활, 대표 유적', 3),
  ('s1_u2', 1, 2, '청동기와 철기 시대', '계급의 발생, 고인돌, 비파형·세형동검', 3),
  ('s1_u3', 1, 3, '고조선', '단군, 위만, 8조법, 한의 침입', 2),
  ('s1_u4', 1, 4, '여러 나라의 성장', '부여·고구려·옥저·동예·삼한의 풍습', 3),
  ('s2_u1', 2, 1, '고구려의 성장', '태조왕부터 장수왕까지 전성기의 형성', 3),
  ('s2_u2', 2, 2, '백제의 성장과 변천', '한성·웅진·사비 시기, 근초고왕·무령왕·성왕', 3),
  ('s2_u3', 2, 3, '신라의 성장과 가야', '지증왕·법흥왕·진흥왕, 금관가야와 대가야', 3),
  ('s2_u4', 2, 4, '고구려의 항쟁과 신라의 삼국 통일', '살수·안시성, 백제·고구려 멸망, 나·당 전쟁', 3),
  ('s2_u5', 2, 5, '삼국과 가야의 문화', '고분, 불상과 탑, 과학, 일본에 전한 문화', 3),
  ('s3_u1', 3, 1, '통일신라의 통치 체제', '신문왕의 개혁, 9주 5소경, 9서당', 3),
  ('s3_u2', 3, 2, '신라 하대와 후삼국', '왕위 다툼, 농민 봉기, 호족, 견훤과 궁예', 3),
  ('s3_u3', 3, 3, '발해', '대조영·무왕·문왕·선왕, 3성 6부', 3),
  ('s3_u4', 3, 4, '남북국의 경제·사회·문화', '민정 문서, 장보고, 불교와 문화유산', 3),
  ('s4_u1', 4, 1, '고려의 건국과 체제 정비', '태조·광종·성종의 정책', 3),
  ('s4_u2', 4, 2, '고려의 통치 제도', '2성 6부, 도병마사, 5도 양계, 과거와 음서', 3),
  ('s4_u3', 4, 3, '문벌 사회와 무신 정권', '이자겸·묘청, 무신정변, 최씨 정권, 하층민 봉기', 3),
  ('s4_u4', 4, 4, '고려의 대외 관계와 항쟁', '거란·여진·몽골·홍건적·왜구', 3),
  ('s4_u5', 4, 5, '원 간섭기와 공민왕의 개혁', '정동행성, 권문세족, 전민변정도감', 3),
  ('s4_u6', 4, 6, '고려의 경제와 사회', '전시과, 벽란도, 화폐, 사회 시책', 3),
  ('s4_u7', 4, 7, '고려의 문화', '의천·지눌, 역사서, 인쇄, 건축과 청자', 3),
  ('s5_u1', 5, 1, '조선의 건국과 체제 정비', '태조부터 성종까지 왕별 업적', 3),
  ('s5_u2', 5, 2, '조선의 통치 제도', '의정부·6조, 3사, 8도, 교육과 과거', 3),
  ('s5_u3', 5, 3, '사림의 성장과 사화·붕당', '네 번의 사화, 조광조, 서원, 동서 분당', 3),
  ('s5_u4', 5, 4, '임진왜란과 병자호란', '왜란의 전개, 광해군, 호란, 북벌', 3),
  ('s5_u5', 5, 5, '조선 전기의 경제·사회·문화', '과전법, 세종 대 과학, 편찬 사업, 성리학', 3),
  ('s6_u1', 6, 1, '붕당 정치의 전개와 환국', '예송, 숙종의 환국, 비변사, 5군영', 3),
  ('s6_u2', 6, 2, '영조와 정조의 탕평 정치', '탕평, 균역법, 규장각, 장용영, 화성', 3),
  ('s6_u3', 6, 3, '수취 체제 개편과 경제 발달', '영정법·대동법·균역법, 이앙법, 사상', 3),
  ('s6_u4', 6, 4, '사회 변화와 세도 정치', '신분제 동요, 삼정의 문란, 농민 봉기, 동학', 3),
  ('s6_u5', 6, 5, '실학과 새로운 학문', '중농·중상학파, 국학, 지도', 3),
  ('s6_u6', 6, 6, '조선 후기의 문화와 예술', '진경산수화·풍속화, 서민 문화, 건축', 2),
  ('s7_u1', 7, 1, '흥선 대원군과 통상 수교 거부', '대원군의 개혁, 병인·신미양요', 3),
  ('s7_u2', 7, 2, '개항과 개화 정책', '강화도 조약, 개화 정책, 임오군란', 3),
  ('s7_u3', 7, 3, '갑신정변과 동학 농민 운동', '급진 개화파, 고부에서 우금치까지', 3),
  ('s7_u4', 7, 4, '갑오·을미개혁과 대한 제국', '근대 개혁, 독립 협회, 광무개혁', 3),
  ('s7_u5', 7, 5, '국권 피탈과 항일 투쟁', '을사늑약, 의병, 의거, 애국 계몽 운동', 3),
  ('s7_u6', 7, 6, '개항기의 경제·사회·문화', '이권 침탈, 근대 시설, 언론과 교육', 2),
  ('s8_u1', 8, 1, '1910년대 무단 통치와 독립운동', '헌병 경찰, 토지 조사 사업, 국내외 단체', 3),
  ('s8_u2', 8, 2, '3·1 운동과 대한민국 임시 정부', '독립 선언, 임시 정부의 활동과 개헌', 3),
  ('s8_u3', 8, 3, '1920년대 통치와 무장 독립 전쟁', '문화 통치, 봉오동·청산리, 의열단', 3),
  ('s8_u4', 8, 4, '국내 민족 운동과 대중 운동', '물산 장려, 6·10, 신간회, 형평 운동', 3),
  ('s8_u5', 8, 5, '1930년대 이후 통치와 무장 투쟁', '민족 말살, 한인 애국단, 한국 광복군', 3),
  ('s8_u6', 8, 6, '일제강점기의 사회와 민족 문화', '국어·국사 연구, 종교, 문학과 예술', 3),
  ('s9_u1', 9, 1, '광복과 대한민국 정부 수립', '모스크바 회의, 좌우 합작, 제헌 국회', 3),
  ('s9_u2', 9, 2, '6·25 전쟁과 이승만 정부', '전쟁의 전개, 개헌, 4·19 혁명', 3),
  ('s9_u3', 9, 3, '박정희 정부와 유신 체제', '5·16, 한·일 협정, 유신 헌법, 부·마 항쟁', 3),
  ('s9_u4', 9, 4, '민주화 운동과 오늘의 대한민국', '5·18, 6월 민주 항쟁, 역대 정부', 3),
  ('s9_u5', 9, 5, '경제 발전과 통일을 위한 노력', '경제 개발 계획, 남북 합의', 3),
  ('s10_u1', 10, 1, '시대 통합 흐름', '왕과 사건의 순서, 제도의 변화', 3),
  ('s10_u2', 10, 2, '주제별·지역별 통합', '교육 기관, 지역사, 세시 풍속, 궁궐', 2),
  ('s10_u3', 10, 3, '실전 종합', '사료·유물 종합 추론', 3)
) v(unit_key, step, seq, title, scope, weight);

create or replace view public.kh_eras with (security_invoker = true) as
select * from (values (1, '선사·고조선', '선사·초기 국가'), (2, '삼국·가야', '삼국 시대'), (3, '남북국', '남북국 시대'), (4, '고려', '고려'), (5, '조선 전기', '조선 전기'), (6, '조선 후기', '조선 후기'), (7, '개항기', '근대'), (8, '일제강점기', '일제강점기'), (9, '현대', '현대'), (10, '통합·실전', '통합')) v(step, short_title, era);

-- 개념별 상태: 사이트가 계산한 값(study_coach_state)이 있으면 그 값을 우선 사용
create or replace view public.kh_concept_status with (security_invoker = true) as
with q as (
  select x.user_id, x.concept_key,
    count(*) filter (where x.level = 1)::int t1, count(*) filter (where x.level = 2)::int t2,
    count(*) filter (where x.level = 3)::int t3, count(*) filter (where x.level = 4)::int t4,
    count(*) filter (where x.level = 1 and not x.seen)::int u1, count(*) filter (where x.level = 2 and not x.seen)::int u2,
    count(*) filter (where x.level = 3 and not x.seen)::int u3, count(*) filter (where x.level = 4 and not x.seen)::int u4
  from (
    select k.user_id, k.concept_key, k.level, exists (select 1 from public.kh_attempts a where a.user_id = k.user_id and a.question_key = k.question_key) as seen
    from public.kh_questions k where k.active
  ) x group by 1, 2
), per_q as (
  select a.user_id, a.concept_key, a.question_key,
    count(*)::int n, count(*) filter (where a.correct)::int ok, count(*) filter (where not a.correct)::int wrong,
    (array_agg(a.correct order by a.answered_at desc))[1] last_ok,
    (array_agg(a.correct and not a.used_hint and coalesce(a.confidence, 'sure') = 'sure' order by a.answered_at))[1] first_solid,
    max(a.answered_at) last_at, max(a.answered_at) filter (where not a.correct) last_wrong_at
  from public.kh_attempts a where a.question_key not like 'mock\_%' group by 1, 2, 3
), att as (
  select user_id, concept_key, sum(n)::int attempts, sum(ok)::int correct, count(*)::int first_seen, count(*) filter (where first_solid)::int first_solid,
    count(*) filter (where not last_ok)::int open_wrong, count(*) filter (where not last_ok and wrong >= 2)::int repeat_wrong, max(last_wrong_at) last_wrong_at
  from per_q group by 1, 2
), base as (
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
    s.reasons, s.next_action
  from public.kh_concepts c
  left join q on q.user_id = c.user_id and q.concept_key = c.concept_key
  left join att on att.user_id = c.user_id and att.concept_key = c.concept_key
  left join public.kh_progress p on p.user_id = c.user_id and p.concept_key = c.concept_key
  left join public.study_coach_state s on s.user_id = c.user_id and s.subject = 'korean_history' and s.concept_key = c.concept_key
  where c.active
)
select b.step, b.unit_key, b.concept_key, b.title, b.importance, b.state, b.level, b.verified_level, b.mastery,
  b.attempts, b.correct, case when b.attempts > 0 then round(100.0 * b.correct / b.attempts, 1) end as accuracy,
  b.first_seen, b.first_solid,                                     -- 처음 본 문제 수 · 그중 찍거나 힌트 없이 확실하게 맞힌 수
  b.open_wrong, b.repeat_wrong, b.last_wrong_at, b.next_review_on, b.due_now,
  b.t1 as level1, b.t2 as level2, b.t3 as level3, b.t4 as level4,
  b.u1 as unseen1, b.u2 as unseen2, b.u3 as unseen3, b.u4 as unseen4,
  -- 새로 필요한 변형 문제: 배운 개념은 지금 난이도와 한 단계 위에 안 푼 문제가 2개씩, 안 배운 개념은 난이도마다 2개씩
  case when b.attempts = 0 then greatest(0, 2 - b.t1) when b.level = 1 then greatest(0, (case when b.state = 'weak' then 3 else 2 end) - b.u1) else 0 end as need1,
  case when b.attempts = 0 then greatest(0, 2 - b.t2) when b.level = 2 then greatest(0, (case when b.state = 'weak' then 3 else 2 end) - b.u2) when b.level = 1 then greatest(0, 2 - b.u2) else 0 end as need2,
  case when b.attempts = 0 then greatest(0, 2 - b.t3) when b.level = 3 then greatest(0, (case when b.state = 'weak' then 3 else 2 end) - b.u3) when b.level = 2 then greatest(0, 2 - b.u3) else 0 end as need3,
  case when b.attempts = 0 then greatest(0, 2 - b.t4) when b.level = 4 then greatest(0, (case when b.state = 'weak' then 3 else 2 end) - b.u4) when b.level = 3 then greatest(0, 2 - b.u4) else 0 end as need4,
  b.reasons, b.next_action, b.user_id
from base b;

create or replace view public.kh_question_needs with (security_invoker = true) as
select c.unit_key, c.concept_key, c.title, v.level, v.need, v.unseen, c.state, c.repeat_wrong, c.due_now, c.next_review_on, c.importance, c.reasons, c.user_id
from public.kh_concept_status c
cross join lateral (values (1, c.need1, c.unseen1), (2, c.need2, c.unseen2), (3, c.need3, c.unseen3), (4, c.need4, c.unseen4)) v(level, need, unseen)
where v.need > 0
order by (c.state = 'weak') desc, (c.attempts > 0) desc, c.repeat_wrong desc, c.next_review_on nulls last, c.importance desc, c.concept_key, v.level;

create or replace view public.kh_unit_status with (security_invoker = true) as
with owner as (
  select user_id from public.kh_units union select user_id from public.kh_settings union select user_id from public.kh_unit_progress
), k as (
  select user_id, unit_key, count(*)::int concepts, count(*) filter (where attempts > 0)::int studied, count(*) filter (where state in ('site_high','confirmed'))::int mastered,
    count(*) filter (where state = 'weak')::int weak, count(*) filter (where due_now)::int due,
    sum(level1)::int l1, sum(level2)::int l2, sum(level3)::int l3, sum(level4)::int l4
  from public.kh_concept_status group by 1, 2
)
select c.step, c.seq, c.unit_key, coalesce(u.title, c.title) as title, c.scope, c.weight,
  case when coalesce(p.stage, 0) >= 4 then (case when coalesce(k.due, 0) + coalesce(k.weak, 0) > 0 then '복습 필요' else '완료' end)
       when coalesce(p.stage, 0) > 0 then '학습 중'
       when u.unit_key is not null and coalesce(k.l1, 0) + coalesce(k.l2, 0) + coalesce(k.l3, 0) + coalesce(k.l4, 0) > 0 then '미학습'
       else '자료 준비 중' end as state,
  coalesce(p.stage, 0) as stage, p.completed_at,
  (u.unit_key is not null) as has_unit, coalesce(k.concepts, 0) as concepts,
  coalesce(k.l1, 0) as level1, coalesce(k.l2, 0) as level2, coalesce(k.l3, 0) as level3, coalesce(k.l4, 0) as level4,
  coalesce(k.studied, 0) as studied, coalesce(k.mastered, 0) as mastered, coalesce(k.weak, 0) as weak, coalesce(k.due, 0) as due,
  (u.unit_key is null or coalesce(k.concepts, 0) = 0 or coalesce(k.l1, 0) + coalesce(k.l2, 0) = 0) as need_material,
  o.user_id
from public.kh_curriculum c
cross join owner o
left join public.kh_units u on u.user_id = o.user_id and u.unit_key = c.unit_key and u.active
left join public.kh_unit_progress p on p.user_id = o.user_id and p.unit_key = c.unit_key
left join k on k.user_id = o.user_id and k.unit_key = c.unit_key
order by c.step, c.seq;

-- 아직 안 배웠고 자료가 없는 단원 (학습 순서대로). 이미 마친 단원은 다시 요구하지 않음
create or replace view public.kh_next_units with (security_invoker = true) as
select row_number() over (partition by user_id order by step, seq)::int as turn, unit_key, step, seq, title, scope, weight, has_unit, concepts, user_id
from public.kh_unit_status where need_material and stage < 4
order by step, seq;

create or replace view public.kh_mock_round_status with (security_invoker = true) as
select r.round_key, r.title, r.kind, r.total_questions,
  count(q.id)::int as questions, coalesce(sum(q.points), 0)::int as points,
  count(q.id) filter (where q.points = 1)::int as p1, count(q.id) filter (where q.points = 2)::int as p2, count(q.id) filter (where q.points = 3)::int as p3,
  (count(q.id) = r.total_questions and coalesce(sum(q.points), 0) = r.total_points) as ready,
  (select array_agg(n order by n) from generate_series(1, r.total_questions) n
    where not exists (select 1 from public.kh_mock_questions m where m.user_id = r.user_id and m.round_key = r.round_key and m.question_no = n)) as missing_numbers,
  count(q.id) filter (where q.concept_key is not null and not exists (select 1 from public.kh_concepts c where c.user_id = q.user_id and c.concept_key = q.concept_key))::int as unknown_concepts,
  (select count(*) from public.kh_mock_attempts a where a.user_id = r.user_id and a.round_key = r.round_key and a.status = 'submitted')::int as taken,
  r.user_id
from public.kh_mock_rounds r
left join public.kh_mock_questions q on q.user_id = r.user_id and q.round_key = r.round_key
where r.active
group by r.id;

create or replace view public.kh_mock_wrong_items with (security_invoker = true) as
select a.study_date, a.round_key, a.round_title, (i ->> 'no')::int as question_no, (i ->> 'points')::int as points,
  coalesce((i ->> 'step')::int, q.step) as step, coalesce(i ->> 'unit_key', q.unit_key) as unit_key, coalesce(i ->> 'concept_key', q.concept_key) as concept_key,
  coalesce(i ->> 'category', q.category) as category, q.topic, q.stem,
  (i ->> 'selected')::int as selected, (i ->> 'answer')::int as answer,
  not (i ->> 'correct')::boolean as wrong, coalesce((i ->> 'guessed')::boolean, false) as guessed, round((i ->> 'ms')::numeric / 1000)::int as seconds, a.user_id
from public.kh_mock_attempts a
cross join lateral jsonb_array_elements(coalesce(a.result -> 'items', '[]'::jsonb)) i
left join public.kh_mock_questions q on q.user_id = a.user_id and q.round_key = a.round_key and q.question_no = (i ->> 'no')::int
where a.status = 'submitted' and (not (i ->> 'correct')::boolean or coalesce((i ->> 'guessed')::boolean, false))
order by a.study_date desc, 4;

create or replace view public.kh_mock_weak_areas with (security_invoker = true) as
with items as (
  select a.user_id, coalesce((i ->> 'step')::int, q.step) as step, coalesce(i ->> 'unit_key', q.unit_key) as unit_key,
    (i ->> 'correct')::boolean as ok, coalesce((i ->> 'guessed')::boolean, false) as guessed, (i ->> 'points')::int as points, (i ->> 'ms')::numeric as ms
  from public.kh_mock_attempts a
  cross join lateral jsonb_array_elements(coalesce(a.result -> 'items', '[]'::jsonb)) i
  left join public.kh_mock_questions q on q.user_id = a.user_id and q.round_key = a.round_key and q.question_no = (i ->> 'no')::int
  where a.status = 'submitted' and a.study_date >= (now() at time zone 'Asia/Seoul')::date - 60
)
select x.step, e.short_title as era, x.unit_key, c.title as unit_title, count(*)::int as n, count(*) filter (where x.ok)::int as correct,
  round(100.0 * count(*) filter (where x.ok) / count(*), 1) as accuracy, count(*) filter (where x.guessed)::int as guessed,
  coalesce(sum(x.points) filter (where not x.ok), 0)::int as lost_points, round(avg(x.ms) / 1000)::int as avg_seconds, x.user_id
from items x
left join public.kh_eras e on e.step = x.step
left join public.kh_curriculum c on c.unit_key = x.unit_key
where x.step is not null
group by x.user_id, x.step, e.short_title, x.unit_key, c.title
order by lost_points desc, accuracy;

do $$
declare v text;
begin
  foreach v in array array['kh_curriculum','kh_eras','kh_concept_status','kh_question_needs','kh_unit_status','kh_next_units','kh_mock_round_status','kh_mock_wrong_items','kh_mock_weak_areas'] loop
    execute format('revoke all on public.%I from anon', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop;
end $$;

-- ───────── 5) 오늘 채울 것 한 번에 보기: select public.kh_chatgpt_todo(); ─────────
create or replace function public.kh_chatgpt_todo() returns jsonb
language sql stable security invoker set search_path = public as $$
  with me as (
    select coalesce(auth.uid(), (select user_id from kh_settings order by created_at limit 1), (select user_id from kh_units order by created_at limit 1)) as id
  ), st as (
    select * from kh_settings where user_id = (select id from me)
  ), u as (
    select * from kh_unit_status where user_id = (select id from me)
  )
  select jsonb_build_object(
    'today', (now() at time zone 'Asia/Seoul')::date,
    'exam', (select jsonb_build_object('date', exam_date, 'round', exam_round, 'd_day', exam_date - (now() at time zone 'Asia/Seoul')::date, 'target_score', target_score) from st),
    'progress', (select jsonb_build_object('units_total', count(*), 'units_done', count(*) filter (where stage >= 4), 'studying', count(*) filter (where stage between 1 and 3), 'ready_ahead', count(*) filter (where stage < 4 and not need_material)) from u),
    'next_units', (select coalesce(jsonb_agg(jsonb_build_object('unit_key', unit_key, 'step', step, 'seq', seq, 'title', title, 'scope', scope, 'weight', weight) order by turn), '[]'::jsonb) from kh_next_units where user_id = (select id from me) and turn <= 5),
    'question_needs', (select coalesce(jsonb_agg(to_jsonb(n) - 'user_id'), '[]'::jsonb) from (select unit_key, concept_key, title, level, need, unseen, state, repeat_wrong, next_review_on, reasons, user_id from kh_question_needs where user_id = (select id from me) limit 24) n),
    'weak_concepts', (select coalesce(jsonb_agg(to_jsonb(w)), '[]'::jsonb) from (select unit_key, concept_key, title, level, accuracy, repeat_wrong, next_review_on, reasons, next_action from kh_concept_status where user_id = (select id from me) and state = 'weak' order by repeat_wrong desc, importance desc limit 10) w),
    'review_due', (select count(*) from kh_concept_status where user_id = (select id from me) and due_now),
    'mock', jsonb_build_object(
      'ready_untaken', (select count(*) from kh_mock_round_status where user_id = (select id from me) and kind = 'original' and ready and taken = 0),
      'unfinished_rounds', (select coalesce(jsonb_agg(jsonb_build_object('round_key', round_key, 'questions', questions, 'points', points, 'missing', missing_numbers)), '[]'::jsonb) from kh_mock_round_status where user_id = (select id from me) and kind = 'original' and not ready),
      'last_scores', (select coalesce(jsonb_agg(jsonb_build_object('date', study_date, 'title', round_title, 'score', score)), '[]'::jsonb) from (select study_date, round_title, score from kh_mock_attempts where user_id = (select id from me) and status = 'submitted' and score is not null order by started_at desc limit 3) s),
      'weak_areas', (select coalesce(jsonb_agg(jsonb_build_object('step', step, 'era', era, 'unit_key', unit_key, 'unit', unit_title, 'correct', correct, 'n', n, 'lost_points', lost_points)), '[]'::jsonb) from (select * from kh_mock_weak_areas where user_id = (select id from me) and accuracy < 70 limit 10) a)
    )
  )
$$;
revoke all on function public.kh_chatgpt_todo() from public, anon;
grant execute on function public.kh_chatgpt_todo() to authenticated;

select 'ok' as kh_upgrade;
