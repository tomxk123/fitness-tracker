# 헌법 · 형사법 · 경찰학 문제은행 (14_law_bank.sql)

지텔프·한국사와 **같은 학습 엔진**(처음 보는 문제 기준 실전 숙련도 · 확신도 · 오답 원인별 보완 · 시험일 기준 간격 복습)을 그대로 쓰도록 세 과목을 하나의 구조에 담아요. 기존 테이블은 건드리지 않고 새 테이블만 추가해요.

## 테이블

| 테이블 | 내용 |
| --- | --- |
| `qb_concepts` | 개념 (subject_key: constitution · criminal_law · police_science, 영역, 쉬운 요약, 조문·판례 근거, 숫자 암기 목록, 중요도) |
| `qb_questions` | 문제 (qtype: ox · choice · case · precedent · number · statute, 레벨 1~4, 보기·정답·해설·선택지별 해설, 조문·판례 근거) |
| `qb_attempts` | 풀이 기록 (확신도·오답 원인·시간 제한 포함) |
| `qb_progress` | 개념별 학습 상태 (레벨·복습 단계·다음 복습일) |
| 뷰 `qb_coverage` | 과목·개념·레벨별 문제 수 — 부족한 곳 확인용 |

DB가 막아 주는 실수: 정답이 보기에 없음, OX 문제 보기가 O·X가 아님, 과목 이름 오타.

## 과목별 학습 설계 (같은 엔진, 문제 구성만 다름)

| 과목 | 레벨 1 | 레벨 2 | 레벨 3 | 레벨 4 |
| --- | --- | --- | --- | --- |
| 헌법 | 기본 개념 OX | 조문 빈칸·숫자 | 판례 결론 OX (선지별) | 여러 판례·조문을 섞은 4지선다 |
| 형사법 | 개념 OX | 요건 구별 | 사례 적용 | 판례 비교·함정 선지 |
| 경찰학 | 체계(분류) OX | 숫자·기간 | 법령 조문 | 영역을 섞은 실전형 |

- 선지 하나하나가 독립된 OX로 출제되는 시험 특성상, **4지선다 문제도 `choice_notes` 에 선지별 해설**을 꼭 넣어요.
- 같은 개념에 레벨마다 **새 문제가 여러 개** 있어야 외운 답이 아니라 실력으로 레벨이 올라가요 (`qb_coverage` 로 확인).

## ChatGPT 등록 규칙

```
public.qb_concepts / public.qb_questions 에 INSERT (user_id 는 넣지 않음 — 자동으로 내 계정)
- 개념 key: 과목 접두어 + 영문 소문자 (예: con_37_2, crim_selfdefense, pol_duty_law)
- 문제: subject_key, concept_key, level(1~4), qtype, stem, choices(JSON 배열), answer(보기 중 하나와 글자까지 같게),
        explanation(쉬운 한국어), choice_notes(선지별 해설, choices 와 같은 순서), law_ref/precedent_ref(근거), source_ref(출처), batch
- OX 문제는 choices = ["O","X"]
- 판례·조문은 실제 근거가 확인된 것만. 확실하지 않으면 넣지 말 것.
- 내 기록(qb_attempts, qb_progress)은 읽기만 하고 수정·삭제하지 말 것.
```

사이트의 세 과목 학습 화면은 이 테이블에 개념·문제가 들어오면 연결할 예정이에요. 공통 엔진(`src/learn/core.ts`)은 과목과 무관하게 만들어 두어서, 풀이 기록을 엔진의 '증거' 형식으로 바꾸는 연결부와 문제 화면만 추가하면 돼요.
