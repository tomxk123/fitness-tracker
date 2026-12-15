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

export const LEVEL_LABEL: Record<number, string> = { 1: 'Level 1 · 개념 확인', 2: 'Level 2 · 키워드 구별', 3: 'Level 3 · 비교', 4: 'Level 4 · 심화 실전' }
export const LEVEL_CHOICES: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 5 }
export const QTYPE_LABEL: Record<string, string> = { concept: '개념', keyword: '키워드', compare: '비교', source: '사료', artifact: '유물·유적', order: '사건 순서', mixed: '통합' }
export const MODE_LABEL: Record<string, string> = { check: '확인 문제', mixed: '섞어 풀기', review: '복습', real: '심화 실전', practice: '연습' }
export const MINUTE_MODES = [15, 30, 60] as const

/** 연도 표기: -2333 → '기원전 2333년' */
export function fmtYear(y: number): string {
  if (y <= -10000) return `약 ${Math.round(-y / 10000)}만 년 전`
  return y < 0 ? `기원전 ${-y}년` : `${y}년`
}
