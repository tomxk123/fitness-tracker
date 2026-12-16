// 12단계 로드맵 · 레벨 정의 · 실전 프로젝트 (구조 정보만 — 단원 내용은 ai_lessons/기본 콘텐츠)

// 트랙: 필수 기초(1~5) · 선택(6) · AI 에이전트 개발(7~12)
export type Track = 'core' | 'optional' | 'agentic'

export interface StepInfo {
  step: number
  title: string
  goal: string
  topics: string[]
  track: Track
  /** 선택 학습: 안 해도 다음 단계로 진행 가능, '다음 단원' 추천에서 빠짐 */
  optional?: boolean
  /** 실습 방식: Python 코드(브라우저에서 실행) / 터미널·도구 실습 */
  practice: 'python' | 'tools'
  refs?: { title: string; url: string }[]
}

export const TRACKS: { track: Track; title: string; desc: string }[] = [
  { track: 'core', title: '필수 기초', desc: 'AI 핵심 개념과 용어 (STEP 2~5)' },
  { track: 'optional', title: '선택 학습', desc: '필요할 때 골라서 — 안 해도 다음 단계로 가고, 필수 진도율에도 들어가지 않아요' },
  { track: 'agentic', title: 'AI 에이전트 개발', desc: 'AI 코딩 도구로 실제 프로젝트를 만드는 방법 (STEP 7~12)' },
]

export const STEPS: StepInfo[] = [
  { step: 1, track: 'optional', optional: true, practice: 'python', title: 'Python 및 AI 개발 기초 (선택)', goal: 'AI 앱 코드에 자주 나오는 파이썬 문법을 읽고, 조금 고쳐 쓸 수 있다 — C#·Java 경험이 있으면 필요한 부분만', topics: ['변수와 자료형', '리스트·딕셔너리(메시지 구조)', '조건문·반복문', '함수', 'JSON·예외 처리', '가상환경·패키지·API 키 관리'] },
  { step: 2, track: 'core', practice: 'python', title: 'LLM의 원리와 토큰, 컨텍스트', goal: 'AI가 글을 만드는 방식과 토큰·컨텍스트 한도를 이해하고 비용과 길이를 어림할 수 있다', topics: ['다음 토큰 예측', '토큰과 토큰 수', '컨텍스트 윈도우', 'temperature 등 생성 설정', '환각과 한계'] },
  { step: 3, track: 'core', practice: 'python', title: 'LLM API 사용법', goal: '코드에서 AI를 불러 쓰는 흐름(요청 → 응답 → 오류 처리)을 이해하고 예제를 고쳐 쓸 수 있다', topics: ['API 요청과 공식 SDK', '메시지 역할(system·user·assistant)', '응답 구조와 사용량', '스트리밍', '오류·재시도·속도 제한'] },
  { step: 4, track: 'core', practice: 'python', title: '프롬프트 엔지니어링', goal: '원하는 결과가 안정적으로 나오도록 지시문을 쓰고 고칠 수 있다', topics: ['명확한 지시와 조건', '예시 보여 주기(few-shot)', '시스템 프롬프트와 역할', '단계적으로 생각하게 하기', '프롬프트 비교·개선'] },
  { step: 5, track: 'core', practice: 'python', title: 'Structured Output과 Tool Calling', goal: 'AI 답을 정해진 형식(JSON)으로 받고, AI가 내 기능(도구)을 쓰게 하는 원리를 이해한다', topics: ['정해진 형식(JSON 스키마)으로 받기', '형식 검사(Pydantic)', '도구(함수) 정의', '도구 호출 흐름', '실패 처리'] },
  { step: 6, track: 'optional', optional: true, practice: 'python', title: 'LangChain (선택)', goal: 'LangChain이 무엇을 대신해 주는지 이해하고, 필요할 때 예제를 가져다 쓸 수 있다', topics: ['채팅 모델과 프롬프트 템플릿', '체인 구성', '출력 파서', '대화 기록', '문서 로더'] },
  {
    step: 7, track: 'agentic', practice: 'tools', title: 'Claude Code와 Codex',
    goal: '터미널에서 코딩 에이전트에게 일을 맡기고, 바뀐 내용을 확인·승인·되돌릴 수 있다',
    topics: ['코딩 에이전트란?', '설치와 로그인', '대화형으로 일 맡기기', '권한·승인 모드', '바뀐 내용(diff) 검토와 되돌리기', 'Claude Code와 Codex 비교'],
    refs: [{ title: 'Claude Code 문서', url: 'https://docs.claude.com/en/docs/claude-code/overview' }, { title: 'Codex 문서', url: 'https://developers.openai.com/codex' }],
  },
  {
    step: 8, track: 'agentic', practice: 'tools', title: 'Git Branch 및 Worktree 기반 병렬 개발',
    goal: '브랜치와 worktree로 여러 작업(에이전트)을 서로 섞이지 않게 동시에 진행하고 합칠 수 있다',
    topics: ['커밋·브랜치 다시 보기', 'git worktree로 작업 폴더 나누기', '에이전트마다 worktree 하나', '합치기(merge)와 충돌 해결', 'worktree 정리'],
    refs: [{ title: 'git worktree 공식 문서', url: 'https://git-scm.com/docs/git-worktree' }],
  },
  {
    step: 9, track: 'agentic', practice: 'tools', title: 'AGENTS.md, CLAUDE.md, Skills, Hooks, Subagents',
    goal: '프로젝트 안내서와 확장 기능으로 에이전트가 내 방식대로 일하게 설정할 수 있다',
    topics: ['AGENTS.md·CLAUDE.md (프로젝트 안내서)', '좋은 안내서 쓰는 법', 'Skills (작업 설명서 묶음)', 'Hooks (자동 실행 규칙)', 'Subagents (역할 나눈 보조 에이전트)'],
    refs: [{ title: 'Claude Code 메모리(CLAUDE.md)', url: 'https://docs.claude.com/en/docs/claude-code/memory' }, { title: 'AGENTS.md', url: 'https://agents.md' }],
  },
  {
    step: 10, track: 'agentic', practice: 'tools', title: 'T3 Code',
    goal: '여러 코딩 에이전트를 한 화면(데스크톱·웹·휴대폰)에서 실행하고 관리할 수 있다',
    topics: ['T3 Code가 하는 일 (에이전트 자체는 없음)', '설치와 에이전트 연결', '스레드와 권한 모드', '계획 모드와 검토', '휴대폰에서 이어서 보기'],
    refs: [{ title: 'T3 Code 저장소', url: 'https://github.com/pingdotgg/t3code' }],
  },
  {
    step: 11, track: 'agentic', practice: 'tools', title: 'Orca',
    goal: '같은 일을 여러 에이전트에게 각자의 worktree에서 시키고, 결과를 비교해 가장 좋은 것을 합칠 수 있다',
    topics: ['Orca가 하는 일', '병렬 worktree', '결과 비교와 diff 검토', '터미널 분할·브라우저 확인', '휴대폰 동반 앱'],
    refs: [{ title: 'Orca 저장소', url: 'https://github.com/stablyai/orca' }, { title: 'Orca 문서', url: 'https://www.onorca.dev/docs' }],
  },
  {
    step: 12, track: 'agentic', practice: 'tools', title: 'Herdr 및 멀티 에이전트 오케스트레이션',
    goal: '터미널에서 여러 에이전트를 계속 살려 두고 상태(작업 중·대기·완료)를 보며 역할을 나눠 협업시킬 수 있다',
    topics: ['Herdr가 하는 일 (에이전트용 터미널 관리자)', '작업 공간·창 나누기', '에이전트 상태 보기', '분리(detach)와 다시 연결', '여러 에이전트 역할 나누기'],
    refs: [{ title: 'Herdr', url: 'https://herdr.dev' }],
  },
]

export const STEP_COUNT = STEPS.length
export const stepInfo = (n: number): StepInfo => STEPS[Math.max(1, Math.min(STEP_COUNT, n)) - 1]
export const isOptionalStep = (n: number) => !!stepInfo(n).optional
/** 선택 단원: DB의 is_optional=true 이거나 선택 단계(STEP 1 Python · STEP 6 LangChain)에 속한 단원 */
export const isOptionalLesson = (l: { step: number; is_optional?: boolean }) => !!l.is_optional || isOptionalStep(l.step)
export const isToolStep = (n: number) => stepInfo(n).practice === 'tools'

// 난이도: 객관식 개념 확인 → 결과 예측 → 고치기·오류 원인 → 상황별 문제 해결 → 프로젝트
// (빈 화면에서 코드를 처음부터 쓰는 문제는 레벨과 별도로 '선택: 직접 작성')
export const LEVELS: { level: number; label: string; short: string; desc: string }[] = [
  { level: 1, label: '개념 확인', short: '개념', desc: '개념을 고르는 객관식' },
  { level: 2, label: '결과 예측', short: '예측', desc: '코드·명령어를 실행하면 어떻게 되는지 예측' },
  { level: 3, label: '고치기 · 오류 원인 찾기', short: '고치기', desc: '잘못된 부분 고치기, 오류가 난 이유 판단' },
  { level: 4, label: '상황별 문제 해결', short: '상황', desc: '실제 개발 상황에서 어떻게 할지 판단' },
  { level: 5, label: '실전 프로젝트 적용', short: '프로젝트', desc: '프로젝트 마일스톤 완성' },
]
export const CODE_WRITING_LABEL = '선택 · 직접 작성'

export interface Milestone {
  key: string
  title: string
  step: number // 이 단계를 배운 뒤 하기 좋음 (0 = 지금 커리큘럼 밖의 추가 주제)
  checklist: string[]
  commands?: string[] // 따라 칠 터미널 명령어 (복사 버튼)
}
export interface ProjectInfo {
  key: string
  title: string
  desc: string
  steps: number[]
  milestones: Milestone[]
  /** 도구 실습 프로젝트 */
  tools?: boolean
  optional?: boolean
}

export const PROJECTS: ProjectInfo[] = [
  {
    key: 'agent_first',
    title: '코딩 에이전트로 첫 기능 만들기',
    desc: '연습용 저장소에서 Claude Code·Codex에게 일을 맡기고, 바뀐 내용을 검토하고, 안내서(AGENTS.md·CLAUDE.md)로 일하는 방식을 맞춰요.',
    steps: [7, 8, 9],
    tools: true,
    milestones: [
      { key: 'm1', title: '연습용 저장소에서 에이전트 처음 실행', step: 7, commands: ['mkdir agent-practice', 'cd agent-practice', 'git init', 'claude'], checklist: ['연습용 폴더를 만들고 git 저장소로 만들기', 'Claude Code를 실행하고 "이 폴더에 간단한 할 일 목록 웹페이지를 만들어 줘"처럼 한 문장으로 요청', '에이전트가 허락을 구하면 무엇을 하려는지 읽고 승인하기'] },
      { key: 'm2', title: '바뀐 내용 검토하고 되돌려 보기', step: 7, commands: ['git status', 'git diff', 'git add -A', 'git commit -m "첫 기능"'], checklist: ['git status로 바뀐 파일 목록 보기', 'git diff로 바뀐 줄 읽어 보기 (모르는 부분은 에이전트에게 설명 요청)', '마음에 들면 커밋, 아니면 에이전트에게 고쳐 달라고 하기'] },
      { key: 'm3', title: 'Codex에게 같은 일을 맡겨 비교', step: 7, commands: ['codex'], checklist: ['Codex 로그인', 'm1과 같은 요청 보내기', '두 결과의 차이(파일 구조, 설명 방식, 승인 방식)를 메모'] },
      { key: 'm4', title: 'worktree 두 개로 동시에 작업', step: 8, commands: ['git worktree add ../practice-a -b try-a', 'git worktree add ../practice-b -b try-b', 'git worktree list'], checklist: ['작업 폴더 두 개 만들기', '한쪽은 Claude Code, 다른 쪽은 Codex에게 같은 기능 맡기기', '좋은 쪽 브랜치를 main에 합치기(merge)', '다 쓴 worktree는 git worktree remove로 정리'] },
      { key: 'm5', title: '프로젝트 안내서 만들기', step: 9, commands: ['claude', '/init'], checklist: ['Claude Code에서 /init으로 CLAUDE.md 초안 만들기', '규칙 3가지 직접 적기 (실행·테스트 방법, 코드 스타일, 하면 안 되는 것)', 'Codex용으로 같은 내용을 AGENTS.md에도 두기', '같은 요청을 다시 해서 결과가 규칙을 따르는지 확인'] },
      { key: 'm6', title: 'Skill 또는 Hook 하나 붙이기', step: 9, checklist: ['자주 하는 작업 하나를 Skill(작업 설명서)로 만들거나', '작업이 끝날 때 자동으로 검사가 돌게 Hook을 하나 추가', '실제로 동작하는지 확인하고 안내서에 적어 두기'] },
    ],
  },
  {
    key: 'agent_parallel',
    title: '여러 에이전트로 병렬 개발',
    desc: 'T3 Code·Orca·Herdr로 여러 에이전트를 동시에 돌리고, 상태를 보고, 결과를 비교해 합쳐요.',
    steps: [10, 11, 12],
    tools: true,
    milestones: [
      { key: 'm1', title: 'T3 Code로 에이전트 연결', step: 10, commands: ['npx t3@latest'], checklist: ['Claude Code 또는 Codex 중 하나 이상 로그인해 두기', 'T3 Code를 실행하고 에이전트 연결', '스레드를 만들어 작은 작업 맡기기', '권한 모드를 바꿔 보며 차이 확인'] },
      { key: 'm2', title: 'Orca로 같은 일을 두 에이전트에게', step: 11, checklist: ['Orca 설치 (공식 문서의 운영체제별 방법)', '연습 저장소 열기', '같은 요청을 에이전트 두 개에 각자의 worktree로 보내기', '결과 diff 비교 후 좋은 쪽 합치기'] },
      { key: 'm3', title: 'Herdr로 터미널에서 여러 에이전트 관리', step: 12, commands: ['herdr'], checklist: ['Herdr 설치 (herdr.dev 안내)', '작업 공간을 만들고 창을 둘로 나눠 에이전트 두 개 실행', '상태 표시(작업 중·대기·완료) 확인', '분리(detach) 후 다시 연결해도 에이전트가 살아 있는지 확인'] },
      { key: 'm4', title: '역할을 나눠 협업시키기', step: 12, checklist: ['기획·구현·검토 역할 정하기', '구현 결과를 검토 역할 에이전트에게 넘기기', '마지막 검토와 합치기는 내가 직접 하기'] },
    ],
  },
  {
    key: 'chatbot',
    title: 'AI 챗봇',
    desc: 'LLM API로 대화를 주고받는 챗봇을 만들고 웹에 배포해요.',
    steps: [3, 4],
    optional: true,
    milestones: [
      { key: 'm1', title: '콘솔에서 질문 하나에 답하기', step: 3, checklist: ['API 키를 환경변수로 읽기', '메시지 1개 보내고 답 출력', '오류 처리 추가'] },
      { key: 'm2', title: '대화 기록 유지하기', step: 3, checklist: ['messages 리스트에 대화 누적', '종료 명령 처리', '너무 길어지면 오래된 대화 줄이기'] },
      { key: 'm3', title: '시스템 프롬프트로 역할 정하기', step: 4, checklist: ['챗봇 성격·말투 정의', '하지 말아야 할 것 명시', '같은 질문으로 전후 비교'] },
      { key: 'm4', title: '스트리밍으로 답 보여주기', step: 3, checklist: ['스트리밍 응답 받기', '글자가 이어서 출력되게 하기'] },
      { key: 'm5', title: '웹 화면 연결', step: 0, checklist: ['백엔드 API 만들기', '화면에서 질문·답 표시', '비밀키는 서버에만'] },
      { key: 'm6', title: '배포', step: 0, checklist: ['클라우드에 배포', '환경변수 설정', '다른 기기에서 접속 확인'] },
    ],
  },
  {
    key: 'summarizer',
    title: '문서 요약 서비스',
    desc: '긴 글이나 파일을 받아 원하는 형식으로 요약해 주는 서비스예요.',
    steps: [2, 4, 5],
    optional: true,
    milestones: [
      { key: 'm1', title: '텍스트 파일 요약', step: 3, checklist: ['파일 읽기', '요약 프롬프트 작성', '결과 저장'] },
      { key: 'm2', title: '긴 문서 나눠서 요약', step: 2, checklist: ['토큰 수 계산', '문서를 조각으로 나누기', '조각 요약을 합쳐 최종 요약'] },
      { key: 'm3', title: '요약을 JSON 구조로 받기', step: 5, checklist: ['제목·핵심·할 일 스키마 정의', '스키마 검증', '실패 시 재요청'] },
      { key: 'm4', title: '파일 업로드 화면', step: 0, checklist: ['업로드 API', '진행 상태 표시', '결과 다운로드'] },
      { key: 'm5', title: '배포', step: 0, checklist: ['배포', '사용량·비용 확인'] },
    ],
  },
  {
    key: 'pdf_qa',
    title: 'PDF 기반 질의응답 서비스',
    desc: 'PDF 내용을 근거로 질문에 답하고 출처 페이지를 보여줘요.',
    steps: [6],
    optional: true,
    milestones: [
      { key: 'm1', title: 'PDF 텍스트 추출', step: 6, checklist: ['PDF 로더로 페이지별 텍스트 읽기', '페이지 번호 보존'] },
      { key: 'm2', title: '청크 분할', step: 0, checklist: ['적절한 크기로 나누기', '겹침(overlap) 설정'] },
      { key: 'm3', title: '임베딩과 벡터 저장', step: 0, checklist: ['청크 임베딩', '벡터 DB 저장'] },
      { key: 'm4', title: '질문 검색 + 답변 생성', step: 0, checklist: ['관련 청크 검색', '근거만으로 답하게 프롬프트 작성'] },
      { key: 'm5', title: '출처 페이지 표시', step: 0, checklist: ['답변에 페이지 번호 인용', '근거가 없으면 모른다고 답하기'] },
      { key: 'm6', title: '웹 화면 · 배포', step: 0, checklist: ['업로드·질문 화면', '배포'] },
    ],
  },
  {
    key: 'personal_rag',
    title: '개인 지식 검색 시스템 (RAG)',
    desc: '내 노트·문서 전체를 검색하고 근거와 함께 답하는 나만의 검색 엔진이에요.',
    steps: [],
    optional: true,
    milestones: [
      { key: 'm1', title: '내 문서 수집 파이프라인', step: 6, checklist: ['여러 형식 문서 읽기', '메타데이터(날짜·출처) 저장'] },
      { key: 'm2', title: '벡터 DB 구축', step: 0, checklist: ['임베딩 저장', '새 문서만 추가하는 업데이트'] },
      { key: 'm3', title: '검색 품질 개선', step: 0, checklist: ['키워드+의미 하이브리드 검색', '리랭킹'] },
      { key: 'm4', title: '평가 질문 세트로 품질 측정', step: 0, checklist: ['질문·정답 세트 20개', '정답률·근거 정확도 측정'] },
      { key: 'm5', title: '검색 화면 · 배포', step: 0, checklist: ['검색 UI', '로그인 보호', '배포'] },
    ],
  },
  {
    key: 'tool_agent',
    title: '외부 도구를 사용하는 AI Agent',
    desc: '날씨·검색·계산 같은 도구를 스스로 골라 쓰는 에이전트예요.',
    steps: [5],
    optional: true,
    milestones: [
      { key: 'm1', title: '도구 1개 호출', step: 5, checklist: ['도구(함수) 정의', '모델의 도구 호출 처리', '결과를 다시 모델에 전달'] },
      { key: 'm2', title: '여러 도구 중 선택', step: 5, checklist: ['도구 2개 이상', '잘못된 인자 처리'] },
      { key: 'm3', title: 'LangGraph로 단계 흐름 만들기', step: 0, checklist: ['상태 정의', '조건 분기', '반복 한도'] },
      { key: 'm4', title: 'MCP 서버로 도구 연결', step: 0, checklist: ['MCP 서버 작성', '에이전트에서 MCP 도구 사용'] },
      { key: 'm5', title: '위험한 행동은 사람 승인', step: 0, checklist: ['승인 단계 추가', '실행 로그 남기기'] },
    ],
  },
  {
    key: 'assistant',
    title: '개인 맞춤형 AI 비서',
    desc: '내 문서·일정·도구를 연결해 나를 돕는 종합 비서를 완성하고 운영해요.',
    steps: [],
    optional: true,
    milestones: [
      { key: 'm1', title: '요구사항과 기능 설계', step: 0, checklist: ['꼭 필요한 기능 3개 정하기', '데이터·권한 정리'] },
      { key: 'm2', title: 'RAG + 도구 결합', step: 0, checklist: ['지식 검색 연결', '도구 실행 연결'] },
      { key: 'm3', title: '개인화와 기억', step: 0, checklist: ['사용자 선호 저장', '대화 요약 기억'] },
      { key: 'm4', title: '평가 · 보안 점검', step: 0, checklist: ['평가 세트 실행', '프롬프트 인젝션 테스트', '비밀키·개인정보 점검'] },
      { key: 'm5', title: '비용 모니터링', step: 0, checklist: ['요청별 토큰·비용 기록', '캐싱·모델 선택으로 절감'] },
      { key: 'm6', title: '배포와 운영', step: 0, checklist: ['배포', '오류 알림', '사용 기록 보고 개선'] },
    ],
  },
]

export const REVIEW_INTERVALS = [1, 3, 7, 14] // 복습 단계 1~4 → 다음 복습까지 일수
