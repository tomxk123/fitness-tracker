// ChatGPT에 보낼 요청문 — 매일 문제 보충 · 지금 약한 개념 · 실전 모의고사 (자세한 규칙: docs/korean-history-chatgpt.md)
//
// 역할 나누기: 51단원의 쉬운 설명과 1~3단계 변형 문제는 사이트가 스스로 만듦.
// ChatGPT는 규칙으로 만들 수 없는 것(사료·유물·사건 순서를 보고 추론하는 4단계 문제)과 약한 개념의 새 문제에 집중
import type { Catalog } from './engine'
import type { HistoryModel } from './model'
import type { KhConcept } from './types'

const PROJECT = 'Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)'
const REPO = '저장소 tomxk123/fitness-tracker'

/** 모든 요청문에 공통으로 붙는 문제 등록 규칙 */
export const QUESTION_RULES = `[문제 등록 규칙]
kh_questions에만 추가해. user_id는 넣지 마(자동으로 내 계정). source는 'chatgpt', batch는 오늘 날짜.
이미 있는 행은 지우거나 덮어쓰지 말고, insert … on conflict do nothing 으로만. 한 번에 10문제씩 나눠 저장해.

1) 기본 값
- question_key: '{unit_key}_{concept_key}_l{단계}_{오늘 날짜 6자리}{a|b|c…}' (예: s2_u1_gwanggaeto_l4_261229a)
- unit_key, concept_key는 받은 값을 그대로. step, era, topic, importance는 kh_concepts에 있는 같은 개념의 값을 그대로
- related_concepts: 오답에 쓴 다른 개념의 concept_key 목록 (없으면 [])

2) 단계별 형식
- 1단계 기초 이해: 선택지 2개 (둘 중 하나 고르기, 또는 choices ["O","X"]). 한 문제에 사실 하나, 쉬운 말
- 2단계 핵심 암기: 선택지 3개. 인물·사건·제도·시대를 서로 연결
- 3단계 비교: 선택지 5개. 비슷한 왕·사건·나라와 앞 단원의 개념을 섞어서
- 4단계 실전: 선택지 5개, 자료(source_text) 필수. 실제 한능검 심화처럼 자료로 인물이나 시대를 추론한 뒤, 자료에 나오지 않은 '다른 사실'을 고르게
- 4단계는 같은 개념 안에서 형식을 돌려 가며 만들어. 이미 있는 문제에 없는 형식부터:
  ① 사료: 원문을 번역·재구성한 3~6줄. 핵심 이름은 (가)로 가림
  ② 유물·유적: 모습과 특징을 설명한 글, 또는 [이미지 규칙]을 지킨 사진
  ③ 사건 순서: (가)~(라) 배열하기, 또는 두 사건 사이에 있었던 일
  ④ 대화, 신문 기사, 답사 안내판처럼 꾸민 자료
- qtype은 concept · keyword · compare · source · artifact · order · mixed 중 하나

3) 선택지와 해설
- choices는 번호 없이 서로 다른 문장, 길이를 비슷하게 (정답만 길거나 자세하면 안 돼). answer는 choices 중 하나와 글자까지 똑같이
- 오답은 지어내지 말고 '실제로 있었던 다른 대상의 사실'로. 헷갈리기 쉬운 상대(같은 시대의 다른 왕, 비슷한 제도)를 먼저 써
- choice_notes는 choices와 같은 순서·같은 개수. 오답마다 누구(무엇)의 내용인지 이름을 먼저 적어 (예: '고국천왕 때의 일이에요. 진대법은 …'). 사이트가 이 이름으로 헷갈린 둘을 찾아 비교해 줘
- hint는 정답을 말하지 않고, 자료의 어느 단서를 봐야 하는지 한 문장
- explanation은 처음 배우는 사람에게 말하듯 쉬운 말로 2~3문장. '자료의 이 단서 → 그래서 누구(언제) → 그래서 정답' 순서. 어려운 한자어 뒤에는 괄호로 쉬운 뜻
- source_ref는 출처. 사료는 '「삼국사기」 고구려 본기 (번역·재구성)'처럼, 직접 만들었으면 '자체 제작'

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 저장하기 전에 답을 가리고 다시 풀어 정답이 하나뿐인지 확인. 기출의 문장과 선택지를 그대로 옮기지 말 것. 같은 단계의 문제끼리는 묻는 사실이나 자료가 달라야 해(문장만 바꾼 문제 금지). 확신이 없는 문제는 넣지 말고 빼.
[이미지 규칙] 퍼블릭 도메인·CC 라이선스·공공누리 제1유형 사진만. image_url은 https 원본 파일, image_credit·image_license·image_source_url(파일 설명 페이지) 필수. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 넣지 말 것.`

export const MOCK_RULES = `[모의고사 규칙]
kh_mock_rounds에 회차 1행(round_key 'gpt-01'처럼, title '실전 모의고사 1회', kind 'original')을 먼저 넣고, kh_mock_questions에 50문항을 10문항씩 나눠 넣어.
- question_no 1~50, points는 1점 10문항 · 2점 30문항 · 3점 10문항(합계 100점), choices 서로 다른 5개, answer는 정답 번호 1~5(1~5가 고르게)
- 시대 배분(대략): 선사·고조선 3, 삼국·가야 5, 남북국 3, 고려 8, 조선 전기 5, 조선 후기 6, 개항기 7, 일제강점기 7, 현대 4, 통합(지역사·세시 풍속·문화유산) 2. 시대 순서로 배열하되 통합 문항은 뒤쪽에
- step(시대 단계 1~10), unit_key(kh_curriculum의 단원), concept_key(kh_concepts에 있는 가장 가까운 개념. 틀리면 그 개념이 복습에 들어가니 되도록 채워), category, topic, qtype, stem, source_text(대부분의 문항에 사료·자료), explanation, choice_notes 5개, source_ref
- 문제 본문에 시대나 유형을 알려 주는 말을 넣지 마. 실제 시험처럼 '(가) 왕의 재위 기간에 있었던 사실로 옳은 것은?'처럼 자료로 추론하게
- 학습용 문제(kh_questions)와 다른 자료·다른 사실을 쓸 것. 같은 문제는 저장이 거부돼
- 다 넣은 뒤 select questions, points, p1, p2, p3, ready, missing_numbers, unknown_concepts from kh_mock_round_status where round_key = '…'; 에서 ready가 true인지 확인`

const DO_NOT = '내 학습 기록(kh_attempts, kh_progress, kh_unit_progress, kh_sessions, kh_settings, kh_mock_attempts, study_*)과 kh_site_stock은 읽기만 하고 절대 고치거나 지우지 마.'
const WHO = '나는 한국사를 처음 배우는 초보자야. 51단원의 쉬운 설명과 1~3단계 변형 문제는 사이트가 스스로 만들어. 너는 사이트가 만들 수 없는 문제, 특히 사료·유물·사건 순서를 보고 추론하는 4단계 문제와 내가 약한 개념의 새 문제를 맡아 줘. 새 단원과 새 개념은 만들지 마.'

/** 매일 아침 예약 작업으로 넣어 둘 요청문 */
export function buildDailyPrompt(): string {
  return `[매일 한국사 문제 보충]
${PROJECT}에서 아래 순서대로 해 줘. ${DO_NOT}
${WHO}

1) 오늘 할 일 확인: select public.kh_chatgpt_todo();
- 결과에 daily_quota가 없으면 ${REPO}의 supabase/16_kh_beginner.sql을 그대로 한 번 실행하고 다시 조회해.
- daily_quota가 0이면 시험이 끝난 거야. 아무것도 만들지 말고 그렇게 알려 줘.
- site_ready가 false면 문제를 만들지 말고 '사이트의 공부 탭을 한 번 열어 주세요'라고만 알려 줘. (그래야 51단원의 개념 목록이 올라와)

2) 모의고사 먼저: mock.unfinished_rounds가 있으면 빠진 번호(missing)부터 채워. 없고 mock.make_round가 true면 새 회차 1개를 [모의고사 규칙]대로 만들어. mock.weak_areas의 시대·단원은 1~2문항 더 넣어 줘. 둘 다 아니면 건너뛰어.

3) 문제 보충: question_needs를 위에서부터 차례로, 개념과 단계(level)마다 need 개수만큼 만들어. 모두 더하면 daily_quota개이고, 이미 급한 순서(약한 개념 → 배운 개념 → 곧 배울 단원)로 정렬돼 있어.
- 먼저 select concept_key, step, era, topic, importance, title, summary, keywords from kh_concepts where concept_key in (…); 로 개념의 내용을 확인해.
- already는 이미 있는 문제야. 묻는 사실이나 자료가 다른 문제로 만들어.
- often_chosen_wrong은 내가 자주 잘못 고른 답이야. 헷갈리는 그 상대를 오답 선택지에 넣고, choice_notes에 둘의 차이를 적어 줘.
- 다 못 만들겠으면 위에서부터 만든 데까지만. 급하게 채우느라 품질을 낮추지 마.

4) 확인: select concept_key, level, count(*) from kh_questions where batch = '오늘 날짜' group by 1, 2 order by 1, 2; 로 저장된 수를 보고, 모의고사를 건드렸으면 select round_key, questions, points, ready, missing_numbers from kh_mock_round_status; 도 확인해.

5) 결과는 '만든 문제 수(단계별) / 모의고사 상태 / 넣지 못한 것과 이유'만 짧게 알려 줘.

${QUESTION_RULES}

${MOCK_RULES}`
}

export interface NeedRow {
  c: KhConcept
  level: number
  n: number
  why: string
}
/** 지금 새 문제가 필요한 개념: 약한 개념 → 배운 개념 → 곧 배울 단원 (DB의 kh_question_needs와 같은 순서). registered = DB에 개념 행이 있는지 */
export function needRows(model: HistoryModel, registered: (c: KhConcept) => boolean, max = 20): NeedRow[] {
  const turn = new Map(model.units.filter((u) => !u.learned).map((u, i) => [u.key, i + 1]))
  const rank = (m: HistoryModel['list'][number]) =>
    (m.weak ? 100 : 0) + (m.attempts ? 40 + 6 * Math.min(3, m.verified) : 0) + 8 * Math.min(3, m.repeatWrong.length) + 4 * m.c.importance + (!m.attempts && turn.has(m.c.unit_key) ? Math.max(0, 32 - 2 * turn.get(m.c.unit_key)!) : 0)
  const out: NeedRow[] = []
  let sum = 0
  for (const m of model.list.filter((x) => registered(x.c)).sort((a, b) => rank(b) - rank(a) || a.key.localeCompare(b.key)))
    for (const lv of [1, 2, 3, 4] as const) {
      const n = Math.min(m.need[lv], max - sum)
      if (n <= 0) continue
      out.push({ c: m.c, level: lv, n, why: m.weak ? '약한 개념' : m.attempts ? '배운 개념' : '곧 배울 단원' })
      sum += n
      if (sum >= max) return out
    }
  return out
}

/** 지금 바로 약한 개념부터 20문제: 사이트가 계산한 목록을 그대로 넣어 줌 */
export function buildNeedPrompt(model: HistoryModel, today: string, registered: (c: KhConcept) => boolean): string {
  const rows = needRows(model, registered)
  if (!rows.length) return buildDailyPrompt()
  const mix = model.mixups.slice(0, 5)
  return `한국사능력검정시험 심화 학습 사이트에 넣을 새 문제 ${rows.reduce((a, r) => a + r.n, 0)}개를 만들어서 ${PROJECT}에 직접 등록해 줘. 오늘은 ${today}이야. ${DO_NOT}
${WHO}

[만들 문제 — 급한 순서]
${rows.map((r) => `- ${r.c.unit_key} / ${r.c.concept_key} (${r.c.title}), ${r.level}단계 ${r.n}개, ${r.why}`).join('\n')}
${mix.length ? `\n[내가 바꿔 고른 짝 — 오답 선택지에 넣어 줘]\n${mix.map((m) => `- ${m.a} / ${m.b}`).join('\n')}\n` : ''}
[먼저 확인] select question_key, level, left(stem, 60) from kh_questions where concept_key in (…); 로 이미 있는 문제를 보고 겹치지 않게. select concept_key, step, era, topic, importance, title, summary, keywords from kh_concepts where concept_key in (…); 에 없는 개념은 건너뛰어.

${QUESTION_RULES}

끝나면 개념별로 넣은 문제 수와 넣지 못한 것만 짧게 알려 줘.`
}

export function buildMockPrompt(cat: Catalog, model: HistoryModel, nth: number): string {
  const learned = model.units.filter((u) => u.learned).length
  const no = String(Math.max(1, nth)).padStart(2, '0')
  return `한국사능력검정시험 심화 실전 모의고사 1회분(50문항, 80분, 100점)을 만들어서 ${PROJECT}에 등록해 줘.

[회차] round_key는 'gpt-${no}' (이미 있으면 다음 번호), title은 '실전 모의고사 ${Math.max(1, nth)}회'
[참고] 지금 ${model.units.length}단원 중 ${learned}단원, 개념 ${cat.concepts.length}개 중 ${model.studied}개를 배웠어. 배우지 않은 시대도 실제 시험처럼 빠짐없이 넣어 줘.
[먼저 확인] select unit_key, step, title from kh_curriculum; 과 select concept_key, unit_key, title from kh_concepts;

${MOCK_RULES}

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 50문항을 다시 풀어 확인. 실제 기출의 문장과 선택지를 그대로 옮기지 말 것. 이미지는 퍼블릭 도메인·CC·공공누리 제1유형만, 아니면 글 자료로.
${DO_NOT}
끝나면 회차 이름, 문항 수, 배점 합계, ready 값만 알려 줘.`
}
