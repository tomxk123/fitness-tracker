// 한국사능력검정시험(심화) 10단계 커리큘럼
// weight: 심화 50문항 중 대략적인 출제 비중(추정) · units: 예상 단원 수 · concepts: 예상 핵심 개념 수
export interface KhStep {
  step: number
  title: string
  short: string
  era: string
  years: string
  from: number // 타임라인용 대표 연도(기원전은 음수)
  to: number
  weight: number
  units: number
  concepts: number
  color: string
}

export const KH_STEPS: KhStep[] = [
  { step: 1, title: '선사 시대와 고조선, 여러 나라의 성장', short: '선사·고조선', era: '선사·초기 국가', years: '약 70만 년 전 ~ 3세기', from: -700000, to: 300, weight: 3, units: 4, concepts: 15, color: '#a16207' },
  { step: 2, title: '고구려·백제·신라·가야', short: '삼국·가야', era: '삼국 시대', years: '1세기 ~ 7세기', from: -57, to: 668, weight: 4, units: 5, concepts: 22, color: '#b45309' },
  { step: 3, title: '통일신라와 발해', short: '남북국', era: '남북국 시대', years: '676 ~ 935', from: 676, to: 935, weight: 3, units: 4, concepts: 16, color: '#c2410c' },
  { step: 4, title: '고려 시대', short: '고려', era: '고려', years: '918 ~ 1392', from: 918, to: 1392, weight: 7, units: 7, concepts: 30, color: '#0f766e' },
  { step: 5, title: '조선 전기', short: '조선 전기', era: '조선 전기', years: '1392 ~ 16세기', from: 1392, to: 1600, weight: 5, units: 5, concepts: 24, color: '#1d4ed8' },
  { step: 6, title: '조선 후기', short: '조선 후기', era: '조선 후기', years: '17세기 ~ 1863', from: 1600, to: 1863, weight: 6, units: 6, concepts: 28, color: '#4338ca' },
  { step: 7, title: '개항기와 근대 국가 수립 운동', short: '개항기', era: '근대', years: '1863 ~ 1910', from: 1863, to: 1910, weight: 7, units: 6, concepts: 30, color: '#7e22ce' },
  { step: 8, title: '일제강점기와 독립운동', short: '일제강점기', era: '일제강점기', years: '1910 ~ 1945', from: 1910, to: 1945, weight: 7, units: 6, concepts: 30, color: '#be123c' },
  { step: 9, title: '광복과 현대사', short: '현대', era: '현대', years: '1945 ~ 현재', from: 1945, to: 2025, weight: 5, units: 5, concepts: 24, color: '#047857' },
  { step: 10, title: '시대 통합 복습 및 실전 모의고사', short: '통합·실전', era: '통합', years: '전 시대', from: -700000, to: 2025, weight: 3, units: 3, concepts: 10, color: '#334155' },
]
export const STEP_MAP = new Map(KH_STEPS.map((s) => [s.step, s]))
export const TOTAL_WEIGHT = KH_STEPS.reduce((a, s) => a + s.weight, 0)

export const LEVEL_LABEL: Record<number, string> = { 1: '1단계 기초 이해', 2: '2단계 핵심 암기', 3: '3단계 비교', 4: '4단계 실전' }
/** 하루 학습 시간 선택지 (분) */
export const MINUTE_MODES = [5, 10, 15, 30, 60, 90, 120] as const
export const MINUTE_LABEL: Record<number, string> = { 5: '자투리', 10: '자투리', 15: '간단', 30: '압축', 60: '기본', 90: '집중', 120: '확장' }

/** 이번 시험 목표 (kh_settings 에 저장된 값이 없을 때 처음 한 번 저장) */
export const EXAM_GOAL = { exam_date: '2027-02-13', exam_round: '제82회', target_grade: '심화 3급', pass_score: 60, target_score: 80 }
/** 원서 접수 (국사편찬위원회 2027년 시행 일정 공지 기준) — 화면 알림용 */
export const EXAM_APPLY: Record<string, { from: string; to: string; extra?: [string, string] }> = { '2027-02-13': { from: '2027-01-12', to: '2027-01-19', extra: ['2027-01-26', '2027-01-29'] } }
export const EXAM_SITE = 'https://www.historyexam.go.kr'
/** 공식 기출문제 자료실 (최근 회차의 시험지와 정답표) */
export const EXAM_PAST = 'https://www.historyexam.go.kr/pst/list.do?bbs=dat'

/** 51개 단원 — 이름·범위·중요도(3 자주 나옴 · 2 보통 · 1 참고, 출제 횟수를 센 값이 아니라 사이트가 정한 기준). ChatGPT가 같은 unit_key로 자료를 등록하면 그 내용이 열려요 */
export interface UnitDef {
  unit_key: string
  step: number
  seq: number
  title: string
  scope: string
  weight: 1 | 2 | 3
}
const U = (step: number, seq: number, title: string, scope: string, weight: 1 | 2 | 3): UnitDef => ({ unit_key: `s${step}_u${seq}`, step, seq, title, scope, weight })
export const UNIT_DEFS: UnitDef[] = [
  U(1, 1, '구석기와 신석기 시대', '뗀석기·간석기, 이동 생활과 정착 생활, 대표 유적', 3),
  U(1, 2, '청동기와 철기 시대', '계급의 발생, 고인돌, 비파형·세형동검', 3),
  U(1, 3, '고조선', '단군, 위만, 8조법, 한의 침입', 2),
  U(1, 4, '여러 나라의 성장', '부여·고구려·옥저·동예·삼한의 풍습', 3),
  U(2, 1, '고구려의 성장', '태조왕부터 장수왕까지 전성기의 형성', 3),
  U(2, 2, '백제의 성장과 변천', '한성·웅진·사비 시기, 근초고왕·무령왕·성왕', 3),
  U(2, 3, '신라의 성장과 가야', '지증왕·법흥왕·진흥왕, 금관가야와 대가야', 3),
  U(2, 4, '고구려의 항쟁과 신라의 삼국 통일', '살수·안시성, 백제·고구려 멸망, 나·당 전쟁', 3),
  U(2, 5, '삼국과 가야의 문화', '고분, 불상과 탑, 과학, 일본에 전한 문화', 3),
  U(3, 1, '통일신라의 통치 체제', '신문왕의 개혁, 9주 5소경, 9서당', 3),
  U(3, 2, '신라 하대와 후삼국', '왕위 다툼, 농민 봉기, 호족, 견훤과 궁예', 3),
  U(3, 3, '발해', '대조영·무왕·문왕·선왕, 3성 6부', 3),
  U(3, 4, '남북국의 경제·사회·문화', '민정 문서, 장보고, 불교와 문화유산', 3),
  U(4, 1, '고려의 건국과 체제 정비', '태조·광종·성종의 정책', 3),
  U(4, 2, '고려의 통치 제도', '2성 6부, 도병마사, 5도 양계, 과거와 음서', 3),
  U(4, 3, '문벌 사회와 무신 정권', '이자겸·묘청, 무신정변, 최씨 정권, 하층민 봉기', 3),
  U(4, 4, '고려의 대외 관계와 항쟁', '거란·여진·몽골·홍건적·왜구', 3),
  U(4, 5, '원 간섭기와 공민왕의 개혁', '정동행성, 권문세족, 전민변정도감', 3),
  U(4, 6, '고려의 경제와 사회', '전시과, 벽란도, 화폐, 사회 시책', 3),
  U(4, 7, '고려의 문화', '의천·지눌, 역사서, 인쇄, 건축과 청자', 3),
  U(5, 1, '조선의 건국과 체제 정비', '태조부터 성종까지 왕별 업적', 3),
  U(5, 2, '조선의 통치 제도', '의정부·6조, 3사, 8도, 교육과 과거', 3),
  U(5, 3, '사림의 성장과 사화·붕당', '네 번의 사화, 조광조, 서원, 동서 분당', 3),
  U(5, 4, '임진왜란과 병자호란', '왜란의 전개, 광해군, 호란, 북벌', 3),
  U(5, 5, '조선 전기의 경제·사회·문화', '과전법, 세종 대 과학, 편찬 사업, 성리학', 3),
  U(6, 1, '붕당 정치의 전개와 환국', '예송, 숙종의 환국, 비변사, 5군영', 3),
  U(6, 2, '영조와 정조의 탕평 정치', '탕평, 균역법, 규장각, 장용영, 화성', 3),
  U(6, 3, '수취 체제 개편과 경제 발달', '영정법·대동법·균역법, 이앙법, 사상', 3),
  U(6, 4, '사회 변화와 세도 정치', '신분제 동요, 삼정의 문란, 농민 봉기, 동학', 3),
  U(6, 5, '실학과 새로운 학문', '중농·중상학파, 국학, 지도', 3),
  U(6, 6, '조선 후기의 문화와 예술', '진경산수화·풍속화, 서민 문화, 건축', 2),
  U(7, 1, '흥선 대원군과 통상 수교 거부', '대원군의 개혁, 병인·신미양요', 3),
  U(7, 2, '개항과 개화 정책', '강화도 조약, 개화 정책, 임오군란', 3),
  U(7, 3, '갑신정변과 동학 농민 운동', '급진 개화파, 고부에서 우금치까지', 3),
  U(7, 4, '갑오·을미개혁과 대한 제국', '근대 개혁, 독립 협회, 광무개혁', 3),
  U(7, 5, '국권 피탈과 항일 투쟁', '을사늑약, 의병, 의거, 애국 계몽 운동', 3),
  U(7, 6, '개항기의 경제·사회·문화', '이권 침탈, 근대 시설, 언론과 교육', 2),
  U(8, 1, '1910년대 무단 통치와 독립운동', '헌병 경찰, 토지 조사 사업, 국내외 단체', 3),
  U(8, 2, '3·1 운동과 대한민국 임시 정부', '독립 선언, 임시 정부의 활동과 개헌', 3),
  U(8, 3, '1920년대 통치와 무장 독립 전쟁', '문화 통치, 봉오동·청산리, 의열단', 3),
  U(8, 4, '국내 민족 운동과 대중 운동', '물산 장려, 6·10, 신간회, 형평 운동', 3),
  U(8, 5, '1930년대 이후 통치와 무장 투쟁', '민족 말살, 한인 애국단, 한국 광복군', 3),
  U(8, 6, '일제강점기의 사회와 민족 문화', '국어·국사 연구, 종교, 문학과 예술', 3),
  U(9, 1, '광복과 대한민국 정부 수립', '모스크바 회의, 좌우 합작, 제헌 국회', 3),
  U(9, 2, '6·25 전쟁과 이승만 정부', '전쟁의 전개, 개헌, 4·19 혁명', 3),
  U(9, 3, '박정희 정부와 유신 체제', '5·16, 한·일 협정, 유신 헌법, 부·마 항쟁', 3),
  U(9, 4, '민주화 운동과 오늘의 대한민국', '5·18, 6월 민주 항쟁, 역대 정부', 3),
  U(9, 5, '경제 발전과 통일을 위한 노력', '경제 개발 계획, 남북 합의', 3),
  U(10, 1, '시대 통합 흐름', '왕과 사건의 순서, 제도의 변화', 3),
  U(10, 2, '주제별·지역별 통합', '교육 기관, 지역사, 세시 풍속, 궁궐', 2),
  U(10, 3, '실전 종합', '사료·유물 종합 추론', 3),
]
export const UNIT_DEF_MAP = new Map(UNIT_DEFS.map((u) => [u.unit_key, u]))
export const TOTAL_UNITS = UNIT_DEFS.length

/** 연도 표기: -2333 → '기원전 2333년' */
export function fmtYear(y: number): string {
  if (y <= -10000) return `약 ${Math.round(-y / 10000)}만 년 전`
  return y < 0 ? `기원전 ${-y}년` : `${y}년`
}
