// G-TELP 문법: 서로 헷갈리기 쉬운 유형 비교 설명 + 고른 오답으로 '혼동'을 알아보는 규칙
// 실전 모의고사에서 틀리는 가장 흔한 이유는 개념을 몰라서가 아니라 '이 빈칸이 어떤 유형인지' 구별하지 못해서다.

export interface CompareNote {
  title: string
  rows: { label: string; a: string; b: string }[]
  a: string // 왼쪽 열 이름
  b: string // 오른쪽 열 이름
  clue: string // 시험장에서 바로 쓰는 구별 단서
  examples: { en: string; ko: string; tag: string }[]
}

const SUBJ: CompareNote = {
  title: '가정법 과거 vs 가정법 과거완료',
  a: '가정법 과거',
  b: '가정법 과거완료',
  rows: [
    { label: '뜻', a: '지금 사실의 반대', b: '과거 사실의 반대' },
    { label: 'if절', a: 'If + 주어 + 과거동사 (be는 were)', b: 'If + 주어 + had p.p.' },
    { label: '주절', a: 'would/could/might + 동사원형', b: 'would/could/might + have p.p.' },
    { label: '도치', a: 'Were + 주어 ~', b: 'Had + 주어 + p.p. ~' },
  ],
  clue: 'if절(또는 도치된 Had·Were)을 먼저 본다. had p.p.가 보이면 빈칸은 would have p.p., 과거형·were면 would + 동사원형.',
  examples: [
    { en: 'If I knew her number, I would call her.', ko: '그녀 번호를 안다면 전화할 텐데 (지금 모름)', tag: '가정법 과거' },
    { en: 'If I had known her number, I would have called her.', ko: '번호를 알았더라면 전화했을 텐데 (그때 몰랐음)', tag: '가정법 과거완료' },
  ],
}
const TENSE: CompareNote = {
  title: '진행 시제 vs 완료진행 시제',
  a: '진행',
  b: '완료진행',
  rows: [
    { label: '핵심', a: '한 시점에 진행 중', b: '일정 기간 동안 계속' },
    { label: '현재', a: 'am/is/are ~ing (right now, at the moment)', b: 'have/has been ~ing (for 기간, since)' },
    { label: '과거', a: 'was/were ~ing (when + 과거)', b: 'had been ~ing (before/when + 과거, for 기간)' },
    { label: '미래', a: 'will be ~ing (tomorrow at 3, next week)', b: 'will have been ~ing (by + 미래, for 기간)' },
  ],
  clue: "'for + 기간'이나 'by the time·since'가 있으면 완료진행, 기간 없이 시점(when, at the moment, tomorrow at)만 있으면 진행.",
  examples: [
    { en: 'When you called, I was cooking.', ko: '네가 전화했을 때 요리하는 중이었어', tag: '과거진행' },
    { en: 'By next May, she will have been working here for ten years.', ko: '내년 5월이면 여기서 10년째 일하는 셈이 돼', tag: '미래완료진행' },
  ],
}
const SUGGEST: CompareNote = {
  title: '제안·요구 + 동사원형 vs 조동사 의미',
  a: '제안·요구 + that',
  b: '조동사 의미',
  rows: [
    { label: '모양', a: 'suggest·recommend·insist·demand·require / important·essential·necessary + that + 주어 + 동사원형', b: '빈칸이 조동사 자리 → 문맥에 맞는 뜻' },
    { label: '정답', a: '동사원형 (be, take, submit …) — should를 생략한 형태', b: 'must 의무·확신 / should 조언 / can 능력 / may·might 허락·약한 추측 / will 미래·의지' },
    { label: '함정', a: 'is·was·will be 같은 시제형은 오답', b: '뒤 문장의 근거(확실함·의무·가능성)로 뜻을 고름' },
  ],
  clue: 'that 앞에 제안·요구·중요 표현이 있으면 시제와 상관없이 동사원형. 그렇지 않고 보기가 조동사들이면 앞뒤 문장 뜻으로 고른다.',
  examples: [
    { en: 'The doctor recommended that he take a week off.', ko: '의사는 그가 일주일 쉬어야 한다고 권했다', tag: '제안·요구' },
    { en: 'You must wear a helmet; it is the law.', ko: '헬멧을 꼭 써야 해, 법이야', tag: '조동사 (의무)' },
  ],
}
const GER: CompareNote = {
  title: '동명사만 오는 동사 vs to부정사만 오는 동사',
  a: '동명사 (~ing)',
  b: 'to부정사 (to + 동사원형)',
  rows: [
    { label: '대표 동사', a: 'enjoy · avoid · consider · mind · finish · keep · postpone · deny · risk · quit · recommend · suggest', b: 'want · hope · decide · plan · agree · expect · refuse · promise · afford · manage · fail · choose' },
    { label: '느낌', a: '이미 하고 있거나 해 본 일', b: '앞으로 할 일 (미래·의도)' },
  ],
  clue: '빈칸 바로 앞 동사만 본다. 목록에서 그 동사가 어느 쪽인지가 정답을 결정한다.',
  examples: [
    { en: 'She avoided answering the question.', ko: '그녀는 질문에 답하는 것을 피했다', tag: '동명사' },
    { en: 'They decided to move to Busan.', ko: '그들은 부산으로 이사하기로 했다', tag: 'to부정사' },
  ],
}
const LINK: CompareNote = {
  title: '접속사·접속부사 vs 관계대명사',
  a: '접속사·접속부사',
  b: '관계대명사',
  rows: [
    { label: '역할', a: '두 문장의 논리 관계 연결', b: '앞 명사를 꾸미는 절을 이끎' },
    { label: '빈칸 뒤', a: '빠진 것 없는 완전한 문장', b: '주어나 목적어가 빠진 문장' },
    { label: '고르는 법', a: '반대 however·although / 결과 therefore·so / 추가 moreover / 예시 for example', b: '사람 who / 사물 which / 소유 whose / 콤마 뒤 that 불가' },
  ],
  clue: '빈칸 뒤 문장이 완전하면 접속사·접속부사(뜻으로 고름), 무언가 빠져 있으면 관계대명사(앞 명사로 고름).',
  examples: [
    { en: 'It rained heavily. However, the game continued.', ko: '비가 많이 왔다. 그러나 경기는 계속됐다', tag: '접속부사' },
    { en: 'The man who called you is my uncle.', ko: '너에게 전화한 남자는 우리 삼촌이야', tag: '관계대명사' },
  ],
}

/** 유형별 비교 설명 */
export const COMPARE: Record<string, CompareNote> = {
  subj_past: SUBJ,
  subj_past_perfect: SUBJ,
  tense_progressive: TENSE,
  tense_perfect_prog: TENSE,
  suggest_demand: SUGGEST,
  modal: SUGGEST,
  gerund_inf: GER,
  conjunction: LINK,
  rel_pronoun: LINK,
}

const COND_PERF = /\b(would|could|might)\s+have\s+\w+/i
const COND = /\b(would|could|might)\s+(?!have\b)\w+/i
const PERF_PROG = /\b(have|has|had)\s+been\s+\w+ing\b|\bwill\s+have\s+been\s+\w+ing\b/i
const PROG = /\b(am|is|are|was|were)\s+\w+ing\b|\bwill\s+be\s+\w+ing\b/i
const MODALS = /^(will|would|can|could|must|may|might|shall|should)\b/i
const RELS = /^(who|whom|whose|which|that|where|when)$/i
const CONJ = /^(however|therefore|moreover|furthermore|nevertheless|otherwise|meanwhile|although|though|because|since|unless|while|whereas|so|but|yet|besides|consequently|in addition|for example|in fact|as a result|on the other hand|instead|thus|hence|likewise|similarly|even though|as long as)$/i

/**
 * 고른 오답이 다른 유형의 모양이면 '혼동'으로 본다 (예: 가정법 과거완료 문제에 would + 동사원형을 고름).
 * 같은 유형 안의 대표적인 혼동(동명사 ↔ to부정사)도 포함. 알 수 없으면 null.
 */
export function confusedWith(skill: string, selected: string | null, answer: string): string | null {
  if (!selected || selected === answer) return null
  const s = selected.trim()
  switch (skill) {
    case 'subj_past_perfect':
      return COND.test(s) && !COND_PERF.test(s) ? 'subj_past' : null
    case 'subj_past':
      return COND_PERF.test(s) ? 'subj_past_perfect' : null
    case 'tense_progressive':
      return PERF_PROG.test(s) ? 'tense_perfect_prog' : null
    case 'tense_perfect_prog':
      return PROG.test(s) && !PERF_PROG.test(s) ? 'tense_progressive' : null
    case 'gerund_inf': {
      const ing = /^\w+ing\b|^having\b/i
      const to = /^to\s+\w+/i
      return (ing.test(answer) && to.test(s)) || (to.test(answer) && ing.test(s)) ? 'gerund_inf' : null
    }
    case 'suggest_demand':
      return MODALS.test(s) && !/^should\b/i.test(s) ? 'modal' : null
    case 'conjunction':
      return RELS.test(s) ? 'rel_pronoun' : null
    case 'rel_pronoun':
      return CONJ.test(s) ? 'conjunction' : null
    default:
      return null
  }
}
