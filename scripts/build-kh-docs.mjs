// ChatGPT 연동 문서 만들기: docs/korean-history-chatgpt.md · docs/korean-history-daily-prompt.txt
//   node scripts/build-kh-docs.mjs      ← 요청문(gptPrompt.ts)이나 단원 목록을 고치면 다시 실행
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const load = (p) => vite.ssrLoadModule(p)
const { UNIT_DEFS, KH_STEPS } = await load('/src/history/curriculum.ts')
const { QUESTION_RULES, buildDailyPrompt, buildNeedPrompt, buildMockPrompt } = await load('/src/history/gptPrompt.ts')
const { SITE_STOCK } = await load('/src/history/content/stock.ts')
const { LESSONS } = await load('/src/history/content/lessons.ts')
const { BUILTIN } = await load('/src/history/content/builtin.ts')
const { indexLessons, makeGen } = await load('/src/history/gen.ts')
const { buildCatalog } = await load('/src/history/engine.ts')
const { buildHistoryModel } = await load('/src/history/model.ts')

// 요청문 예시용: 앞 4단원을 마치고 몇 문제를 틀린 상태 (사이트의 복사 버튼은 실제 상태로 만들어 줌)
const ix = indexLessons(LESSONS)
const cat = buildCatalog(BUILTIN, { units: [], concepts: [], questions: [] }, [], { ix, gen: makeGen(ix) })
const done = ['s1_u1', 's1_u2', 's1_u3', 's1_u4']
const attempts = BUILTIN.questions.filter((q) => q.level === 1).map((q, i) => ({ id: String(i), question_key: q.question_key, concept_key: q.concept_key, level: 1, correct: ![5, 11, 24].includes(i), used_hint: false, chosen: q.answer, mode: 'check', session_id: null, time_ms: 5000, study_date: '2026-12-27', answered_at: `2026-12-27T10:${String(i).padStart(2, '0')}:00Z`, confidence: 'sure' }))
const model = buildHistoryModel({ cat, attempts, mocks: [], progress: new Map(), unitProg: new Map(done.map((k) => [k, { unit_key: k, stage: 4, started_at: null, completed_at: null }])), sessions: [], today: '2026-12-28' })

const star = (n) => '★'.repeat(n)
const units = KH_STEPS.map((s) => `| **STEP ${s.step}** | **${s.title}** (${s.years}) | |\n` + UNIT_DEFS.filter((u) => u.step === s.step).map((u) => `| \`${u.unit_key}\` | ${u.title}: ${u.scope} | ${star(u.weight)} |`).join('\n')).join('\n')
const fence = (s) => '```text\n' + s.trim() + '\n```'
const num = (n) => n.toLocaleString('ko-KR')
const site = Object.values(SITE_STOCK).reduce((a, n) => a.map((x, i) => x + n[i]), [0, 0, 0, 0])
const nC = LESSONS.length
const REG = 15 * 4 * 2 // 지금 등록된 문제: 1단계 개념 15개 × 난이도 4 × 2문제
const l4 = 15 * 2
const need4 = nC * 4 - l4
const DAYS = 35 // 12월 28일 ~ 1월 31일 (시험 13일 전)

const md = `# 한국사 심화 학습 — ChatGPT 연동 안내

이 문서 하나만 ChatGPT에 첨부하면 돼요. 유료 AI API는 쓰지 않아요.

- Supabase 프로젝트: fitness-tracker (\`toseliqoagxelfdbveoy\`)
- 시험: 2027년 2월 13일 토요일 제82회 심화. 합격선 60점, 목표 80점

| 누가 | 맡는 일 |
|---|---|
| **사이트** | 51단원 개념 ${nC}개의 쉬운 이야기 설명, 1~3단계 변형 문제와 4단계 일부(모두 ${num(site.reduce((a, b) => a + b, 0))}개를 규칙으로 만듦), 무엇을 언제 풀지 정하기 |
| **ChatGPT** | 규칙으로 만들 수 없는 문제: 사료·유물·사건 순서를 보고 추론하는 4단계 문제, 약한 개념의 새 문제, 실전 모의고사 |
| **Supabase** | 모든 문제와 학습 기록 저장 |

## 1. 처음 한 번: DB 추가 작업

\`supabase/16_kh_beginner.sql\`을 한 번 실행해요. 앞서 실행한 \`15_kh_upgrade.sql\`이 필요해요. **기존 표, 문제, 풀이 기록은 지우거나 바꾸지 않아요.** 여러 번 실행해도 결과가 같아요.

| 추가하거나 고치는 것 | 필요한 이유 |
|---|---|
| \`kh_site_stock\` 표 (추가) | 사이트가 만드는 변형 문제의 개수만 적어요. 이 문제들은 브라우저에서 만들어져 DB에 없기 때문에, 개수를 적어 두지 않으면 ChatGPT가 이미 있는 문제를 또 만들게 돼요 |
| \`kh_concept_status\` 뷰 (고침) | 목표 보유량을 1단계 8, 2단계 8, 3단계 5, 4단계 4로 바꾸고 모자란 수를 계산 |
| \`kh_question_needs\` 뷰 (고침) | 약한 개념 → 배운 개념 → 곧 배울 단원 순서로 먼저 채울 문제를 정함 |
| \`kh_unit_status\` 뷰 (고침) | 사이트 자료가 있는 단원을 '자료 준비 중'으로 세지 않음 |
| \`kh_chatgpt_todo()\` 함수 (고침) | 남은 날짜로 오늘 만들 문제 수(\`daily_quota\`)를 계산 |

실행을 부탁할 때 보낼 말:

${fence(`첨부한 16_kh_beginner.sql을 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)에서 그대로 실행해 줘.
기존 표와 기록은 지우거나 바꾸지 말고, 파일 내용만 실행해.
끝나면 아래 두 가지를 실행해서 결과를 알려 줘.
1) select count(*) from kh_site_stock;            → 사이트를 열기 전에는 0이어도 정상
2) select public.kh_chatgpt_todo() -> 'daily_quota';`)}

**순서:** ① SQL 실행 → ② 사이트의 공부 탭을 한 번 열기 (51단원의 개념 목록과 문제 개수가 자동으로 올라가요) → ③ 매일 요청문 바꾸기. SQL을 실행하기 전에도 학습은 정상으로 돼요.

## 2. 조회하는 법

매일은 이것 하나면 충분해요.

\`\`\`sql
select public.kh_chatgpt_todo();
\`\`\`

| 알고 싶은 것 | 조회 |
|---|---|
| 새로 만들 문제 (급한 순서) | \`select concept_key, title, level, need, have, site, why, priority from kh_question_needs;\` |
| 개념별 숙달도와 취약점 | \`select title, state, level, mastery, accuracy, first_seen, first_solid, reasons from kh_concept_status order by mastery;\` |
| 등록된 문제 수와 사이트가 만드는 문제 수 | \`select title, level1, level2, level3, level4, site1, site2, site3, site4 from kh_concept_status;\` |
| 단원별 진도와 상태 | \`select unit_key, title, state, concepts, studied, weak, need_questions from kh_unit_status;\` |
| 반복 오답과 복습 예정일 | \`select title, repeat_wrong, open_wrong, next_review_on from kh_concept_status where repeat_wrong > 0 or due_now;\` |
| 모의고사 취약 영역 | \`select * from kh_mock_weak_areas;\` 틀린 문항은 \`kh_mock_wrong_items\` |
| 모의고사 등록 상태 | \`select * from kh_mock_round_status;\` (빠진 번호, 배점 합계, 응시 여부) |

\`state\`의 뜻: \`new\` 안 배움, \`learning\` 익히는 중, \`weak\` 약함, \`site_high\` 숙달, \`confirmed\` 모의고사에서도 확인됨.

### 풀이 기록(\`kh_attempts\`) 읽는 법

| 열 | 뜻 |
|---|---|
| \`correct\`, \`confidence\` | \`sure\` 확실해요, \`unsure\` 헷갈려요, \`guess\` 찍었어요. 힌트 없이 확신하고 맞힌 답만 실력으로 셈 |
| \`chosen\`이 비어 있음 | 답을 고르지 못하고 정답을 본 문제. \`error_cause\`가 \`time\`이면 시간 초과, \`concept\`이면 '모르겠어요'를 누른 것 |
| \`time_limit_ms\` | 자동 암기 모드에서 준 생각할 시간. 비어 있으면 시간 제한 없이 푼 문제 |

## 3. 매일 자동 문제 보충 요청문

ChatGPT 예약 작업(매일 오전 8시)의 글을 이것으로 바꿔 주세요. \`docs/korean-history-daily-prompt.txt\`와 같고, 사이트의 **공부 화면 > 더 보기 > 매일 자동으로 문제 채우기**를 눌러도 복사돼요.

${fence(buildDailyPrompt())}

## 4. 하루에 몇 문제가 필요할까

목표는 개념마다 25문제(1단계 8, 2단계 8, 3단계 5, 4단계 4)예요.

| | 계산 | 결과 |
|---|---|---|
| 전체 목표 | 개념 ${nC}개 × 25문제 | ${num(nC * 25)}문제 |
| 하루 20문제로 모두 채우면 | (${num(nC * 25)} − 이미 있는 ${REG}) ÷ 20 | 약 ${Math.ceil((nC * 25 - REG) / 20)}일. 시험까지 47일이라 불가능 |
| 사이트가 만드는 문제 | 1단계 ${num(site[0])} + 2단계 ${num(site[1])} + 3단계 ${num(site[2])} + 4단계 ${num(site[3])} | ${num(site.reduce((a, b) => a + b, 0))}문제. 모든 개념이 8·8·5를 채움 |
| ChatGPT가 맡을 문제 | 사료·유물 4단계 ${nC} × 4 − 이미 있는 ${l4} | ${num(need4)}문제 + 약한 개념 보충 |
| 20문제로는 | 1월 31일까지 ${DAYS}일 × 0.8(예약이 빠지는 날) × 20 | ${num(DAYS * 0.8 * 20)}문제. ${num(need4)}문제에 모자람 |
| 필요한 속도 | ${num(need4)} ÷ (${DAYS}일 × 0.8) | **하루 약 ${Math.ceil(need4 / (DAYS * 0.8))}문제** |

그래서 고정된 20문제 대신 \`daily_quota\`가 남은 문제와 남은 날로 매일 계산해요. 하루 20~40문제 사이이고, 모의고사를 만드는 날은 10문제로 줄여요. 며칠 빠지면 다음 날부터 자동으로 조금씩 늘어나요.

## 5. 지금 약한 개념부터 만들 때

사이트의 **공부 화면 > 더 보기 > 지금 약한 개념 문제 20개 만들기**를 누르면 지금 상태에 맞는 요청문이 복사돼요. 아래는 4단원까지 마쳤을 때의 예시예요.

${fence(buildNeedPrompt(model, '2026-12-28', (c) => c.source !== 'site'))}

## 6. 실전 모의고사를 만들 때

매일 요청문이 시험 30일 전부터 안 푼 회차가 2회분 있도록 알아서 만들어요. 따로 더 만들고 싶으면 사이트의 **모의고사 화면 > 새 모의고사 만들기 요청문 복사**를 쓰세요.

${fence(buildMockPrompt(cat, model, 1))}

### 공식 기출 시험지로 본 회차의 시대 분류 넣기 (선택)

사이트의 모의고사 화면에서 기출 회차 번호를 넣으면, 시험지를 보며 답만 고르고 공식 정답표로 채점할 수 있어요. 문제 글은 저장하지 않아요. 아래처럼 문항별 시대를 넣어 주면 시대별 분석도 열려요.

${fence(`한국사능력검정시험 제○회 심화 시험지를 첨부했어. 50문항의 시대와 분야를 분류해서 아래 형식으로 넣어 줘.
step은 1~10(kh_eras 참고), category는 정치 · 경제 · 사회 · 문화 · 유물·유적 · 인물 · 대외 관계 중 하나, unit_key는 kh_curriculum에서 가장 가까운 단원.
정답, 배점, 문제 글은 바꾸거나 저장하지 마.

update kh_mock_questions q set step = v.step, category = v.category, unit_key = v.unit_key
from (values (1, 1, '유물·유적', 's1_u1'), (2, 2, '정치', 's2_u1') /* … 50번까지 */) v(no, step, category, unit_key)
where q.round_key = 'past-○' and q.question_no = v.no;`)}

## 7. 문제 등록 규칙

${QUESTION_RULES.replace('[문제 등록 규칙]\n', '').replace(/^(\d\)) (.+)$/gm, '\n**$1 $2**\n').replace(/^\[품질\]/m, '\n**품질:**').replace(/^\[이미지 규칙\]/m, '\n**이미지:**').trim()}

### 중복 방지

- \`question_key\`가 같거나, 지문 + 자료 + 정답이 같으면(띄어쓰기와 문장 부호는 무시) 저장되지 않아요. 그래서 늘 \`insert … on conflict do nothing\`으로 넣어요.
- 모의고사 문항이 학습용 문제나 다른 회차 문항과 같으면 "몇 번 문제가 무엇과 같다"는 오류가 나요. 그 문항만 새로 만들어 다시 넣으면 돼요.
- 문장만 바꾼 문제는 DB가 잡아내지 못해요. **묻는 사실이나 자료를 바꿔야** 새 문제예요.

### DB가 저장을 거부하는 경우

선택지 개수가 단계와 다름, 정답이 선택지에 없음, 선택지가 서로 같음, 선택지 해설 개수가 다름, 사료 문제(\`source\`)에 자료가 없음, 유물 문제(\`artifact\`)에 자료와 이미지가 모두 없음, 출처가 비어 있음, 없는 단원이나 개념을 가리킴, 키 형식이 다름, 이미지에 저작자·라이선스·출처 주소가 없음, https가 아닌 이미지.

### 건드리지 말아야 할 것

\`kh_attempts\`, \`kh_progress\`, \`kh_unit_progress\`, \`kh_sessions\`, \`kh_settings\`, \`kh_mock_attempts\`, \`kh_site_stock\`, \`study_*\`, 운동·러닝·식단·AI 표는 **읽기만** 해요. 문제를 고칠 때는 지우지 말고 \`active = false\`로 숨기고 새 문제를 넣어요.

## 8. 51개 단원 기준표

같은 내용을 \`select * from kh_curriculum;\`으로도 볼 수 있어요. 별은 사이트가 정한 중요도이고, 실제 출제 횟수를 센 값은 아니에요.

| 단원 | 내용 | 중요도 |
|---|---|---|
${units}

## 9. 사이트가 하는 일 (참고)

- **새 개념 하나를 배우는 순서**: 쉬운 이야기(왜 → 무슨 일 → 그래서) → 가린 말 떠올리기 → 바로 쉬운 문제 4~7개 → 몇 개 배운 뒤 섞어서 다시 → 학습 끝에 암기카드.
- **단계 올리기**: 서로 다른 최근 5문제 중 힌트 없이 확신하고 맞힌 문제가 4개 이상이면 다음 단계. 찍어서 맞힌 문제는 0, 헷갈려서 맞힌 문제는 절반(최대 1개분), 힌트를 쓰거나 전에 본 문제는 제외. 연속으로 두 번 틀리면 쉬운 설명과 아래 단계 문제로 내려가요.
- **외운 개념**: 2단계를 통과하고, 배운 날이 아닌 날에도 확신하고 맞힌 개념만 세요.
- **복습 간격**: 배운 날 → 1일 → 3일 → 7일 → 14일 → 30일. 확신하고 맞히면 늘고, 틀리거나 찍으면 내일 다시. 복습에는 시간 상한이 있어서 새 진도가 멈추지 않아요.
- **시험까지의 계획**: 1월 24일까지 전 범위 1회독, 2월 5일까지 기출과 시대별 혼합, 2월 12일까지 실전 모의고사와 약점. 남은 개념을 남은 날로 매일 다시 나눠요.
- **실전 예상 점수**: 50문항 시험을 2회 이상 처음 풀었을 때만 평균을 보여 줘요. 기초 문제 정답률로 점수를 만들지 않아요.
`
writeFileSync(join(root, 'docs/korean-history-chatgpt.md'), md)
writeFileSync(join(root, 'docs/korean-history-daily-prompt.txt'), buildDailyPrompt() + '\n')
console.log(`문서 ${num(md.length)}자, 매일 요청문 ${num(buildDailyPrompt().length)}자`)
await vite.close()
