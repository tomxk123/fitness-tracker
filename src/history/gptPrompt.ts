// ChatGPT에 보낼 한국사 자료 등록 요청문 (= 데이터 추가 규칙)
import { KH_STEPS, STEP_MAP } from './curriculum'
import type { Catalog } from './engine'

/** 다음에 만들 단원: 자료가 예상보다 적은 가장 앞 단계 */
export function nextTarget(cat: Catalog): { step: number; seq: number } {
  for (const s of KH_STEPS) {
    const n = cat.units.filter((u) => u.step === s.step).length
    if (n < s.units) return { step: s.step, seq: n + 1 }
  }
  const last = KH_STEPS[KH_STEPS.length - 1]
  return { step: last.step, seq: cat.units.filter((u) => u.step === last.step).length + 1 }
}

/** 변형 문제가 부족한 개념 (레벨마다 2문제 이상 필요) */
export function thinConcepts(cat: Catalog): { concept: string; title: string; need: string }[] {
  const out: { concept: string; title: string; need: string }[] = []
  for (const c of cat.concepts) {
    const qs = cat.byConcept.get(c.concept_key) ?? []
    const lack = [1, 2, 3, 4].filter((lv) => qs.filter((q) => q.level === lv).length < 2)
    if (lack.length) out.push({ concept: c.concept_key, title: c.title, need: lack.map((l) => `L${l}`).join('·') })
  }
  return out
}

export function buildUnitPrompt(cat: Catalog, today: string, units = 1): string {
  const t = nextTarget(cat)
  const step = STEP_MAP.get(t.step)!
  const have = cat.units.filter((u) => u.step === t.step).map((u) => `${u.unit_key} ${u.title}`)
  const concepts = cat.concepts.map((c) => c.concept_key)
  return `한국사능력검정시험(심화) 학습 사이트에 들어갈 단원 ${units}개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에 직접 INSERT 해 줘.

[이번 단계] STEP ${step.step}. ${step.title} (${step.years})
[이 단계에 이미 있는 단원] ${have.length ? have.join(' / ') : '없음'}
[새 단원 키] s${t.step}_u${t.seq}${units > 1 ? ` 부터 순서대로` : ''} — 이 단계에서 아직 다루지 않은 다음 주제로, 시험 빈출 순서대로
[이미 있는 개념 키 — 겹치지 말고, 관련 있으면 related에 연결] ${concepts.join(', ') || '없음'}

[저장 순서] kh_units → kh_concepts → kh_questions. user_id는 넣지 마 (자동으로 내 계정). source 'chatgpt', batch '${today}'.

1) kh_units (단원 1행)
- unit_key 's{단계}_u{순서}', step, seq, title, era(시대), period(시기 표기), goal(이 단원을 마치면 할 수 있는 것), est_minutes 10~14
- story: 한국사 지식이 거의 없는 초보자용 '이야기식' 설명. 원인 → 사건 → 결과 흐름으로, 문단은 빈 줄로 구분, 핵심어는 **굵게**, 끝에 '- 시험 공식: …' 목록 2~3줄. 불필요한 세부보다 한능검 심화 합격에 필요한 핵심 위주, 정치사·경제사·사회사·문화사·주요 유물/유적을 시험 중요도에 맞게 포함
- keywords: [{"term","desc","importance":1~3,"concept_key"}] 6~12개 (3 = 매 시험 빈출)
- relations: [{"from","to","relation","desc"}] 인물·사건·제도의 관계 3~6개 (원인 → 결과, 대립, 계승 등)
- timeline: [{"year": 정수(기원전은 음수), "when": "기원전 108년", "label", "desc", "concept_key"}] 3~8개
- images: [{"url","alt","caption","credit","license","source_url","concept_key"}] — 아래 [이미지 규칙]을 지킬 수 있을 때만, 아니면 []
- summary: ["핵심 1", …] 4~6개

2) kh_concepts (단원당 3~6개 — 숙달도·복습의 단위)
- concept_key 영문 소문자_밑줄(예: goryeo_byeollyeo), unit_key, step, era, topic(세부 주제), category: 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나
- title, summary(1~3문장), keywords(문자열 배열), importance 1~3(시험 중요도), related(관련 개념 키 배열), image(선택, 이미지 규칙 동일)

3) kh_questions (개념마다 Level 1 ×2, Level 2 ×2, Level 3 ×2, Level 4 ×2 — 같은 레벨에 서로 다른 '변형' 문제가 있어야 외운 게 아닌 숙달을 검증할 수 있음)
- question_key '{unit_key}_{concept_key}_l{레벨}{a|b}' (영문 소문자·숫자·밑줄), concept_key(주 개념), related_concepts(섞인 개념), unit_key, step, era, topic
- level: 1 핵심 개념 확인(선택지 2개) · 2 핵심 키워드 구별(3개) · 3 인물·사건·시대 비교(5개) · 4 실제 한능검 심화 수준의 사료·유물·사건 순서 기반(5개)
- importance 1~3, qtype: concept · keyword · compare · source(사료) · artifact(유물·유적) · order(사건 순서) · mixed(여러 개념 통합)
- stem(문제 본문), source_text(사료·자료 — Level 4는 반드시, qtype source는 필수), choices(JSON 배열, 레벨별 개수 정확히, 서로 다르게, 번호 기호 없이)
- answer: choices 중 하나와 글자까지 똑같이
- hint: 정답을 바로 말하지 않는 한 문장
- explanation: 왜 정답인지 + 핵심 정리 1~2문장
- choice_notes: choices와 같은 순서·같은 개수로 각 선택지 해설 (정답은 왜 맞는지, 오답은 어느 시대·나라·인물의 내용인지)
- source_ref: 출처 — 사료면 '「고려사」 식화지 (번역·재구성)'처럼 원전과 '재구성' 여부, 직접 만든 문제면 '자체 제작', 기출 형식을 본떴으면 '한능검 기출 유형 변형' (기출 문장을 그대로 옮기지 말 것)
- 이미지 문제면 image_url · image_alt · image_credit · image_license · image_source_url 모두

[이미지 규칙] 위키미디어 공용(commons.wikimedia.org)의 퍼블릭 도메인·CC 라이선스 사진 또는 공공누리 제1유형 사진만. url은 https로 시작하는 실제 이미지 파일 주소(upload.wikimedia.org 등), source_url은 파일 설명 페이지, credit은 저작자, license는 라이선스 이름. 사람 얼굴 사진은 쓰지 말 것. 확인할 수 없으면 이미지를 넣지 말고 사료·설명으로 대체.

[품질] 사실은 교과서·국사편찬위원회 자료로 확인한 것만, 정답이 하나뿐인지 검토, Level 4는 실제 한능검 심화 난이도(사료로 나라·시대를 추론 → 그 시기의 다른 사실을 묻는 2단계 사고)로.

[검증] 다 넣은 뒤 select * from kh_content_status where step = ${t.step}; 와 select * from kh_concept_coverage where unit_key like 's${t.step}_%'; 를 실행해서 레벨마다 2문제 이상인지 확인하고, 부족하면 채워 줘.
넣은 뒤 단원 제목, 개념 수, 레벨별 문제 수만 알려 줘.`
}

export function buildMorePrompt(cat: Catalog, today: string): string {
  const thin = thinConcepts(cat).slice(0, 12)
  if (!thin.length) return ''
  return `한국사능력검정시험 학습 사이트의 kh_questions 테이블에 변형 문제를 추가해 줘 (Supabase 프로젝트 fitness-tracker, user_id는 비워 두기, source 'chatgpt', batch '${today}').

[문제가 부족한 개념 — 레벨마다 2문제 이상이 되도록]
${thin.map((t) => `- ${t.concept} (${t.title}): ${t.need} 부족`).join('\n')}

먼저 select concept_key, unit_key, step, era, topic from kh_concepts where concept_key in (${thin.map((t) => `'${t.concept}'`).join(', ')}); 와 기존 문제(question_key, level, stem)를 조회해서 겹치지 않는 새 변형으로 만들어 줘.
형식은 기존 문제와 같아: question_key는 기존과 겹치지 않게 '{unit_key}_{concept_key}_l{레벨}{c|d…}', level별 선택지 수(1→2, 2→3, 3→5, 4→5), answer는 선택지와 글자까지 같게, hint, explanation, choice_notes(선택지와 같은 순서·개수), source_ref, Level 4는 source_text(사료) 필수.
넣은 뒤 select * from kh_concept_coverage where concept_key in (…); 로 확인하고 개념별 레벨 문제 수만 알려 줘.`
}
