// ChatGPT에 붙여넣을 요청문 (ChatGPT가 Supabase에 직접 단원·문제를 넣고, 오답·진도를 조회)
import { STEPS, stepInfo } from './curriculum'
import type { Catalog } from './content'

const WRITING_GUIDE = `[학습자] C#·Java 개발 경험이 있어요. 변수·반복문·클래스 같은 프로그래밍 기초는 설명하지 말고, Python 코드가 나오면 C#/Java와 다른 점만 한 줄로 짚어 주세요.
  학습 중심은 코드 암기가 아니라 AI 핵심 용어·개념 이해와 실제 개발 도구 활용이에요.

[설명 쓰는 법 — 가장 중요]
  - AI 분야는 처음 배우는 사람 기준. 전문 용어는 처음 나올 때 쉬운 한국어로 풀고 일상 비유를 붙여 주세요. (예: "API = 식당 주문 창구")
  - 한 문단은 2~4문장, 한 단원에는 한 개념만.
  - explanation은 아래 구역을 이 순서와 제목 그대로 써 주세요 (사이트가 제목을 보고 상자·그림으로 보여 줘요):
      (첫 부분) 이 개념이 무엇인지 쉬운 설명
      ## 왜 필요할까?        이게 없으면 어떤 점이 불편한지
      ## 언제 쓸까?          쓰는 상황 2~3개
      ## 실제 개발에서는     실제 프로젝트에서 쓰는 모습 (구체적인 예)
      ## 흐름                "A → B → C" 한 줄이 한 흐름 (복잡한 개념은 반드시, 여러 줄 가능)
      ## 용어 풀이           "- **용어**: 쉬운 뜻 (비유)" 형식, 3~6개
      ## 실습 체크리스트     "- [ ] 할 일" 형식, 내 컴퓨터에서 직접 해 볼 것 3~6개 (보고 따라 해도 되는 수준)
  - analogy: 실생활 비유 한 문단.
  - summary: 핵심 3~5개, 짧은 문장.`

const QUESTION_GUIDE = `[문제 만드는 법 — 외우기가 아니라 이해·판단]
  level 1 개념 확인: 객관식(kind 'choice')
  level 2 결과 예측: 코드나 명령어를 보여 주고 실행하면 어떻게 될지 (choice)
  level 3 고치기·오류 원인 찾기: 틀린 코드·명령어·설정을 보여 주고 어디가 왜 문제인지, 어떻게 고칠지 (choice 또는 짧은 빈칸 'short')
  level 4 상황별 문제 해결: 실제 개발 상황 이야기를 주고 어떻게 하는 게 좋은지 고르기 (choice)
  - 빈 화면에서 코드를 통째로 쓰게 하는 문제는 만들지 마세요. 꼭 필요하면 kind 'code', purpose 'practice'로 1개만 (사이트에서 '선택'으로 표시돼요).
  - 단원 1개당: check 4개(레벨 1, 2, 3, 4 각 1개) · review 2개 · practice 2개 (확인 문제와 다른 예시)
  - 오답 보기는 초보자가 실제로 헷갈리는 것으로, explanation에는 정답 이유와 오답이 틀린 이유를 쉬운 말로.
  - hint는 정답을 말하지 않고 생각할 방향만.`

const PY_GUIDE = `[예제 — Python 단계]
  example_code: 실제 Python 코드 15줄 이하, example_output: 실제 실행 결과 (직접 실행해서 확인)
  line_notes: [{"code": "코드 한 줄", "note": "그 줄이 하는 일을 쉬운 말로"}]
  사이트는 브라우저 안 격리 파이썬(Pyodide)으로 예제를 실행해요. 네트워크·API 키·외부 패키지·input()·파일이 없으니 표준 라이브러리만,
  LLM 응답은 딕셔너리로 흉내 낸 가짜 응답(fake_response = {...})으로. 실제 API 코드는 explanation 안에 \`코드\`로 보여 주고 공식 문서로 확인해 주세요.`

const TOOL_GUIDE = `[예제 — 도구 실습 단계 (Python 실행 없음)]
  example_code: 내 컴퓨터 터미널에서 칠 명령어를 한 줄에 하나씩 (앞에 $ 붙이지 말 것, 설명은 # 주석 줄로)
     설정 파일 예제가 필요하면 JSON(.claude/settings.json 등)이나 Markdown(CLAUDE.md, AGENTS.md, SKILL.md) 내용을 그대로 넣어도 돼요.
  example_output: 터미널에 나오는 결과 예시 (짧게, 실제와 다를 수 있으면 "예시"라고 적기)
  line_notes: [{"code": "명령어 한 줄", "note": "무엇을 하는지, 실행 후 무엇을 확인할지"}] — 명령어마다 1개
  - 명령어·옵션·설치 방법은 반드시 최신 공식 문서·저장소 README에서 확인하고 ref_docs에 주소와 확인 날짜를 남겨 주세요. 확인 못 한 기능은 쓰지 마세요.
  - 운영체제마다 다른 명령어(설치 등)는 explanation에 Windows / macOS를 나눠 적어 주세요.
  - 파일을 지우거나 되돌리는 명령어는 연습용 폴더에서만 하라고 분명히 적어 주세요.`

const TABLE_GUIDE = `[테이블 규칙 — Supabase public 스키마, user_id는 비워 두면 내 계정으로 자동 저장]
1) ai_lessons (단원 1행)
  lesson_key  's{단계}_l{순서}' 예: 's7_l3' (이미 있는 키는 쓰지 말 것)
  step 1~12, seq 단계 안 순서, title, goal(이 단원을 마치면 할 수 있는 것, 쉬운 말로)
  concept_key 영문 소문자_밑줄 (이 단원의 핵심 개념 1개)
  est_minutes 10~20
  explanation · analogy · example_code · example_output · line_notes · summary (아래 규칙)
  ref_docs     jsonb [{"title": "문서 이름", "url": "공식 문서 주소", "checked_on": "YYYY-MM-DD"}]
  is_optional  선택 단원이면 true (STEP 1 Python 문법 · STEP 6 LangChain 단원은 true, 그 밖은 false)
  source 'chatgpt', batch 오늘 날짜
2) ai_questions (문제 여러 행, lesson_key·concept_key·step은 단원과 같게)
  question_key '{lesson_key}_{짧은키}' 예: 's7_l3_c1'
  level 1~4, kind 'choice'(보기 2~5개, answer는 보기 중 하나와 글자까지 같게) | 'short'(빈칸 답, accept에 다른 정답 jsonb 배열) | 'code'
  purpose 'check'(단원 확인) | 'review'(다음날 복습, 다른 예시) | 'practice'(틀렸을 때 다시 풀 다른 예시)
  prompt, code(문제에 보여 줄 코드·명령어, 빈칸은 ___), choices(jsonb 배열), answer, hint, explanation(해설)
  (code 문제만) starter(시작 코드 — 예제를 고치는 형태로), answer(모범 답안), tests(assert 문, 실패 메시지는 한국어)`

export function buildLessonPrompt(step: number, cat: Catalog, today: string): string {
  const s = stepInfo(step)
  const prev = STEPS.filter((x) => x.step < step && !x.optional).map((x) => `STEP ${x.step} ${x.title}`).join(', ')
  const optionalNote = s.optional ? `\n[선택 학습] 이 단계 단원은 is_optional = true로 저장해 줘.` : ''
  const have = cat.lessons.filter((l) => l.step === step)
  const nextSeq = have.length ? Math.max(...have.map((l) => l.seq)) + 1 : 1
  const tools = s.practice === 'tools'
  return `너는 내 AI 개발 과외 선생님이야. 연결된 Supabase에 다음 학습 단원을 직접 저장해 줘.

[최종 목표] 코드를 외우는 게 아니라, AI와 개발 도구(Claude Code, Codex, T3 Code, Orca, Herdr 등)를 이해하고 실제 프로젝트에 활용하는 능력
[이번 단계] STEP ${step}. ${s.title}${s.optional ? ' (선택 학습)' : ''} — ${s.goal}
[이 단계에서 다룰 주제] ${s.topics.join(' / ')}
[이미 배운 단계] ${prev || '없음'}
[이 단계에 이미 있는 단원] ${have.length ? have.map((l) => `${l.lesson_key} ${l.title}`).join(', ') : '없음'}${optionalNote}
${s.refs?.length ? `[먼저 확인할 공식 자료] ${s.refs.map((r) => `${r.title} ${r.url}`).join(' · ')}\n` : ''}
할 일: 위 주제 중 아직 없는 다음 주제로 단원 1개(lesson_key 's${step}_l${nextSeq}', seq ${nextSeq})와 문제를 만들어 ai_lessons, ai_questions에 insert 해 줘.

${WRITING_GUIDE}

${tools ? TOOL_GUIDE : PY_GUIDE}

${QUESTION_GUIDE}

${TABLE_GUIDE}

저장 후 단원 제목, 문제 수, 참고한 공식 문서 주소를 알려 줘. (오늘 날짜: ${today})`
}

/** 이미 등록된 단원을 새 설명 방식(왜·언제·실제 개발·흐름·용어·체크리스트)으로 고쳐 달라는 요청 */
export function buildRewritePrompt(lessonKeys: string[], today: string): string {
  return `너는 내 AI 개발 과외 선생님이야. 연결된 Supabase의 ai_lessons에서 아래 단원들의 설명을 더 쉽게 고쳐 줘. (update만, 삭제 금지)
대상: ${lessonKeys.join(', ')}

- lesson_key·step·seq·concept_key는 그대로 두고 explanation, analogy, summary, line_notes만 고쳐 줘.
- 내 진도·풀이 기록(ai_progress, ai_attempts, ai_reviews)은 절대 건드리지 마.
- 문제(ai_questions)는 고치지 말고, 레벨 4 '상황별 문제 해결' 문제가 없는 단원에만 1개씩 insert 해 줘.

${WRITING_GUIDE}

(STEP 1~6 단원은 아래 Python 규칙, STEP 7~12 단원은 도구 실습 규칙을 따라 줘)
${PY_GUIDE}

${TOOL_GUIDE}

source는 'chatgpt'로, batch는 '${today}-rewrite'로 해 줘. 끝나면 고친 단원 목록을 알려 줘.`
}

export function buildWeakPrompt(today: string): string {
  return `너는 내 AI 개발 과외 선생님이야. 연결된 Supabase에서 내 학습 기록을 보고 약한 부분을 보강해 줘.

1) 조회
  - 최근 오답: select * from ai_wrong_answers order by answered_at desc limit 40;
  - 취약 개념: select key, level, mastery, attempts, correct from ai_progress where kind = 'concept' and (weak or mastery < 0.6) order by mastery;
  - 오늘·밀린 복습: select concept_key, stage, due_on from ai_reviews where status = 'pending' and due_on <= '${today}';
2) 분석: 내가 무엇을 헷갈리는지 개념별로 짧게 설명해 줘.
3) 보강: 취약 개념마다 '다른 예시' 문제 3개씩(레벨 1~4 — 개념 확인·결과 예측·고치기·상황 판단, purpose 'practice')를 ai_questions에 insert 해 줘. 코드를 통째로 쓰게 하는 문제는 만들지 마.
   lesson_key·concept_key·step은 기존 문제와 같게, question_key는 '{lesson_key}_w${today.replace(/-/g, '')}_{번호}'.

${QUESTION_GUIDE}

${TABLE_GUIDE}`
}

export const READ_PROMPT = `연결된 Supabase에서 내 AI 공부 현황을 요약해 줘.
- 단원 진도: select key, status, lesson_stage, completed_at from ai_progress where kind = 'lesson' order by key;
- 개념 이해도: select key, level, mastery, weak from ai_progress where kind = 'concept';
- 최근 오답: select * from ai_wrong_answers order by answered_at desc limit 20;
- 공부한 날: select distinct study_date from ai_study_logs order by study_date desc limit 14;
- 프로젝트: select project_key, status, milestones from ai_projects;
결과를 바탕으로 오늘 무엇을 공부하면 좋을지 3가지로 추천해 줘.`
