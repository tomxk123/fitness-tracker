// ChatGPT에 붙여넣을 요청문 (ChatGPT가 Supabase에 직접 단원·문제를 넣고, 오답·진도를 조회)
import { STEPS } from './curriculum'
import type { Catalog } from './content'

const TABLE_GUIDE = `[테이블 규칙 — Supabase public 스키마, user_id는 비워 두면 내 계정으로 자동 저장]
1) ai_lessons (단원 1행)
  lesson_key  's{단계}_l{순서}' 예: 's2_l1' (이미 있는 키는 쓰지 말 것)
  step 1~12, seq 단계 안 순서, title, goal(이 단원을 마치면 할 수 있는 것)
  concept_key 영문 소문자_밑줄 (이 단원의 핵심 개념 1개)
  est_minutes 10~20
  explanation  초보자용 쉬운 한국어 설명. 빈 줄로 문단 구분, '- '로 목록, 코드는 \`백틱\`
  analogy      실생활 비유 한 문단
  example_code 실제 Python 코드 (15줄 이하), example_output 실제 실행 결과
  line_notes   jsonb [{"code": "코드 한 줄", "note": "그 줄 설명"}, ...]
  summary      jsonb ["핵심 1", "핵심 2", ...] 3~5개
  ref_docs     jsonb [{"title": "문서 이름", "url": "공식 문서 주소", "checked_on": "YYYY-MM-DD"}]
  source 'chatgpt', batch 오늘 날짜
2) ai_questions (문제 여러 행, lesson_key·concept_key·step은 단원과 같게)
  question_key '{lesson_key}_{짧은키}' 예: 's2_l1_c1'
  level 1 개념 이해 / 2 코드 읽기(출력 예측) / 3 빈칸 채우기·오류 수정 / 4 직접 구현
  kind 'choice'(보기 2~5개, answer는 보기 중 하나와 글자까지 같게) | 'short'(빈칸 답, accept에 다른 정답 jsonb 배열) | 'code'(직접 구현)
  purpose 'check'(단원 확인 문제) | 'review'(다음날 복습, 다른 예시) | 'practice'(틀렸을 때 다시 풀 다른 예시)
  prompt, code(문제 코드, 빈칸은 ___), choices(jsonb 배열), answer, hint, explanation(해설)
  code 문제: starter(시작 코드), answer(모범 답안 코드), tests(assert 문, 실패 메시지는 한국어)
[단원 1개당 필요한 문제]
  check 4개(레벨 1, 2, 3, 3) · review 2개 · practice 2개(레벨 1~2, 확인 문제와 다른 예시) · code 1개(레벨 4, purpose 'practice')
[코드 실행 환경 주의]
  사이트는 브라우저 안 격리 파이썬(Pyodide)으로 코드를 실행·채점해요. 네트워크·API 키·외부 패키지·input()·파일 시스템이 없어요.
  그래서 example_code·code 문제는 표준 라이브러리만 쓰고, LLM API 응답은 딕셔너리로 흉내 낸 가짜 응답(예: fake_response = {...})으로 연습하게 해 주세요.
  실제 API 호출 코드는 explanation 안에 \`코드\`로 보여 주되, 반드시 최신 공식 문서에서 확인한 사용법만 쓰고 ref_docs에 문서 주소와 확인 날짜를 남겨 주세요.
  모든 example_output과 tests는 실제로 실행해 보고 맞는지 확인한 뒤 저장해 주세요.`

export function buildLessonPrompt(step: number, cat: Catalog, today: string): string {
  const s = STEPS[step - 1]
  const prev = STEPS.slice(0, step - 1).map((x) => `STEP ${x.step} ${x.title}`).join(', ')
  const have = cat.lessons.filter((l) => l.step === step)
  const nextSeq = have.length ? Math.max(...have.map((l) => l.seq)) + 1 : 1
  return `너는 내 AI 개발 과외 선생님이야. 연결된 Supabase에 다음 학습 단원을 직접 저장해 줘.

[목표] Python으로 AI 애플리케이션을 직접 개발하고 배포하는 능력
[이번 단계] STEP ${step}. ${s.title} — ${s.goal}
[이 단계에서 다룰 주제] ${s.topics.join(' / ')}
[이미 배운 단계] ${prev || '없음'}
[이 단계에 이미 있는 단원] ${have.length ? have.map((l) => `${l.lesson_key} ${l.title}`).join(', ') : '없음'}

할 일: 위 주제 중 아직 없는 다음 주제로 단원 1개(lesson_key 's${step}_l${nextSeq}', seq ${nextSeq})와 문제를 만들어 ai_lessons, ai_questions에 insert 해 줘.
이전 단원 내용을 활용하면서 조금씩 어려워지게, 한 단원에는 한 개념만 담아 줘.

${TABLE_GUIDE}

저장 후 단원 제목, 문제 수, 참고한 공식 문서 주소를 알려 줘. (오늘 날짜: ${today})`
}

export function buildWeakPrompt(today: string): string {
  return `너는 내 AI 개발 과외 선생님이야. 연결된 Supabase에서 내 학습 기록을 보고 약한 부분을 보강해 줘.

1) 조회
  - 최근 오답: select * from ai_wrong_answers order by answered_at desc limit 40;
  - 취약 개념: select key, level, mastery, attempts, correct from ai_progress where kind = 'concept' and (weak or mastery < 0.6) order by mastery;
  - 오늘·밀린 복습: select concept_key, stage, due_on from ai_reviews where status = 'pending' and due_on <= '${today}';
2) 분석: 내가 무엇을 헷갈리는지 개념별로 짧게 설명해 줘.
3) 보강: 취약 개념마다 '다른 예시' 문제 3개씩(레벨 1~3, purpose 'practice')를 ai_questions에 insert 해 줘.
   lesson_key·concept_key·step은 기존 문제와 같게, question_key는 '{lesson_key}_w${today.replace(/-/g, '')}_{번호}'.

${TABLE_GUIDE}`
}

export const READ_PROMPT = `연결된 Supabase에서 내 AI 공부 현황을 요약해 줘.
- 단원 진도: select key, status, lesson_stage, completed_at from ai_progress where kind = 'lesson' order by key;
- 개념 이해도: select key, level, mastery, weak from ai_progress where kind = 'concept';
- 최근 오답: select * from ai_wrong_answers order by answered_at desc limit 20;
- 공부 시간: select study_date, sum(seconds)/60 as minutes from ai_study_logs group by study_date order by study_date desc limit 14;
- 프로젝트: select project_key, status, milestones from ai_projects;
결과를 바탕으로 오늘 무엇을 공부하면 좋을지 3가지로 추천해 줘.`
