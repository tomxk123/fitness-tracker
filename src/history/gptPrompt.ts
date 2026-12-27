// ChatGPT에 보낼 요청문 — 단원 등록 · 매일 보충 · 실전 모의고사 (자세한 규칙: docs/korean-history-chatgpt.md)
import { STEP_MAP } from './curriculum'
import type { Catalog } from './engine'
import type { HistoryModel } from './model'

const PROJECT = 'Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)'

/** 모든 요청문에 공통으로 붙는 등록 규칙 */
export const UNIT_RULES = `[등록 규칙]
저장 순서는 kh_units → kh_concepts → kh_questions. user_id는 넣지 마(자동으로 내 계정). source는 'chatgpt', batch는 오늘 날짜.
이미 있는 행은 지우거나 덮어쓰지 말고, insert … on conflict do nothing 으로만 추가해.

1) kh_units: 단원마다 1행
- unit_key, step, seq, title은 kh_curriculum에 있는 값을 그대로. era(시대), period(시기), goal(마치면 할 수 있는 것), est_minutes 10~14
- story: 처음 배우는 사람도 이해하는 이야기식 설명. 원인 → 사건 → 결과 순서, 문단은 빈 줄로 구분, 핵심어는 **굵게**, 1,000~1,600자. 끝에 '- 시험 공식: …' 2~3줄
- keywords 6~12개 [{"term","desc","importance":1~3,"concept_key"}] (3 = 시험에 가장 자주 나오는 것만)
- relations 3~6개 [{"from","to","relation","desc"}] 인물·사건·제도가 이어지는 까닭
- timeline 3~8개 [{"year":정수(기원전은 음수),"when":"기원전 108년","label","desc","concept_key"}]
- summary 4~6줄, images는 [이미지 규칙]을 지킬 수 있을 때만 (아니면 [])

2) kh_concepts: 단원마다 3~5개
- concept_key는 영문 소문자·숫자·밑줄, 기존 키와 겹치지 않게. unit_key, step, era, topic, title, summary(1~3문장), keywords, importance 1~3, related(관련 개념 키)
- category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나

3) kh_questions: 개념마다 Level 1·2·3·4를 2문제씩 (8문제)
- question_key는 '{unit_key}_{concept_key}_l{레벨}{a|b|c…}'. concept_key, related_concepts, unit_key, step, era, topic, importance
- Level 1 기본 개념 확인: 선택지 2개 / Level 2 핵심 키워드 구별: 3개 / Level 3 인물·사건·시대 비교: 5개 / Level 4 실제 한능검 심화 수준: 5개, 사료·유물·사건 순서 자료(source_text) 필수
- qtype은 concept · keyword · compare · source · artifact · order · mixed 중 하나
- choices는 번호 없이 서로 다른 문장, answer는 choices 중 하나와 글자까지 똑같이
- hint는 정답을 직접 말하지 않는 한 문장, explanation은 왜 정답인지 1~2문장
- choice_notes는 choices와 같은 순서·같은 개수. 오답이 어느 시대·나라·인물의 내용인지 꼭 적기 (헷갈린 개념을 찾아 비교해 주는 데 써)
- source_ref는 출처. 사료는 '「삼국사기」 고구려 본기 (번역·재구성)'처럼, 직접 만들었으면 '자체 제작'

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 다시 풀어 확인. 기출 문장과 선택지를 그대로 옮기지 말 것. 같은 레벨의 두 문제는 묻는 사실이나 자료가 달라야 해(문장만 바꾼 문제 금지).
[이미지 규칙] 퍼블릭 도메인·CC 라이선스·공공누리 제1유형 사진만. url은 https 원본 파일, credit·license·source_url(파일 설명 페이지) 필수. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 넣지 말 것.`

export const MOCK_RULES = `[모의고사 규칙]
kh_mock_rounds에 회차 1행(round_key 'gpt-01'처럼, title '실전 모의고사 1회', kind 'original')을 먼저 넣고, kh_mock_questions에 50문항을 10문항씩 나눠 넣어.
- question_no 1~50, points는 1점 10문항 · 2점 30문항 · 3점 10문항(합계 100점), choices 서로 다른 5개, answer는 정답 번호 1~5(1~5가 고르게)
- 시대 배분(대략): 선사·고조선 3, 삼국·가야 5, 남북국 3, 고려 8, 조선 전기 5, 조선 후기 6, 개항기 7, 일제강점기 7, 현대 4, 통합(지역사·세시 풍속·문화유산) 2. 시대 순서로 배열하되 통합 문항은 뒤쪽에
- step(시대 단계 1~10), unit_key(kh_curriculum의 단원), concept_key(등록된 개념이 있으면), category, topic, qtype, stem, source_text(대부분의 문항에 사료·자료), explanation, choice_notes 5개, source_ref
- 문제 본문에 시대나 유형을 알려 주는 말을 넣지 마. 실제 시험처럼 '(가) 왕의 재위 기간에 있었던 사실로 옳은 것은?'처럼 자료로 추론하게
- 학습용 문제(kh_questions)와 다른 자료·다른 사실을 쓸 것. 같은 문제는 저장이 거부돼
- 다 넣은 뒤 select questions, points, p1, p2, p3, ready, missing_numbers, unknown_concepts from kh_mock_round_status where round_key = '…'; 에서 ready가 true인지 확인`

const DO_NOT = '내 학습 기록(kh_attempts, kh_progress, kh_unit_progress, kh_sessions, kh_settings, kh_mock_attempts, study_*)은 읽기만 하고 절대 고치거나 지우지 마.'

/** 아직 안 배웠고 자료가 없는 단원 (학습 순서대로) */
export const nextTargets = (model: HistoryModel, n: number) => model.units.filter((u) => !u.learned && !u.ready).slice(0, n)

export function buildUnitPrompt(cat: Catalog, model: HistoryModel, today: string, n = 1): string {
  const units = nextTargets(model, n)
  if (!units.length) return buildDailyPrompt()
  const steps = [...new Set(units.map((u) => u.def.step))]
  const near = cat.concepts.filter((c) => steps.includes(c.step)).map((c) => c.concept_key)
  return `한국사능력검정시험 심화 학습 사이트에 넣을 단원 ${units.length}개를 만들어서 ${PROJECT}에 직접 등록해 줘. 오늘은 ${today}이야.

[만들 단원 — 이 순서대로, 한 단원을 끝까지 넣고 다음 단원으로]
${units.map((u) => `- ${u.key} (STEP ${u.def.step} ${STEP_MAP.get(u.def.step)?.short ?? ''}, ${u.def.seq}번째) ${u.def.title}: ${u.def.scope}`).join('\n')}

[먼저 확인] select concept_key, title, unit_key from kh_concepts order by unit_key; 로 이미 있는 개념 키를 보고 겹치지 않게 만들어.${near.length ? ` (같은 시대에 이미 있는 개념: ${near.join(', ')})` : ''}

${UNIT_RULES}

[확인] 넣은 뒤 select unit_key, concept_key, title, level1, level2, level3, level4 from kh_concept_coverage where unit_key in (${units.map((u) => `'${u.key}'`).join(', ')}); 를 실행해서 난이도마다 2문제 이상인지 보고 부족하면 채워 줘.
${DO_NOT}
끝나면 단원 제목, 개념 수, 난이도별 문제 수만 짧게 알려 줘.`
}

/** 매일 아침 예약 작업으로 넣어 둘 요청문 */
export function buildDailyPrompt(): string {
  return `[매일 한국사 자료 보충]
${PROJECT}에서 아래 순서대로 해 줘. ${DO_NOT}

1) 오늘 채울 것 확인: select public.kh_chatgpt_todo();
   (함수가 없다고 나오면 저장소 tomxk123/fitness-tracker의 supabase/15_kh_upgrade.sql을 먼저 실행해 줘)

2) 새 단원: progress.ready_ahead(자료가 준비된 다음 단원 수)가 4보다 작으면, next_units를 위에서부터 4가 될 때까지 만들어 등록해. 하루 최대 3단원, 한 단원을 끝까지 넣고 다음 단원으로. 이미 마친 단원은 건드리지 마.

3) 변형 문제: question_needs를 위에서부터 최대 20문제. concept_key와 level마다 need 개수만큼 만들어.
   먼저 select question_key, level, stem, source_text, answer from kh_questions where concept_key = '…'; 로 기존 문제를 보고, 묻는 사실이나 자료가 다른 문제로 만들어.
   state가 weak이면 reasons와 repeat_wrong을 보고, 자주 헷갈리는 내용을 오답 선택지에 넣어 줘. question_key 끝 글자는 기존 다음 글자(c, d, e…)로.

4) 모의고사: mock.unfinished_rounds에 빠진 번호(missing)가 있으면 그것부터 채워. ready_untaken이 0이고 exam.d_day가 35 이하면 새 회차 1개를 만들어. mock.weak_areas의 시대·단원은 새 회차에서 1~2문항 더 넣어 줘.

5) 확인: select unit_key, title, state, concepts, level1, level2, level3, level4 from public.kh_unit_status where unit_key in (오늘 넣은 단원); 과 select round_key, questions, points, ready, missing_numbers from public.kh_mock_round_status;

6) 결과는 '새 단원 / 변형 문제 수 / 모의고사 상태 / 넣지 못한 것과 이유'만 짧게 알려 줘. 확인하지 못한 사실은 넣지 말고 빼 줘.

${UNIT_RULES}

${MOCK_RULES}`
}

export function buildMockPrompt(cat: Catalog, model: HistoryModel, nth: number): string {
  const learned = model.units.filter((u) => u.learned).length
  const no = String(Math.max(1, nth)).padStart(2, '0')
  return `한국사능력검정시험 심화 실전 모의고사 1회분(50문항, 80분, 100점)을 만들어서 ${PROJECT}에 등록해 줘.

[회차] round_key는 'gpt-${no}' (이미 있으면 다음 번호), title은 '실전 모의고사 ${Math.max(1, nth)}회'
[참고] 지금 ${model.units.length}단원 중 ${learned}단원을 배웠고 등록된 개념은 ${cat.concepts.length}개야. 배우지 않은 시대도 실제 시험처럼 빠짐없이 넣어 줘.
[먼저 확인] select unit_key, step, title from kh_curriculum; 과 select concept_key, unit_key, title from kh_concepts;

${MOCK_RULES}

[품질] 교과서와 국사편찬위원회 자료로 확인한 사실만. 정답이 하나뿐인지 50문항을 다시 풀어 확인. 실제 기출의 문장과 선택지를 그대로 옮기지 말 것. 이미지는 퍼블릭 도메인·CC·공공누리 제1유형만, 아니면 글 자료로.
${DO_NOT}
끝나면 회차 이름, 문항 수, 배점 합계, ready 값만 알려 줘.`
}
