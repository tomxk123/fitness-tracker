# 한국사 심화 학습 — ChatGPT 연동 안내

이 문서 하나만 ChatGPT에 첨부하면 돼요. ChatGPT가 Supabase에 단원, 문제, 모의고사를 직접 등록하고, 사이트는 등록된 자료로 매일 학습을 만들어요. 유료 AI API는 쓰지 않아요.

- Supabase 프로젝트: fitness-tracker (`toseliqoagxelfdbveoy`)
- 시험: 2027년 2월 13일 토요일 제82회 심화. 합격선 60점, 목표 80점
- 역할: **ChatGPT**는 자료와 문제를 만들고, **사이트**는 무엇을 언제 풀지 정하고, **Supabase**에 모든 기록을 저장해요.

## 1. 처음 한 번: DB 추가 작업

`supabase/15_kh_upgrade.sql`을 한 번 실행해요. 앞서 실행한 `12_korean_history.sql`과 `13_study_coach.sql`이 필요해요. **기존 표, 문제, 풀이 기록은 지우거나 바꾸지 않아요.** 여러 번 실행해도 결과가 같아요.

| 추가하는 것 | 필요한 이유 |
|---|---|
| `kh_settings.weekend_minutes` 열 | 평일 60분과 주말 120분을 따로 저장하려고 |
| `kh_mock_rounds`, `kh_mock_questions`, `kh_mock_attempts` 표 | 50문항, 5지선다, 문항별 배점의 실전 모의고사. 기존 `mock_*` 표는 지텔프 4지선다 전용이라 담을 수 없음 |
| 중복 문제 방지 색인과 검사 | 같은 지문, 자료, 정답의 문제가 두 번 등록되지 않게. 학습용 문제가 모의고사에 섞이지 않게 |
| 조회용 뷰 9개와 `kh_chatgpt_todo()` 함수 | ChatGPT가 진도, 약점, 부족한 문제를 정확히 조회하려고 |

실행을 부탁할 때 보낼 말:

```text
첨부한 15_kh_upgrade.sql을 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에서 그대로 실행해 줘.
기존 표와 기록은 지우거나 바꾸지 말고, 파일 내용만 실행해.
끝나면 아래 세 가지를 실행해서 결과를 알려 줘.
1) select count(*) from kh_curriculum;            → 51이어야 해
2) select title, state, concepts, level1, level2, level3, level4 from kh_unit_status where step <= 2;
3) select public.kh_chatgpt_todo();
```

실행하기 전에도 사이트는 정상으로 동작해요. 모의고사 화면만 "표를 만들어야 해요"라고 안내해요.

## 2. 조회하는 법

매일은 이것 하나면 충분해요.

```sql
select public.kh_chatgpt_todo();
```

| 알고 싶은 것 | 조회 |
|---|---|
| 현재 진도와 다음에 필요한 단원 | `select * from kh_next_units order by turn limit 5;` 전체는 `kh_unit_status` |
| 개념별 숙달도와 취약점 | `select title, state, level, mastery, accuracy, first_seen, first_solid, reasons from kh_concept_status order by mastery;` |
| 난이도별 안 푼 문제 수 | `kh_concept_status`의 `unseen1` ~ `unseen4` |
| 새로 필요한 변형 문제 수 | `select * from kh_question_needs;` (개념, 난이도, 필요한 개수) |
| 반복 오답과 복습 예정일 | `select title, repeat_wrong, open_wrong, next_review_on from kh_concept_status where repeat_wrong > 0 or due_now;` |
| 모의고사 취약 영역 | `select * from kh_mock_weak_areas;` 틀린 문항은 `kh_mock_wrong_items` |
| 모의고사 등록 상태 | `select * from kh_mock_round_status;` (빠진 번호, 배점 합계, 응시 여부) |

`state`의 뜻: `new` 안 배움, `learning` 익히는 중, `weak` 약함, `site_high` 숙달, `confirmed` 모의고사에서도 확인됨.

이미 마친 단원은 `kh_next_units`에 다시 나오지 않아요. 마친 단원에 개념을 추가하면 사이트는 그 개념만 새로 가르치고, 단원을 처음부터 다시 시작하지 않아요.

## 3. 매일 자동 문제 보충 요청문

ChatGPT 예약 작업(매일 아침)에 그대로 넣어 두세요. 사이트의 **공부 화면 > 더 보기 > 매일 자동으로 문제 채우기**를 눌러도 같은 글이 복사돼요.

```text
[매일 한국사 자료 보충]
Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에서 아래 순서대로 해 줘. 내 학습 기록(kh_attempts, kh_progress, kh_unit_progress, kh_sessions, kh_settings, kh_mock_attempts, study_*)은 읽기만 하고 절대 고치거나 지우지 마.

1) 오늘 채울 것 확인: select public.kh_chatgpt_todo();
   (함수가 없다고 나오면 저장소 tomxk123/fitness-tracker의 supabase/15_kh_upgrade.sql을 먼저 실행해 줘)

2) 새 단원: progress.ready_ahead(자료가 준비된 다음 단원 수)가 4보다 작으면, next_units를 위에서부터 4가 될 때까지 만들어 등록해. 하루 최대 3단원, 한 단원을 끝까지 넣고 다음 단원으로. 이미 마친 단원은 건드리지 마.

3) 변형 문제: question_needs를 위에서부터 최대 20문제. concept_key와 level마다 need 개수만큼 만들어.
   먼저 select question_key, level, stem, source_text, answer from kh_questions where concept_key = '…'; 로 기존 문제를 보고, 묻는 사실이나 자료가 다른 문제로 만들어.
   state가 weak이면 reasons와 repeat_wrong을 보고, 자주 헷갈리는 내용을 오답 선택지에 넣어 줘. question_key 끝 글자는 기존 다음 글자(c, d, e…)로.

4) 모의고사: mock.unfinished_rounds에 빠진 번호(missing)가 있으면 그것부터 채워. ready_untaken이 0이고 exam.d_day가 35 이하면 새 회차 1개를 만들어. mock.weak_areas의 시대·단원은 새 회차에서 1~2문항 더 넣어 줘.

5) 확인: select unit_key, title, state, concepts, level1, level2, level3, level4 from public.kh_unit_status where unit_key in (오늘 넣은 단원); 과 select round_key, questions, points, ready, missing_numbers from public.kh_mock_round_status;

6) 결과는 '새 단원 / 변형 문제 수 / 모의고사 상태 / 넣지 못한 것과 이유'만 짧게 알려 줘. 확인하지 못한 사실은 넣지 말고 빼 줘.

[등록 규칙]
저장 순서는 kh_units → kh_concepts → kh_questions. user_id는 넣지 마(자동으로 내 계정). source는 'chatgpt', batch는 오늘 날짜.
이미 있는 행은 지우거나 덮어쓰지 말고, insert … on conflict do nothing 으로만 추가해.

1) kh_units: 단원마다 1행
- unit_key, step, seq, title은 kh_curriculum에 있는 값을 그대로. era(시대), period(시기), goal(마치면 할 수 있는 것), est_minutes 10~14
- story: 처음 배우는 사람도 이해하는 이야기식 설명. 원인 → 사건 → 결과 순서, 문단은 빈 줄로 구분, 핵심어는 **굵게**, 1,000~1,600자. 끝에 '- 시험 공식: …' 2~3줄
- keywords 6~12개 [{"term","desc","importance":1~3,"concept_key"}] (3 = 시험에 가장 자주 나오는 것만)
- relations 3~6개 [{"from","to","relation","desc"}] 인물·사건·제도가 이어지는 까닭
- timeline 3~8개 [{"year":정수(기원전은 음수),"when":"기원전 108년","label","desc","concept_key"}]
- summary 4~6줄, images는 [이미지 규칙]을 지킬 수 있을 때만 (아니면 [])

2) kh_concepts: 단원마다 3~5개
- concept_key는 영문 소문자·숫자·밑줄, 기존 키와 겹치지 않게. unit_key, step, era, topic, title, summary(1~3문장), keywords, importance 1~3, related(관련 개념 키)
- category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나

3) kh_questions: 개념마다 Level 1·2·3·4를 2문제씩 (8문제)
- question_key는 '{unit_key}_{concept_key}_l{레벨}{a|b|c…}'. concept_key, related_concepts, unit_key, step, era, topic, importance
- Level 1 기본 개념 확인: 선택지 2개 / Level 2 핵심 키워드 구별: 3개 / Level 3 인물·사건·시대 비교: 5개 / Level 4 실제 한능검 심화 수준: 5개, 사료·유물·사건 순서 자료(source_text) 필수
- qtype은 concept · keyword · compare · source · artifact · order · mixed 중 하나
- choices는 번호 없이 서로 다른 문장, answer는 choices 중 하나와 글자까지 똑같이
- hint는 정답을 직접 말하지 않는 한 문장, explanation은 왜 정답인지 1~2문장
- choice_notes는 choices와 같은 순서·같은 개수. 오답이 어느 시대·나라·인물의 내용인지 꼭 적기 (헷갈린 개념을 찾아 비교해 주는 데 써)
- source_ref는 출처. 사료는 '「삼국사기」 고구려 본기 (번역·재구성)'처럼, 직접 만들었으면 '자체 제작'

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 다시 풀어 확인. 기출 문장과 선택지를 그대로 옮기지 말 것. 같은 레벨의 두 문제는 묻는 사실이나 자료가 달라야 해(문장만 바꾼 문제 금지).
[이미지 규칙] 퍼블릭 도메인·CC 라이선스·공공누리 제1유형 사진만. url은 https 원본 파일, credit·license·source_url(파일 설명 페이지) 필수. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 넣지 말 것.

[모의고사 규칙]
kh_mock_rounds에 회차 1행(round_key 'gpt-01'처럼, title '실전 모의고사 1회', kind 'original')을 먼저 넣고, kh_mock_questions에 50문항을 10문항씩 나눠 넣어.
- question_no 1~50, points는 1점 10문항 · 2점 30문항 · 3점 10문항(합계 100점), choices 서로 다른 5개, answer는 정답 번호 1~5(1~5가 고르게)
- 시대 배분(대략): 선사·고조선 3, 삼국·가야 5, 남북국 3, 고려 8, 조선 전기 5, 조선 후기 6, 개항기 7, 일제강점기 7, 현대 4, 통합(지역사·세시 풍속·문화유산) 2. 시대 순서로 배열하되 통합 문항은 뒤쪽에
- step(시대 단계 1~10), unit_key(kh_curriculum의 단원), concept_key(등록된 개념이 있으면), category, topic, qtype, stem, source_text(대부분의 문항에 사료·자료), explanation, choice_notes 5개, source_ref
- 문제 본문에 시대나 유형을 알려 주는 말을 넣지 마. 실제 시험처럼 '(가) 왕의 재위 기간에 있었던 사실로 옳은 것은?'처럼 자료로 추론하게
- 학습용 문제(kh_questions)와 다른 자료·다른 사실을 쓸 것. 같은 문제는 저장이 거부돼
- 다 넣은 뒤 select questions, points, p1, p2, p3, ready, missing_numbers, unknown_concepts from kh_mock_round_status where round_key = '…'; 에서 ready가 true인지 확인
```

## 4. 단원을 몰아서 만들 때

사이트의 **공부 화면 > 더 보기 > 다음 단원 3개 만들기**를 누르면 지금 진도에 맞는 요청문이 복사돼요. 아래는 4단원까지 마쳤을 때의 예시예요.

```text
한국사능력검정시험 심화 학습 사이트에 넣을 단원 3개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에 직접 등록해 줘. 오늘은 2026-12-27이야.

[만들 단원 — 이 순서대로, 한 단원을 끝까지 넣고 다음 단원으로]
- s2_u1 (STEP 2 삼국·가야, 1번째) 고구려의 성장: 태조왕부터 장수왕까지 전성기의 형성
- s2_u2 (STEP 2 삼국·가야, 2번째) 백제의 성장과 변천: 한성·웅진·사비 시기, 근초고왕·무령왕·성왕
- s2_u3 (STEP 2 삼국·가야, 3번째) 신라의 성장과 가야: 지증왕·법흥왕·진흥왕, 금관가야와 대가야

[먼저 확인] select concept_key, title, unit_key from kh_concepts order by unit_key; 로 이미 있는 개념 키를 보고 겹치지 않게 만들어.

[등록 규칙]
저장 순서는 kh_units → kh_concepts → kh_questions. user_id는 넣지 마(자동으로 내 계정). source는 'chatgpt', batch는 오늘 날짜.
이미 있는 행은 지우거나 덮어쓰지 말고, insert … on conflict do nothing 으로만 추가해.

1) kh_units: 단원마다 1행
- unit_key, step, seq, title은 kh_curriculum에 있는 값을 그대로. era(시대), period(시기), goal(마치면 할 수 있는 것), est_minutes 10~14
- story: 처음 배우는 사람도 이해하는 이야기식 설명. 원인 → 사건 → 결과 순서, 문단은 빈 줄로 구분, 핵심어는 **굵게**, 1,000~1,600자. 끝에 '- 시험 공식: …' 2~3줄
- keywords 6~12개 [{"term","desc","importance":1~3,"concept_key"}] (3 = 시험에 가장 자주 나오는 것만)
- relations 3~6개 [{"from","to","relation","desc"}] 인물·사건·제도가 이어지는 까닭
- timeline 3~8개 [{"year":정수(기원전은 음수),"when":"기원전 108년","label","desc","concept_key"}]
- summary 4~6줄, images는 [이미지 규칙]을 지킬 수 있을 때만 (아니면 [])

2) kh_concepts: 단원마다 3~5개
- concept_key는 영문 소문자·숫자·밑줄, 기존 키와 겹치지 않게. unit_key, step, era, topic, title, summary(1~3문장), keywords, importance 1~3, related(관련 개념 키)
- category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나

3) kh_questions: 개념마다 Level 1·2·3·4를 2문제씩 (8문제)
- question_key는 '{unit_key}_{concept_key}_l{레벨}{a|b|c…}'. concept_key, related_concepts, unit_key, step, era, topic, importance
- Level 1 기본 개념 확인: 선택지 2개 / Level 2 핵심 키워드 구별: 3개 / Level 3 인물·사건·시대 비교: 5개 / Level 4 실제 한능검 심화 수준: 5개, 사료·유물·사건 순서 자료(source_text) 필수
- qtype은 concept · keyword · compare · source · artifact · order · mixed 중 하나
- choices는 번호 없이 서로 다른 문장, answer는 choices 중 하나와 글자까지 똑같이
- hint는 정답을 직접 말하지 않는 한 문장, explanation은 왜 정답인지 1~2문장
- choice_notes는 choices와 같은 순서·같은 개수. 오답이 어느 시대·나라·인물의 내용인지 꼭 적기 (헷갈린 개념을 찾아 비교해 주는 데 써)
- source_ref는 출처. 사료는 '「삼국사기」 고구려 본기 (번역·재구성)'처럼, 직접 만들었으면 '자체 제작'

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 다시 풀어 확인. 기출 문장과 선택지를 그대로 옮기지 말 것. 같은 레벨의 두 문제는 묻는 사실이나 자료가 달라야 해(문장만 바꾼 문제 금지).
[이미지 규칙] 퍼블릭 도메인·CC 라이선스·공공누리 제1유형 사진만. url은 https 원본 파일, credit·license·source_url(파일 설명 페이지) 필수. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 넣지 말 것.

[확인] 넣은 뒤 select unit_key, concept_key, title, level1, level2, level3, level4 from kh_concept_coverage where unit_key in ('s2_u1', 's2_u2', 's2_u3'); 를 실행해서 난이도마다 2문제 이상인지 보고 부족하면 채워 줘.
내 학습 기록(kh_attempts, kh_progress, kh_unit_progress, kh_sessions, kh_settings, kh_mock_attempts, study_*)은 읽기만 하고 절대 고치거나 지우지 마.
끝나면 단원 제목, 개념 수, 난이도별 문제 수만 짧게 알려 줘.
```

## 5. 실전 모의고사를 만들 때

사이트의 **모의고사 화면 > 새 모의고사 만들기 요청문 복사**와 같은 글이에요. 1월 중순 전에 1회분, 시험 전까지 4~6회분이면 좋아요.

```text
한국사능력검정시험 심화 실전 모의고사 1회분(50문항, 80분, 100점)을 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에 등록해 줘.

[회차] round_key는 'gpt-01' (이미 있으면 다음 번호), title은 '실전 모의고사 1회'
[참고] 지금 51단원 중 4단원을 배웠고 등록된 개념은 15개야. 배우지 않은 시대도 실제 시험처럼 빠짐없이 넣어 줘.
[먼저 확인] select unit_key, step, title from kh_curriculum; 과 select concept_key, unit_key, title from kh_concepts;

[모의고사 규칙]
kh_mock_rounds에 회차 1행(round_key 'gpt-01'처럼, title '실전 모의고사 1회', kind 'original')을 먼저 넣고, kh_mock_questions에 50문항을 10문항씩 나눠 넣어.
- question_no 1~50, points는 1점 10문항 · 2점 30문항 · 3점 10문항(합계 100점), choices 서로 다른 5개, answer는 정답 번호 1~5(1~5가 고르게)
- 시대 배분(대략): 선사·고조선 3, 삼국·가야 5, 남북국 3, 고려 8, 조선 전기 5, 조선 후기 6, 개항기 7, 일제강점기 7, 현대 4, 통합(지역사·세시 풍속·문화유산) 2. 시대 순서로 배열하되 통합 문항은 뒤쪽에
- step(시대 단계 1~10), unit_key(kh_curriculum의 단원), concept_key(등록된 개념이 있으면), category, topic, qtype, stem, source_text(대부분의 문항에 사료·자료), explanation, choice_notes 5개, source_ref
- 문제 본문에 시대나 유형을 알려 주는 말을 넣지 마. 실제 시험처럼 '(가) 왕의 재위 기간에 있었던 사실로 옳은 것은?'처럼 자료로 추론하게
- 학습용 문제(kh_questions)와 다른 자료·다른 사실을 쓸 것. 같은 문제는 저장이 거부돼
- 다 넣은 뒤 select questions, points, p1, p2, p3, ready, missing_numbers, unknown_concepts from kh_mock_round_status where round_key = '…'; 에서 ready가 true인지 확인

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 50문항을 다시 풀어 확인. 실제 기출의 문장과 선택지를 그대로 옮기지 말 것. 이미지는 퍼블릭 도메인·CC·공공누리 제1유형만, 아니면 글 자료로.
내 학습 기록(kh_attempts, kh_progress, kh_unit_progress, kh_sessions, kh_settings, kh_mock_attempts, study_*)은 읽기만 하고 절대 고치거나 지우지 마.
끝나면 회차 이름, 문항 수, 배점 합계, ready 값만 알려 줘.
```

### 공식 기출 시험지로 본 회차의 시대 분류 넣기 (선택)

사이트의 모의고사 화면에서 기출 회차 번호를 넣으면, 시험지를 보며 답만 고르고 공식 정답표로 채점할 수 있어요. 문제 글은 저장하지 않아요. 아래처럼 문항별 시대를 넣어 주면 시대별 분석도 열려요.

```text
한국사능력검정시험 제○회 심화 시험지를 첨부했어. 50문항의 시대와 분야를 분류해서 아래 형식으로 넣어 줘.
step은 1~10(kh_eras 참고), category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나, unit_key는 kh_curriculum에서 가장 가까운 단원.
정답, 배점, 문제 글은 바꾸거나 저장하지 마.

update kh_mock_questions q set step = v.step, category = v.category, unit_key = v.unit_key
from (values (1, 1, '유물·유적', 's1_u1'), (2, 2, '정치', 's2_u1') /* … 50번까지 */) v(no, step, category, unit_key)
where q.round_key = 'past-○' and q.question_no = v.no;
```

## 6. 등록 규칙

저장 순서는 kh_units → kh_concepts → kh_questions. user_id는 넣지 마(자동으로 내 계정). source는 'chatgpt', batch는 오늘 날짜.
이미 있는 행은 지우거나 덮어쓰지 말고, insert … on conflict do nothing 으로만 추가해.


**1) kh_units: 단원마다 1행**

- unit_key, step, seq, title은 kh_curriculum에 있는 값을 그대로. era(시대), period(시기), goal(마치면 할 수 있는 것), est_minutes 10~14
- story: 처음 배우는 사람도 이해하는 이야기식 설명. 원인 → 사건 → 결과 순서, 문단은 빈 줄로 구분, 핵심어는 **굵게**, 1,000~1,600자. 끝에 '- 시험 공식: …' 2~3줄
- keywords 6~12개 [{"term","desc","importance":1~3,"concept_key"}] (3 = 시험에 가장 자주 나오는 것만)
- relations 3~6개 [{"from","to","relation","desc"}] 인물·사건·제도가 이어지는 까닭
- timeline 3~8개 [{"year":정수(기원전은 음수),"when":"기원전 108년","label","desc","concept_key"}]
- summary 4~6줄, images는 [이미지 규칙]을 지킬 수 있을 때만 (아니면 [])


**2) kh_concepts: 단원마다 3~5개**

- concept_key는 영문 소문자·숫자·밑줄, 기존 키와 겹치지 않게. unit_key, step, era, topic, title, summary(1~3문장), keywords, importance 1~3, related(관련 개념 키)
- category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나


**3) kh_questions: 개념마다 Level 1·2·3·4를 2문제씩 (8문제)**

- question_key는 '{unit_key}_{concept_key}_l{레벨}{a|b|c…}'. concept_key, related_concepts, unit_key, step, era, topic, importance
- Level 1 기본 개념 확인: 선택지 2개 / Level 2 핵심 키워드 구별: 3개 / Level 3 인물·사건·시대 비교: 5개 / Level 4 실제 한능검 심화 수준: 5개, 사료·유물·사건 순서 자료(source_text) 필수
- qtype은 concept · keyword · compare · source · artifact · order · mixed 중 하나
- choices는 번호 없이 서로 다른 문장, answer는 choices 중 하나와 글자까지 똑같이
- hint는 정답을 직접 말하지 않는 한 문장, explanation은 왜 정답인지 1~2문장
- choice_notes는 choices와 같은 순서·같은 개수. 오답이 어느 시대·나라·인물의 내용인지 꼭 적기 (헷갈린 개념을 찾아 비교해 주는 데 써)
- source_ref는 출처. 사료는 '「삼국사기」 고구려 본기 (번역·재구성)'처럼, 직접 만들었으면 '자체 제작'


**품질:** 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 다시 풀어 확인. 기출 문장과 선택지를 그대로 옮기지 말 것. 같은 레벨의 두 문제는 묻는 사실이나 자료가 달라야 해(문장만 바꾼 문제 금지).

**이미지:** 퍼블릭 도메인·CC 라이선스·공공누리 제1유형 사진만. url은 https 원본 파일, credit·license·source_url(파일 설명 페이지) 필수. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 넣지 말 것.

### 난이도 기준

| 레벨 | 무엇을 확인하나 | 선택지 | 자료 |
|---|---|---|---|
| Level 1 | 기본 개념 확인 | 2개 | 없어도 됨 |
| Level 2 | 핵심 키워드 구별 | 3개 | 없어도 됨 |
| Level 3 | 인물, 사건, 시대 비교 | 5개 | 있으면 좋음 |
| Level 4 | 실제 한능검 심화 수준. 자료로 시대나 인물을 추론한 뒤 그 시기의 **다른** 사실을 고르기 | 5개 | 필수 |

### 중복 방지

- `question_key`가 같거나, 지문 + 자료 + 정답이 같으면(띄어쓰기와 문장 부호는 무시) 저장되지 않아요.
- 그래서 늘 `insert … on conflict do nothing`으로 넣어요. 이미 있는 문제는 조용히 건너뛰고 새 문제만 들어가요.
- 모의고사 문항이 학습용 문제나 다른 회차 문항과 같으면 "몇 번 문제가 무엇과 같다"는 오류가 나요. 그 문항만 새로 만들어 다시 넣으면 돼요.
- 문장만 바꾼 문제는 DB가 잡아내지 못해요. **묻는 사실이나 자료를 바꿔야** 새 문제예요.

### DB가 저장을 거부하는 경우

선택지 개수가 레벨과 다름, 정답이 선택지에 없음, 선택지가 서로 같음, 선택지 해설 개수가 다름, 사료 문제(`source`)에 자료가 없음, 유물 문제(`artifact`)에 자료와 이미지가 모두 없음, 출처가 비어 있음, 없는 단원이나 개념을 가리킴, 키 형식이 다름, 이미지에 저작자·라이선스·출처 주소가 없음, https가 아닌 이미지.

### 건드리지 말아야 할 것

`kh_attempts`, `kh_progress`, `kh_unit_progress`, `kh_sessions`, `kh_settings`, `kh_mock_attempts`, `study_*`, 운동·러닝·식단·AI 표는 **읽기만** 해요. 문제를 고칠 때는 지우지 말고 `active = false`로 숨기고 새 문제를 넣어요.

## 7. 51개 단원 기준표

ChatGPT는 이 단원 번호와 이름을 그대로 써요. 같은 내용을 `select * from kh_curriculum;`으로도 볼 수 있어요. 별은 사이트가 정한 중요도이고, 실제 출제 횟수를 센 값은 아니에요.

| 단원 | 내용 | 중요도 |
|---|---|---|
| **STEP 1** | **선사 시대와 고조선, 여러 나라의 성장** (약 70만 년 전 ~ 3세기) | |
| `s1_u1` | 구석기와 신석기 시대: 뗀석기·간석기, 이동 생활과 정착 생활, 대표 유적 | ★★★ |
| `s1_u2` | 청동기와 철기 시대: 계급의 발생, 고인돌, 비파형·세형동검 | ★★★ |
| `s1_u3` | 고조선: 단군, 위만, 8조법, 한의 침입 | ★★ |
| `s1_u4` | 여러 나라의 성장: 부여·고구려·옥저·동예·삼한의 풍습 | ★★★ |
| **STEP 2** | **고구려·백제·신라·가야** (1세기 ~ 7세기) | |
| `s2_u1` | 고구려의 성장: 태조왕부터 장수왕까지 전성기의 형성 | ★★★ |
| `s2_u2` | 백제의 성장과 변천: 한성·웅진·사비 시기, 근초고왕·무령왕·성왕 | ★★★ |
| `s2_u3` | 신라의 성장과 가야: 지증왕·법흥왕·진흥왕, 금관가야와 대가야 | ★★★ |
| `s2_u4` | 고구려의 항쟁과 신라의 삼국 통일: 살수·안시성, 백제·고구려 멸망, 나·당 전쟁 | ★★★ |
| `s2_u5` | 삼국과 가야의 문화: 고분, 불상과 탑, 과학, 일본에 전한 문화 | ★★★ |
| **STEP 3** | **통일신라와 발해** (676 ~ 935) | |
| `s3_u1` | 통일신라의 통치 체제: 신문왕의 개혁, 9주 5소경, 9서당 | ★★★ |
| `s3_u2` | 신라 하대와 후삼국: 왕위 다툼, 농민 봉기, 호족, 견훤과 궁예 | ★★★ |
| `s3_u3` | 발해: 대조영·무왕·문왕·선왕, 3성 6부 | ★★★ |
| `s3_u4` | 남북국의 경제·사회·문화: 민정 문서, 장보고, 불교와 문화유산 | ★★★ |
| **STEP 4** | **고려 시대** (918 ~ 1392) | |
| `s4_u1` | 고려의 건국과 체제 정비: 태조·광종·성종의 정책 | ★★★ |
| `s4_u2` | 고려의 통치 제도: 2성 6부, 도병마사, 5도 양계, 과거와 음서 | ★★★ |
| `s4_u3` | 문벌 사회와 무신 정권: 이자겸·묘청, 무신정변, 최씨 정권, 하층민 봉기 | ★★★ |
| `s4_u4` | 고려의 대외 관계와 항쟁: 거란·여진·몽골·홍건적·왜구 | ★★★ |
| `s4_u5` | 원 간섭기와 공민왕의 개혁: 정동행성, 권문세족, 전민변정도감 | ★★★ |
| `s4_u6` | 고려의 경제와 사회: 전시과, 벽란도, 화폐, 사회 시책 | ★★★ |
| `s4_u7` | 고려의 문화: 의천·지눌, 역사서, 인쇄, 건축과 청자 | ★★★ |
| **STEP 5** | **조선 전기** (1392 ~ 16세기) | |
| `s5_u1` | 조선의 건국과 체제 정비: 태조부터 성종까지 왕별 업적 | ★★★ |
| `s5_u2` | 조선의 통치 제도: 의정부·6조, 3사, 8도, 교육과 과거 | ★★★ |
| `s5_u3` | 사림의 성장과 사화·붕당: 네 번의 사화, 조광조, 서원, 동서 분당 | ★★★ |
| `s5_u4` | 임진왜란과 병자호란: 왜란의 전개, 광해군, 호란, 북벌 | ★★★ |
| `s5_u5` | 조선 전기의 경제·사회·문화: 과전법, 세종 대 과학, 편찬 사업, 성리학 | ★★★ |
| **STEP 6** | **조선 후기** (17세기 ~ 1863) | |
| `s6_u1` | 붕당 정치의 전개와 환국: 예송, 숙종의 환국, 비변사, 5군영 | ★★★ |
| `s6_u2` | 영조와 정조의 탕평 정치: 탕평, 균역법, 규장각, 장용영, 화성 | ★★★ |
| `s6_u3` | 수취 체제 개편과 경제 발달: 영정법·대동법·균역법, 이앙법, 사상 | ★★★ |
| `s6_u4` | 사회 변화와 세도 정치: 신분제 동요, 삼정의 문란, 농민 봉기, 동학 | ★★★ |
| `s6_u5` | 실학과 새로운 학문: 중농·중상학파, 국학, 지도 | ★★★ |
| `s6_u6` | 조선 후기의 문화와 예술: 진경산수화·풍속화, 서민 문화, 건축 | ★★ |
| **STEP 7** | **개항기와 근대 국가 수립 운동** (1863 ~ 1910) | |
| `s7_u1` | 흥선 대원군과 통상 수교 거부: 대원군의 개혁, 병인·신미양요 | ★★★ |
| `s7_u2` | 개항과 개화 정책: 강화도 조약, 개화 정책, 임오군란 | ★★★ |
| `s7_u3` | 갑신정변과 동학 농민 운동: 급진 개화파, 고부에서 우금치까지 | ★★★ |
| `s7_u4` | 갑오·을미개혁과 대한 제국: 근대 개혁, 독립 협회, 광무개혁 | ★★★ |
| `s7_u5` | 국권 피탈과 항일 투쟁: 을사늑약, 의병, 의거, 애국 계몽 운동 | ★★★ |
| `s7_u6` | 개항기의 경제·사회·문화: 이권 침탈, 근대 시설, 언론과 교육 | ★★ |
| **STEP 8** | **일제강점기와 독립운동** (1910 ~ 1945) | |
| `s8_u1` | 1910년대 무단 통치와 독립운동: 헌병 경찰, 토지 조사 사업, 국내외 단체 | ★★★ |
| `s8_u2` | 3·1 운동과 대한민국 임시 정부: 독립 선언, 임시 정부의 활동과 개헌 | ★★★ |
| `s8_u3` | 1920년대 통치와 무장 독립 전쟁: 문화 통치, 봉오동·청산리, 의열단 | ★★★ |
| `s8_u4` | 국내 민족 운동과 대중 운동: 물산 장려, 6·10, 신간회, 형평 운동 | ★★★ |
| `s8_u5` | 1930년대 이후 통치와 무장 투쟁: 민족 말살, 한인 애국단, 한국 광복군 | ★★★ |
| `s8_u6` | 일제강점기의 사회와 민족 문화: 국어·국사 연구, 종교, 문학과 예술 | ★★★ |
| **STEP 9** | **광복과 현대사** (1945 ~ 현재) | |
| `s9_u1` | 광복과 대한민국 정부 수립: 모스크바 회의, 좌우 합작, 제헌 국회 | ★★★ |
| `s9_u2` | 6·25 전쟁과 이승만 정부: 전쟁의 전개, 개헌, 4·19 혁명 | ★★★ |
| `s9_u3` | 박정희 정부와 유신 체제: 5·16, 한·일 협정, 유신 헌법, 부·마 항쟁 | ★★★ |
| `s9_u4` | 민주화 운동과 오늘의 대한민국: 5·18, 6월 민주 항쟁, 역대 정부 | ★★★ |
| `s9_u5` | 경제 발전과 통일을 위한 노력: 경제 개발 계획, 남북 합의 | ★★★ |
| **STEP 10** | **시대 통합 복습 및 실전 모의고사** (전 시대) | |
| `s10_u1` | 시대 통합 흐름: 왕과 사건의 순서, 제도의 변화 | ★★★ |
| `s10_u2` | 주제별·지역별 통합: 교육 기관, 지역사, 세시 풍속, 궁궐 | ★★ |
| `s10_u3` | 실전 종합: 사료·유물 종합 추론 | ★★★ |

## 8. 사이트가 하는 일 (참고)

- **오늘의 학습**: 복습 → 새 단원 이야기 → 핵심 키워드 → 관계와 연표 → 확인 문제 → 지난 시대와 섞어 풀기 → 심화 수준 문제 → 결과. 남은 날짜와 진도로 하루 분량을 매일 다시 나눠요. 하루를 쉬어도 다음 날에 몰아서 얹지 않아요.
- **실력 판단**: 처음 보는 문제만 봐요. 다시 푼 문제, 찍은 답, 힌트를 쓴 답은 실력으로 세지 않아요. 헷갈린 채 맞힌 답은 새 변형 문제로 다시 확인해요. 그래서 **레벨마다 안 푼 문제가 2개 이상** 필요해요.
- **복습 간격**: 1일 → 3일 → 7일 → 14일 → 30일. 틀리면 다시 내일. 시험 뒤로 넘어가는 복습은 시험 1~7일 전으로 당겨요.
- **오답 원인**: 개념을 몰랐으면 설명과 쉬운 문제, 헷갈렸으면 두 개념 비교, 잘못 읽었으면 비슷한 함정, 시간이 부족했으면 시간을 재며 다시.
- **자료가 아직 없는 단원**: 사이트에 들어 있는 핵심 요약으로 예습해요. 예습은 '배운 단원'으로 세지 않고, 자료가 올라오면 이야기와 문제로 다시 배워요.
- **실전 예상 점수**: 50문항 모의고사를 처음 풀었을 때의 점수만 최근 3회까지 평균 내요. 기록이 없으면 '측정 전'이고, 기초 문제 정답률로 점수를 만들지 않아요.
- **마지막 7일**: 새 단원을 멈추고 핵심 요약, 약한 개념, 심화 문제로 총정리해요.
