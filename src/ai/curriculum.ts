// 12단계 로드맵 · 레벨 정의 · 실전 프로젝트 (구조 정보만 — 단원 내용은 ai_lessons/기본 콘텐츠)

export interface StepInfo {
  step: number
  title: string
  goal: string
  topics: string[]
}

export const STEPS: StepInfo[] = [
  { step: 1, title: 'Python 및 AI 개발 기초', goal: 'AI 앱 코드에 꼭 나오는 파이썬 문법과 개발 환경을 다룰 수 있다', topics: ['변수와 자료형', '리스트·딕셔너리(메시지 구조)', '조건문·반복문', '함수', 'JSON·예외 처리', '가상환경·패키지·API 키 관리'] },
  { step: 2, title: 'LLM의 원리와 토큰, 컨텍스트', goal: 'LLM이 글을 만드는 방식과 토큰·컨텍스트 한도를 이해하고 비용과 길이를 계산할 수 있다', topics: ['다음 토큰 예측', '토큰화와 토큰 수 세기', '컨텍스트 윈도우', 'temperature 등 생성 설정', '환각과 한계'] },
  { step: 3, title: 'LLM API 사용법', goal: 'Python에서 LLM API를 호출하고 응답·오류를 안정적으로 처리할 수 있다', topics: ['HTTP 요청과 공식 SDK', '메시지 역할(system·user·assistant)', '응답 구조와 사용량', '스트리밍', '오류·재시도·속도 제한'] },
  { step: 4, title: '프롬프트 엔지니어링', goal: '원하는 결과가 안정적으로 나오도록 프롬프트를 설계하고 개선할 수 있다', topics: ['명확한 지시와 제약', '예시 제공(few-shot)', '시스템 프롬프트와 역할', '단계적 사고 유도', '프롬프트 버전 관리와 비교'] },
  { step: 5, title: 'Structured Output과 Tool Calling', goal: '모델 출력을 JSON 스키마로 받고, 모델이 내 함수를 호출하게 만들 수 있다', topics: ['JSON 스키마 출력', 'Pydantic 검증', '도구(함수) 정의', '도구 호출 루프', '실패 처리'] },
  { step: 6, title: 'LangChain', goal: 'LangChain으로 모델·프롬프트·파서·문서 로더를 조합할 수 있다', topics: ['채팅 모델과 프롬프트 템플릿', '체인 구성', '출력 파서', '대화 기록', '문서 로더'] },
  { step: 7, title: '임베딩과 벡터 데이터베이스', goal: '문서를 임베딩해 의미가 비슷한 내용을 검색할 수 있다', topics: ['임베딩 개념', '코사인 유사도', '청크 분할', '벡터 DB(pgvector 등) 저장', '유사도 검색'] },
  { step: 8, title: 'RAG', goal: '내 문서를 근거로 답하는 검색 증강 생성 시스템을 만들 수 있다', topics: ['RAG 구조', '검색 품질(하이브리드·리랭킹)', '출처 인용', '답변 근거 확인', 'RAG 평가'] },
  { step: 9, title: 'LangGraph 및 AI Agent', goal: '상태와 분기를 가진 에이전트 흐름을 설계하고 구현할 수 있다', topics: ['상태 그래프', '노드·엣지·조건 분기', '도구 사용 에이전트', '사람 승인(Human-in-the-loop)', '메모리와 체크포인트'] },
  { step: 10, title: 'MCP', goal: 'MCP 서버를 만들어 AI 앱에 도구와 데이터를 표준 방식으로 연결할 수 있다', topics: ['Model Context Protocol 개념', '서버와 클라이언트', '도구·리소스·프롬프트', 'Python으로 MCP 서버 만들기', '권한과 보안'] },
  { step: 11, title: 'AI 평가, 보안, 비용 최적화', goal: 'AI 기능의 품질을 측정하고 안전하고 경제적으로 운영할 수 있다', topics: ['평가 데이터셋과 자동 평가', '프롬프트 인젝션 방어', '비밀키·개인정보 관리', '캐싱과 모델 선택으로 비용 절감', '로깅과 모니터링'] },
  { step: 12, title: '실전 프로젝트 개발 및 배포', goal: 'AI 애플리케이션을 백엔드·화면·배포까지 완성해 실제로 운영할 수 있다', topics: ['FastAPI 백엔드', '프론트엔드 연결', '비밀키를 서버에만 두는 구조', '클라우드 배포', '운영과 개선'] },
]

export const LEVELS: { level: number; label: string; short: string; desc: string }[] = [
  { level: 1, label: '개념 이해', short: '개념', desc: '개념을 설명한 객관식' },
  { level: 2, label: '코드 읽기', short: '읽기', desc: '코드의 실행 결과 예측' },
  { level: 3, label: '빈칸 채우기 · 오류 수정', short: '빈칸·수정', desc: '코드 빈칸과 잘못된 부분 고치기' },
  { level: 4, label: '직접 구현', short: '구현', desc: '코드를 직접 작성하고 테스트로 채점' },
  { level: 5, label: '실전 프로젝트 적용', short: '프로젝트', desc: '프로젝트 마일스톤 완성' },
]

export interface Milestone {
  key: string
  title: string
  step: number // 이 단계를 배운 뒤 하기 좋음
  checklist: string[]
}
export interface ProjectInfo {
  key: string
  title: string
  desc: string
  steps: number[]
  milestones: Milestone[]
}

export const PROJECTS: ProjectInfo[] = [
  {
    key: 'chatbot',
    title: 'AI 챗봇',
    desc: 'LLM API로 대화를 주고받는 챗봇을 만들고 웹에 배포해요.',
    steps: [3, 4, 12],
    milestones: [
      { key: 'm1', title: '콘솔에서 질문 하나에 답하기', step: 3, checklist: ['API 키를 환경변수로 읽기', '메시지 1개 보내고 답 출력', '오류 처리 추가'] },
      { key: 'm2', title: '대화 기록 유지하기', step: 3, checklist: ['messages 리스트에 대화 누적', '종료 명령 처리', '너무 길어지면 오래된 대화 줄이기'] },
      { key: 'm3', title: '시스템 프롬프트로 역할 정하기', step: 4, checklist: ['챗봇 성격·말투 정의', '하지 말아야 할 것 명시', '같은 질문으로 전후 비교'] },
      { key: 'm4', title: '스트리밍으로 답 보여주기', step: 3, checklist: ['스트리밍 응답 받기', '글자가 이어서 출력되게 하기'] },
      { key: 'm5', title: '웹 화면 연결', step: 12, checklist: ['백엔드 API 만들기', '화면에서 질문·답 표시', '비밀키는 서버에만'] },
      { key: 'm6', title: '배포', step: 12, checklist: ['클라우드에 배포', '환경변수 설정', '다른 기기에서 접속 확인'] },
    ],
  },
  {
    key: 'summarizer',
    title: '문서 요약 서비스',
    desc: '긴 글이나 파일을 받아 원하는 형식으로 요약해 주는 서비스예요.',
    steps: [2, 4, 5, 12],
    milestones: [
      { key: 'm1', title: '텍스트 파일 요약', step: 3, checklist: ['파일 읽기', '요약 프롬프트 작성', '결과 저장'] },
      { key: 'm2', title: '긴 문서 나눠서 요약', step: 2, checklist: ['토큰 수 계산', '문서를 조각으로 나누기', '조각 요약을 합쳐 최종 요약'] },
      { key: 'm3', title: '요약을 JSON 구조로 받기', step: 5, checklist: ['제목·핵심·할 일 스키마 정의', '스키마 검증', '실패 시 재요청'] },
      { key: 'm4', title: '파일 업로드 화면', step: 12, checklist: ['업로드 API', '진행 상태 표시', '결과 다운로드'] },
      { key: 'm5', title: '배포', step: 12, checklist: ['배포', '사용량·비용 확인'] },
    ],
  },
  {
    key: 'pdf_qa',
    title: 'PDF 기반 질의응답 서비스',
    desc: 'PDF 내용을 근거로 질문에 답하고 출처 페이지를 보여줘요.',
    steps: [6, 7, 8],
    milestones: [
      { key: 'm1', title: 'PDF 텍스트 추출', step: 6, checklist: ['PDF 로더로 페이지별 텍스트 읽기', '페이지 번호 보존'] },
      { key: 'm2', title: '청크 분할', step: 7, checklist: ['적절한 크기로 나누기', '겹침(overlap) 설정'] },
      { key: 'm3', title: '임베딩과 벡터 저장', step: 7, checklist: ['청크 임베딩', '벡터 DB 저장'] },
      { key: 'm4', title: '질문 검색 + 답변 생성', step: 8, checklist: ['관련 청크 검색', '근거만으로 답하게 프롬프트 작성'] },
      { key: 'm5', title: '출처 페이지 표시', step: 8, checklist: ['답변에 페이지 번호 인용', '근거가 없으면 모른다고 답하기'] },
      { key: 'm6', title: '웹 화면 · 배포', step: 12, checklist: ['업로드·질문 화면', '배포'] },
    ],
  },
  {
    key: 'personal_rag',
    title: '개인 지식 검색 시스템 (RAG)',
    desc: '내 노트·문서 전체를 검색하고 근거와 함께 답하는 나만의 검색 엔진이에요.',
    steps: [7, 8, 11],
    milestones: [
      { key: 'm1', title: '내 문서 수집 파이프라인', step: 6, checklist: ['여러 형식 문서 읽기', '메타데이터(날짜·출처) 저장'] },
      { key: 'm2', title: '벡터 DB 구축', step: 7, checklist: ['임베딩 저장', '새 문서만 추가하는 업데이트'] },
      { key: 'm3', title: '검색 품질 개선', step: 8, checklist: ['키워드+의미 하이브리드 검색', '리랭킹'] },
      { key: 'm4', title: '평가 질문 세트로 품질 측정', step: 11, checklist: ['질문·정답 세트 20개', '정답률·근거 정확도 측정'] },
      { key: 'm5', title: '검색 화면 · 배포', step: 12, checklist: ['검색 UI', '로그인 보호', '배포'] },
    ],
  },
  {
    key: 'tool_agent',
    title: '외부 도구를 사용하는 AI Agent',
    desc: '날씨·검색·계산 같은 도구를 스스로 골라 쓰는 에이전트예요.',
    steps: [5, 9, 10],
    milestones: [
      { key: 'm1', title: '도구 1개 호출', step: 5, checklist: ['도구(함수) 정의', '모델의 도구 호출 처리', '결과를 다시 모델에 전달'] },
      { key: 'm2', title: '여러 도구 중 선택', step: 5, checklist: ['도구 2개 이상', '잘못된 인자 처리'] },
      { key: 'm3', title: 'LangGraph로 단계 흐름 만들기', step: 9, checklist: ['상태 정의', '조건 분기', '반복 한도'] },
      { key: 'm4', title: 'MCP 서버로 도구 연결', step: 10, checklist: ['MCP 서버 작성', '에이전트에서 MCP 도구 사용'] },
      { key: 'm5', title: '위험한 행동은 사람 승인', step: 11, checklist: ['승인 단계 추가', '실행 로그 남기기'] },
    ],
  },
  {
    key: 'assistant',
    title: '개인 맞춤형 AI 비서',
    desc: '내 문서·일정·도구를 연결해 나를 돕는 종합 비서를 완성하고 운영해요.',
    steps: [9, 11, 12],
    milestones: [
      { key: 'm1', title: '요구사항과 기능 설계', step: 12, checklist: ['꼭 필요한 기능 3개 정하기', '데이터·권한 정리'] },
      { key: 'm2', title: 'RAG + 도구 결합', step: 9, checklist: ['지식 검색 연결', '도구 실행 연결'] },
      { key: 'm3', title: '개인화와 기억', step: 9, checklist: ['사용자 선호 저장', '대화 요약 기억'] },
      { key: 'm4', title: '평가 · 보안 점검', step: 11, checklist: ['평가 세트 실행', '프롬프트 인젝션 테스트', '비밀키·개인정보 점검'] },
      { key: 'm5', title: '비용 모니터링', step: 11, checklist: ['요청별 토큰·비용 기록', '캐싱·모델 선택으로 절감'] },
      { key: 'm6', title: '배포와 운영', step: 12, checklist: ['배포', '오류 알림', '사용 기록 보고 개선'] },
    ],
  },
]

export const REVIEW_INTERVALS = [1, 3, 7, 14] // 복습 단계 1~4 → 다음 복습까지 일수
