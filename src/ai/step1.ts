// STEP 1 기본 콘텐츠 (Supabase ai_lessons / ai_questions 에도 같은 내용으로 등록됨 — scripts/gen-ai-seed.ts)
// 모든 예제 출력과 실습 테스트는 scripts/verify-ai-content.py 로 실제 Python에서 검증합니다.
import type { AiLesson, AiQuestion, Level, QKind, QPurpose } from './types'

type L = Omit<AiLesson, 'source' | 'ref_docs' | 'step'> & { ref_docs?: AiLesson['ref_docs'] }
type Q = {
  key: string
  level: Level
  kind: QKind
  purpose: QPurpose
  prompt: string
  code?: string
  choices?: string[]
  answer: string
  accept?: string[]
  tests?: string
  starter?: string
  hint?: string
  explanation: string
}

const lessons: L[] = []
const questions: AiQuestion[] = []

function lesson(l: L, qs: Q[]) {
  lessons.push(l)
  for (const q of qs) {
    questions.push({
      question_key: `${l.lesson_key}_${q.key}`,
      lesson_key: l.lesson_key,
      concept_key: l.concept_key,
      step: 1,
      level: q.level,
      kind: q.kind,
      purpose: q.purpose,
      prompt: q.prompt,
      code: q.code ?? null,
      choices: q.choices ?? null,
      answer: q.answer,
      accept: q.accept ?? [],
      tests: q.tests ?? null,
      starter: q.starter ?? null,
      hint: q.hint ?? null,
      explanation: q.explanation,
      source: 'builtin',
    })
  }
}

// ───────────────────────── 1. 변수와 자료형 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l1',
    seq: 1,
    title: '변수와 자료형',
    goal: 'AI 설정값(모델 이름, 길이 제한, temperature 등)을 변수에 담고 f-string으로 출력할 수 있다',
    concept_key: 'py_vars',
    est_minutes: 12,
    explanation: `변수는 값에 이름표를 붙여 두는 것이에요. \`name = "선일"\`이라고 쓰면 "선일"이라는 값에 name이라는 이름을 붙인 거예요. 여기서 등호(=)는 '같다'가 아니라 '오른쪽 값을 왼쪽 이름에 넣는다'는 뜻이에요.

값에는 종류가 있고, 이걸 자료형이라고 불러요.
- 문자열(str): 따옴표로 감싼 글자 — \`"안녕"\`
- 정수(int): 소수점 없는 숫자 — \`300\`
- 실수(float): 소수점 있는 숫자 — \`0.7\`
- 불리언(bool): 참/거짓 — \`True\`, \`False\`

AI 앱을 만들 때는 모델 이름(문자열), 최대 출력 길이(정수), 답의 다양성을 조절하는 temperature(실수), 스트리밍 여부(불리언)처럼 설정값을 변수에 담아 쓰는 일이 아주 많아요.

\`type(값)\`을 쓰면 자료형을 확인할 수 있어요. 그리고 문자열 앞에 f를 붙인 f-string을 쓰면 \`f"{변수}"\`처럼 문자열 안에 변수 값을 끼워 넣을 수 있어요.

## 왜 필요할까?
같은 값을 여러 곳에서 쓸 때 매번 값을 다시 적으면, 바꿀 때 전부 찾아 고쳐야 해요. 변수에 한 번 넣어 두면 한 곳만 바꾸면 돼요.

## 언제 쓸까?
- AI 모델 이름, 최대 길이 같은 설정값을 정할 때
- 사용자가 입력한 질문을 잠깐 보관할 때
- 계산 결과(토큰 수, 비용)를 저장해 두었다가 보여 줄 때

## 실제 개발에서는
AI 앱 코드 맨 위에는 보통 \`MODEL = "..."\`, \`MAX_TOKENS = 500\`처럼 설정값 변수가 모여 있어요. 모델을 바꾸고 싶으면 이 한 줄만 고치면 돼요. Claude Code 같은 코딩 에이전트에게 "모델 이름을 바꿔 줘"라고 시켜도 에이전트가 이 변수를 찾아서 고쳐요. 그래서 변수를 읽을 줄 알면 에이전트가 고친 내용을 검토할 수 있어요.

## 흐름
값 만들기 → 변수에 넣기(=) → 이름으로 꺼내 쓰기 → 필요하면 새 값 넣기(재할당)

## 용어 풀이
- **변수**: 값에 붙인 이름표 (서랍에 붙인 이름표)
- **자료형**: 값의 종류 — 글자인지, 숫자인지, 참/거짓인지 (상자의 모양)
- **문자열(str)**: 따옴표로 감싼 글자 (말풍선)
- **불리언(bool)**: 참(True)·거짓(False) 둘 중 하나 (전등 스위치 켜짐/꺼짐)
- **재할당**: 같은 변수에 새 값을 넣는 것 (서랍 속 카드 바꾸기)
- **f-string**: 문자열 앞에 f를 붙여 {변수} 자리에 값을 끼워 넣는 방법 (빈칸 채우기 양식)

## 실습 체크리스트
- [ ] '예제 보기'에서 직접 실행해 보고 결과가 예시와 같은지 확인
- [ ] max_tokens를 1000으로 바꾸면 마지막 줄이 어떻게 바뀔지 먼저 예측해 보기
- [ ] '예제 고쳐서 실행해 보기'에서 model 값을 바꿔 실행해 보기
- [ ] "3" + "4"와 3 + 4의 결과가 왜 다른지 한 문장으로 적어 보기`,
    analogy: `변수는 이름표가 붙은 서랍이에요. '모델' 서랍에는 글자 카드를, '최대 길이' 서랍에는 숫자 카드를 넣어 두고, 필요할 때 서랍 이름만 부르면 안의 카드를 꺼낼 수 있어요. 같은 서랍에 새 카드를 넣으면 예전 카드는 빠지고 새 카드로 바뀌어요. 이걸 '재할당'이라고 해요.`,
    example_code: `model = "my-model"
max_tokens = 300
temperature = 0.7
stream = False

print(type(model))
print(type(temperature))

max_tokens = max_tokens + 200
print(f"{model} 모델, 최대 {max_tokens} 토큰")`,
    example_output: `<class 'str'>
<class 'float'>
my-model 모델, 최대 500 토큰`,
    line_notes: [
      { code: 'model = "my-model"', note: '모델 이름(문자열)을 model 변수에 넣어요. 따옴표가 있으면 문자열이에요.' },
      { code: 'max_tokens = 300', note: '최대 출력 길이(정수)를 넣어요.' },
      { code: 'temperature = 0.7', note: '소수점이 있으니 실수(float)예요.' },
      { code: 'stream = False', note: '참/거짓을 나타내는 불리언이에요. 첫 글자는 대문자 F예요.' },
      { code: 'print(type(model))', note: "model의 자료형을 출력해요 → <class 'str'>" },
      { code: 'print(type(temperature))', note: "temperature의 자료형 → <class 'float'>" },
      { code: 'max_tokens = max_tokens + 200', note: '오른쪽을 먼저 계산(300 + 200)한 뒤 결과 500을 다시 max_tokens에 넣어요(재할당).' },
      { code: 'print(f"{model} 모델, 최대 {max_tokens} 토큰")', note: 'f-string: 중괄호 자리에 변수 값이 들어가 "my-model 모델, 최대 500 토큰"이 돼요.' },
    ],
    summary: [
      '변수 = 값에 붙인 이름표. = 는 "오른쪽 값을 왼쪽에 넣기"',
      '자료형: 문자열 str, 정수 int, 실수 float, 불리언 bool',
      'type(값)으로 자료형 확인',
      'f"...{변수}..." 로 문자열 안에 값 넣기',
      '문자열 "3"과 숫자 3은 다르다 → int("3")으로 변환',
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: '다음 중 실수(float) 값은 무엇일까요?', choices: ['0.7', '"0.7"', '7', 'True'], answer: '0.7', explanation: '소수점이 있는 숫자가 실수예요. "0.7"은 따옴표가 있어서 문자열이에요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '이 코드의 출력 결과는?', code: `x = 10
x = x + 5
print(x)`, choices: ['15', '10', 'x + 5', '오류'], answer: '15', explanation: 'x + 5를 먼저 계산(15)한 뒤 x에 다시 넣으므로 15가 출력돼요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '"안녕하세요, 선일님"을 출력하려고 해요. 빈칸(___)에 들어갈 한 글자는?', code: `name = "선일"
print(___"안녕하세요, {name}님")`, answer: 'f', accept: ['F'], hint: '문자열 안에 {변수}를 넣으려면 따옴표 앞에 무엇을 붙였죠?', explanation: '따옴표 앞에 f를 붙인 f-string이어야 {name} 자리에 값이 들어가요.' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: '이 코드는 TypeError가 나요. 5가 출력되도록 올바르게 고친 줄은?', code: `count = "3"
print(count + 2)`, choices: ['print(int(count) + 2)', 'print(count + "2")', 'print(str(count) + 2)', 'print(count + 2.0)'], answer: 'print(int(count) + 2)', hint: '"3"은 글자예요. 숫자로 바꾸는 함수가 필요해요.', explanation: '문자열과 숫자는 더할 수 없어요. int(count)로 숫자 3으로 바꾼 뒤 더해야 5가 나와요. count + "2"는 "32"가 돼요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: '변수 3개와 문장 1개를 만들어 보세요.\n- model 에 문자열 "my-model"\n- max_tokens 에 정수 256\n- temperature 에 실수 0.2\n- message 에 f-string으로 "my-model / 256 / 0.2" 를 만들기 (변수를 사용해서)',
      starter: `# 아래에 변수를 만들어 보세요
model =
`,
      answer: `model = "my-model"
max_tokens = 256
temperature = 0.2
message = f"{model} / {max_tokens} / {temperature}"
print(message)`,
      tests: `assert model == "my-model", "model 값이 \\"my-model\\"이어야 해요"
assert max_tokens == 256 and type(max_tokens) is int, "max_tokens는 정수 256이어야 해요"
assert temperature == 0.2 and type(temperature) is float, "temperature는 실수 0.2여야 해요"
assert message == "my-model / 256 / 0.2", "message가 \\"my-model / 256 / 0.2\\"와 같아야 해요"`,
      hint: 'f"{model} / {max_tokens} / {temperature}"',
      explanation: '변수에 값을 넣고 f-string의 중괄호 안에 변수 이름을 쓰면 값이 들어가요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "AI 챗봇 코드 곳곳에 모델 이름 \"model-a\"가 10번 적혀 있어요. 앞으로 모델을 자주 바꿀 것 같아요. 가장 좋은 방법은?", choices: ["바꿀 때마다 10곳을 하나씩 찾아서 고친다", "모델 이름을 숫자로 바꿔 적는다", "맨 위에 MODEL = \"model-a\" 변수를 만들고 10곳 모두 MODEL을 쓰게 고친다", "새 모델 이름을 주석으로 적어 둔다"], answer: "맨 위에 MODEL = \"model-a\" 변수를 만들고 10곳 모두 MODEL을 쓰게 고친다", hint: "한 곳만 바꾸면 모든 곳이 바뀌게 하려면?", explanation: "값을 변수 하나에 모아 두면 그 한 줄만 고치면 돼요. 10곳을 일일이 고치면 하나를 빠뜨리기 쉬워요. 에이전트에게도 \"모델 이름을 변수 하나로 모아 줘\"라고 요청할 수 있어요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: 'is_ready = True 에서 is_ready의 자료형은?', choices: ['bool', 'str', 'int', 'float'], answer: 'bool', explanation: 'True/False는 불리언(bool)이에요. 따옴표가 없다는 점을 확인하세요.' },
    { key: 'r2', level: 2, kind: 'choice', purpose: 'review', prompt: '출력 결과는?', code: `price = 1200
count = 3
print(f"합계: {price * count}원")`, choices: ['합계: 3600원', '합계: {price * count}원', '합계: 1200 * 3원', '오류'], answer: '합계: 3600원', explanation: 'f-string의 중괄호 안은 계산까지 해서 값이 들어가요. 1200 × 3 = 3600.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: '"100" (따옴표 포함)의 자료형은?', choices: ['str', 'int', 'float', 'bool'], answer: 'str', explanation: '숫자처럼 보여도 따옴표로 감싸면 문자열이에요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는?', code: `a = "AI"
b = "개발"
print(a + " " + b)`, choices: ['AI 개발', 'AI개발', 'a b', '오류'], answer: 'AI 개발', explanation: '문자열끼리 +로 이어 붙일 수 있어요. 가운데 " "(공백)도 함께 붙어요.' },
  ],
)

// ───────────────────────── 2. 리스트와 딕셔너리 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l2',
    seq: 2,
    title: '리스트와 딕셔너리 — AI 대화 메시지 다루기',
    goal: '대화 기록을 "딕셔너리들의 리스트"로 만들고 원하는 값을 꺼낼 수 있다',
    concept_key: 'py_collections',
    est_minutes: 15,
    explanation: `리스트는 값 여러 개를 순서대로 담는 상자예요. 대괄호로 만들고 \`[10, 20, 30]\`, 번호(인덱스)로 꺼내요. 번호는 0부터 시작해서 첫 번째 값은 \`리스트[0]\`, 마지막 값은 \`리스트[-1]\`이에요. \`append(값)\`으로 끝에 추가하고, \`len(리스트)\`로 개수를 셀 수 있어요.

딕셔너리는 '이름(키): 값' 쌍을 담는 상자예요. 중괄호로 만들고 \`{"role": "user"}\`, 키로 꺼내요 \`메시지["role"]\`.

AI 채팅 API는 대화를 보통 이렇게 표현해요. 메시지 하나는 딕셔너리이고, 누가 말했는지(role)와 내용(content)을 담아요. 대화 전체는 그 딕셔너리들을 순서대로 모은 리스트예요.
- role "system": AI에게 주는 기본 지시
- role "user": 사용자가 한 말
- role "assistant": AI가 한 말

그래서 챗봇은 새 말이 올 때마다 리스트에 append하고, 리스트 전체를 모델에 보내서 앞의 대화를 기억하는 것처럼 동작해요. (정확한 형식은 API마다 조금씩 달라서 STEP 3에서 공식 문서로 확인해요.)

## 왜 필요할까?
대화에는 메시지가 여러 개 있고, 메시지마다 '누가'와 '무슨 말'이 있어요. 변수 수십 개로 따로 담으면 관리할 수 없으니, 여러 개는 리스트로, 이름 붙은 정보는 딕셔너리로 묶어요.

## 언제 쓸까?
- 챗봇의 대화 기록을 모아 둘 때 (리스트)
- 메시지 하나의 역할과 내용을 함께 담을 때 (딕셔너리)
- AI 설정값을 한꺼번에 넘길 때 (딕셔너리)

## 실제 개발에서는
AI API에 보내는 대화는 거의 항상 '딕셔너리들의 리스트'예요. AI가 돌려주는 응답도 딕셔너리 안에 리스트, 그 안에 또 딕셔너리가 들어 있는 모양이라서 \`응답["choices"][0]["message"]\`처럼 대괄호를 이어 붙여 꺼내는 코드를 자주 읽게 돼요. 외울 필요는 없고, 대괄호 하나가 '한 겹 안으로 들어간다'는 것만 알면 돼요.

## 흐름
새 메시지 도착 → 딕셔너리로 만들기 {"role", "content"} → 대화 리스트 끝에 append → 리스트 전체를 AI에 보내기

## 용어 풀이
- **리스트**: 순서가 있는 값 묶음, 대괄호 [ ] (번호 붙은 사물함)
- **인덱스**: 리스트 안의 위치 번호, 0부터 시작 (사물함 번호)
- **딕셔너리**: '키: 값' 쌍의 묶음, 중괄호 { } (이름표 붙은 서랍장)
- **키(key)**: 딕셔너리에서 값을 찾는 이름 (서랍 이름표)
- **append**: 리스트 끝에 하나 추가 (줄 맨 뒤에 서기)

## 실습 체크리스트
- [ ] 예제를 실행하고 대화 리스트에 메시지가 몇 개인지 확인
- [ ] messages[0]과 messages[-1]이 각각 무엇을 꺼낼지 예측한 뒤 실행해서 확인
- [ ] 예제에 user 메시지를 하나 더 append 하도록 고쳐 보기
- [ ] 없는 키를 꺼내면 어떤 오류가 나는지 일부러 실행해 보기`,
    analogy: `리스트는 번호가 매겨진 사물함 줄이에요. 0번 칸부터 차례로 물건이 들어 있죠. 딕셔너리는 '이름', '주소' 같은 항목명이 적힌 신청서 한 장이에요. 대화 기록은 신청서(메시지)를 차례로 꽂아 둔 파일철이라고 보면 돼요.`,
    example_code: `messages = []
messages.append({"role": "user", "content": "안녕?"})
messages.append({"role": "assistant", "content": "안녕하세요! 무엇을 도와드릴까요?"})

print(len(messages))
first = messages[0]
print(first["role"])
print(messages[-1]["content"])`,
    example_output: `2
user
안녕하세요! 무엇을 도와드릴까요?`,
    line_notes: [
      { code: 'messages = []', note: '빈 리스트를 만들어요. 여기에 대화가 쌓여요.' },
      { code: 'messages.append({"role": "user", "content": "안녕?"})', note: '사용자 메시지 딕셔너리를 리스트 끝에 추가해요.' },
      { code: 'messages.append({"role": "assistant", "content": "안녕하세요! ..."})', note: 'AI의 답도 같은 형식으로 추가해요.' },
      { code: 'print(len(messages))', note: '메시지가 2개라서 2가 출력돼요.' },
      { code: 'first = messages[0]', note: '0번(첫 번째) 메시지를 꺼내 first에 넣어요.' },
      { code: 'print(first["role"])', note: '딕셔너리에서 "role" 키의 값 → user' },
      { code: 'print(messages[-1]["content"])', note: '-1은 마지막. 마지막 메시지의 content를 꺼내요.' },
    ],
    summary: [
      '리스트 [ ]: 순서대로, 인덱스는 0부터, -1은 마지막',
      'append로 추가, len으로 개수',
      '딕셔너리 { }: 키로 값 꺼내기 d["키"]',
      '대화 기록 = [{"role": ..., "content": ...}, ...]',
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: '리스트의 첫 번째 값을 꺼내는 인덱스 번호는?', choices: ['0', '1', '-1', 'first'], answer: '0', explanation: '파이썬 인덱스는 0부터 시작해요. -1은 마지막 값이에요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '출력 결과는?', code: `config = {"model": "my-model", "max_tokens": 300}
print(config["max_tokens"])`, choices: ['300', 'max_tokens', "{'max_tokens': 300}", 'KeyError 오류'], answer: '300', explanation: '"max_tokens" 키에 들어 있는 값 300이 나와요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '대화 기록 끝에 새 메시지를 추가하려고 해요. 빈칸에 들어갈 메서드 이름은?', code: `messages.___({"role": "user", "content": "고마워"})`, answer: 'append', hint: '리스트 끝에 붙인다는 뜻의 영어 단어', explanation: 'append(값)는 리스트 끝에 값을 추가해요.' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: '이 코드는 NameError가 나요. 올바르게 고친 줄은?', code: `user = {"name": "선일"}
print(user[name])`, choices: ['print(user["name"])', 'print(user[0])', 'print(user.name)', 'print(user("name"))'], answer: 'print(user["name"])', explanation: '딕셔너리 키가 문자열이면 따옴표를 붙여야 해요. 따옴표가 없으면 name이라는 변수를 찾다가 오류가 나요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: 'history 리스트에 사용자 메시지 {"role": "user", "content": "오늘 날씨 어때?"} 를 추가하고,\nlast_role 변수에 마지막 메시지의 role 값을 넣으세요.',
      starter: `history = [{"role": "system", "content": "너는 친절한 비서야."}]

# 아래에 작성
`,
      answer: `history = [{"role": "system", "content": "너는 친절한 비서야."}]
history.append({"role": "user", "content": "오늘 날씨 어때?"})
last_role = history[-1]["role"]
print(last_role)`,
      tests: `assert len(history) == 2, "history에 메시지가 2개 있어야 해요"
assert history[1] == {"role": "user", "content": "오늘 날씨 어때?"}, "추가한 메시지의 role·content를 확인하세요"
assert last_role == "user", "last_role은 마지막 메시지의 role이어야 해요"`,
      hint: 'history.append({...}) 다음 history[-1]["role"]',
      explanation: 'append로 추가하고, [-1]로 마지막 메시지를 꺼낸 뒤 ["role"]로 값을 꺼내요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "챗봇이 방금 한 말을 기억하지 못하고 매번 처음 만난 것처럼 답해요. 코드를 보니 질문을 받을 때마다 messages = [] 로 리스트를 새로 만들고 있어요. 원인과 해결로 알맞은 것은?", choices: ["리스트를 매번 새로 만들어서 이전 대화가 사라진다 → 리스트는 처음에 한 번만 만들고 append로 쌓는다", "role 이름이 틀렸다 → \"user\"를 \"human\"으로 바꾼다", "딕셔너리 대신 문자열 하나에 대화를 모두 적어야 한다", "AI 모델은 원래 기억을 못 해서 해결할 수 없다"], answer: "리스트를 매번 새로 만들어서 이전 대화가 사라진다 → 리스트는 처음에 한 번만 만들고 append로 쌓는다", hint: "messages = [] 가 실행될 때마다 리스트 안은 어떻게 될까요?", explanation: "AI는 우리가 보내 준 대화 리스트만 보고 답해요. 매번 빈 리스트를 보내면 앞 대화가 없으니 기억 못 하는 것처럼 보여요. 리스트를 한 번만 만들고 새 메시지를 append로 쌓아야 해요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: '{"role": "user"} 에서 "role"은 무엇이라고 부르나요?', choices: ['키(key)', '값(value)', '인덱스', '리스트'], answer: '키(key)', explanation: '콜론 왼쪽이 키, 오른쪽("user")이 값이에요.' },
    { key: 'r2', level: 2, kind: 'choice', purpose: 'review', prompt: '출력 결과는?', code: `nums = [10, 20, 30]
nums.append(40)
print(len(nums), nums[-1])`, choices: ['4 40', '3 30', '4 10', '3 40'], answer: '4 40', explanation: '40을 추가해서 4개가 됐고, 마지막 값은 40이에요.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: '다음 중 리스트는?', choices: ['["a", "b"]', '{"a": 1}', '"a, b"', '(a)'], answer: '["a", "b"]', explanation: '대괄호 [ ]로 감싼 것이 리스트, 중괄호 { }에 키:값이 있으면 딕셔너리예요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는?', code: `m = {"role": "assistant", "content": "네"}
print(m["role"])`, choices: ['assistant', '네', 'role', 'm'], answer: 'assistant', explanation: '"role" 키의 값인 assistant가 나와요.' },
  ],
)

// ───────────────────────── 3. 조건문과 반복문 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l3',
    seq: 3,
    title: '조건문과 반복문',
    goal: 'if로 상황에 따라 다르게 처리하고 for로 여러 메시지를 하나씩 처리할 수 있다',
    concept_key: 'py_control',
    est_minutes: 15,
    explanation: `조건문은 '만약 ~라면'을 코드로 쓰는 방법이에요.
- \`if 조건:\` 조건이 참이면 아래 들여쓴 줄을 실행
- \`elif 다른조건:\` 앞 조건이 거짓이고 이 조건이 참이면 실행
- \`else:\` 위 조건이 모두 거짓이면 실행

비교에는 \`>\`, \`>=\`, \`<\`, \`<=\`, \`==\`(같다), \`!=\`(다르다)를 써요. =는 넣기, ==는 비교라는 점에 주의하세요.

반복문 \`for 변수 in 리스트:\`는 리스트의 값을 하나씩 꺼내 변수에 넣고 들여쓴 부분을 반복해요. 숫자를 반복할 땐 \`range(3)\`처럼 쓰는데, 0, 1, 2 세 개가 나와요.

파이썬은 줄 끝의 콜론(:)과 들여쓰기(보통 스페이스 4칸)로 '어디까지가 if/for 안쪽인지'를 구분해요.

AI 앱에서는 '대화가 너무 길면 줄이기', '응답이 비어 있으면 다시 요청하기', '문서 여러 개를 하나씩 요약하기'처럼 조건문과 반복문을 계속 써요.

## 왜 필요할까?
프로그램은 상황에 따라 다르게 움직여야 하고(조건문), 같은 일을 여러 번 해야 할 때가 많아요(반복문). 이게 없으면 경우마다 코드를 따로 복사해야 해요.

## 언제 쓸까?
- 답이 비어 있으면 다시 요청할 때 (조건문)
- 대화가 너무 길면 오래된 메시지를 지울 때 (조건문)
- 문서 여러 개를 하나씩 요약할 때 (반복문)

## 실제 개발에서는
코딩 에이전트도 결국 "할 일이 남았으면(조건) 다음 단계를 실행한다(반복)"는 구조로 움직여요. 코드를 직접 쓰지 않더라도, 에이전트가 만든 코드에서 if와 for를 읽을 수 있어야 '이 코드가 언제 무엇을 몇 번 하는지' 검토할 수 있어요.

## 흐름
조건 확인 → 참이면 if 안쪽 실행 → 거짓이면 elif나 else로
리스트에서 값 하나 꺼내기 → 안쪽 실행 → 다음 값 꺼내기 → 더 없으면 끝

## 용어 풀이
- **조건문(if)**: '만약 ~라면' 갈림길 (신호등)
- **반복문(for)**: 목록의 값을 하나씩 꺼내며 같은 일 반복 (컨베이어 벨트)
- **들여쓰기**: 줄 앞 공백 4칸, 어디까지가 안쪽인지 표시 (책의 들여 쓴 문단)
- **==**: 같은지 비교하기 (=는 '넣기', ==는 '같나요?')
- **range(n)**: 0부터 n-1까지 숫자를 차례로 만들어 줌 (번호표 뽑기)

## 실습 체크리스트
- [ ] 예제를 실행하고 반복 안쪽 줄이 몇 번 실행됐는지 세어 보기
- [ ] 조건의 숫자를 바꾸면 어느 갈래로 갈지 예측한 뒤 실행해 보기
- [ ] 들여쓰기를 일부러 지워 보고 어떤 오류 메시지가 나오는지 읽어 보기`,
    analogy: `조건문은 갈림길 표지판이에요. "비가 오면 우산, 아니면 모자" 처럼 상황을 보고 길을 골라요. 반복문은 택배 기사님이 상자 더미에서 하나씩 꺼내 같은 작업(스캔 → 배송)을 반복하는 것과 같아요.`,
    example_code: `messages = ["안녕", "파이썬 공부 중이야", "AI 앱을 만들고 싶어"]
total = 0
for text in messages:
    total = total + len(text)

if total > 20:
    print("길어요:", total)
else:
    print("짧아요:", total)`,
    example_output: `길어요: 24`,
    line_notes: [
      { code: 'messages = [...]', note: '문자열 3개가 든 리스트예요.' },
      { code: 'total = 0', note: '글자 수 합계를 0에서 시작해요.' },
      { code: 'for text in messages:', note: '메시지를 하나씩 꺼내 text에 넣고 아래를 반복해요. 끝에 콜론!' },
      { code: '    total = total + len(text)', note: '들여쓴 줄이 반복돼요. len(text)는 글자 수(공백 포함)예요. 2 + 10 + 12 = 24' },
      { code: 'if total > 20:', note: '합계가 20보다 크면 바로 아래 줄을 실행해요.' },
      { code: '    print("길어요:", total)', note: 'print에 쉼표로 여러 값을 주면 공백으로 이어서 출력해요.' },
      { code: 'else:', note: '조건이 거짓일 때 실행할 부분이에요.' },
      { code: '    print("짧아요:", total)', note: '이번엔 24 > 20이 참이라서 실행되지 않아요.' },
    ],
    summary: [
      'if / elif / else : 조건에 따라 다른 코드 실행',
      '== 는 비교, = 는 값 넣기',
      'for x in 리스트: 값을 하나씩 꺼내 반복',
      'range(3) → 0, 1, 2',
      '콜론(:)과 들여쓰기로 블록을 구분',
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: 'if 조건이 거짓이고 다른 조건도 없을 때 실행되는 부분은?', choices: ['else', 'if', 'for', 'print'], answer: 'else', explanation: '위의 조건이 모두 거짓이면 else 아래가 실행돼요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '출력 결과는?', code: `for i in range(3):
    print(i)`, choices: ['0 1 2 (한 줄에 하나씩)', '1 2 3 (한 줄에 하나씩)', '0 1 2 3 (한 줄에 하나씩)', '3'], answer: '0 1 2 (한 줄에 하나씩)', explanation: 'range(3)은 0부터 시작해 3 직전까지, 즉 0, 1, 2예요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '점수가 80 이상이면 "합격"을 출력하려고 해요. 빈칸에 들어갈 비교 연산자는?', code: `score = 85
if score ___ 80:
    print("합격")`, answer: '>=', hint: '"이상"은 같은 경우도 포함해요.', explanation: '"80 이상"은 80도 포함하므로 >= 를 써요. > 는 "초과"예요.' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: '이 코드는 실행되지 않아요. 무엇이 잘못됐나요?', code: `for word in ["AI", "Python"]
    print(word)`, choices: ['for 줄 끝에 콜론(:)이 없다', 'print 줄을 들여쓰면 안 된다', '리스트 안에 따옴표를 쓰면 안 된다', 'word 대신 i를 써야 한다'], answer: 'for 줄 끝에 콜론(:)이 없다', explanation: 'for, if, def 같은 줄 끝에는 반드시 콜론(:)이 있어야 해요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: 'words 리스트에서 길이가 3 이상인 단어만 순서대로 long_words 리스트에 모으세요.',
      starter: `words = ["AI", "LLM", "RAG", "Python", "go"]
long_words = []

# 아래에 for와 if를 사용해 작성
`,
      answer: `words = ["AI", "LLM", "RAG", "Python", "go"]
long_words = []
for w in words:
    if len(w) >= 3:
        long_words.append(w)
print(long_words)`,
      tests: `assert long_words == ["LLM", "RAG", "Python"], f"결과가 {long_words} 예요. 길이 3 이상인 단어만 순서대로 모으세요"`,
      hint: 'for w in words: 안에서 if len(w) >= 3: 이면 long_words.append(w)',
      explanation: 'for로 단어를 하나씩 꺼내고, if로 길이를 확인해서 조건에 맞을 때만 append해요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "문서 100개를 하나씩 요약하는 코드가, 내용이 빈 문서에도 AI 요청을 보내서 비용이 낭비되고 있어요. 가장 알맞은 고치기는?", choices: ["for를 지우고 첫 번째 문서만 요약한다", "range(100)을 range(99)로 바꾼다", "else를 if보다 위로 옮긴다", "for 안에서 if로 문서가 비었는지 확인하고, 비어 있지 않을 때만 요약 요청을 보낸다"], answer: "for 안에서 if로 문서가 비었는지 확인하고, 비어 있지 않을 때만 요약 요청을 보낸다", hint: "\"어떤 경우에만\" 실행하고 싶을 때 쓰는 문법은?", explanation: "반복은 그대로 두고, 반복 안에서 조건문으로 걸러 내면 돼요. 빈 문서는 건너뛰니 요청 수와 비용이 줄어요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: '"==" 의 의미는?', choices: ['두 값이 같은지 비교', '오른쪽 값을 왼쪽에 넣기', '두 값을 더하기', '값을 출력하기'], answer: '두 값이 같은지 비교', explanation: '== 는 비교(같으면 True), = 는 대입(넣기)이에요.' },
    { key: 'r2', level: 2, kind: 'choice', purpose: 'review', prompt: '출력 결과는?', code: `n = 0
for x in [1, 2, 3, 4]:
    if x % 2 == 0:
        n = n + x
print(n)`, choices: ['6', '10', '4', '0'], answer: '6', explanation: 'x % 2 == 0은 짝수라는 뜻이에요. 짝수 2와 4만 더해서 6이에요.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: 'for 문의 역할은?', choices: ['여러 값을 하나씩 꺼내 같은 작업을 반복', '조건이 맞을 때 한 번만 실행', '값에 이름 붙이기', '프로그램 종료'], answer: '여러 값을 하나씩 꺼내 같은 작업을 반복', explanation: 'for는 리스트 같은 묶음에서 값을 하나씩 꺼내 반복해요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는?', code: `t = 15
if t > 20:
    print("A")
elif t > 10:
    print("B")
else:
    print("C")`, choices: ['B', 'A', 'C', 'A B'], answer: 'B', explanation: '15 > 20은 거짓, 15 > 10은 참이라서 B만 출력돼요. 참인 첫 조건 하나만 실행돼요.' },
  ],
)

// ───────────────────────── 4. 함수 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l4',
    seq: 4,
    title: '함수 만들기',
    goal: '반복되는 작업을 함수로 만들고, 매개변수·기본값·return을 사용할 수 있다',
    concept_key: 'py_functions',
    est_minutes: 15,
    explanation: `함수는 자주 하는 작업에 이름을 붙여 묶어 둔 것이에요. 한 번 만들어 두면 이름만 불러서 몇 번이고 쓸 수 있어요.

\`def 함수이름(매개변수):\`로 만들고, 결과를 돌려줄 때 \`return 값\`을 써요. 부를 때는 \`함수이름(값)\`처럼 괄호를 붙여요.
- 매개변수: 함수가 받는 입력값의 이름
- 기본값: \`def f(x, y=10):\`처럼 쓰면 y를 안 넣었을 때 10을 써요
- return: 함수의 결과를 바깥으로 돌려줘요. return이 없으면 결과는 None이에요

print는 화면에 보여주기만 하고 결과를 돌려주지 않아요. 다른 코드에서 결과를 이어서 써야 하면 꼭 return을 써야 해요.

AI 앱에서는 '프롬프트 만들기', 'API 호출하기', '응답 정리하기'를 각각 함수로 나눠 두면 코드가 깔끔해지고 고치기 쉬워져요.

## 왜 필요할까?
같은 코드를 여러 곳에 복사해 두면 고칠 때 모두 찾아 고쳐야 해요. 함수로 묶어 두면 한 곳만 고치면 되고, 이름만 봐도 무슨 일을 하는지 알 수 있어요.

## 언제 쓸까?
- 프롬프트를 만드는 방법이 여러 곳에서 똑같을 때
- 같은 계산(토큰 수·비용)을 여러 번 할 때
- 긴 코드를 '준비 → 호출 → 정리' 단계로 나누고 싶을 때

## 실제 개발에서는
AI 앱 코드는 \`build_prompt()\`, \`call_model()\`, \`parse_answer()\`처럼 함수로 나뉘어 있어요. 에이전트에게 "응답 정리 부분만 고쳐 줘"라고 정확히 시킬 수 있는 것도 이렇게 나뉘어 있기 때문이에요. STEP 5의 Tool Calling에서는 이런 함수를 AI가 직접 골라서 부르게 돼요.

## 흐름
함수 만들기(def) → 이름으로 부르기(값 넣기) → 안쪽 실행 → return으로 결과 돌려받기

## 용어 풀이
- **함수**: 자주 하는 일을 묶어 이름 붙인 것 (요리 레시피)
- **매개변수**: 함수가 받는 입력값의 이름 (레시피의 재료 칸)
- **인자**: 함수를 부를 때 실제로 넣는 값 (실제로 넣는 재료)
- **return**: 결과를 바깥으로 돌려줌 (완성된 요리 내주기)
- **기본값**: 값을 안 넣으면 대신 쓰는 값 (기본 맵기 '보통')

## 실습 체크리스트
- [ ] 예제를 실행하고 return된 값이 어디에 쓰이는지 찾아보기
- [ ] 함수를 다른 값으로 한 번 더 부르는 줄을 추가해 실행해 보기
- [ ] return을 print로 바꾸면 결과가 어떻게 달라질지 예측하고 실행해 보기`,
    analogy: `함수는 커피 머신이에요. 원두와 물(매개변수)을 넣고 버튼을 누르면(호출) 커피(return 값)가 나와요. 우유를 따로 안 고르면 기본 설정(기본값)대로 만들어져요. 머신 안에서 무슨 일이 일어나는지 매번 신경 쓰지 않아도 돼요.`,
    example_code: `def build_messages(question, system="너는 친절한 AI 비서야."):
    return [
        {"role": "system", "content": system},
        {"role": "user", "content": question},
    ]

msgs = build_messages("파이썬이 뭐야?")
print(len(msgs))
print(msgs[0]["content"])
print(build_messages("안녕", system="짧게 답해")[0]["content"])`,
    example_output: `2
너는 친절한 AI 비서야.
짧게 답해`,
    line_notes: [
      { code: 'def build_messages(question, system="너는 친절한 AI 비서야."):', note: '함수 정의. question은 꼭 받아야 하고, system은 안 주면 기본값을 써요.' },
      { code: '    return [ ... ]', note: '시스템 메시지와 사용자 메시지가 든 리스트를 결과로 돌려줘요.' },
      { code: 'msgs = build_messages("파이썬이 뭐야?")', note: '함수를 호출하고, 돌려받은 리스트를 msgs에 넣어요.' },
      { code: 'print(len(msgs))', note: '메시지 2개 → 2' },
      { code: 'print(msgs[0]["content"])', note: 'system을 안 넣었으니 기본값 문장이 나와요.' },
      { code: 'print(build_messages("안녕", system="짧게 답해")[0]["content"])', note: 'system을 직접 주면 기본값 대신 그 값이 쓰여요.' },
    ],
    summary: [
      'def 이름(매개변수): 로 함수 만들기',
      'return으로 결과 돌려주기 (없으면 None)',
      '기본값: def f(x, y=10)',
      '호출은 이름(값) — 괄호 필수',
      'print는 보여주기, return은 돌려주기',
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: '함수가 계산한 값을 바깥으로 돌려줄 때 쓰는 키워드는?', choices: ['return', 'print', 'def', 'break'], answer: 'return', explanation: 'return 값 으로 결과를 돌려줘요. print는 화면에 보여주기만 해요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '출력 결과는?', code: `def add(a, b=10):
    return a + b

print(add(5))`, choices: ['15', '5', '10', '오류'], answer: '15', explanation: 'b를 넣지 않았으니 기본값 10을 써서 5 + 10 = 15예요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '함수를 만들려고 해요. 빈칸에 들어갈 키워드는?', code: `___ greet(name):
    return f"안녕, {name}"`, answer: 'def', explanation: '함수 정의는 def로 시작해요 (define의 줄임말).' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: '이 코드는 8이 아니라 None을 출력해요. 함수 안의 줄을 어떻게 고쳐야 할까요?', code: `def double(x):
    x * 2

print(double(4))`, choices: ['    return x * 2', '    print x * 2', '    x = 2', '    double = x * 2'], answer: '    return x * 2', explanation: '계산만 하고 return이 없으면 함수 결과는 None이에요. return x * 2로 돌려줘야 해요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: '문장을 받아 공백 기준 단어 수를 돌려주는 count_words(text) 함수를 만드세요.\n- 빈 문자열이면 0\n- 공백이 여러 칸이어도 단어만 세기\n\n힌트: "a  b".split() → ["a", "b"]',
      starter: `def count_words(text):
    # 여기에 작성
    pass
`,
      answer: `def count_words(text):
    return len(text.split())

print(count_words("AI 앱을 만들자"))`,
      tests: `assert count_words("AI 앱을 만들자") == 3, "\\"AI 앱을 만들자\\"는 3이어야 해요"
assert count_words("") == 0, "빈 문자열은 0이어야 해요"
assert count_words("  여러   칸  공백 ") == 3, "공백이 여러 칸이어도 단어 3개예요"`,
      hint: 'text.split()은 공백으로 나눈 리스트를 돌려줘요. 그 길이를 return',
      explanation: 'split()은 공백(여러 칸 포함)을 기준으로 나눠요. 그 리스트의 len을 return하면 돼요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "에이전트가 만든 코드를 보니, 프롬프트를 만드는 같은 코드 5줄이 세 군데에 복사돼 있어요. 나중에 프롬프트를 고칠 일을 생각하면 에이전트에게 어떻게 요청하는 게 좋을까요?", choices: ["\"세 군데 모두 그대로 두고 주석만 달아 줘\"", "\"프롬프트 만드는 부분을 build_prompt 함수 하나로 묶고, 세 곳에서 그 함수를 부르게 고쳐 줘\"", "\"코드를 한 줄로 합쳐 줘\"", "\"print를 더 많이 넣어 줘\""], answer: "\"프롬프트 만드는 부분을 build_prompt 함수 하나로 묶고, 세 곳에서 그 함수를 부르게 고쳐 줘\"", hint: "한 곳만 고치면 세 곳 모두 바뀌게 하려면?", explanation: "함수로 묶어 두면 프롬프트를 바꿀 때 함수 한 곳만 고치면 돼요. 코드를 직접 쓰지 않아도, 이렇게 구조를 정확히 요청할 수 있으면 에이전트를 잘 쓸 수 있어요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: 'def f(x): 에서 x를 무엇이라고 부르나요?', choices: ['매개변수', '반환값', '모듈', '키'], answer: '매개변수', explanation: '함수가 입력으로 받는 값의 이름을 매개변수라고 해요.' },
    { key: 'r2', level: 2, kind: 'choice', purpose: 'review', prompt: '출력 결과는?', code: `def label(score):
    if score >= 60:
        return "통과"
    return "재도전"

print(label(59))`, choices: ['재도전', '통과', 'None', '59'], answer: '재도전', explanation: '59 >= 60은 거짓이라 첫 return을 건너뛰고 "재도전"을 돌려줘요.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: 'def hello(): 로 만든 함수를 실행(호출)하는 올바른 방법은?', choices: ['hello()', 'def hello', 'hello', 'call hello'], answer: 'hello()', explanation: '함수 이름 뒤에 괄호를 붙여야 실행돼요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는?', code: `def f(n):
    return n * n

print(f(3) + 1)`, choices: ['10', '9', '7', '16'], answer: '10', explanation: 'f(3)은 3 × 3 = 9, 여기에 1을 더해 10이에요.' },
  ],
)

// ───────────────────────── 5. JSON과 예외 처리 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l5',
    seq: 5,
    title: 'JSON과 예외 처리 — AI 응답 안전하게 다루기',
    goal: 'JSON 문자열을 딕셔너리로 바꾸고, 형식이 틀린 응답에도 프로그램이 멈추지 않게 처리할 수 있다',
    concept_key: 'py_json',
    est_minutes: 15,
    explanation: `JSON은 프로그램끼리 데이터를 주고받는 글자 형식이에요. 생김새가 파이썬 딕셔너리와 비슷하지만 '문자열(글자)'이라는 점이 달라요. AI API의 응답도, AI에게 "JSON으로 답해"라고 시켰을 때의 결과도 JSON 글자로 와요.

- \`json.loads(글자)\`: JSON 글자 → 파이썬 딕셔너리/리스트
- \`json.dumps(값)\`: 파이썬 값 → JSON 글자 (한글을 그대로 보려면 \`ensure_ascii=False\`)

그런데 AI가 가끔 JSON이 아닌 말을 섞어 답하면 json.loads가 오류를 내며 프로그램이 멈춰요. 이때 쓰는 게 예외 처리예요.

\`try:\` 안에서 오류가 나면 프로그램이 멈추지 않고 \`except 오류종류:\` 부분으로 넘어가요. 거기서 '다시 요청하기', '기본값 쓰기' 같은 대책을 실행하면 돼요.

또 딕셔너리에 없는 키를 꺼내면 KeyError가 나요. \`d.get("키", 기본값)\`을 쓰면 키가 없을 때 오류 대신 기본값을 돌려줘요.

## 왜 필요할까?
AI가 준 답을 프로그램이 쓰려면 정해진 형식(JSON)이어야 해요. 그런데 AI 답이 가끔 형식을 어기면 프로그램이 그대로 멈춰요. 예외 처리는 그때 멈추지 않고 미리 정한 대책을 실행하게 해 줘요.

## 언제 쓸까?
- AI에게 JSON으로 답하라고 하고 결과를 꺼낼 때
- 파일·네트워크처럼 실패할 수 있는 작업을 할 때
- 키가 없을 수도 있는 데이터를 꺼낼 때 (.get)

## 실제 개발에서는
AI 응답을 처리하는 코드에는 거의 항상 \`try: json.loads(...)\` / \`except json.JSONDecodeError:\` 모양이 있어요. 에이전트가 만든 코드를 검토할 때 "실패하면 어떻게 되지?"를 이 부분에서 확인하면 돼요.

## 흐름
AI 답(글자) 받기 → json.loads로 딕셔너리로 바꾸기 → 성공하면 값 꺼내기
json.loads 실패 → except로 이동 → 다시 요청하거나 기본값 쓰기

## 용어 풀이
- **JSON**: 프로그램끼리 주고받는 데이터 글자 형식 (택배 송장 양식)
- **json.loads**: JSON 글자 → 파이썬 값 (송장 읽기)
- **json.dumps**: 파이썬 값 → JSON 글자 (송장 쓰기)
- **예외**: 실행 중에 생긴 오류 (돌발 상황)
- **try / except**: 오류가 나도 멈추지 않고 대책 실행 (비상 계획)

## 실습 체크리스트
- [ ] 예제를 실행해 정상 JSON일 때 결과 확인
- [ ] 예제 속 JSON 글자를 일부러 망가뜨려(쉼표 하나 지우기) except로 가는지 확인
- [ ] 오류 메시지에서 '어느 줄, 무슨 오류'인지 읽어 보기`,
    analogy: `JSON은 택배 상자에 붙은 표준 송장이에요. 모두가 같은 양식을 쓰니 어느 회사든 읽을 수 있죠. 예외 처리는 '송장이 찢어져 있으면 반송함에 넣는다'는 업무 규칙이에요. 규칙이 없으면 작업이 통째로 멈추지만, 규칙이 있으면 그 상자만 따로 처리하고 일을 계속해요.`,
    example_code: `import json

reply = '{"summary": "파이썬 기초", "score": 9}'
data = json.loads(reply)
print(data["summary"], data["score"])

bad_reply = "죄송해요, JSON이 아니에요"
try:
    json.loads(bad_reply)
except json.JSONDecodeError:
    print("JSON 해석 실패 → 다시 요청")

print(json.dumps({"ok": True, "msg": "완료"}, ensure_ascii=False))`,
    example_output: `파이썬 기초 9
JSON 해석 실패 → 다시 요청
{"ok": true, "msg": "완료"}`,
    line_notes: [
      { code: 'import json', note: '파이썬에 기본으로 들어 있는 json 도구를 불러와요.' },
      { code: `reply = '{"summary": "파이썬 기초", "score": 9}'`, note: '작은따옴표로 감싼 "글자"예요. 아직 딕셔너리가 아니에요.' },
      { code: 'data = json.loads(reply)', note: 'JSON 글자를 딕셔너리로 바꿔요.' },
      { code: 'print(data["summary"], data["score"])', note: '이제 키로 값을 꺼낼 수 있어요.' },
      { code: 'try:', note: '여기서부터 오류가 날 수 있는 코드를 시도해요.' },
      { code: '    json.loads(bad_reply)', note: 'JSON이 아니라서 JSONDecodeError가 발생해요.' },
      { code: 'except json.JSONDecodeError:', note: '그 오류가 나면 프로그램을 멈추지 않고 여기로 와요.' },
      { code: 'print(json.dumps({...}, ensure_ascii=False))', note: '딕셔너리를 JSON 글자로. True는 JSON에서 true로 바뀌어요.' },
    ],
    summary: [
      'JSON = 데이터를 주고받는 글자 형식',
      'json.loads: 글자 → 딕셔너리, json.dumps: 딕셔너리 → 글자',
      'try / except로 오류가 나도 프로그램이 멈추지 않게',
      'd.get("키", 기본값)으로 없는 키 안전하게 꺼내기',
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: 'JSON 글자(문자열)를 파이썬 딕셔너리로 바꾸는 함수는?', choices: ['json.loads', 'json.dumps', 'json.print', 'dict.json'], answer: 'json.loads', explanation: 'loads는 글자를 읽어(load) 파이썬 값으로, dumps는 그 반대예요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '출력 결과는?', code: `import json
d = json.loads('{"a": 1, "b": [2, 3]}')
print(d["b"][1])`, choices: ['3', '2', '[2, 3]', '1'], answer: '3', explanation: 'd["b"]는 리스트 [2, 3]이고, 그중 인덱스 1은 3이에요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '숫자로 바꿀 수 없으면 0을 쓰려고 해요. 빈칸에 들어갈 키워드는?', code: `try:
    n = int("abc")
___ ValueError:
    n = 0`, answer: 'except', explanation: 'try에서 오류가 나면 except 오류종류: 부분이 실행돼요.' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: 'data = {"name": "선일"} 일 때, 없는 키 "age"를 오류 없이 꺼내고 없으면 0을 받는 코드는?', choices: ['data.get("age", 0)', 'data["age"]', 'data.age', 'data.get(0, "age")'], answer: 'data.get("age", 0)', explanation: 'get(키, 기본값)은 키가 없으면 기본값을 돌려줘요. data["age"]는 KeyError가 나요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: 'AI 응답 글자를 받아 처리하는 safe_parse(text) 함수를 만드세요.\n- JSON 해석에 성공하면 그 결과(딕셔너리)를 return\n- 실패하면 {"error": "invalid"} 를 return',
      starter: `import json

def safe_parse(text):
    # 여기에 try / except 로 작성
    pass
`,
      answer: `import json

def safe_parse(text):
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"error": "invalid"}

print(safe_parse('{"x": 1}'))
print(safe_parse("hello"))`,
      tests: `assert safe_parse('{"x": 1}') == {"x": 1}, "올바른 JSON이면 딕셔너리를 돌려줘야 해요"
assert safe_parse("hello") == {"error": "invalid"}, "JSON이 아니면 {\\"error\\": \\"invalid\\"}"
assert safe_parse('{"y": [1, 2]}')["y"] == [1, 2], "리스트가 든 JSON도 해석돼야 해요"`,
      hint: 'try: return json.loads(text)  /  except json.JSONDecodeError: return {...}',
      explanation: 'try 안에서 json.loads 결과를 바로 return하고, except에서 실패용 딕셔너리를 return해요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "AI에게 JSON으로만 답하라고 했는데, 가끔 \"물론이죠! {...}\"처럼 앞에 말을 붙여 답해서 json.loads가 오류를 내고 앱이 멈춰요. 가장 알맞은 대응은?", choices: ["json.loads를 지우고 답을 그대로 화면에 보여 준다", "오류가 나면 사용자에게 앱을 다시 켜라고 안내한다", "try/except로 오류를 잡고, 실패하면 \"JSON만 답해\"라고 다시 요청하거나 기본값을 쓴다", "json.loads를 json.dumps로 바꾼다"], answer: "try/except로 오류를 잡고, 실패하면 \"JSON만 답해\"라고 다시 요청하거나 기본값을 쓴다", hint: "실패할 수 있는 작업을 멈추지 않게 감싸는 문법은?", explanation: "AI 답은 가끔 형식을 어길 수 있어서, 실패를 대비한 대책(다시 요청·기본값)을 try/except로 넣어 두는 게 기본이에요. STEP 5의 Structured Output을 쓰면 이런 일을 더 줄일 수 있어요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: 'json.dumps의 역할은?', choices: ['파이썬 값을 JSON 글자로 바꾸기', 'JSON 글자를 딕셔너리로 바꾸기', '파일 삭제', '오류 무시'], answer: '파이썬 값을 JSON 글자로 바꾸기', explanation: 'dumps는 파이썬 값을 글자로 "쏟아내요(dump)". 저장하거나 보낼 때 써요.' },
    { key: 'r2', level: 2, kind: 'choice', purpose: 'review', prompt: '출력 결과는?', code: `try:
    x = 10 / 0
except ZeroDivisionError:
    x = -1
print(x)`, choices: ['-1', '0', '오류로 멈춤', '10'], answer: '-1', explanation: '0으로 나누면 ZeroDivisionError가 나서 except로 가고 x는 -1이 돼요.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: 'try 블록 안에서 오류가 나면 어디가 실행되나요?', choices: ['except 블록', 'try 블록 처음부터 다시', '프로그램이 무조건 종료', '아무것도 안 함'], answer: 'except 블록', explanation: '오류 종류가 맞는 except 블록으로 이동해요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는?', code: `import json
print(json.dumps({"n": None}))`, choices: ['{"n": null}', '{"n": None}', "{'n': None}", '오류'], answer: '{"n": null}', explanation: '파이썬 None은 JSON에서 null, True는 true로 바뀌어요.' },
  ],
)

// ───────────────────────── 6. 개발 환경과 API 키 ─────────────────────────
lesson(
  {
    lesson_key: 's1_l6',
    seq: 6,
    title: '개발 환경 — 가상환경 · 패키지 · API 키 관리',
    goal: '프로젝트별 가상환경을 만들고, API 키를 코드에 쓰지 않고 환경변수로 안전하게 읽을 수 있다',
    concept_key: 'py_env',
    est_minutes: 15,
    explanation: `AI 앱을 만들려면 외부 라이브러리(패키지)를 설치하고, 유료 API를 쓰기 위한 비밀키를 다뤄야 해요. 이 두 가지를 안전하게 하는 방법을 배워요.

가상환경은 프로젝트마다 따로 쓰는 파이썬 공간이에요. 프로젝트 A와 B가 서로 다른 버전의 라이브러리를 써도 충돌하지 않아요.
- 만들기: \`python -m venv .venv\`
- 켜기(macOS·Linux): \`source .venv/bin/activate\`
- 켜기(Windows): \`.venv\\Scripts\\activate\`
- 패키지 설치: \`pip install 패키지이름\`

API 키는 비밀번호와 같아요. 코드에 직접 적어서 GitHub에 올리면 누구나 가져가 내 돈으로 API를 쓸 수 있어요. 그래서 키는 '환경변수'에 두고 코드에서는 \`os.environ.get("키이름")\`으로 읽어요.

보통은 프로젝트 폴더에 .env 파일을 만들어 \`OPENAI_API_KEY=...\`처럼 적고, \`pip install python-dotenv\` 후 \`from dotenv import load_dotenv\` → \`load_dotenv()\`로 불러와요. 그리고 .gitignore 파일에 \`.env\`를 적어 Git에 올라가지 않게 해요.

웹 서비스에서는 비밀키를 절대 브라우저(프론트엔드) 코드에 넣지 않아요. 브라우저 코드는 누구나 볼 수 있기 때문에, 키는 서버(백엔드)에만 두고 서버가 대신 API를 호출해요.

꼭 필요한 값이 없으면 \`raise ValueError("메시지")\`로 일부러 오류를 내서, 잘못된 설정을 바로 알아차리게 할 수 있어요.

## 왜 필요할까?
프로젝트마다 필요한 라이브러리 버전이 달라서 섞이면 고장 나요(→ 가상환경). 그리고 API 키가 새어 나가면 남이 내 돈으로 AI를 쓸 수 있어요(→ 환경변수).

## 언제 쓸까?
- 새 프로젝트를 시작할 때 (가상환경 만들기)
- 라이브러리를 설치할 때 (pip install)
- API 키를 코드에서 써야 할 때 (환경변수, .env)

## 실제 개발에서는
Claude Code나 Codex 같은 에이전트에게 프로젝트를 맡길 때도 가상환경과 .env가 먼저 준비돼 있어야 해요. 에이전트가 키를 코드에 직접 적지 않도록 CLAUDE.md·AGENTS.md(STEP 9)에 "API 키는 .env에서 읽기"라고 적어 두는 경우가 많아요.

## 흐름
가상환경 만들기 → 켜기 → pip install로 패키지 설치 → .env에 키 적기 → .gitignore에 .env 추가 → 코드에서 os.environ으로 읽기

## 용어 풀이
- **패키지(라이브러리)**: 남이 만들어 둔 기능 묶음 (조립 부품)
- **가상환경**: 프로젝트 전용 파이썬 공간 (프로젝트별 공구함)
- **pip**: 패키지 설치 도구 (부품 주문)
- **환경변수**: 코드 밖에 두는 설정값 (금고에 넣어 둔 열쇠)
- **.gitignore**: Git에 올리지 않을 파일 목록 (택배에서 빼 둘 물건 목록)

## 실습 체크리스트
- [ ] 연습용 폴더를 만들고 터미널에서 \`python -m venv .venv\`로 가상환경 만들기
- [ ] 운영체제에 맞게 가상환경 켜기 (Windows \`.venv\\Scripts\\activate\`, macOS \`source .venv/bin/activate\`)
- [ ] .env 파일과 .gitignore 파일을 만들고 .gitignore에 \`.env\` 한 줄 적기
- [ ] git init 후 git status를 실행해 .env가 목록에 안 보이는지 확인`,
    analogy: `가상환경은 요리마다 쓰는 전용 도마예요. 생선용, 과일용을 따로 쓰면 냄새가 섞이지 않죠. API 키는 집 열쇠예요. 열쇠를 대문에 붙여 두면(코드에 적어 공개) 누구나 들어올 수 있어요. 열쇠는 주머니(환경변수)에 넣고 필요할 때만 꺼내 써요.`,
    example_code: `import os

os.environ["MY_API_KEY"] = "test-123"   # 실습용: 실제로는 .env나 터미널에서 설정

api_key = os.environ.get("MY_API_KEY")
if api_key is None:
    print("API 키가 없어요. 환경변수를 설정하세요.")
else:
    print("키 길이:", len(api_key))   # 키 자체는 출력하지 않기

print(os.environ.get("NOT_SET", "기본값"))`,
    example_output: `키 길이: 8
기본값`,
    line_notes: [
      { code: 'import os', note: '운영체제 정보(환경변수 등)를 다루는 기본 도구를 불러와요.' },
      { code: 'os.environ["MY_API_KEY"] = "test-123"', note: '실습을 위해 코드에서 환경변수를 넣었어요. 실제 키는 절대 이렇게 쓰지 않아요.' },
      { code: 'api_key = os.environ.get("MY_API_KEY")', note: '환경변수를 읽어요. 없으면 None이 나와요.' },
      { code: 'if api_key is None:', note: '값이 없는지 확인할 때는 is None을 써요.' },
      { code: '    print("키 길이:", len(api_key))', note: '키를 그대로 출력하면 화면·로그에 남으니 길이만 확인해요.' },
      { code: 'print(os.environ.get("NOT_SET", "기본값"))', note: '없는 환경변수는 두 번째 값(기본값)을 돌려줘요.' },
    ],
    summary: [
      '가상환경: python -m venv .venv 로 프로젝트별 공간',
      'pip install 로 패키지 설치',
      'API 키는 코드에 쓰지 않고 환경변수 / .env + .gitignore',
      'os.environ.get("이름")은 없으면 None',
      '비밀키는 서버에만, 브라우저 코드에는 절대 넣지 않기',
    ],
    ref_docs: [
      { title: 'Python 공식 문서 — venv', url: 'https://docs.python.org/3/library/venv.html', checked_on: '2026-12-10' },
      { title: 'python-dotenv (PyPI)', url: 'https://pypi.org/project/python-dotenv/', checked_on: '2026-12-10' },
    ],
  },
  [
    { key: 'c1', level: 1, kind: 'choice', purpose: 'check', prompt: 'API 키를 다루는 가장 안전한 방법은?', choices: ['환경변수(.env)에 두고 .gitignore로 Git에서 제외', '코드에 직접 적어 GitHub에 올리기', '웹사이트 JavaScript 코드에 넣기', 'README에 적어 두기'], answer: '환경변수(.env)에 두고 .gitignore로 Git에서 제외', explanation: '키가 코드나 공개 저장소, 브라우저 코드에 있으면 누구나 볼 수 있어요.' },
    { key: 'c2', level: 2, kind: 'choice', purpose: 'check', prompt: '출력 결과는?', code: `import os
os.environ["MODE"] = "dev"
print(os.environ.get("MODE", "prod"))`, choices: ['dev', 'prod', 'MODE', 'None'], answer: 'dev', explanation: 'MODE가 설정돼 있으니 기본값 "prod" 대신 "dev"가 나와요.' },
    { key: 'c3', level: 3, kind: 'short', purpose: 'check', prompt: '프로젝트 폴더에 가상환경을 만드는 명령이에요. 빈칸에 들어갈 단어는?', code: `python -m ___ .venv`, answer: 'venv', explanation: 'python -m venv 폴더이름 으로 가상환경을 만들어요.' },
    { key: 'c4', level: 3, kind: 'choice', purpose: 'check', prompt: '환경변수가 설정되지 않았을 때 KeyError 대신 None을 받으려면 어떻게 고쳐야 할까요?', code: `import os
api_key = os.environ["OPENAI_API_KEY"]`, choices: ['api_key = os.environ.get("OPENAI_API_KEY")', 'api_key = os.environ("OPENAI_API_KEY")', 'api_key = os.get("OPENAI_API_KEY")', 'api_key = os.environ.OPENAI_API_KEY'], answer: 'api_key = os.environ.get("OPENAI_API_KEY")', explanation: '[ ]로 꺼내면 없을 때 KeyError, .get()은 None을 돌려줘요.' },
    {
      key: 'code', level: 4, kind: 'code', purpose: 'practice',
      prompt: '꼭 필요한 환경변수를 읽는 get_required_env(name) 함수를 만드세요.\n- 값이 있으면 그 값을 return\n- 없거나 빈 문자열("")이면 raise ValueError(f"{name} 환경변수가 없습니다")',
      starter: `import os

def get_required_env(name):
    # 여기에 작성
    pass
`,
      answer: `import os

def get_required_env(name):
    value = os.environ.get(name)
    if not value:
        raise ValueError(f"{name} 환경변수가 없습니다")
    return value`,
      tests: `import os
os.environ["A_KEY"] = "abc"
assert get_required_env("A_KEY") == "abc", "값이 있으면 그 값을 돌려줘야 해요"
os.environ["EMPTY_KEY"] = ""
for _name in ["NO_SUCH_KEY_XYZ", "EMPTY_KEY"]:
    try:
        get_required_env(_name)
    except ValueError as e:
        assert _name in str(e), "오류 메시지에 환경변수 이름을 넣으세요"
    else:
        raise AssertionError(f"{_name}처럼 값이 없으면 ValueError를 일으켜야 해요")`,
      hint: 'value = os.environ.get(name) → if not value: raise ValueError(...) → return value',
      explanation: 'get으로 읽고, None이나 빈 문자열이면(not value) raise로 오류를 일으켜요.',
    },
    { key: 's4', level: 4, kind: 'choice', purpose: 'check', prompt: "웹 서비스를 만드는데, 화면(브라우저) 코드에 API 키를 넣으면 편할 것 같아요. 어떻게 하는 게 맞을까요?", choices: ["화면 코드에 넣되 변수 이름을 알아보기 어렵게 짓는다", "키는 서버(백엔드)의 환경변수에만 두고, 화면은 서버를 거쳐 AI를 부른다", "키를 두 조각으로 나눠 화면 코드 두 곳에 넣는다", "GitHub 저장소만 비공개로 하면 화면 코드에 넣어도 된다"], answer: "키는 서버(백엔드)의 환경변수에만 두고, 화면은 서버를 거쳐 AI를 부른다", hint: "브라우저 코드는 누가 볼 수 있을까요?", explanation: "브라우저로 내려간 코드는 누구나 열어 볼 수 있어서, 이름을 숨기거나 나눠도 키가 그대로 드러나요. 비밀키는 서버에만 두는 게 원칙이에요." },
{ key: 'r1', level: 1, kind: 'choice', purpose: 'review', prompt: 'pip의 역할은?', choices: ['파이썬 패키지(라이브러리) 설치', '가상환경 삭제', '코드 실행 속도 향상', 'API 키 발급'], answer: '파이썬 패키지(라이브러리) 설치', explanation: 'pip install 패키지이름 으로 라이브러리를 설치해요.' },
    { key: 'r2', level: 1, kind: 'choice', purpose: 'review', prompt: '.gitignore 파일에 .env 를 적으면 어떻게 되나요?', choices: ['Git이 .env 파일을 추적·업로드하지 않는다', '.env 파일이 삭제된다', '.env 파일이 암호화된다', '파이썬이 .env를 읽지 못한다'], answer: 'Git이 .env 파일을 추적·업로드하지 않는다', explanation: '.gitignore는 Git이 무시할 파일 목록이에요. 파일은 내 컴퓨터에 그대로 있어요.' },
    { key: 'p1', level: 1, kind: 'choice', purpose: 'practice', prompt: '가상환경을 쓰는 가장 큰 이유는?', choices: ['프로젝트마다 패키지 버전을 따로 관리', '인터넷 속도 향상', 'API 비용 절감', '코드 자동 작성'], answer: '프로젝트마다 패키지 버전을 따로 관리', explanation: '프로젝트끼리 패키지 버전이 충돌하지 않게 공간을 나눠요.' },
    { key: 'p2', level: 2, kind: 'choice', purpose: 'practice', prompt: '출력 결과는? (NOPE_123은 설정되지 않은 환경변수)', code: `import os
print(os.environ.get("NOPE_123") is None)`, choices: ['True', 'False', 'None', 'KeyError 오류'], answer: 'True', explanation: '.get()은 없으면 None을 돌려주니 is None 비교 결과는 True예요.' },
  ],
)

export const BUILTIN_LESSONS: AiLesson[] = lessons.map((l) => ({ ...l, step: 1, source: 'builtin', ref_docs: l.ref_docs ?? [] }))
export const BUILTIN_QUESTIONS: AiQuestion[] = questions
