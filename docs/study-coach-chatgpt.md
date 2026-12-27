# ChatGPT 학습 코치 연동 (지텔프 문법 · 독해)

> **2026년 12월 27일부터 쉬는 중이에요.** 지텔프는 응시를 마쳐서 보관했고, 지금은 한국사에 집중해요. ChatGPT 예약 작업에 이 문서의 3번 루틴이 있으면 꺼 두고, 대신 [한국사 문서](korean-history-chatgpt.md)의 매일 요청문을 넣어 주세요.
> 기록은 모두 그대로 있어요. 사이트의 **공부 화면 > 더 보기 > 과목과 시험 목표**에서 '다시 공부하기로 바꾸기'를 누르면 이 루틴도 다시 쓸 수 있어요. 보관하는 동안 사이트는 `study_coach_state`의 영어 행에 필요한 새 문제 수를 0으로 적어요.

사이트(Claude가 만든 학습 알고리즘)가 계산한 개념별 상태를 Supabase에 저장하면, ChatGPT가 그것을 읽고 **부족한 새 문제만** 채워 넣는 구조예요. 유료 AI API는 쓰지 않아요.

## 1. 한 번만: DB 변경 (13_study_coach.sql)

`supabase/13_study_coach.sql` 을 Supabase SQL Editor에서 실행하거나, Supabase에 연결된 ChatGPT에게 실행을 요청해요. 기존 테이블·기록은 지우거나 바꾸지 않고 **추가만** 해요. 여러 번 실행해도 안전해요.

| 변경 | 이유 |
| --- | --- |
| `study_attempts`, `kh_attempts` 에 `confidence`, `error_cause`, `time_limit_ms` 열 추가 (비어 있어도 됨) | 찍어서 맞힌 문제를 실력에서 빼고, 오답 원인별로 보완하고, 시간 제한 연습(Lv.5)을 구별하려고 |
| `study_coach_state` 테이블 (본인 행만, RLS) | 사이트가 계산한 개념별 실전 숙련도·재학습 이유·복습일·새 문제 필요량을 ChatGPT가 읽도록 |
| 뷰 `study_coach_view`, `study_coach_question_needs`, `study_mock_wrong_items` (읽기 전용, security_invoker) | ChatGPT가 매일 아침 한 번에 확인 |

SQL을 실행하기 전에도 사이트는 정상 동작해요. 확신도·원인은 그동안 이 기기에 보관했다가, 열이 생기면 자동으로 DB로 옮겨요.

## 2. 숙련도 계산 방식 (요약)

- **실전 숙련도** = 처음 보는 문제의 최근 가중 정답률. 가중치는 실전 모의고사 2, 유형을 숨긴 새 문제 1, 유형을 알려 주고 푼 새 문제 0.5 (난이도별 0.3~1). 30일 지난 기록은 절반만 반영.
- **다시 푼 문제, 찍어서 맞힌 문제, 힌트로 맞힌 문제는 실력으로 세지 않아요.** 헷갈려서 맞힌 문제는 절반만 인정.
- 근거가 적으면 점수를 만들지 않고 **미측정**으로 둬요. 기초 문제만 풀었으면 상한 60, 실전형(레벨 4) 근거가 부족하면 상한 80.
- **재학습 대상**: 실전 모의고사 정답률 70% 미만(3문항 이상) · 최근 모의고사에서 2문항 이상 틀림 · 처음 보는 문제 최근 10개 50% 이하 · 반복 오답 2개 이상 · 며칠 뒤 기억률 60% 미만.
  - 실전에서 틀린 경우는 연습 숙련도가 100%여도 재학습으로 바뀌고, 그 뒤 **새 실전형 문제 6개 이상(유형 숨긴 혼합 3개 이상)을 80% 넘게** 맞혀야 풀려요.
- **레벨(난이도)**: 처음 보는 문제 최근 10개 기준 90% 이상이면 올림(새 문제 5개 이상), 50% 이하면 내리고 개념 다시 학습, 그 사이는 유지. 실전 모의고사에서 절반 이상 틀리면 레벨 4 → 3.

## 3. 매일 아침 8시 루틴 (ChatGPT에게 이렇게 요청)

```
Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에서 다음을 해 줘.

1) select * from public.study_coach_question_needs where subject = 'gtelp_grammar' order by priority desc limit 5;
2) 각 행마다 need_levels 레벨로 need_new 개(최대 10개)의 새 문제를 public.study_questions 에 INSERT.
   - skill_key = concept_key, level = need_levels 중 하나, batch = 'coach-오늘날짜'
   - 보기 개수: 레벨 1은 2개, 레벨 2는 3개, 레벨 3·4는 4개 / 빈칸 ___ 정확히 1개 / answer는 choices 중 하나와 똑같이
   - hint, why(쉬운 한국어, 오답이 틀린 이유 포함), ko(해석) 채우기, user_id는 넣지 않기
   - state = 'weak' 이고 mock_rate 가 있으면(실전에서 틀림): 레벨 3·4로, 실제 지텔프처럼 문장 안에 유형 단서가 드러나지 않게,
     헷갈리기 쉬운 다른 유형의 형태(가정법 과거↔과거완료, 진행↔완료진행, 동사원형↔조동사, 동명사↔to부정사)를 보기 함정으로 넣기
3) select * from public.study_mock_wrong_items where exam_date >= current_date - 14; 로 최근 실전 오답을 보고,
   같은 함정을 '다른 문장'으로 만든 변형 문제를 위 2)에 섞기 (원문을 그대로 베끼지 말 것)
4) 넣은 뒤 select skill_key, level, count(*) from public.study_questions where batch = 'coach-오늘날짜' group by 1, 2; 결과만 짧게 알려 줘.

지켜야 할 것: study_attempts · study_progress · study_coach_state · mock_attempts 등 내 기록은 읽기만 하고 절대 수정·삭제하지 말 것.
```

독해: `select * from public.study_coach_view where subject = 'gtelp_reading' and state = 'weak';` 로 약한 독해 문항 유형(추론, 어휘 등)을 확인하고, 새 회차를 등록할 때 그 유형 비중을 높여 달라고 요청해요.

## 4. 사이트가 하는 일

- 접속·학습할 때마다 `study_coach_state` 를 최신 상태로 갱신 (바뀐 경우에만)
- ChatGPT가 넣은 새 문제를 자동으로 출제 풀에 넣고, **처음 보는 문제부터** 출제
- 실전 모의고사에서 틀린 개념은 '개념 다시 보기 → 같은 개념 새 실전형 → 다른 유형과 섞어 구별' 순서로 계획에 배정
- 합격 확률·예상 점수는 만들지 않아요 (실제로 잰 값만 표시)
