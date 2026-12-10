-- =====================================================================
-- 05_ai_schema.sql — AI 개발 공부 탭 전용 테이블 (추가형: 기존 운동·지텔프 테이블은 건드리지 않음)
-- 기존과 같은 방식: Supabase Auth + RLS(본인 행만), user_id 기본값 auth.uid(),
-- 소유자 자동 채움 트리거(fill_owner_user_id, 02 파일에서 생성), Realtime 게시.
-- ChatGPT(서버 연동)가 user_id 없이 넣어도 트리거가 내 계정으로 채웁니다.
-- 여러 번 실행해도 안전합니다.
-- =====================================================================

-- [1] 학습 콘텐츠: 단원 하나 = 쉬운 설명 → 비유 → 코드 예제 → 한 줄씩 설명 → 요약
create table if not exists public.ai_lessons (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lesson_key     text not null,                       -- 's1_l1' (STEP 1의 1번째 단원)
  step           int  not null check (step between 1 and 12),
  seq            int  not null default 1,             -- 단계 안에서의 순서
  title          text not null,
  goal           text not null,                       -- 이 단원을 마치면 할 수 있는 것
  concept_key    text not null,                       -- 'py_vars' — 문제·진도·복습을 묶는 개념 키
  est_minutes    int  not null default 15 check (est_minutes between 3 and 120),
  explanation    text not null,                       -- 쉬운 개념 설명 (빈 줄로 문단 구분, `코드`, '- ' 목록)
  analogy        text not null,                       -- 실생활 비유
  example_code   text not null,                       -- 실제 Python 코드 예제
  example_output text,                                -- 실행 결과
  line_notes     jsonb not null check (jsonb_typeof(line_notes) = 'array'),  -- [{"code": "한 줄", "note": "설명"}]
  summary        jsonb not null check (jsonb_typeof(summary) = 'array'),     -- ["핵심 1", "핵심 2"]
  ref_docs       jsonb not null default '[]'::jsonb,  -- [{"title","url","checked_on"}] 참고한 공식 문서
  source         text not null default 'chatgpt',     -- 'builtin' | 'chatgpt'
  batch          text,
  active         boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, lesson_key)
);

-- [2] 연습 문제: 레벨 1 개념 · 2 코드 읽기 · 3 빈칸/오류 수정 · 4 직접 구현 · 5 실전 적용
create table if not exists public.ai_questions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key text not null default ('q_' || replace(gen_random_uuid()::text, '-', '')),
  lesson_key   text not null,
  concept_key  text not null,
  step         int  not null check (step between 1 and 12),
  level        int  not null check (level between 1 and 5),
  kind         text not null check (kind in ('choice','short','code')),  -- 객관식 · 단답(빈칸) · 코드 작성(자동 채점)
  purpose      text not null default 'check' check (purpose in ('check','review','practice')), -- 단원 확인 · 다음날 복습 · 추가 연습/다른 예시
  prompt       text not null,
  code         text,                                  -- 문제에 함께 보여줄 코드 (빈칸은 ___)
  choices      jsonb,                                 -- choice: ["보기1", ...] 2~5개, answer 포함
  answer       text not null,                         -- choice/short: 정답, code: 모범 답안 코드
  accept       jsonb not null default '[]'::jsonb,    -- short: 함께 인정할 답
  tests        text,                                  -- code: 채점용 assert 코드 (브라우저 격리 환경에서 실행)
  starter      text,                                  -- code: 시작 코드
  hint         text,
  explanation  text not null,                         -- 해설
  source       text not null default 'chatgpt',
  batch        text,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (user_id, question_key),
  check (kind <> 'choice' or (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 5 and choices ? answer)),
  check (kind <> 'code' or tests is not null)
);
create index if not exists ai_questions_concept_idx on public.ai_questions (user_id, concept_key, level);

-- [3] 진도·이해도: 개념별(concept:키) 레벨·숙련도, 단원별(lesson:키) 진행 위치·완료
create table if not exists public.ai_progress (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key             text not null,                      -- 'concept:py_vars' | 'lesson:s1_l1'
  kind            text not null check (kind in ('concept','lesson')),
  step            int  not null default 1,
  level           int  not null default 1 check (level between 1 and 5),
  mastery         numeric not null default 0 check (mastery between 0 and 1),  -- 최근 정답 가중 평균
  attempts        int  not null default 0,
  correct         int  not null default 0,
  hint_count      int  not null default 0,
  streak          int  not null default 0,            -- 연속 정답
  wrong_streak    int  not null default 0,            -- 연속 오답
  weak            boolean not null default false,     -- 취약 개념
  status          text not null default 'new' check (status in ('new','learning','completed','mastered')),
  lesson_stage    int  not null default 0,            -- 단원 이어하기 위치 (0 개념 … 7 다음날 복습)
  completed_at    timestamptz,
  last_studied_at timestamptz,
  updated_at      timestamptz not null default now(),
  unique (user_id, key)
);

-- [4] 문제 풀이 기록
create table if not exists public.ai_attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_key text not null,
  lesson_key   text,
  concept_key  text not null,
  step         int,
  level        int,
  kind         text,
  mode         text not null check (mode in ('lesson','review','practice','retry')),
  answer       text,                                  -- 내가 쓴 답 (코드 문제는 작성한 코드)
  correct      boolean not null,
  self_graded  boolean not null default false,        -- 코드 실행 불가 시 스스로 채점한 경우
  used_hint    boolean not null default false,
  time_ms      int,
  study_date   date not null default (now() at time zone 'Asia/Seoul')::date,
  answered_at  timestamptz not null default now()
);
create index if not exists ai_attempts_user_idx on public.ai_attempts (user_id, answered_at desc);

-- [5] 복습 일정: 개념별 1일 → 3일 → 7일 → 14일 간격, 틀리면 1일부터 다시
create table if not exists public.ai_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_key    text not null,                          -- 'concept:py_vars'
  concept_key text not null,
  lesson_key  text,
  stage       int  not null default 1 check (stage between 1 and 4),  -- 1:+1일 2:+3일 3:+7일 4:+14일
  due_on      date not null,
  status      text not null default 'pending' check (status in ('pending','done')),
  last_result boolean,
  reason      text,                                   -- 'lesson' | 'wrong' | 'spaced'
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, item_key)
);
create index if not exists ai_reviews_due_idx on public.ai_reviews (user_id, status, due_on);

-- [6] 실전 프로젝트 진행 기록 (마일스톤 완료 여부는 milestones jsonb)
create table if not exists public.ai_projects (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_key  text not null,                         -- 'chatbot', 'summarizer', 'pdf_qa', 'personal_rag', 'tool_agent', 'assistant'
  status       text not null default 'in_progress' check (status in ('not_started','in_progress','completed')),
  milestones   jsonb not null default '{}'::jsonb,    -- {"m1": {"done": true, "done_at": "...", "note": "..."}}
  repo_url     text,
  demo_url     text,
  notes        text,
  started_at   timestamptz not null default now(),
  completed_at timestamptz,
  updated_at   timestamptz not null default now(),
  unique (user_id, project_key)
);

-- [7] 학습 시간 기록 (화면을 보며 실제로 공부한 시간만)
create table if not exists public.ai_study_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  study_date date not null default (now() at time zone 'Asia/Seoul')::date,
  activity   text not null check (activity in ('lesson','review','practice','project')),
  ref_key    text,                                    -- 단원 키·개념 키·프로젝트 키
  seconds    int  not null check (seconds between 1 and 14400),
  started_at timestamptz,
  ended_at   timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ai_study_logs_user_idx on public.ai_study_logs (user_id, study_date);

-- RLS · 권한 · 소유자 트리거 · Realtime
do $$
declare t text;
begin
  foreach t in array array['ai_lessons','ai_questions','ai_progress','ai_attempts','ai_reviews','ai_projects','ai_study_logs'] loop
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

-- ChatGPT·사이트에서 오답 노트를 한 번에 조회하는 뷰 (호출한 사용자 권한으로 실행 → RLS 그대로 적용)
create or replace view public.ai_wrong_answers with (security_invoker = true) as
select a.answered_at, a.study_date, a.mode, a.question_key, a.lesson_key, a.concept_key, a.step, a.level, a.kind,
       q.prompt, q.code, a.answer as my_answer, q.answer as correct_answer, q.explanation, a.user_id
from public.ai_attempts a
left join public.ai_questions q on q.user_id = a.user_id and q.question_key = a.question_key
where not a.correct;
revoke all on public.ai_wrong_answers from anon;
grant select on public.ai_wrong_answers to authenticated;

select tablename from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'ai_%' order by 1;

-- =====================================================================
-- 06_ai_seed.sql — AI 공부 탭 STEP 1 기본 콘텐츠 (단원 6개 · 문제 54개)
-- scripts/gen-ai-seed.ts 로 자동 생성 — 사이트의 기본 콘텐츠와 같은 내용입니다.
-- user_id는 소유자 트리거가 내 계정으로 채웁니다. 다시 실행하면 source='builtin' 행만 최신 내용으로 갱신합니다.
-- =====================================================================
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l1$v$, 1, 1, $v$변수와 자료형$v$, $v$AI 설정값(모델 이름, 길이 제한, temperature 등)을 변수에 담고 f-string으로 출력할 수 있다$v$, $v$py_vars$v$, 12, $v$변수는 값에 이름표를 붙여 두는 것이에요. `name = "선일"`이라고 쓰면 "선일"이라는 값에 name이라는 이름을 붙인 거예요. 여기서 등호(=)는 '같다'가 아니라 '오른쪽 값을 왼쪽 이름에 넣는다'는 뜻이에요.

값에는 종류가 있고, 이걸 자료형이라고 불러요.
- 문자열(str): 따옴표로 감싼 글자 — `"안녕"`
- 정수(int): 소수점 없는 숫자 — `300`
- 실수(float): 소수점 있는 숫자 — `0.7`
- 불리언(bool): 참/거짓 — `True`, `False`

AI 앱을 만들 때는 모델 이름(문자열), 최대 출력 길이(정수), 답의 다양성을 조절하는 temperature(실수), 스트리밍 여부(불리언)처럼 설정값을 변수에 담아 쓰는 일이 아주 많아요.

`type(값)`을 쓰면 자료형을 확인할 수 있어요. 그리고 문자열 앞에 f를 붙인 f-string을 쓰면 `f"{변수}"`처럼 문자열 안에 변수 값을 끼워 넣을 수 있어요.$v$, $v$변수는 이름표가 붙은 서랍이에요. '모델' 서랍에는 글자 카드를, '최대 길이' 서랍에는 숫자 카드를 넣어 두고, 필요할 때 서랍 이름만 부르면 안의 카드를 꺼낼 수 있어요. 같은 서랍에 새 카드를 넣으면 예전 카드는 빠지고 새 카드로 바뀌어요. 이걸 '재할당'이라고 해요.$v$, $v$model = "my-model"
max_tokens = 300
temperature = 0.7
stream = False

print(type(model))
print(type(temperature))

max_tokens = max_tokens + 200
print(f"{model} 모델, 최대 {max_tokens} 토큰")$v$, $v$<class 'str'>
<class 'float'>
my-model 모델, 최대 500 토큰$v$, $v$[{"code":"model = \"my-model\"","note":"모델 이름(문자열)을 model 변수에 넣어요. 따옴표가 있으면 문자열이에요."},{"code":"max_tokens = 300","note":"최대 출력 길이(정수)를 넣어요."},{"code":"temperature = 0.7","note":"소수점이 있으니 실수(float)예요."},{"code":"stream = False","note":"참/거짓을 나타내는 불리언이에요. 첫 글자는 대문자 F예요."},{"code":"print(type(model))","note":"model의 자료형을 출력해요 → <class 'str'>"},{"code":"print(type(temperature))","note":"temperature의 자료형 → <class 'float'>"},{"code":"max_tokens = max_tokens + 200","note":"오른쪽을 먼저 계산(300 + 200)한 뒤 결과 500을 다시 max_tokens에 넣어요(재할당)."},{"code":"print(f\"{model} 모델, 최대 {max_tokens} 토큰\")","note":"f-string: 중괄호 자리에 변수 값이 들어가 \"my-model 모델, 최대 500 토큰\"이 돼요."}]$v$::jsonb, $v$["변수 = 값에 붙인 이름표. = 는 \"오른쪽 값을 왼쪽에 넣기\"","자료형: 문자열 str, 정수 int, 실수 float, 불리언 bool","type(값)으로 자료형 확인","f\"...{변수}...\" 로 문자열 안에 값 넣기","문자열 \"3\"과 숫자 3은 다르다 → int(\"3\")으로 변환"]$v$::jsonb, $v$[]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l2$v$, 1, 2, $v$리스트와 딕셔너리 — AI 대화 메시지 다루기$v$, $v$대화 기록을 "딕셔너리들의 리스트"로 만들고 원하는 값을 꺼낼 수 있다$v$, $v$py_collections$v$, 15, $v$리스트는 값 여러 개를 순서대로 담는 상자예요. 대괄호로 만들고 `[10, 20, 30]`, 번호(인덱스)로 꺼내요. 번호는 0부터 시작해서 첫 번째 값은 `리스트[0]`, 마지막 값은 `리스트[-1]`이에요. `append(값)`으로 끝에 추가하고, `len(리스트)`로 개수를 셀 수 있어요.

딕셔너리는 '이름(키): 값' 쌍을 담는 상자예요. 중괄호로 만들고 `{"role": "user"}`, 키로 꺼내요 `메시지["role"]`.

AI 채팅 API는 대화를 보통 이렇게 표현해요. 메시지 하나는 딕셔너리이고, 누가 말했는지(role)와 내용(content)을 담아요. 대화 전체는 그 딕셔너리들을 순서대로 모은 리스트예요.
- role "system": AI에게 주는 기본 지시
- role "user": 사용자가 한 말
- role "assistant": AI가 한 말

그래서 챗봇은 새 말이 올 때마다 리스트에 append하고, 리스트 전체를 모델에 보내서 앞의 대화를 기억하는 것처럼 동작해요. (정확한 형식은 API마다 조금씩 달라서 STEP 3에서 공식 문서로 확인해요.)$v$, $v$리스트는 번호가 매겨진 사물함 줄이에요. 0번 칸부터 차례로 물건이 들어 있죠. 딕셔너리는 '이름', '주소' 같은 항목명이 적힌 신청서 한 장이에요. 대화 기록은 신청서(메시지)를 차례로 꽂아 둔 파일철이라고 보면 돼요.$v$, $v$messages = []
messages.append({"role": "user", "content": "안녕?"})
messages.append({"role": "assistant", "content": "안녕하세요! 무엇을 도와드릴까요?"})

print(len(messages))
first = messages[0]
print(first["role"])
print(messages[-1]["content"])$v$, $v$2
user
안녕하세요! 무엇을 도와드릴까요?$v$, $v$[{"code":"messages = []","note":"빈 리스트를 만들어요. 여기에 대화가 쌓여요."},{"code":"messages.append({\"role\": \"user\", \"content\": \"안녕?\"})","note":"사용자 메시지 딕셔너리를 리스트 끝에 추가해요."},{"code":"messages.append({\"role\": \"assistant\", \"content\": \"안녕하세요! ...\"})","note":"AI의 답도 같은 형식으로 추가해요."},{"code":"print(len(messages))","note":"메시지가 2개라서 2가 출력돼요."},{"code":"first = messages[0]","note":"0번(첫 번째) 메시지를 꺼내 first에 넣어요."},{"code":"print(first[\"role\"])","note":"딕셔너리에서 \"role\" 키의 값 → user"},{"code":"print(messages[-1][\"content\"])","note":"-1은 마지막. 마지막 메시지의 content를 꺼내요."}]$v$::jsonb, $v$["리스트 [ ]: 순서대로, 인덱스는 0부터, -1은 마지막","append로 추가, len으로 개수","딕셔너리 { }: 키로 값 꺼내기 d[\"키\"]","대화 기록 = [{\"role\": ..., \"content\": ...}, ...]"]$v$::jsonb, $v$[]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l3$v$, 1, 3, $v$조건문과 반복문$v$, $v$if로 상황에 따라 다르게 처리하고 for로 여러 메시지를 하나씩 처리할 수 있다$v$, $v$py_control$v$, 15, $v$조건문은 '만약 ~라면'을 코드로 쓰는 방법이에요.
- `if 조건:` 조건이 참이면 아래 들여쓴 줄을 실행
- `elif 다른조건:` 앞 조건이 거짓이고 이 조건이 참이면 실행
- `else:` 위 조건이 모두 거짓이면 실행

비교에는 `>`, `>=`, `<`, `<=`, `==`(같다), `!=`(다르다)를 써요. =는 넣기, ==는 비교라는 점에 주의하세요.

반복문 `for 변수 in 리스트:`는 리스트의 값을 하나씩 꺼내 변수에 넣고 들여쓴 부분을 반복해요. 숫자를 반복할 땐 `range(3)`처럼 쓰는데, 0, 1, 2 세 개가 나와요.

파이썬은 줄 끝의 콜론(:)과 들여쓰기(보통 스페이스 4칸)로 '어디까지가 if/for 안쪽인지'를 구분해요.

AI 앱에서는 '대화가 너무 길면 줄이기', '응답이 비어 있으면 다시 요청하기', '문서 여러 개를 하나씩 요약하기'처럼 조건문과 반복문을 계속 써요.$v$, $v$조건문은 갈림길 표지판이에요. "비가 오면 우산, 아니면 모자" 처럼 상황을 보고 길을 골라요. 반복문은 택배 기사님이 상자 더미에서 하나씩 꺼내 같은 작업(스캔 → 배송)을 반복하는 것과 같아요.$v$, $v$messages = ["안녕", "파이썬 공부 중이야", "AI 앱을 만들고 싶어"]
total = 0
for text in messages:
    total = total + len(text)

if total > 20:
    print("길어요:", total)
else:
    print("짧아요:", total)$v$, $v$길어요: 24$v$, $v$[{"code":"messages = [...]","note":"문자열 3개가 든 리스트예요."},{"code":"total = 0","note":"글자 수 합계를 0에서 시작해요."},{"code":"for text in messages:","note":"메시지를 하나씩 꺼내 text에 넣고 아래를 반복해요. 끝에 콜론!"},{"code":"    total = total + len(text)","note":"들여쓴 줄이 반복돼요. len(text)는 글자 수(공백 포함)예요. 2 + 10 + 12 = 24"},{"code":"if total > 20:","note":"합계가 20보다 크면 바로 아래 줄을 실행해요."},{"code":"    print(\"길어요:\", total)","note":"print에 쉼표로 여러 값을 주면 공백으로 이어서 출력해요."},{"code":"else:","note":"조건이 거짓일 때 실행할 부분이에요."},{"code":"    print(\"짧아요:\", total)","note":"이번엔 24 > 20이 참이라서 실행되지 않아요."}]$v$::jsonb, $v$["if / elif / else : 조건에 따라 다른 코드 실행","== 는 비교, = 는 값 넣기","for x in 리스트: 값을 하나씩 꺼내 반복","range(3) → 0, 1, 2","콜론(:)과 들여쓰기로 블록을 구분"]$v$::jsonb, $v$[]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l4$v$, 1, 4, $v$함수 만들기$v$, $v$반복되는 작업을 함수로 만들고, 매개변수·기본값·return을 사용할 수 있다$v$, $v$py_functions$v$, 15, $v$함수는 자주 하는 작업에 이름을 붙여 묶어 둔 것이에요. 한 번 만들어 두면 이름만 불러서 몇 번이고 쓸 수 있어요.

`def 함수이름(매개변수):`로 만들고, 결과를 돌려줄 때 `return 값`을 써요. 부를 때는 `함수이름(값)`처럼 괄호를 붙여요.
- 매개변수: 함수가 받는 입력값의 이름
- 기본값: `def f(x, y=10):`처럼 쓰면 y를 안 넣었을 때 10을 써요
- return: 함수의 결과를 바깥으로 돌려줘요. return이 없으면 결과는 None이에요

print는 화면에 보여주기만 하고 결과를 돌려주지 않아요. 다른 코드에서 결과를 이어서 써야 하면 꼭 return을 써야 해요.

AI 앱에서는 '프롬프트 만들기', 'API 호출하기', '응답 정리하기'를 각각 함수로 나눠 두면 코드가 깔끔해지고 고치기 쉬워져요.$v$, $v$함수는 커피 머신이에요. 원두와 물(매개변수)을 넣고 버튼을 누르면(호출) 커피(return 값)가 나와요. 우유를 따로 안 고르면 기본 설정(기본값)대로 만들어져요. 머신 안에서 무슨 일이 일어나는지 매번 신경 쓰지 않아도 돼요.$v$, $v$def build_messages(question, system="너는 친절한 AI 비서야."):
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": question},
    ]

msgs = build_messages("파이썬이 뭐야?")
print(len(msgs))
print(msgs[0]["content"])
print(build_messages("안녕", system="짧게 답해")[0]["content"])$v$, $v$2
너는 친절한 AI 비서야.
짧게 답해$v$, $v$[{"code":"def build_messages(question, system=\"너는 친절한 AI 비서야.\"):","note":"함수 정의. question은 꼭 받아야 하고, system은 안 주면 기본값을 써요."},{"code":"    return [ ... ]","note":"시스템 메시지와 사용자 메시지가 든 리스트를 결과로 돌려줘요."},{"code":"msgs = build_messages(\"파이썬이 뭐야?\")","note":"함수를 호출하고, 돌려받은 리스트를 msgs에 넣어요."},{"code":"print(len(msgs))","note":"메시지 2개 → 2"},{"code":"print(msgs[0][\"content\"])","note":"system을 안 넣었으니 기본값 문장이 나와요."},{"code":"print(build_messages(\"안녕\", system=\"짧게 답해\")[0][\"content\"])","note":"system을 직접 주면 기본값 대신 그 값이 쓰여요."}]$v$::jsonb, $v$["def 이름(매개변수): 로 함수 만들기","return으로 결과 돌려주기 (없으면 None)","기본값: def f(x, y=10)","호출은 이름(값) — 괄호 필수","print는 보여주기, return은 돌려주기"]$v$::jsonb, $v$[]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l5$v$, 1, 5, $v$JSON과 예외 처리 — AI 응답 안전하게 다루기$v$, $v$JSON 문자열을 딕셔너리로 바꾸고, 형식이 틀린 응답에도 프로그램이 멈추지 않게 처리할 수 있다$v$, $v$py_json$v$, 15, $v$JSON은 프로그램끼리 데이터를 주고받는 글자 형식이에요. 생김새가 파이썬 딕셔너리와 비슷하지만 '문자열(글자)'이라는 점이 달라요. AI API의 응답도, AI에게 "JSON으로 답해"라고 시켰을 때의 결과도 JSON 글자로 와요.

- `json.loads(글자)`: JSON 글자 → 파이썬 딕셔너리/리스트
- `json.dumps(값)`: 파이썬 값 → JSON 글자 (한글을 그대로 보려면 `ensure_ascii=False`)

그런데 AI가 가끔 JSON이 아닌 말을 섞어 답하면 json.loads가 오류를 내며 프로그램이 멈춰요. 이때 쓰는 게 예외 처리예요.

`try:` 안에서 오류가 나면 프로그램이 멈추지 않고 `except 오류종류:` 부분으로 넘어가요. 거기서 '다시 요청하기', '기본값 쓰기' 같은 대책을 실행하면 돼요.

또 딕셔너리에 없는 키를 꺼내면 KeyError가 나요. `d.get("키", 기본값)`을 쓰면 키가 없을 때 오류 대신 기본값을 돌려줘요.$v$, $v$JSON은 택배 상자에 붙은 표준 송장이에요. 모두가 같은 양식을 쓰니 어느 회사든 읽을 수 있죠. 예외 처리는 '송장이 찢어져 있으면 반송함에 넣는다'는 업무 규칙이에요. 규칙이 없으면 작업이 통째로 멈추지만, 규칙이 있으면 그 상자만 따로 처리하고 일을 계속해요.$v$, $v$import json

reply = '{"summary": "파이썬 기초", "score": 9}'
data = json.loads(reply)
print(data["summary"], data["score"])

bad_reply = "죄송해요, JSON이 아니에요"
try:
    json.loads(bad_reply)
except json.JSONDecodeError:
    print("JSON 해석 실패 → 다시 요청")

print(json.dumps({"ok": True, "msg": "완료"}, ensure_ascii=False))$v$, $v$파이썬 기초 9
JSON 해석 실패 → 다시 요청
{"ok": true, "msg": "완료"}$v$, $v$[{"code":"import json","note":"파이썬에 기본으로 들어 있는 json 도구를 불러와요."},{"code":"reply = '{\"summary\": \"파이썬 기초\", \"score\": 9}'","note":"작은따옴표로 감싼 \"글자\"예요. 아직 딕셔너리가 아니에요."},{"code":"data = json.loads(reply)","note":"JSON 글자를 딕셔너리로 바꿔요."},{"code":"print(data[\"summary\"], data[\"score\"])","note":"이제 키로 값을 꺼낼 수 있어요."},{"code":"try:","note":"여기서부터 오류가 날 수 있는 코드를 시도해요."},{"code":"    json.loads(bad_reply)","note":"JSON이 아니라서 JSONDecodeError가 발생해요."},{"code":"except json.JSONDecodeError:","note":"그 오류가 나면 프로그램을 멈추지 않고 여기로 와요."},{"code":"print(json.dumps({...}, ensure_ascii=False))","note":"딕셔너리를 JSON 글자로. True는 JSON에서 true로 바뀌어요."}]$v$::jsonb, $v$["JSON = 데이터를 주고받는 글자 형식","json.loads: 글자 → 딕셔너리, json.dumps: 딕셔너리 → 글자","try / except로 오류가 나도 프로그램이 멈추지 않게","d.get(\"키\", 기본값)으로 없는 키 안전하게 꺼내기"]$v$::jsonb, $v$[]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_lessons (lesson_key, step, seq, title, goal, concept_key, est_minutes, explanation, analogy, example_code, example_output, line_notes, summary, ref_docs, source) values ($v$s1_l6$v$, 1, 6, $v$개발 환경 — 가상환경 · 패키지 · API 키 관리$v$, $v$프로젝트별 가상환경을 만들고, API 키를 코드에 쓰지 않고 환경변수로 안전하게 읽을 수 있다$v$, $v$py_env$v$, 15, $v$AI 앱을 만들려면 외부 라이브러리(패키지)를 설치하고, 유료 API를 쓰기 위한 비밀키를 다뤄야 해요. 이 두 가지를 안전하게 하는 방법을 배워요.

가상환경은 프로젝트마다 따로 쓰는 파이썬 공간이에요. 프로젝트 A와 B가 서로 다른 버전의 라이브러리를 써도 충돌하지 않아요.
- 만들기: `python -m venv .venv`
- 켜기(macOS·Linux): `source .venv/bin/activate`
- 켜기(Windows): `.venv\Scripts\activate`
- 패키지 설치: `pip install 패키지이름`

API 키는 비밀번호와 같아요. 코드에 직접 적어서 GitHub에 올리면 누구나 가져가 내 돈으로 API를 쓸 수 있어요. 그래서 키는 '환경변수'에 두고 코드에서는 `os.environ.get("키이름")`으로 읽어요.

보통은 프로젝트 폴더에 .env 파일을 만들어 `OPENAI_API_KEY=...`처럼 적고, `pip install python-dotenv` 후 `from dotenv import load_dotenv` → `load_dotenv()`로 불러와요. 그리고 .gitignore 파일에 `.env`를 적어 Git에 올라가지 않게 해요.

웹 서비스에서는 비밀키를 절대 브라우저(프론트엔드) 코드에 넣지 않아요. 브라우저 코드는 누구나 볼 수 있기 때문에, 키는 서버(백엔드)에만 두고 서버가 대신 API를 호출해요.

꼭 필요한 값이 없으면 `raise ValueError("메시지")`로 일부러 오류를 내서, 잘못된 설정을 바로 알아차리게 할 수 있어요.$v$, $v$가상환경은 요리마다 쓰는 전용 도마예요. 생선용, 과일용을 따로 쓰면 냄새가 섞이지 않죠. API 키는 집 열쇠예요. 열쇠를 대문에 붙여 두면(코드에 적어 공개) 누구나 들어올 수 있어요. 열쇠는 주머니(환경변수)에 넣고 필요할 때만 꺼내 써요.$v$, $v$import os

os.environ["MY_API_KEY"] = "test-123"   # 실습용: 실제로는 .env나 터미널에서 설정

api_key = os.environ.get("MY_API_KEY")
if api_key is None:
    print("API 키가 없어요. 환경변수를 설정하세요.")
else:
    print("키 길이:", len(api_key))   # 키 자체는 출력하지 않기

print(os.environ.get("NOT_SET", "기본값"))$v$, $v$키 길이: 8
기본값$v$, $v$[{"code":"import os","note":"운영체제 정보(환경변수 등)를 다루는 기본 도구를 불러와요."},{"code":"os.environ[\"MY_API_KEY\"] = \"test-123\"","note":"실습을 위해 코드에서 환경변수를 넣었어요. 실제 키는 절대 이렇게 쓰지 않아요."},{"code":"api_key = os.environ.get(\"MY_API_KEY\")","note":"환경변수를 읽어요. 없으면 None이 나와요."},{"code":"if api_key is None:","note":"값이 없는지 확인할 때는 is None을 써요."},{"code":"    print(\"키 길이:\", len(api_key))","note":"키를 그대로 출력하면 화면·로그에 남으니 길이만 확인해요."},{"code":"print(os.environ.get(\"NOT_SET\", \"기본값\"))","note":"없는 환경변수는 두 번째 값(기본값)을 돌려줘요."}]$v$::jsonb, $v$["가상환경: python -m venv .venv 로 프로젝트별 공간","pip install 로 패키지 설치","API 키는 코드에 쓰지 않고 환경변수 / .env + .gitignore","os.environ.get(\"이름\")은 없으면 None","비밀키는 서버에만, 브라우저 코드에는 절대 넣지 않기"]$v$::jsonb, $v$[{"title":"Python 공식 문서 — venv","url":"https://docs.python.org/3/library/venv.html","checked_on":"2026-12-10"},{"title":"python-dotenv (PyPI)","url":"https://pypi.org/project/python-dotenv/","checked_on":"2026-12-10"}]$v$::jsonb, $v$builtin$v$)
  on conflict (user_id, lesson_key) do update set step = excluded.step, seq = excluded.seq, title = excluded.title, goal = excluded.goal, concept_key = excluded.concept_key, est_minutes = excluded.est_minutes, explanation = excluded.explanation, analogy = excluded.analogy, example_code = excluded.example_code, example_output = excluded.example_output, line_notes = excluded.line_notes, summary = excluded.summary, ref_docs = excluded.ref_docs, source = excluded.source, updated_at = now() where ai_lessons.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_c1$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$다음 중 실수(float) 값은 무엇일까요?$v$, null, $v$["0.7","\"0.7\"","7","True"]$v$::jsonb, $v$0.7$v$, $v$[]$v$::jsonb, null, null, null, $v$소수점이 있는 숫자가 실수예요. "0.7"은 따옴표가 있어서 문자열이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_c2$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$이 코드의 출력 결과는?$v$, $v$x = 10
x = x + 5
print(x)$v$, $v$["15","10","x + 5","오류"]$v$::jsonb, $v$15$v$, $v$[]$v$::jsonb, null, null, null, $v$x + 5를 먼저 계산(15)한 뒤 x에 다시 넣으므로 15가 출력돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_c3$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 3, $v$short$v$, $v$check$v$, $v$"안녕하세요, 선일님"을 출력하려고 해요. 빈칸(___)에 들어갈 한 글자는?$v$, $v$name = "선일"
print(___"안녕하세요, {name}님")$v$, null, $v$f$v$, $v$["F"]$v$::jsonb, null, null, $v$문자열 안에 {변수}를 넣으려면 따옴표 앞에 무엇을 붙였죠?$v$, $v$따옴표 앞에 f를 붙인 f-string이어야 {name} 자리에 값이 들어가요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_c4$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$이 코드는 TypeError가 나요. 5가 출력되도록 올바르게 고친 줄은?$v$, $v$count = "3"
print(count + 2)$v$, $v$["print(int(count) + 2)","print(count + \"2\")","print(str(count) + 2)","print(count + 2.0)"]$v$::jsonb, $v$print(int(count) + 2)$v$, $v$[]$v$::jsonb, null, null, $v$"3"은 글자예요. 숫자로 바꾸는 함수가 필요해요.$v$, $v$문자열과 숫자는 더할 수 없어요. int(count)로 숫자 3으로 바꾼 뒤 더해야 5가 나와요. count + "2"는 "32"가 돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_code$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$변수 3개와 문장 1개를 만들어 보세요.
- model 에 문자열 "my-model"
- max_tokens 에 정수 256
- temperature 에 실수 0.2
- message 에 f-string으로 "my-model / 256 / 0.2" 를 만들기 (변수를 사용해서)$v$, null, null, $v$model = "my-model"
max_tokens = 256
temperature = 0.2
message = f"{model} / {max_tokens} / {temperature}"
print(message)$v$, $v$[]$v$::jsonb, $v$assert model == "my-model", "model 값이 \"my-model\"이어야 해요"
assert max_tokens == 256 and type(max_tokens) is int, "max_tokens는 정수 256이어야 해요"
assert temperature == 0.2 and type(temperature) is float, "temperature는 실수 0.2여야 해요"
assert message == "my-model / 256 / 0.2", "message가 \"my-model / 256 / 0.2\"와 같아야 해요"$v$, $v$# 아래에 변수를 만들어 보세요
model =
$v$, $v$f"{model} / {max_tokens} / {temperature}"$v$, $v$변수에 값을 넣고 f-string의 중괄호 안에 변수 이름을 쓰면 값이 들어가요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_r1$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$is_ready = True 에서 is_ready의 자료형은?$v$, null, $v$["bool","str","int","float"]$v$::jsonb, $v$bool$v$, $v$[]$v$::jsonb, null, null, null, $v$True/False는 불리언(bool)이에요. 따옴표가 없다는 점을 확인하세요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_r2$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 2, $v$choice$v$, $v$review$v$, $v$출력 결과는?$v$, $v$price = 1200
count = 3
print(f"합계: {price * count}원")$v$, $v$["합계: 3600원","합계: {price * count}원","합계: 1200 * 3원","오류"]$v$::jsonb, $v$합계: 3600원$v$, $v$[]$v$::jsonb, null, null, null, $v$f-string의 중괄호 안은 계산까지 해서 값이 들어가요. 1200 × 3 = 3600.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_p1$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$"100" (따옴표 포함)의 자료형은?$v$, null, $v$["str","int","float","bool"]$v$::jsonb, $v$str$v$, $v$[]$v$::jsonb, null, null, null, $v$숫자처럼 보여도 따옴표로 감싸면 문자열이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l1_p2$v$, $v$s1_l1$v$, $v$py_vars$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는?$v$, $v$a = "AI"
b = "개발"
print(a + " " + b)$v$, $v$["AI 개발","AI개발","a b","오류"]$v$::jsonb, $v$AI 개발$v$, $v$[]$v$::jsonb, null, null, null, $v$문자열끼리 +로 이어 붙일 수 있어요. 가운데 " "(공백)도 함께 붙어요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_c1$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$리스트의 첫 번째 값을 꺼내는 인덱스 번호는?$v$, null, $v$["0","1","-1","first"]$v$::jsonb, $v$0$v$, $v$[]$v$::jsonb, null, null, null, $v$파이썬 인덱스는 0부터 시작해요. -1은 마지막 값이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_c2$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$출력 결과는?$v$, $v$config = {"model": "my-model", "max_tokens": 300}
print(config["max_tokens"])$v$, $v$["300","max_tokens","{'max_tokens': 300}","KeyError 오류"]$v$::jsonb, $v$300$v$, $v$[]$v$::jsonb, null, null, null, $v$"max_tokens" 키에 들어 있는 값 300이 나와요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_c3$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 3, $v$short$v$, $v$check$v$, $v$대화 기록 끝에 새 메시지를 추가하려고 해요. 빈칸에 들어갈 메서드 이름은?$v$, $v$messages.___({"role": "user", "content": "고마워"})$v$, null, $v$append$v$, $v$[]$v$::jsonb, null, null, $v$리스트 끝에 붙인다는 뜻의 영어 단어$v$, $v$append(값)는 리스트 끝에 값을 추가해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_c4$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$이 코드는 NameError가 나요. 올바르게 고친 줄은?$v$, $v$user = {"name": "선일"}
print(user[name])$v$, $v$["print(user[\"name\"])","print(user[0])","print(user.name)","print(user(\"name\"))"]$v$::jsonb, $v$print(user["name"])$v$, $v$[]$v$::jsonb, null, null, null, $v$딕셔너리 키가 문자열이면 따옴표를 붙여야 해요. 따옴표가 없으면 name이라는 변수를 찾다가 오류가 나요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_code$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$history 리스트에 사용자 메시지 {"role": "user", "content": "오늘 날씨 어때?"} 를 추가하고,
last_role 변수에 마지막 메시지의 role 값을 넣으세요.$v$, null, null, $v$history = [{"role": "system", "content": "너는 친절한 비서야."}]
history.append({"role": "user", "content": "오늘 날씨 어때?"})
last_role = history[-1]["role"]
print(last_role)$v$, $v$[]$v$::jsonb, $v$assert len(history) == 2, "history에 메시지가 2개 있어야 해요"
assert history[1] == {"role": "user", "content": "오늘 날씨 어때?"}, "추가한 메시지의 role·content를 확인하세요"
assert last_role == "user", "last_role은 마지막 메시지의 role이어야 해요"$v$, $v$history = [{"role": "system", "content": "너는 친절한 비서야."}]

# 아래에 작성
$v$, $v$history.append({...}) 다음 history[-1]["role"]$v$, $v$append로 추가하고, [-1]로 마지막 메시지를 꺼낸 뒤 ["role"]로 값을 꺼내요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_r1$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 1, $v$choice$v$, $v$review$v$, $v${"role": "user"} 에서 "role"은 무엇이라고 부르나요?$v$, null, $v$["키(key)","값(value)","인덱스","리스트"]$v$::jsonb, $v$키(key)$v$, $v$[]$v$::jsonb, null, null, null, $v$콜론 왼쪽이 키, 오른쪽("user")이 값이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_r2$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 2, $v$choice$v$, $v$review$v$, $v$출력 결과는?$v$, $v$nums = [10, 20, 30]
nums.append(40)
print(len(nums), nums[-1])$v$, $v$["4 40","3 30","4 10","3 40"]$v$::jsonb, $v$4 40$v$, $v$[]$v$::jsonb, null, null, null, $v$40을 추가해서 4개가 됐고, 마지막 값은 40이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_p1$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$다음 중 리스트는?$v$, null, $v$["[\"a\", \"b\"]","{\"a\": 1}","\"a, b\"","(a)"]$v$::jsonb, $v$["a", "b"]$v$, $v$[]$v$::jsonb, null, null, null, $v$대괄호 [ ]로 감싼 것이 리스트, 중괄호 { }에 키:값이 있으면 딕셔너리예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l2_p2$v$, $v$s1_l2$v$, $v$py_collections$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는?$v$, $v$m = {"role": "assistant", "content": "네"}
print(m["role"])$v$, $v$["assistant","네","role","m"]$v$::jsonb, $v$assistant$v$, $v$[]$v$::jsonb, null, null, null, $v$"role" 키의 값인 assistant가 나와요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_c1$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$if 조건이 거짓이고 다른 조건도 없을 때 실행되는 부분은?$v$, null, $v$["else","if","for","print"]$v$::jsonb, $v$else$v$, $v$[]$v$::jsonb, null, null, null, $v$위의 조건이 모두 거짓이면 else 아래가 실행돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_c2$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$출력 결과는?$v$, $v$for i in range(3):
    print(i)$v$, $v$["0 1 2 (한 줄에 하나씩)","1 2 3 (한 줄에 하나씩)","0 1 2 3 (한 줄에 하나씩)","3"]$v$::jsonb, $v$0 1 2 (한 줄에 하나씩)$v$, $v$[]$v$::jsonb, null, null, null, $v$range(3)은 0부터 시작해 3 직전까지, 즉 0, 1, 2예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_c3$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 3, $v$short$v$, $v$check$v$, $v$점수가 80 이상이면 "합격"을 출력하려고 해요. 빈칸에 들어갈 비교 연산자는?$v$, $v$score = 85
if score ___ 80:
    print("합격")$v$, null, $v$>=$v$, $v$[]$v$::jsonb, null, null, $v$"이상"은 같은 경우도 포함해요.$v$, $v$"80 이상"은 80도 포함하므로 >= 를 써요. > 는 "초과"예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_c4$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$이 코드는 실행되지 않아요. 무엇이 잘못됐나요?$v$, $v$for word in ["AI", "Python"]
    print(word)$v$, $v$["for 줄 끝에 콜론(:)이 없다","print 줄을 들여쓰면 안 된다","리스트 안에 따옴표를 쓰면 안 된다","word 대신 i를 써야 한다"]$v$::jsonb, $v$for 줄 끝에 콜론(:)이 없다$v$, $v$[]$v$::jsonb, null, null, null, $v$for, if, def 같은 줄 끝에는 반드시 콜론(:)이 있어야 해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_code$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$words 리스트에서 길이가 3 이상인 단어만 순서대로 long_words 리스트에 모으세요.$v$, null, null, $v$words = ["AI", "LLM", "RAG", "Python", "go"]
long_words = []
for w in words:
    if len(w) >= 3:
        long_words.append(w)
print(long_words)$v$, $v$[]$v$::jsonb, $v$assert long_words == ["LLM", "RAG", "Python"], f"결과가 {long_words} 예요. 길이 3 이상인 단어만 순서대로 모으세요"$v$, $v$words = ["AI", "LLM", "RAG", "Python", "go"]
long_words = []

# 아래에 for와 if를 사용해 작성
$v$, $v$for w in words: 안에서 if len(w) >= 3: 이면 long_words.append(w)$v$, $v$for로 단어를 하나씩 꺼내고, if로 길이를 확인해서 조건에 맞을 때만 append해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_r1$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$"==" 의 의미는?$v$, null, $v$["두 값이 같은지 비교","오른쪽 값을 왼쪽에 넣기","두 값을 더하기","값을 출력하기"]$v$::jsonb, $v$두 값이 같은지 비교$v$, $v$[]$v$::jsonb, null, null, null, $v$== 는 비교(같으면 True), = 는 대입(넣기)이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_r2$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 2, $v$choice$v$, $v$review$v$, $v$출력 결과는?$v$, $v$n = 0
for x in [1, 2, 3, 4]:
    if x % 2 == 0:
        n = n + x
print(n)$v$, $v$["6","10","4","0"]$v$::jsonb, $v$6$v$, $v$[]$v$::jsonb, null, null, null, $v$x % 2 == 0은 짝수라는 뜻이에요. 짝수 2와 4만 더해서 6이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_p1$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$for 문의 역할은?$v$, null, $v$["여러 값을 하나씩 꺼내 같은 작업을 반복","조건이 맞을 때 한 번만 실행","값에 이름 붙이기","프로그램 종료"]$v$::jsonb, $v$여러 값을 하나씩 꺼내 같은 작업을 반복$v$, $v$[]$v$::jsonb, null, null, null, $v$for는 리스트 같은 묶음에서 값을 하나씩 꺼내 반복해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l3_p2$v$, $v$s1_l3$v$, $v$py_control$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는?$v$, $v$t = 15
if t > 20:
    print("A")
elif t > 10:
    print("B")
else:
    print("C")$v$, $v$["B","A","C","A B"]$v$::jsonb, $v$B$v$, $v$[]$v$::jsonb, null, null, null, $v$15 > 20은 거짓, 15 > 10은 참이라서 B만 출력돼요. 참인 첫 조건 하나만 실행돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_c1$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$함수가 계산한 값을 바깥으로 돌려줄 때 쓰는 키워드는?$v$, null, $v$["return","print","def","break"]$v$::jsonb, $v$return$v$, $v$[]$v$::jsonb, null, null, null, $v$return 값 으로 결과를 돌려줘요. print는 화면에 보여주기만 해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_c2$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$출력 결과는?$v$, $v$def add(a, b=10):
    return a + b

print(add(5))$v$, $v$["15","5","10","오류"]$v$::jsonb, $v$15$v$, $v$[]$v$::jsonb, null, null, null, $v$b를 넣지 않았으니 기본값 10을 써서 5 + 10 = 15예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_c3$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 3, $v$short$v$, $v$check$v$, $v$함수를 만들려고 해요. 빈칸에 들어갈 키워드는?$v$, $v$___ greet(name):
    return f"안녕, {name}"$v$, null, $v$def$v$, $v$[]$v$::jsonb, null, null, null, $v$함수 정의는 def로 시작해요 (define의 줄임말).$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_c4$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$이 코드는 8이 아니라 None을 출력해요. 함수 안의 줄을 어떻게 고쳐야 할까요?$v$, $v$def double(x):
    x * 2

print(double(4))$v$, $v$["    return x * 2","    print x * 2","    x = 2","    double = x * 2"]$v$::jsonb, $v$    return x * 2$v$, $v$[]$v$::jsonb, null, null, null, $v$계산만 하고 return이 없으면 함수 결과는 None이에요. return x * 2로 돌려줘야 해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_code$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$문장을 받아 공백 기준 단어 수를 돌려주는 count_words(text) 함수를 만드세요.
- 빈 문자열이면 0
- 공백이 여러 칸이어도 단어만 세기

힌트: "a  b".split() → ["a", "b"]$v$, null, null, $v$def count_words(text):
    return len(text.split())

print(count_words("AI 앱을 만들자"))$v$, $v$[]$v$::jsonb, $v$assert count_words("AI 앱을 만들자") == 3, "\"AI 앱을 만들자\"는 3이어야 해요"
assert count_words("") == 0, "빈 문자열은 0이어야 해요"
assert count_words("  여러   칸  공백 ") == 3, "공백이 여러 칸이어도 단어 3개예요"$v$, $v$def count_words(text):
    # 여기에 작성
    pass
$v$, $v$text.split()은 공백으로 나눈 리스트를 돌려줘요. 그 길이를 return$v$, $v$split()은 공백(여러 칸 포함)을 기준으로 나눠요. 그 리스트의 len을 return하면 돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_r1$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$def f(x): 에서 x를 무엇이라고 부르나요?$v$, null, $v$["매개변수","반환값","모듈","키"]$v$::jsonb, $v$매개변수$v$, $v$[]$v$::jsonb, null, null, null, $v$함수가 입력으로 받는 값의 이름을 매개변수라고 해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_r2$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 2, $v$choice$v$, $v$review$v$, $v$출력 결과는?$v$, $v$def label(score):
    if score >= 60:
        return "통과"
    return "재도전"

print(label(59))$v$, $v$["재도전","통과","None","59"]$v$::jsonb, $v$재도전$v$, $v$[]$v$::jsonb, null, null, null, $v$59 >= 60은 거짓이라 첫 return을 건너뛰고 "재도전"을 돌려줘요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_p1$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$def hello(): 로 만든 함수를 실행(호출)하는 올바른 방법은?$v$, null, $v$["hello()","def hello","hello","call hello"]$v$::jsonb, $v$hello()$v$, $v$[]$v$::jsonb, null, null, null, $v$함수 이름 뒤에 괄호를 붙여야 실행돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l4_p2$v$, $v$s1_l4$v$, $v$py_functions$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는?$v$, $v$def f(n):
    return n * n

print(f(3) + 1)$v$, $v$["10","9","7","16"]$v$::jsonb, $v$10$v$, $v$[]$v$::jsonb, null, null, null, $v$f(3)은 3 × 3 = 9, 여기에 1을 더해 10이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_c1$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$JSON 글자(문자열)를 파이썬 딕셔너리로 바꾸는 함수는?$v$, null, $v$["json.loads","json.dumps","json.print","dict.json"]$v$::jsonb, $v$json.loads$v$, $v$[]$v$::jsonb, null, null, null, $v$loads는 글자를 읽어(load) 파이썬 값으로, dumps는 그 반대예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_c2$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$출력 결과는?$v$, $v$import json
d = json.loads('{"a": 1, "b": [2, 3]}')
print(d["b"][1])$v$, $v$["3","2","[2, 3]","1"]$v$::jsonb, $v$3$v$, $v$[]$v$::jsonb, null, null, null, $v$d["b"]는 리스트 [2, 3]이고, 그중 인덱스 1은 3이에요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_c3$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 3, $v$short$v$, $v$check$v$, $v$숫자로 바꿀 수 없으면 0을 쓰려고 해요. 빈칸에 들어갈 키워드는?$v$, $v$try:
    n = int("abc")
___ ValueError:
    n = 0$v$, null, $v$except$v$, $v$[]$v$::jsonb, null, null, null, $v$try에서 오류가 나면 except 오류종류: 부분이 실행돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_c4$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$data = {"name": "선일"} 일 때, 없는 키 "age"를 오류 없이 꺼내고 없으면 0을 받는 코드는?$v$, null, $v$["data.get(\"age\", 0)","data[\"age\"]","data.age","data.get(0, \"age\")"]$v$::jsonb, $v$data.get("age", 0)$v$, $v$[]$v$::jsonb, null, null, null, $v$get(키, 기본값)은 키가 없으면 기본값을 돌려줘요. data["age"]는 KeyError가 나요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_code$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$AI 응답 글자를 받아 처리하는 safe_parse(text) 함수를 만드세요.
- JSON 해석에 성공하면 그 결과(딕셔너리)를 return
- 실패하면 {"error": "invalid"} 를 return$v$, null, null, $v$import json

def safe_parse(text):
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"error": "invalid"}

print(safe_parse('{"x": 1}'))
print(safe_parse("hello"))$v$, $v$[]$v$::jsonb, $v$assert safe_parse('{"x": 1}') == {"x": 1}, "올바른 JSON이면 딕셔너리를 돌려줘야 해요"
assert safe_parse("hello") == {"error": "invalid"}, "JSON이 아니면 {\"error\": \"invalid\"}"
assert safe_parse('{"y": [1, 2]}')["y"] == [1, 2], "리스트가 든 JSON도 해석돼야 해요"$v$, $v$import json

def safe_parse(text):
    # 여기에 try / except 로 작성
    pass
$v$, $v$try: return json.loads(text)  /  except json.JSONDecodeError: return {...}$v$, $v$try 안에서 json.loads 결과를 바로 return하고, except에서 실패용 딕셔너리를 return해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_r1$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$json.dumps의 역할은?$v$, null, $v$["파이썬 값을 JSON 글자로 바꾸기","JSON 글자를 딕셔너리로 바꾸기","파일 삭제","오류 무시"]$v$::jsonb, $v$파이썬 값을 JSON 글자로 바꾸기$v$, $v$[]$v$::jsonb, null, null, null, $v$dumps는 파이썬 값을 글자로 "쏟아내요(dump)". 저장하거나 보낼 때 써요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_r2$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 2, $v$choice$v$, $v$review$v$, $v$출력 결과는?$v$, $v$try:
    x = 10 / 0
except ZeroDivisionError:
    x = -1
print(x)$v$, $v$["-1","0","오류로 멈춤","10"]$v$::jsonb, $v$-1$v$, $v$[]$v$::jsonb, null, null, null, $v$0으로 나누면 ZeroDivisionError가 나서 except로 가고 x는 -1이 돼요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_p1$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$try 블록 안에서 오류가 나면 어디가 실행되나요?$v$, null, $v$["except 블록","try 블록 처음부터 다시","프로그램이 무조건 종료","아무것도 안 함"]$v$::jsonb, $v$except 블록$v$, $v$[]$v$::jsonb, null, null, null, $v$오류 종류가 맞는 except 블록으로 이동해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l5_p2$v$, $v$s1_l5$v$, $v$py_json$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는?$v$, $v$import json
print(json.dumps({"n": None}))$v$, $v$["{\"n\": null}","{\"n\": None}","{'n': None}","오류"]$v$::jsonb, $v${"n": null}$v$, $v$[]$v$::jsonb, null, null, null, $v$파이썬 None은 JSON에서 null, True는 true로 바뀌어요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_c1$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 1, $v$choice$v$, $v$check$v$, $v$API 키를 다루는 가장 안전한 방법은?$v$, null, $v$["환경변수(.env)에 두고 .gitignore로 Git에서 제외","코드에 직접 적어 GitHub에 올리기","웹사이트 JavaScript 코드에 넣기","README에 적어 두기"]$v$::jsonb, $v$환경변수(.env)에 두고 .gitignore로 Git에서 제외$v$, $v$[]$v$::jsonb, null, null, null, $v$키가 코드나 공개 저장소, 브라우저 코드에 있으면 누구나 볼 수 있어요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_c2$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 2, $v$choice$v$, $v$check$v$, $v$출력 결과는?$v$, $v$import os
os.environ["MODE"] = "dev"
print(os.environ.get("MODE", "prod"))$v$, $v$["dev","prod","MODE","None"]$v$::jsonb, $v$dev$v$, $v$[]$v$::jsonb, null, null, null, $v$MODE가 설정돼 있으니 기본값 "prod" 대신 "dev"가 나와요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_c3$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 3, $v$short$v$, $v$check$v$, $v$프로젝트 폴더에 가상환경을 만드는 명령이에요. 빈칸에 들어갈 단어는?$v$, $v$python -m ___ .venv$v$, null, $v$venv$v$, $v$[]$v$::jsonb, null, null, null, $v$python -m venv 폴더이름 으로 가상환경을 만들어요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_c4$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 3, $v$choice$v$, $v$check$v$, $v$환경변수가 설정되지 않았을 때 KeyError 대신 None을 받으려면 어떻게 고쳐야 할까요?$v$, $v$import os
api_key = os.environ["OPENAI_API_KEY"]$v$, $v$["api_key = os.environ.get(\"OPENAI_API_KEY\")","api_key = os.environ(\"OPENAI_API_KEY\")","api_key = os.get(\"OPENAI_API_KEY\")","api_key = os.environ.OPENAI_API_KEY"]$v$::jsonb, $v$api_key = os.environ.get("OPENAI_API_KEY")$v$, $v$[]$v$::jsonb, null, null, null, $v$[ ]로 꺼내면 없을 때 KeyError, .get()은 None을 돌려줘요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_code$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 4, $v$code$v$, $v$practice$v$, $v$꼭 필요한 환경변수를 읽는 get_required_env(name) 함수를 만드세요.
- 값이 있으면 그 값을 return
- 없거나 빈 문자열("")이면 raise ValueError(f"{name} 환경변수가 없습니다")$v$, null, null, $v$import os

def get_required_env(name):
    value = os.environ.get(name)
    if not value:
        raise ValueError(f"{name} 환경변수가 없습니다")
    return value$v$, $v$[]$v$::jsonb, $v$import os
os.environ["A_KEY"] = "abc"
assert get_required_env("A_KEY") == "abc", "값이 있으면 그 값을 돌려줘야 해요"
os.environ["EMPTY_KEY"] = ""
for _name in ["NO_SUCH_KEY_XYZ", "EMPTY_KEY"]:
    try:
        get_required_env(_name)
    except ValueError as e:
        assert _name in str(e), "오류 메시지에 환경변수 이름을 넣으세요"
    else:
        raise AssertionError(f"{_name}처럼 값이 없으면 ValueError를 일으켜야 해요")$v$, $v$import os

def get_required_env(name):
    # 여기에 작성
    pass
$v$, $v$value = os.environ.get(name) → if not value: raise ValueError(...) → return value$v$, $v$get으로 읽고, None이나 빈 문자열이면(not value) raise로 오류를 일으켜요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_r1$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$pip의 역할은?$v$, null, $v$["파이썬 패키지(라이브러리) 설치","가상환경 삭제","코드 실행 속도 향상","API 키 발급"]$v$::jsonb, $v$파이썬 패키지(라이브러리) 설치$v$, $v$[]$v$::jsonb, null, null, null, $v$pip install 패키지이름 으로 라이브러리를 설치해요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_r2$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 1, $v$choice$v$, $v$review$v$, $v$.gitignore 파일에 .env 를 적으면 어떻게 되나요?$v$, null, $v$["Git이 .env 파일을 추적·업로드하지 않는다",".env 파일이 삭제된다",".env 파일이 암호화된다","파이썬이 .env를 읽지 못한다"]$v$::jsonb, $v$Git이 .env 파일을 추적·업로드하지 않는다$v$, $v$[]$v$::jsonb, null, null, null, $v$.gitignore는 Git이 무시할 파일 목록이에요. 파일은 내 컴퓨터에 그대로 있어요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_p1$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 1, $v$choice$v$, $v$practice$v$, $v$가상환경을 쓰는 가장 큰 이유는?$v$, null, $v$["프로젝트마다 패키지 버전을 따로 관리","인터넷 속도 향상","API 비용 절감","코드 자동 작성"]$v$::jsonb, $v$프로젝트마다 패키지 버전을 따로 관리$v$, $v$[]$v$::jsonb, null, null, null, $v$프로젝트끼리 패키지 버전이 충돌하지 않게 공간을 나눠요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';
insert into public.ai_questions (question_key, lesson_key, concept_key, step, level, kind, purpose, prompt, code, choices, answer, accept, tests, starter, hint, explanation, source) values ($v$s1_l6_p2$v$, $v$s1_l6$v$, $v$py_env$v$, 1, 2, $v$choice$v$, $v$practice$v$, $v$출력 결과는? (NOPE_123은 설정되지 않은 환경변수)$v$, $v$import os
print(os.environ.get("NOPE_123") is None)$v$, $v$["True","False","None","KeyError 오류"]$v$::jsonb, $v$True$v$, $v$[]$v$::jsonb, null, null, null, $v$.get()은 없으면 None을 돌려주니 is None 비교 결과는 True예요.$v$, $v$builtin$v$)
  on conflict (user_id, question_key) do update set lesson_key = excluded.lesson_key, concept_key = excluded.concept_key, step = excluded.step, level = excluded.level, kind = excluded.kind, purpose = excluded.purpose, prompt = excluded.prompt, code = excluded.code, choices = excluded.choices, answer = excluded.answer, accept = excluded.accept, tests = excluded.tests, starter = excluded.starter, hint = excluded.hint, explanation = excluded.explanation, source = excluded.source where ai_questions.source = 'builtin';

select (select count(*) from public.ai_lessons) as lessons, (select count(*) from public.ai_questions) as questions;
