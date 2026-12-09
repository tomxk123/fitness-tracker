import { kstDateStr } from '../lib/date'

// 지텔프(G-TELP) Level 2 문법 커리큘럼 — 직접 작성한 개념 설명·예문·문제 (외부 API 없음)
// 레벨: 1 = 2지선다 짧은 문장(힌트), 2 = 3지선다, 3 = 4지선다, 4 = 실전형 긴 문장 4지선다

export interface Question {
  id: string
  level: 1 | 2 | 3 | 4
  text: string // 빈칸은 ___
  choices: string[] // 첫 번째가 정답이 아님(표시할 때 섞음). 정답은 answer
  answer: string
  hint: string
  why: string // 해설(쉬운 한국어)
  ko?: string // 문장 해석
  card?: string // 연결된 암기 카드 key
  source?: 'gpt' // ChatGPT가 DB(study_questions)에 넣은 문제
}

export interface Concept {
  key: string
  title: string
  short: string
  explain: string[]
  formula: string[]
  examples: { en: string; ko: string }[]
  tip: string
  recap: string[] // 틀렸을 때 더 쉽게 다시 설명
  questions: Question[]
}

export interface Card {
  key: string
  skill: string
  word: string
  prompt: string
  choices: [string, string]
  answer: string
  example: string
  ko: string
}

export const SUBJECT_LABEL: Record<string, string> = { english: '영어 (G-TELP)' }

/* ===================================================================== */
/* 1. 동명사 vs to부정사                                                   */
/* ===================================================================== */
const gerundInf: Concept = {
  key: 'gerund_inf',
  title: '동명사 vs to부정사',
  short: '동사 뒤에 -ing가 올까, to + 동사원형이 올까',
  explain: [
    '어떤 동사 뒤에는 "-ing"가 오고, 어떤 동사 뒤에는 "to + 동사원형"이 와요.',
    '규칙으로 푸는 게 아니라 "짝꿍"을 외우는 문제예요. 지텔프에는 자주 나오는 짝꿍이 정해져 있어요.',
    '-ing 짝꿍은 대체로 "이미 하고 있거나 했던 일"(즐기다, 피하다, 끝내다, 미루다), to 짝꿍은 "앞으로 할 일"(결정하다, 바라다, 계획하다)이라고 기억하면 쉬워요.',
  ],
  formula: [
    '동사 + -ing : enjoy · consider · avoid · finish · postpone · keep · mind · recommend · imagine',
    '동사 + to 동사원형 : decide · hope · want · plan · promise · agree · expect · refuse · fail',
    '보기에 having p.p. / to have p.p. 가 있으면 대부분 오답이에요.',
  ],
  examples: [
    { en: 'I enjoy watching movies.', ko: '나는 영화 보는 것을 즐겨요.' },
    { en: 'She decided to study English.', ko: '그녀는 영어를 공부하기로 결정했어요.' },
    { en: 'He postponed meeting his friend.', ko: '그는 친구 만나는 것을 미뤘어요.' },
  ],
  tip: '빈칸 바로 앞의 동사만 보세요. 그 동사의 짝꿍이 정답이에요.',
  recap: [
    '빈칸 앞 동사가 "-ing 짝꿍"인지 "to 짝꿍"인지만 보면 돼요.',
    'enjoy / avoid / finish / postpone / consider → -ing',
    'decide / hope / want / plan / promise → to + 동사원형',
  ],
  questions: [
    { id: 'gi-1', level: 1, text: 'I enjoy ___ to music.', choices: ['listening', 'to listen'], answer: 'listening', hint: 'enjoy는 -ing 짝꿍이에요.', why: 'enjoy 뒤에는 -ing가 와요. enjoy listening = 듣는 것을 즐기다.', ko: '나는 음악 듣는 것을 즐겨요.', card: 'enjoy' },
    { id: 'gi-2', level: 1, text: 'She decided ___ English every day.', choices: ['studying', 'to study'], answer: 'to study', hint: 'decide는 앞으로 할 일 → to 짝꿍.', why: 'decide 뒤에는 to + 동사원형. decided to study = 공부하기로 결정했다.', ko: '그녀는 매일 영어를 공부하기로 결정했어요.', card: 'decide' },
    { id: 'gi-3', level: 1, text: 'Please avoid ___ too much sugar.', choices: ['eating', 'to eat'], answer: 'eating', hint: 'avoid는 -ing 짝꿍이에요.', why: 'avoid(피하다) 뒤에는 -ing가 와요.', ko: '설탕을 너무 많이 먹는 것을 피하세요.', card: 'avoid' },
    { id: 'gi-4', level: 1, text: 'We hope ___ you again soon.', choices: ['seeing', 'to see'], answer: 'to see', hint: 'hope는 앞으로 바라는 일 → to 짝꿍.', why: 'hope 뒤에는 to + 동사원형이 와요.', ko: '곧 다시 만나길 바라요.', card: 'hope' },
    { id: 'gi-5', level: 1, text: 'He finished ___ the report.', choices: ['writing', 'to write'], answer: 'writing', hint: 'finish는 -ing 짝꿍이에요.', why: 'finish(끝내다) 뒤에는 -ing가 와요.', ko: '그는 보고서 쓰는 것을 끝냈어요.', card: 'finish' },
    { id: 'gi-6', level: 1, text: 'They postponed ___ the meeting.', choices: ['holding', 'to hold'], answer: 'holding', hint: 'postpone(미루다)는 -ing 짝꿍이에요.', why: 'postpone 뒤에는 -ing가 와요. postponed holding = 여는 것을 미뤘다.', ko: '그들은 회의 여는 것을 미뤘어요.', card: 'postpone' },
    { id: 'gi-7', level: 2, text: 'My brother is considering ___ a new car this year.', choices: ['to buy', 'buying', 'buy'], answer: 'buying', hint: 'consider(고려하다)는 -ing 짝꿍.', why: 'consider 뒤에는 -ing가 와요. 동사원형 buy는 이 자리에 올 수 없어요.', ko: '형은 올해 새 차를 사는 것을 고려하고 있어요.', card: 'consider' },
    { id: 'gi-8', level: 2, text: 'Sarah promised ___ her homework before dinner.', choices: ['finishing', 'to finish', 'finish'], answer: 'to finish', hint: 'promise(약속하다)는 앞으로 할 일 → to.', why: 'promise 뒤에는 to + 동사원형이 와요.', ko: '사라는 저녁 전에 숙제를 끝내겠다고 약속했어요.', card: 'promise' },
    { id: 'gi-9', level: 2, text: 'The doctor told him to keep ___ every morning.', choices: ['walk', 'walking', 'to walk'], answer: 'walking', hint: 'keep(계속하다)는 -ing 짝꿍.', why: 'keep 뒤에는 -ing가 와요. keep walking = 계속 걷다.', ko: '의사는 그에게 매일 아침 계속 걸으라고 했어요.', card: 'keep' },
    { id: 'gi-10', level: 2, text: 'The team plans ___ a new product next month.', choices: ['launching', 'to launch', 'launch'], answer: 'to launch', hint: 'plan은 앞으로 할 계획 → to.', why: 'plan 뒤에는 to + 동사원형이 와요.', ko: '그 팀은 다음 달에 신제품을 출시할 계획이에요.', card: 'plan' },
    { id: 'gi-11', level: 3, text: 'Because the weather was bad, the school postponed ___ the sports festival until next week.', choices: ['to hold', 'holding', 'hold', 'to have held'], answer: 'holding', hint: 'postpone의 짝꿍을 떠올려 보세요.', why: 'postpone 뒤에는 -ing. to have held 같은 완료형은 지텔프에서 거의 오답이에요.', ko: '날씨가 나빠서 학교는 체육대회 개최를 다음 주로 미뤘어요.', card: 'postpone' },
    { id: 'gi-12', level: 3, text: 'Kevin wants to lose weight, so he has decided ___ fast food completely.', choices: ['quitting', 'to quit', 'quit', 'having quit'], answer: 'to quit', hint: 'decide의 짝꿍은?', why: 'decide 뒤에는 to + 동사원형. decided to quit = 끊기로 결정했다.', ko: '케빈은 살을 빼고 싶어서 패스트푸드를 완전히 끊기로 했어요.', card: 'decide' },
    { id: 'gi-13', level: 3, text: 'Many people avoid ___ to crowded places during flu season.', choices: ['to go', 'going', 'go', 'to have gone'], answer: 'going', hint: 'avoid의 짝꿍은?', why: 'avoid 뒤에는 -ing. avoid going = 가는 것을 피하다.', ko: '독감 철에는 많은 사람들이 붐비는 곳에 가는 것을 피해요.', card: 'avoid' },
    { id: 'gi-14', level: 3, text: 'After a long discussion, the members agreed ___ the event to a larger hall.', choices: ['moving', 'to move', 'move', 'having moved'], answer: 'to move', hint: 'agree(동의하다)는 앞으로 할 일 → to.', why: 'agree 뒤에는 to + 동사원형이 와요.', ko: '긴 논의 끝에 회원들은 행사를 더 큰 홀로 옮기기로 동의했어요.', card: 'agree' },
    { id: 'gi-15', level: 4, text: 'Daniel has been feeling tired at work lately. His doctor said that he should get more rest and recommended ___ a short walk after lunch every day to refresh his mind.', choices: ['taking', 'to take', 'to have taken', 'having taken'], answer: 'taking', hint: 'recommend 바로 뒤에 목적어(사람) 없이 빈칸 → -ing.', why: 'recommend 뒤에 바로 동사가 오면 -ing 형태(recommend taking). 완료형(having taken, to have taken)은 오답이에요.', ko: '의사는 기분 전환을 위해 매일 점심 후 짧게 산책할 것을 권했어요.', card: 'recommend_ing' },
    { id: 'gi-16', level: 4, text: 'The city council has been receiving many complaints about traffic near the new stadium. To solve the problem, it has decided ___ a new bus route that goes directly to the stadium on game days.', choices: ['opening', 'to open', 'having opened', 'to have opened'], answer: 'to open', hint: '긴 문장이어도 빈칸 바로 앞 동사(decided)만 보세요.', why: 'decide 뒤에는 to + 동사원형. to have opened는 완료형이라 오답이에요.', ko: '시의회는 경기 날 경기장으로 바로 가는 새 버스 노선을 열기로 결정했어요.', card: 'decide' },
    { id: 'gi-17', level: 4, text: 'Lisa is preparing for an important job interview next week. She is so nervous that she cannot imagine ___ in front of the interviewers without making mistakes.', choices: ['to speak', 'speaking', 'having spoken', 'to have spoken'], answer: 'speaking', hint: 'imagine(상상하다)은 -ing 짝꿍.', why: 'imagine 뒤에는 -ing가 와요. imagine speaking = 말하는 것을 상상하다.', ko: '리사는 너무 긴장해서 면접관 앞에서 실수 없이 말하는 걸 상상조차 못 해요.', card: 'imagine' },
    { id: 'gi-18', level: 4, text: 'Since the concert tickets sold out in just ten minutes, many fans who failed ___ them are now looking for tickets online.', choices: ['getting', 'to get', 'having gotten', 'to have gotten'], answer: 'to get', hint: 'fail(~하지 못하다)은 to 짝꿍.', why: 'fail 뒤에는 to + 동사원형. failed to get = 구하지 못했다.', ko: '콘서트 표가 10분 만에 매진되어 표를 못 구한 팬들이 온라인에서 표를 찾고 있어요.', card: 'fail' },
  ],
}

/* ===================================================================== */
/* 2. 제안·요구 동사 + that + 주어 + 동사원형                              */
/* ===================================================================== */
const suggestDemand: Concept = {
  key: 'suggest_demand',
  title: '제안·요구 동사 + that + 동사원형',
  short: 'suggest that he go — 주어가 누구든 동사원형',
  explain: [
    '"~하라고 제안하다 / 요구하다 / 주장하다 / 추천하다" 같은 동사 뒤 that 문장에서는 동사를 항상 "동사원형"으로 써요.',
    '주어가 he여도 -s를 붙이지 않고, 과거 이야기여도 과거형을 쓰지 않아요. 원래 should가 있었는데 생략됐다고 생각하면 쉬워요. (that he should go → that he go)',
    '"It is important / necessary / essential that ~"처럼 "중요하다·필요하다" 형용사 뒤 that 문장도 똑같이 동사원형이에요.',
  ],
  formula: [
    'suggest · recommend · ask · demand · require · insist · request · propose · urge · advise',
    '+ that + 주어 + 동사원형',
    'It is important · necessary · essential · vital + that + 주어 + 동사원형',
    '부정은 not + 동사원형 (that he not sign)',
  ],
  examples: [
    { en: 'The teacher suggested that he study harder.', ko: '선생님은 그가 더 열심히 공부해야 한다고 제안했어요.' },
    { en: 'My boss demanded that I be on time.', ko: '상사는 내가 제시간에 와야 한다고 요구했어요.' },
    { en: 'It is important that she take a rest.', ko: '그녀가 쉬는 것이 중요해요.' },
  ],
  tip: '보기에서 동사원형(아무것도 안 붙은 형태)을 찾으면 끝! goes, went, will go는 모두 오답이에요.',
  recap: [
    '제안·요구 동사(suggest, demand, recommend…) 다음 that이 보이면',
    '→ that 뒤 동사는 무조건 "원래 모양"(동사원형)!',
    'he goes ✗ / he went ✗ / he go ✓',
  ],
  questions: [
    { id: 'sd-1', level: 1, text: 'She suggested that he ___ early.', choices: ['leave', 'leaves'], answer: 'leave', hint: 'suggest that 뒤 → 동사원형.', why: 'suggest that + 주어 + 동사원형. he여도 -s를 붙이지 않아요.', ko: '그녀는 그가 일찍 떠나야 한다고 제안했어요.', card: 'suggest_that' },
    { id: 'sd-2', level: 1, text: 'The doctor recommended that I ___ more water.', choices: ['drink', 'drank'], answer: 'drink', hint: 'recommend that 뒤 → 동사원형.', why: '과거(recommended) 이야기라도 that 뒤는 동사원형 drink예요.', ko: '의사는 내가 물을 더 마셔야 한다고 권했어요.', card: 'recommend_that' },
    { id: 'sd-3', level: 1, text: 'My mom asked that I ___ home by 10.', choices: ['come', 'came'], answer: 'come', hint: 'ask that 뒤 → 동사원형.', why: 'ask(요청하다) that + 주어 + 동사원형. came은 과거형이라 오답.', ko: '엄마는 내가 10시까지 집에 오라고 하셨어요.', card: 'ask_that' },
    { id: 'sd-4', level: 1, text: 'It is important that he ___ on time.', choices: ['be', 'is'], answer: 'be', hint: 'It is important that 뒤 → 동사원형.', why: 'be동사의 동사원형은 be예요. is는 오답.', ko: '그가 제시간에 오는 것이 중요해요.', card: 'important' },
    { id: 'sd-5', level: 1, text: 'The teacher insisted that every student ___ the book.', choices: ['bring', 'brings'], answer: 'bring', hint: 'insist that 뒤 → 동사원형.', why: 'insist(주장하다) that + 주어 + 동사원형. every student여도 -s 없이 bring.', ko: '선생님은 모든 학생이 책을 가져와야 한다고 주장했어요.', card: 'insist' },
    { id: 'sd-6', level: 2, text: 'The manager demanded that the report ___ by Friday.', choices: ['is finished', 'be finished', 'was finished'], answer: 'be finished', hint: '수동태도 동사원형 be로 시작해요.', why: 'demand that 뒤는 동사원형. 수동태라면 be + p.p. (be finished).', ko: '매니저는 보고서가 금요일까지 끝나야 한다고 요구했어요.', card: 'demand' },
    { id: 'sd-7', level: 2, text: "Jane's friend proposed that they ___ a picnic this weekend.", choices: ['have', 'has', 'had'], answer: 'have', hint: 'propose that 뒤 → 동사원형.', why: 'propose(제안하다) that + 주어 + 동사원형 have.', ko: '제인의 친구는 이번 주말에 소풍을 가자고 제안했어요.', card: 'propose' },
    { id: 'sd-8', level: 2, text: 'It is necessary that every worker ___ a safety helmet.', choices: ['wears', 'wear', 'wore'], answer: 'wear', hint: 'necessary that 뒤 → 동사원형.', why: 'It is necessary that + 주어 + 동사원형. every worker여도 wear.', ko: '모든 작업자는 안전모를 써야 해요.', card: 'necessary' },
    { id: 'sd-9', level: 2, text: 'The coach urged that the players ___ more rest before the final.', choices: ['get', 'gets', 'got'], answer: 'get', hint: 'urge(촉구하다) that 뒤 → 동사원형.', why: 'urge that + 주어 + 동사원형 get.', ko: '코치는 선수들이 결승 전에 더 쉬어야 한다고 촉구했어요.', card: 'urge' },
    { id: 'sd-10', level: 3, text: 'The customer requested that the hotel ___ her room to a quieter floor.', choices: ['changes', 'change', 'changed', 'will change'], answer: 'change', hint: 'request that 뒤 → 동사원형.', why: 'request(요청하다) that + 주어 + 동사원형. will change도 오답이에요.', ko: '그 손님은 호텔이 자기 방을 더 조용한 층으로 바꿔 달라고 요청했어요.', card: 'request' },
    { id: 'sd-11', level: 3, text: 'The new rule requires that all visitors ___ their ID cards at the front desk.', choices: ['show', 'shows', 'showed', 'are showing'], answer: 'show', hint: 'require that 뒤 → 동사원형.', why: 'require(요구하다) that + 주어 + 동사원형 show.', ko: '새 규칙에 따라 모든 방문객은 안내데스크에서 신분증을 보여 줘야 해요.', card: 'require' },
    { id: 'sd-12', level: 3, text: 'It is essential that the patient ___ the medicine twice a day.', choices: ['takes', 'will take', 'take', 'took'], answer: 'take', hint: 'essential that 뒤 → 동사원형.', why: 'It is essential that + 주어 + 동사원형 take.', ko: '환자는 반드시 하루 두 번 약을 먹어야 해요.', card: 'essential' },
    { id: 'sd-13', level: 3, text: 'My lawyer advised that I ___ anything without reading it carefully.', choices: ['not sign', "don't sign", "didn't sign", "won't sign"], answer: 'not sign', hint: '부정은 not + 동사원형.', why: 'advise that + 주어 + (should) not + 동사원형 → not sign.', ko: '변호사는 꼼꼼히 읽지 않고는 아무것도 서명하지 말라고 조언했어요.', card: 'advise' },
    { id: 'sd-14', level: 4, text: 'Michael has been working at the company since 2019. Last month, his manager recommended that he ___ for the senior position because of his excellent performance.', choices: ['applies', 'apply', 'applied', 'will apply'], answer: 'apply', hint: 'recommended that he ___ → 동사원형.', why: 'recommend that + 주어 + 동사원형. 과거 이야기(Last month)여도 applied가 아니라 apply.', ko: '지난달 매니저는 그의 뛰어난 성과 때문에 그가 선임 자리에 지원해야 한다고 권했어요.', card: 'recommend_that' },
    { id: 'sd-15', level: 4, text: 'Air pollution in the city has become so serious that many residents now suffer from breathing problems. Environmental groups are demanding that the government ___ stricter rules on factories and old diesel cars.', choices: ['makes', 'made', 'make', 'is making'], answer: 'make', hint: 'demanding that + 주어 + ?', why: 'demand that + 주어 + 동사원형 make. the government가 단수여도 -s 없음.', ko: '환경 단체들은 정부가 공장과 노후 경유차에 더 엄격한 규칙을 만들 것을 요구하고 있어요.', card: 'demand' },
    { id: 'sd-16', level: 4, text: "During yesterday's meeting, the CEO of Brightline Inc. talked about the company's falling sales. She insisted that every department ___ new ways to attract younger customers by the end of the year.", choices: ['finds', 'find', 'found', 'will find'], answer: 'find', hint: 'insisted that + 주어 + ?', why: 'insist that + 주어 + 동사원형 find. (여기서 insist는 "~해야 한다고 주장하다")', ko: 'CEO는 모든 부서가 연말까지 젊은 고객을 끌어올 새 방법을 찾아야 한다고 주장했어요.', card: 'insist' },
    { id: 'sd-17', level: 4, text: 'Before the hiking trip, the guide gave the group several safety instructions. He said it was vital that everyone ___ together and not leave the trail, even for a short time.', choices: ['stays', 'stayed', 'stay', 'will stay'], answer: 'stay', hint: 'vital(매우 중요한) that 뒤 → 동사원형.', why: 'it is/was vital that + 주어 + 동사원형 stay. 뒤의 not leave도 같은 이유로 동사원형이에요.', ko: '가이드는 모두가 함께 다니고 잠깐이라도 길을 벗어나지 않는 것이 매우 중요하다고 했어요.', card: 'vital' },
  ],
}

/* ===================================================================== */
/* 3. 가정법 과거                                                          */
/* ===================================================================== */
const subjPast: Concept = {
  key: 'subj_past',
  title: '가정법 과거',
  short: 'If + 과거동사, would + 동사원형 (지금 사실의 반대)',
  explain: [
    '"만약 지금 ~라면, ~할 텐데"처럼 지금 사실이 아닌 것을 상상할 때 써요.',
    'if 쪽에는 과거형 동사를 써요. be동사는 주어가 누구든 were를 써요. (If I were…)',
    '반대쪽에는 would / could / might + 동사원형을 써요.',
  ],
  formula: ['If + 주어 + 과거동사(were),', '주어 + would / could / might + 동사원형', 'if절에 과거동사 → 답은 would + 동사원형', '주절에 would + 동사원형 → if절 답은 과거동사'],
  examples: [
    { en: 'If I were rich, I would buy a house.', ko: '내가 부자라면 집을 살 텐데. (지금 부자가 아님)' },
    { en: 'If she studied more, she could pass the test.', ko: '그녀가 더 공부한다면 시험에 붙을 수 있을 텐데.' },
  ],
  tip: '빈칸 반대쪽 문장의 모양을 먼저 보세요. 짝이 정해져 있어요.',
  recap: ['짝꿍 공식 하나만 기억!', 'if + 과거동사  ↔  would + 동사원형', '"If I were you, I would…"를 소리 내어 3번 읽어 보세요.'],
  questions: [
    { id: 'sp-1', level: 1, text: 'If I ___ a bird, I would fly to you.', choices: ['were', 'am'], answer: 'were', hint: '주절에 would fly → if절은 과거(be는 were).', why: '가정법 과거에서 be동사는 주어와 상관없이 were.', ko: '내가 새라면 너에게 날아갈 텐데.' },
    { id: 'sp-2', level: 1, text: 'If he had a car, he ___ drive to work.', choices: ['would', 'will'], answer: 'would', hint: 'if절이 과거(had) → would.', why: 'if + 과거동사 ↔ would + 동사원형.', ko: '그에게 차가 있다면 차로 출근할 텐데.' },
    { id: 'sp-3', level: 1, text: 'If it ___ sunny today, we would go to the beach.', choices: ['were', 'is'], answer: 'were', hint: '주절에 would go.', why: '주절이 would + 동사원형이므로 if절은 과거(were).', ko: '오늘 날씨가 맑다면 해변에 갈 텐데.' },
    { id: 'sp-4', level: 1, text: 'If I knew her number, I ___ her.', choices: ['would call', 'will call'], answer: 'would call', hint: 'knew는 과거형.', why: 'if + 과거동사(knew) ↔ would + 동사원형(call).', ko: '그녀 번호를 안다면 전화할 텐데.' },
    { id: 'sp-5', level: 2, text: 'If Tom ___ more time, he would learn to play the guitar.', choices: ['has', 'had', 'have'], answer: 'had', hint: '주절 would learn → if절 과거.', why: 'would + 동사원형의 짝은 if + 과거동사(had).', ko: '톰에게 시간이 더 있다면 기타를 배울 텐데.' },
    { id: 'sp-6', level: 2, text: 'If we lived near the sea, we ___ swimming every day.', choices: ['will go', 'would go', 'went'], answer: 'would go', hint: 'lived(과거) → would + 동사원형.', why: 'if + 과거동사 ↔ would + 동사원형.', ko: '우리가 바다 근처에 산다면 매일 수영하러 갈 텐데.' },
    { id: 'sp-7', level: 2, text: 'If she were taller, she ___ the top shelf.', choices: ['could reach', 'can reach', 'reached'], answer: 'could reach', hint: 'were → could/would + 동사원형.', why: 'could + 동사원형도 가정법 과거의 주절이에요.', ko: '그녀가 키가 더 크다면 맨 위 선반에 손이 닿을 텐데.' },
    { id: 'sp-8', level: 3, text: 'If I ___ you, I would apologize to her right away.', choices: ['am', 'were', 'have been', 'had been'], answer: 'were', hint: '"내가 너라면" — 지금 사실의 반대.', why: '주절이 would apologize(동사원형)이므로 if절은 과거 were. had been은 가정법 과거완료라 오답.', ko: '내가 너라면 당장 그녀에게 사과할 텐데.' },
    { id: 'sp-9', level: 3, text: 'If the store opened earlier, more people ___ there before work.', choices: ['will shop', 'would shop', 'shop', 'would have shopped'], answer: 'would shop', hint: 'opened(과거) → ?', why: 'if + 과거동사 ↔ would + 동사원형. would have shopped는 과거완료의 짝이라 오답.', ko: '가게가 더 일찍 문을 연다면 더 많은 사람들이 출근 전에 쇼핑할 텐데.' },
    { id: 'sp-10', level: 3, text: 'Jenny is always busy. If she ___ a free day, she would spend it sleeping.', choices: ['has', 'will have', 'had', 'had had'], answer: 'had', hint: '주절 would spend → if절 과거.', why: 'would + 동사원형의 짝은 과거동사 had. had had는 과거완료라 오답.', ko: '제니는 늘 바빠요. 쉬는 날이 있다면 잠만 잘 텐데.' },
    { id: 'sp-11', level: 4, text: 'Ryan works at a small office far from his home and spends almost three hours a day on the subway. If he ___ closer to his office, he would have more time to exercise and study.', choices: ['lives', 'lived', 'had lived', 'will live'], answer: 'lived', hint: '주절 would have more time — would + 동사원형(have).', why: '주절이 would + 동사원형(have)이므로 if절은 과거 lived. "would have + 명사"를 would have p.p.로 착각하지 마세요.', ko: '라이언이 회사 가까이 산다면 운동하고 공부할 시간이 더 있을 텐데.' },
    { id: 'sp-12', level: 4, text: 'The new smartphone has many useful features, but it is too expensive for most students. If the company lowered the price, many more young people ___ it.', choices: ['will buy', 'would buy', 'would have bought', 'buy'], answer: 'would buy', hint: 'lowered(과거) → ?', why: 'if + 과거동사(lowered) ↔ would + 동사원형(buy).', ko: '회사가 가격을 낮춘다면 훨씬 더 많은 젊은이들이 그것을 살 텐데.' },
    { id: 'sp-13', level: 4, text: 'Emma does not speak Spanish, so she cannot talk easily with her new coworker from Mexico. If she ___ Spanish, she would be able to help him adjust to life in Korea.', choices: ['speaks', 'has spoken', 'spoke', 'had spoken'], answer: 'spoke', hint: '지금 스페인어를 못 함 → 현재 사실의 반대.', why: '주절 would be(동사원형) → if절 과거 spoke.', ko: '엠마가 스페인어를 한다면 그가 한국 생활에 적응하도록 도울 수 있을 텐데.' },
  ],
}

/* ===================================================================== */
/* 4. 가정법 과거완료                                                      */
/* ===================================================================== */
const subjPastPerfect: Concept = {
  key: 'subj_past_perfect',
  title: '가정법 과거완료',
  short: 'If + had p.p., would have p.p. (과거 사실의 반대)',
  explain: [
    '"그때 ~했더라면, ~했을 텐데"처럼 이미 지나간 일을 반대로 상상하거나 후회할 때 써요.',
    'if 쪽에는 had + p.p.(과거분사), 반대쪽에는 would / could / might + have + p.p.를 써요.',
    '가정법 과거와 헷갈리면, 문장에 yesterday, last week 같은 "지나간 때"가 있는지 보세요.',
  ],
  formula: ['If + 주어 + had p.p.,', '주어 + would / could / might + have p.p.', 'if절에 had p.p. → 답은 would have p.p.', '주절에 would have p.p. → if절 답은 had p.p.'],
  examples: [
    { en: 'If I had studied, I would have passed the test.', ko: '공부했더라면 시험에 붙었을 텐데. (실제로는 공부 안 함)' },
    { en: 'If she had left earlier, she could have caught the bus.', ko: '그녀가 더 일찍 나갔더라면 버스를 탈 수 있었을 텐데.' },
  ],
  tip: 'had p.p. ↔ would have p.p. — "have"가 양쪽에 다 들어간다고 기억하세요.',
  recap: ['지나간 일 후회 = had p.p. ↔ would have p.p.', '지금 상상 = 과거동사 ↔ would + 동사원형', '빈칸 반대편이 had p.p.면 답에도 have가 있어야 해요.'],
  questions: [
    { id: 'pp-1', level: 1, text: 'If I had studied, I ___ the test.', choices: ['would have passed', 'would pass'], answer: 'would have passed', hint: 'if절 had studied → would have p.p.', why: 'had p.p. ↔ would have p.p.', ko: '공부했더라면 시험에 붙었을 텐데.' },
    { id: 'pp-2', level: 1, text: 'If she ___ earlier, she would have caught the bus.', choices: ['had left', 'left'], answer: 'had left', hint: '주절 would have caught.', why: 'would have p.p.의 짝은 had p.p.', ko: '그녀가 더 일찍 나갔더라면 버스를 탔을 텐데.' },
    { id: 'pp-3', level: 1, text: 'If we had known, we ___ you.', choices: ['would have helped', 'will help'], answer: 'would have helped', hint: 'had known → ?', why: 'had p.p. ↔ would have p.p.', ko: '우리가 알았더라면 너를 도왔을 텐데.' },
    { id: 'pp-4', level: 2, text: 'If it ___ yesterday, the game would have been canceled.', choices: ['rained', 'had rained', 'has rained'], answer: 'had rained', hint: 'yesterday + would have been.', why: '주절이 would have p.p.이므로 if절은 had p.p.', ko: '어제 비가 왔더라면 경기는 취소되었을 텐데.' },
    { id: 'pp-5', level: 2, text: 'If he had taken the medicine, he ___ better sooner.', choices: ['would feel', 'would have felt', 'felt'], answer: 'would have felt', hint: 'had taken → ?', why: 'had p.p. ↔ would have p.p.', ko: '그가 약을 먹었더라면 더 빨리 나았을 텐데.' },
    { id: 'pp-6', level: 2, text: "If they ___ the map, they wouldn't have gotten lost.", choices: ['had checked', 'checked', 'have checked'], answer: 'had checked', hint: "wouldn't have gotten → ?", why: 'would not have p.p.의 짝은 had p.p.', ko: '그들이 지도를 확인했더라면 길을 잃지 않았을 텐데.' },
    { id: 'pp-7', level: 3, text: 'If Mina had saved more money last year, she ___ a trip to Japan in the summer.', choices: ['would take', 'would have taken', 'will take', 'took'], answer: 'would have taken', hint: 'had saved → ?', why: 'had p.p. ↔ would have p.p. would take는 가정법 과거의 짝이라 오답.', ko: '미나가 작년에 돈을 더 모았더라면 여름에 일본 여행을 갔을 텐데.' },
    { id: 'pp-8', level: 3, text: 'If the driver ___ more carefully, the accident would not have happened.', choices: ['drives', 'drove', 'had driven', 'would drive'], answer: 'had driven', hint: 'would not have happened → ?', why: '주절 would have p.p. → if절 had p.p.', ko: '운전자가 더 조심히 운전했더라면 사고는 나지 않았을 텐데.' },
    { id: 'pp-9', level: 3, text: "I didn't know about the sale. If I had heard about it, I ___ those shoes.", choices: ['would buy', 'will buy', 'would have bought', 'bought'], answer: 'would have bought', hint: 'had heard → ?', why: 'had p.p. ↔ would have p.p.', ko: '할인 소식을 들었더라면 그 신발을 샀을 텐데.' },
    { id: 'pp-10', level: 4, text: "Last Saturday, Chris missed his best friend's wedding because his flight was delayed by a storm. If the weather had been better, he ___ the ceremony and given a speech as planned.", choices: ['would attend', 'would have attended', 'attended', 'had attended'], answer: 'would have attended', hint: 'had been → ? (뒤의 given도 힌트)', why: 'if절 had been ↔ would have attended. 뒤의 "and given"도 would have에 이어지는 p.p.예요.', ko: '날씨가 좋았더라면 크리스는 결혼식에 참석해서 계획대로 축사를 했을 텐데.' },
    { id: 'pp-11', level: 4, text: 'The restaurant closed after only six months because few customers came. Experts say that if the owner ___ more money on advertising, the business would have survived.', choices: ['spent', 'had spent', 'would spend', 'has spent'], answer: 'had spent', hint: 'would have survived → ?', why: '주절 would have p.p. → if절 had p.p.', ko: '주인이 광고에 돈을 더 썼더라면 가게는 살아남았을 거라고 전문가들은 말해요.' },
    { id: 'pp-12', level: 4, text: 'Sophie forgot to save her file before her computer suddenly shut down, and she lost three hours of work. If she had saved it regularly, she ___ so much time.', choices: ['would not lose', 'would not have lost', 'did not lose', 'had not lost'], answer: 'would not have lost', hint: 'had saved → ?', why: 'had p.p. ↔ would not have p.p.', ko: '소피가 파일을 자주 저장했더라면 그렇게 많은 시간을 잃지 않았을 텐데.' },
  ],
}

/* ===================================================================== */
/* 5. 관계대명사 (who / which / whose)                                     */
/* ===================================================================== */
const relPronoun: Concept = {
  key: 'rel_pronoun',
  title: '관계대명사 (who · which · whose)',
  short: '사람 who, 사물 which, "~의" whose + 명사',
  explain: [
    '관계대명사는 두 문장을 하나로 이어 주는 "연결 단어"예요. 앞의 명사를 뒤에서 꾸며 줘요.',
    '앞 명사가 사람이면 who, 사물·동물이면 which를 써요.',
    '"그 사람(사물)의 ~"처럼 소유를 말할 때는 whose를 쓰고, whose 바로 뒤에는 꼭 명사가 와요. (whose car, whose son)',
    '콤마(,) 바로 뒤에는 that을 쓸 수 없어요. 콤마 뒤 사물이면 which예요.',
  ],
  formula: ['사람 + who + 동사', '사물 + which + 동사', '사람·사물 + whose + 명사 + 동사', ', (콤마) 뒤 that ✗ → which / who'],
  examples: [
    { en: 'I have a friend who lives in Busan.', ko: '나는 부산에 사는 친구가 있어요.' },
    { en: 'This is the book which I bought yesterday.', ko: '이것이 내가 어제 산 책이에요.' },
    { en: 'I met a woman whose son is a police officer.', ko: '나는 아들이 경찰인 여자를 만났어요.' },
  ],
  tip: '빈칸 바로 뒤가 명사(+동사)면 whose, 바로 뒤가 동사면 who / which예요.',
  recap: ['빈칸 뒤를 보세요!', '뒤에 바로 동사 → 사람 who / 사물 which', '뒤에 명사 + 동사 → whose (그 사람의 ~)'],
  questions: [
    { id: 'rp-1', level: 1, text: 'I have a friend ___ lives in Seoul.', choices: ['who', 'which'], answer: 'who', hint: 'friend는 사람.', why: '앞 명사가 사람이고 뒤에 바로 동사(lives) → who.', ko: '나는 서울에 사는 친구가 있어요.' },
    { id: 'rp-2', level: 1, text: 'This is the cake ___ my mom made.', choices: ['which', 'who'], answer: 'which', hint: 'cake는 사물.', why: '사물을 꾸밀 때는 which.', ko: '이건 엄마가 만든 케이크예요.' },
    { id: 'rp-3', level: 1, text: 'I know a man ___ car is red.', choices: ['whose', 'who'], answer: 'whose', hint: '빈칸 뒤에 명사(car)가 바로 와요.', why: '"그 남자의 차" → 소유 whose + 명사.', ko: '나는 차가 빨간색인 남자를 알아요.' },
    { id: 'rp-4', level: 1, text: 'She has a dog ___ name is Max.', choices: ['whose', 'which'], answer: 'whose', hint: '빈칸 뒤에 명사(name).', why: '"그 개의 이름" → whose name.', ko: '그녀에게는 이름이 맥스인 개가 있어요.' },
    { id: 'rp-5', level: 2, text: 'The student ___ won the contest is my cousin.', choices: ['who', 'which', 'whose'], answer: 'who', hint: '뒤에 바로 동사(won), 앞은 사람.', why: '사람 + 뒤에 동사 → who.', ko: '대회에서 우승한 학생은 내 사촌이에요.' },
    { id: 'rp-6', level: 2, text: 'The house ___ roof is blue belongs to my uncle.', choices: ['which', 'whose', 'who'], answer: 'whose', hint: '빈칸 뒤 명사(roof).', why: '"그 집의 지붕" → whose roof. whose는 사물에도 써요.', ko: '지붕이 파란 그 집은 삼촌 집이에요.' },
    { id: 'rp-7', level: 2, text: 'We visited the museum, ___ was built in 1900.', choices: ['that', 'which', 'who'], answer: 'which', hint: '콤마 뒤 + 사물.', why: '콤마 뒤에는 that을 못 써요. 사물이므로 which.', ko: '우리는 1900년에 지어진 그 박물관을 방문했어요.' },
    { id: 'rp-8', level: 3, text: 'The woman ___ bag was stolen called the police immediately.', choices: ['who', 'which', 'whose', 'that'], answer: 'whose', hint: '빈칸 뒤 bag(명사) + was stolen.', why: '"그 여자의 가방" → whose bag.', ko: '가방을 도둑맞은 여자는 즉시 경찰에 신고했어요.' },
    { id: 'rp-9', level: 3, text: 'The new phone, ___ has a bigger screen, will be released next month.', choices: ['that', 'which', 'who', 'what'], answer: 'which', hint: '콤마 사이 + 사물.', why: '콤마 뒤 사물 → which. that과 what은 콤마 뒤에 못 와요.', ko: '화면이 더 큰 그 새 휴대폰은 다음 달에 출시돼요.' },
    { id: 'rp-10', level: 3, text: 'Mr. Kim is the teacher ___ helped me prepare for the exam.', choices: ['which', 'whose', 'who', 'what'], answer: 'who', hint: '사람 + 뒤에 동사(helped).', why: '사람을 꾸미고 뒤에 동사 → who.', ko: '김 선생님은 내가 시험을 준비하도록 도와주신 선생님이에요.' },
    { id: 'rp-11', level: 4, text: 'Olivia Bennett is a popular writer from Canada. Her latest novel tells the story of a young detective ___ father disappeared mysteriously twenty years ago.', choices: ['who', 'which', 'whose', 'that'], answer: 'whose', hint: '빈칸 뒤 father(명사) + disappeared.', why: '"그 탐정의 아버지" → whose father.', ko: '그녀의 최신 소설은 20년 전 아버지가 의문스럽게 사라진 젊은 탐정의 이야기예요.' },
    { id: 'rp-12', level: 4, text: 'The Golden Gate Bridge is one of the most photographed bridges in the world. The bridge, ___ opened in 1937, connects San Francisco to Marin County.', choices: ['that', 'which', 'who', 'where'], answer: 'which', hint: '콤마 뒤 + 사물 + 동사(opened).', why: '콤마 뒤 사물 → which. where는 뒤에 완전한 문장이 와야 해요.', ko: '1937년에 개통한 그 다리는 샌프란시스코와 마린 카운티를 연결해요.' },
    { id: 'rp-13', level: 4, text: 'The police are looking for a man ___ was seen near the bank right before the robbery. Witnesses said he was wearing a black jacket and a cap.', choices: ['which', 'whose', 'who', 'what'], answer: 'who', hint: '사람 + 뒤에 동사(was seen).', why: '사람(a man) + 뒤에 바로 동사 → who.', ko: '경찰은 강도 사건 직전 은행 근처에서 목격된 남자를 찾고 있어요.' },
  ],
}

/* ===================================================================== */
/* 6. 접속사·접속부사                                                      */
/* ===================================================================== */
const conjunction: Concept = {
  key: 'conjunction',
  title: '접속사 · 접속부사',
  short: '앞뒤 문장의 관계(반대·결과·추가·조건)를 고르기',
  explain: [
    '빈칸 앞 문장과 뒤 문장이 어떤 관계인지 고르는 문제예요. 문법보다 "해석"이 중요해요.',
    '반대면 but / although / however, 결과면 so / therefore, 추가면 moreover, 조건이면 if / unless(~하지 않으면)예요.',
    'although, because, unless 같은 접속사 뒤에는 "주어 + 동사"가 오고, however, therefore 같은 접속부사는 보통 마침표 뒤 문장 맨 앞에서 콤마와 함께 써요.',
  ],
  formula: [
    '반대 : but · although · however · nevertheless',
    '결과 : so · therefore · consequently',
    '추가 : moreover · in addition',
    '조건 : if · unless(= if not) · otherwise(그렇지 않으면)',
    '이유 : because · since / 강조 : in fact / 예시 : for example',
  ],
  examples: [
    { en: 'It was raining. However, we went hiking.', ko: '비가 왔다. 하지만 우리는 등산을 갔다.' },
    { en: 'Although he was tired, he kept studying.', ko: '그는 피곤했지만 계속 공부했다.' },
    { en: 'You will miss the bus unless you hurry.', ko: '서두르지 않으면 버스를 놓칠 거야.' },
  ],
  tip: '빈칸 앞뒤를 한국어로 짧게 말해 보세요. "~했다. 그런데/그래서/게다가 ~했다" 중 무엇이 자연스러운가요?',
  recap: ['앞뒤 내용이 반대 → however / although', '앞이 원인, 뒤가 결과 → therefore / so', '같은 방향으로 더하기 → moreover'],
  questions: [
    { id: 'cj-1', level: 1, text: 'I was hungry, ___ I ate a sandwich.', choices: ['so', 'but'], answer: 'so', hint: '배고팠다 → 그래서 먹었다.', why: '원인 → 결과 관계이므로 so.', ko: '배가 고파서 샌드위치를 먹었어요.' },
    { id: 'cj-2', level: 1, text: 'She is rich, ___ she is not happy.', choices: ['but', 'so'], answer: 'but', hint: '부자인데 행복하지 않다 → 반대.', why: '앞뒤 내용이 반대 → but.', ko: '그녀는 부자지만 행복하지 않아요.' },
    { id: 'cj-3', level: 1, text: 'I stayed home ___ I was sick.', choices: ['because', 'although'], answer: 'because', hint: '아파서 집에 있었다 → 이유.', why: '뒤 문장이 이유 → because.', ko: '아파서 집에 있었어요.' },
    { id: 'cj-4', level: 1, text: 'It was cold. ___, we went swimming.', choices: ['However', 'Therefore'], answer: 'However', hint: '추웠는데 수영 → 반대.', why: '앞뒤 내용이 반대 → However.', ko: '추웠어요. 그런데도 우리는 수영하러 갔어요.' },
    { id: 'cj-5', level: 2, text: '___ he studied hard, he failed the test.', choices: ['Because', 'Although', 'Unless'], answer: 'Although', hint: '열심히 했는데 떨어졌다 → 반대.', why: '"~했지만" → Although.', ko: '그는 열심히 공부했지만 시험에 떨어졌어요.' },
    { id: 'cj-6', level: 2, text: 'The bridge was closed. ___, we had to take another road.', choices: ['Therefore', 'However', 'For example'], answer: 'Therefore', hint: '다리 폐쇄 → 그래서 다른 길.', why: '원인 → 결과 → Therefore.', ko: '다리가 폐쇄되어서 다른 길로 가야 했어요.' },
    { id: 'cj-7', level: 2, text: "You can't enter the building ___ you have an ID card.", choices: ['unless', 'because', 'so'], answer: 'unless', hint: '신분증이 없으면 못 들어간다.', why: 'unless = ~하지 않으면 (if not).', ko: '신분증이 없으면 건물에 들어갈 수 없어요.' },
    { id: 'cj-8', level: 3, text: 'Jake loves outdoor sports. ___, he goes hiking or cycling almost every weekend.', choices: ['However', 'In fact', 'Otherwise', 'Instead'], answer: 'In fact', hint: '좋아한다 → 실제로 거의 매주 한다(강조).', why: '앞 내용을 구체적으로 강조 → In fact(사실, 실제로).', ko: '제이크는 야외 스포츠를 좋아해요. 실제로 거의 매주 등산이나 자전거를 타요.' },
    { id: 'cj-9', level: 3, text: 'Please lock the door when you leave. ___, someone might break in.', choices: ['Moreover', 'Therefore', 'Otherwise', 'For example'], answer: 'Otherwise', hint: '잠그지 않으면 → 누가 들어올 수도.', why: 'Otherwise = 그렇지 않으면.', ko: '나갈 때 문을 잠그세요. 그렇지 않으면 누군가 침입할 수도 있어요.' },
    { id: 'cj-10', level: 3, text: 'Exercise improves your heart health. ___, it reduces stress and helps you sleep better.', choices: ['Moreover', 'However', 'Instead', 'Otherwise'], answer: 'Moreover', hint: '좋은 점 + 또 다른 좋은 점.', why: '같은 방향의 내용 추가 → Moreover(게다가).', ko: '운동은 심장 건강을 좋게 해요. 게다가 스트레스를 줄이고 잠도 잘 자게 해요.' },
    { id: 'cj-11', level: 4, text: 'Many people believe that drinking coffee is bad for health. ___, recent studies show that moderate coffee drinking may lower the risk of some diseases.', choices: ['Therefore', 'However', 'Similarly', 'For instance'], answer: 'However', hint: '해롭다고 믿는다 ↔ 연구는 이롭다고 한다.', why: '앞뒤 내용이 반대 → However.', ko: '많은 사람들이 커피가 해롭다고 믿어요. 하지만 최근 연구는 적당한 커피가 일부 질병 위험을 낮출 수 있다고 해요.' },
    { id: 'cj-12', level: 4, text: "The company's online sales grew quickly after it launched a mobile app. ___, it decided to close several of its physical stores to cut costs.", choices: ['Nevertheless', 'Consequently', 'Otherwise', 'Meanwhile'], answer: 'Consequently', hint: '온라인 매출 증가 → 그 결과 매장 정리.', why: '원인 → 결과 → Consequently(그 결과).', ko: '앱 출시 후 온라인 매출이 빠르게 늘었어요. 그 결과 비용을 줄이려고 매장 몇 곳을 닫기로 했어요.' },
    { id: 'cj-13', level: 4, text: 'Bees are very important to farming because they help plants produce fruit. ___ bees disappeared, the price of many fruits and vegetables would rise sharply.', choices: ['Unless', 'Although', 'If', 'Because'], answer: 'If', hint: '뒤에 would rise → 가정법.', why: '"벌이 사라진다면 ~할 것이다" → If. (disappeared ↔ would rise는 가정법 과거)', ko: '만약 벌이 사라진다면 많은 과일과 채소 가격이 급격히 오를 거예요.' },
  ],
}

/* ===================================================================== */
/* 7. 진행 시제                                                            */
/* ===================================================================== */
const tenseProgressive: Concept = {
  key: 'tense_progressive',
  title: '진행 시제 (현재·과거·미래진행)',
  short: '시간 단서를 보고 am/was/will be + -ing 고르기',
  explain: [
    '지텔프 시제 문제는 대부분 "진행형(be + -ing)"이 정답이에요. 시간을 알려 주는 단서만 찾으면 돼요.',
    '지금 하는 중(now, right now, at the moment, currently) → am / is / are + -ing',
    '과거 어느 순간에 하는 중이었음(when + 과거동사, at that time, yesterday at 3) → was / were + -ing',
    '미래 어느 순간에 하고 있을 것(tomorrow at 9, this time tomorrow, next Monday, when + 현재동사) → will be + -ing',
  ],
  formula: ['now · right now · at the moment → am/is/are + -ing', 'when + 과거동사 · at that time · while → was/were + -ing', 'tomorrow · next ~ · this time tomorrow → will be + -ing'],
  examples: [
    { en: 'I am studying now.', ko: '나는 지금 공부하는 중이에요.' },
    { en: 'When you called, I was taking a shower.', ko: '네가 전화했을 때 나는 샤워하는 중이었어.' },
    { en: 'At 9 tomorrow, I will be working.', ko: '내일 9시에 나는 일하고 있을 거예요.' },
  ],
  tip: '문장에서 시간 표현(now / when ~ed / tomorrow)에 동그라미를 치고 시작하세요.',
  recap: ['시간 단서 → 진행형 모양 결정!', 'now → is -ing', 'when + 과거 → was -ing', 'tomorrow → will be -ing'],
  questions: [
    { id: 'tp-1', level: 1, text: 'Look! The baby ___ now.', choices: ['is sleeping', 'slept'], answer: 'is sleeping', hint: 'Look! + now → 지금 진행 중.', why: 'now → 현재진행 is + -ing.', ko: '봐! 아기가 지금 자고 있어.' },
    { id: 'tp-2', level: 1, text: 'When you called me, I ___ dinner.', choices: ['was eating', 'am eating'], answer: 'was eating', hint: 'when + 과거동사(called).', why: '과거 어느 순간에 하던 중 → was + -ing.', ko: '네가 전화했을 때 나는 저녁을 먹고 있었어.' },
    { id: 'tp-3', level: 1, text: 'This time tomorrow, I ___ on the beach.', choices: ['will be lying', 'was lying'], answer: 'will be lying', hint: 'this time tomorrow → 미래.', why: '미래 어느 순간에 하고 있을 것 → will be + -ing.', ko: '내일 이맘때 나는 해변에 누워 있을 거야.' },
    { id: 'tp-4', level: 1, text: 'She ___ TV at the moment.', choices: ['is watching', 'watched'], answer: 'is watching', hint: 'at the moment = 지금.', why: 'at the moment → 현재진행.', ko: '그녀는 지금 TV를 보고 있어요.' },
    { id: 'tp-5', level: 2, text: 'When the phone rang, Tom ___ a shower.', choices: ['takes', 'was taking', 'will be taking'], answer: 'was taking', hint: 'when + rang(과거).', why: 'when + 과거동사 → 과거진행 was taking.', ko: '전화가 울렸을 때 톰은 샤워 중이었어요.' },
    { id: 'tp-6', level: 2, text: "Don't call me at 8 tonight. I ___ my favorite show then.", choices: ['will be watching', 'was watching', 'watched'], answer: 'will be watching', hint: 'at 8 tonight → 미래의 한 순간.', why: '미래의 특정 시점 → will be + -ing.', ko: '오늘 밤 8시엔 전화하지 마. 그때 좋아하는 프로를 보고 있을 거야.' },
    { id: 'tp-7', level: 2, text: 'Right now, my sister ___ for her exam in the library.', choices: ['studies', 'is studying', 'was studying'], answer: 'is studying', hint: 'Right now.', why: 'right now → 현재진행.', ko: '지금 언니는 도서관에서 시험공부를 하고 있어요.' },
    { id: 'tp-8', level: 3, text: 'While I ___ to work this morning, I saw a car accident.', choices: ['drive', 'am driving', 'was driving', 'will be driving'], answer: 'was driving', hint: 'saw(과거) + while.', why: '과거에 운전하던 중 → was driving.', ko: '오늘 아침 출근길에 운전하다가 교통사고를 봤어요.' },
    { id: 'tp-9', level: 3, text: 'Next Monday at 10 a.m., the new manager ___ a speech to all employees.', choices: ['gives', 'gave', 'will be giving', 'has given'], answer: 'will be giving', hint: 'Next Monday at 10 a.m.', why: '미래 특정 시점 → 미래진행 will be giving.', ko: '다음 주 월요일 오전 10시에 새 매니저가 전 직원에게 연설을 하고 있을 거예요.' },
    { id: 'tp-10', level: 3, text: 'Please be quiet. The students ___ an important exam in the next room right now.', choices: ['take', 'took', 'are taking', 'will take'], answer: 'are taking', hint: 'right now.', why: 'right now → 현재진행 are taking.', ko: '조용히 해 주세요. 학생들이 지금 옆 방에서 중요한 시험을 보고 있어요.' },
    { id: 'tp-11', level: 4, text: 'Jason is a nurse at a busy hospital. Yesterday, when the fire alarm suddenly went off, he ___ an elderly patient to the X-ray room, so he calmly guided her to the exit.', choices: ['took', 'was taking', 'is taking', 'has taken'], answer: 'was taking', hint: 'when + went off(과거).', why: '경보가 울린 순간 데려가던 중 → 과거진행 was taking.', ko: '어제 화재경보가 울렸을 때 제이슨은 노인 환자를 엑스레이실로 데려가던 중이었어요.' },
    { id: 'tp-12', level: 4, text: 'The famous band Silver Moon will begin its world tour next month. When the tour starts, the members ___ in a different city almost every night.', choices: ['perform', 'performed', 'will be performing', 'have performed'], answer: 'will be performing', hint: 'When the tour starts (미래 의미) + next month.', why: 'when + 현재동사(starts)는 미래를 뜻해요 → 미래진행 will be performing.', ko: '투어가 시작되면 멤버들은 거의 매일 밤 다른 도시에서 공연하고 있을 거예요.' },
    { id: 'tp-13', level: 4, text: 'Many people are worried about rising food prices. At the moment, the government ___ several plans to help low-income families buy groceries.', choices: ['reviews', 'reviewed', 'is reviewing', 'will have reviewed'], answer: 'is reviewing', hint: 'At the moment.', why: 'at the moment → 현재진행 is reviewing.', ko: '현재 정부는 저소득 가정의 장보기를 돕는 여러 계획을 검토하고 있어요.' },
  ],
}

/* ===================================================================== */
/* 8. 완료진행 시제                                                        */
/* ===================================================================== */
const tensePerfectProg: Concept = {
  key: 'tense_perfect_prog',
  title: '완료진행 시제',
  short: 'for/since 단서 → have been / had been / will have been -ing',
  explain: [
    '"얼마 동안 계속 해 오고 있다"를 말할 때 완료진행형을 써요. 단서는 for + 기간, since + 시작 시점이에요.',
    '기준이 지금이면 have/has been -ing, 기준이 과거의 한 순간(when/before + 과거동사)이면 had been -ing.',
    '기준이 미래(by the time + 현재동사, by next year)면 will have been -ing예요.',
  ],
  formula: ['since + 과거 시점 / for ~ now → have(has) been -ing', 'for 기간 + when/before + 과거동사 → had been -ing', 'by the time + 현재동사 / by + 미래 + for 기간 → will have been -ing'],
  examples: [
    { en: 'I have been studying English for two months.', ko: '나는 두 달째 영어를 공부하고 있어요.' },
    { en: 'She had been waiting for an hour when the bus came.', ko: '버스가 왔을 때 그녀는 한 시간째 기다리던 중이었어요.' },
    { en: 'By next year, I will have been working here for five years.', ko: '내년이면 나는 여기서 5년째 일하게 돼요.' },
  ],
  tip: 'for/since를 찾고 → 기준 시점이 지금/과거/미래 중 어디인지 확인하세요.',
  recap: ['for/since가 보이면 완료진행!', '지금까지 → have been -ing', '과거 어느 때까지 → had been -ing', '미래 어느 때까지 → will have been -ing'],
  questions: [
    { id: 'fp-1', level: 1, text: 'I ___ English since last year.', choices: ['have been studying', 'was studying'], answer: 'have been studying', hint: 'since + 과거 시점 → 지금까지.', why: 'since + 과거 시점 → 현재완료진행.', ko: '나는 작년부터 영어를 공부하고 있어요.' },
    { id: 'fp-2', level: 1, text: 'She ___ for an hour when the bus finally came.', choices: ['had been waiting', 'has been waiting'], answer: 'had been waiting', hint: 'when + came(과거).', why: '과거 시점까지 계속 → had been -ing.', ko: '버스가 마침내 왔을 때 그녀는 한 시간째 기다리고 있었어요.' },
    { id: 'fp-3', level: 1, text: 'By next June, he ___ here for ten years.', choices: ['will have been working', 'has been working'], answer: 'will have been working', hint: 'By next June → 미래 기준.', why: '미래 시점까지 계속 → will have been -ing.', ko: '내년 6월이면 그는 여기서 10년째 일하게 돼요.' },
    { id: 'fp-4', level: 2, text: 'Mike ___ the piano for five years now.', choices: ['plays', 'has been playing', 'had been playing'], answer: 'has been playing', hint: 'for five years now.', why: '지금까지 5년째 → 현재완료진행.', ko: '마이크는 5년째 피아노를 치고 있어요.' },
    { id: 'fp-5', level: 2, text: 'They ___ for three hours before they found the hotel.', choices: ['had been driving', 'have been driving', 'will have been driving'], answer: 'had been driving', hint: 'before + found(과거).', why: '과거 시점 이전부터 계속 → had been -ing.', ko: '그들은 호텔을 찾기 전까지 세 시간 동안 운전하고 있었어요.' },
    { id: 'fp-6', level: 2, text: 'By the time you arrive, we ___ for two hours.', choices: ['had been cooking', 'will have been cooking', 'have been cooking'], answer: 'will have been cooking', hint: 'By the time + arrive(현재형 = 미래 의미).', why: 'by the time + 현재동사 → 미래완료진행.', ko: '네가 도착할 때쯤이면 우리는 두 시간째 요리하고 있을 거야.' },
    { id: 'fp-7', level: 3, text: 'Ms. Lee ___ at this school since 2015, and she is now the head teacher.', choices: ['teaches', 'had been teaching', 'has been teaching', 'will have been teaching'], answer: 'has been teaching', hint: 'since 2015 + is now.', why: '2015년부터 지금까지 → has been teaching.', ko: '이 선생님은 2015년부터 이 학교에서 가르쳐 왔고 지금은 교장이에요.' },
    { id: 'fp-8', level: 3, text: 'The players ___ for nearly two hours when the rain stopped the game.', choices: ['have been playing', 'had been playing', 'will have been playing', 'are playing'], answer: 'had been playing', hint: 'when + stopped(과거).', why: '과거 순간까지 계속 → had been playing.', ko: '비로 경기가 중단되었을 때 선수들은 거의 두 시간째 경기 중이었어요.' },
    { id: 'fp-9', level: 3, text: 'By the end of this year, Ben ___ Korean for three years.', choices: ['has been learning', 'had been learning', 'will have been learning', 'is learning'], answer: 'will have been learning', hint: 'By the end of this year → 미래 기준.', why: '미래 시점까지 계속 → will have been learning.', ko: '올해 말이면 벤은 3년째 한국어를 배우게 돼요.' },
    { id: 'fp-10', level: 4, text: 'Hana finally passed her driving test last week. She ___ for the test for almost four months before she got her license, practicing every weekend with her father.', choices: ['has been preparing', 'had been preparing', 'will have been preparing', 'is preparing'], answer: 'had been preparing', hint: 'before she got(과거) + for four months.', why: '면허를 딴 과거 시점 이전부터 계속 → had been preparing.', ko: '하나는 면허를 따기 전까지 거의 넉 달 동안 시험을 준비해 왔어요.' },
    { id: 'fp-11', level: 4, text: 'The Han River Marathon is one of the oldest races in the city. By the time the next race is held in October, the event ___ for exactly fifty years.', choices: ['has been running', 'had been running', 'will have been running', 'is running'], answer: 'will have been running', hint: 'By the time + is held(현재형 = 미래).', why: 'by the time + 현재동사 → 미래완료진행 will have been running.', ko: '10월에 다음 대회가 열리면 이 행사는 정확히 50년째 이어지게 돼요.' },
    { id: 'fp-12', level: 4, text: 'Mr. Park started his own bakery right after he retired. He ___ bread for the neighborhood for over a decade now, and his shop has become a local favorite.', choices: ['had been baking', 'has been baking', 'will have been baking', 'bakes'], answer: 'has been baking', hint: 'for over a decade now.', why: '지금까지 10년 넘게 계속 → has been baking.', ko: '박 씨는 10년 넘게 동네를 위해 빵을 구워 왔고, 가게는 동네 명소가 되었어요.' },
  ],
}

/* ===================================================================== */
/* 9. 조동사                                                               */
/* ===================================================================== */
const modal: Concept = {
  key: 'modal',
  title: '조동사의 의미',
  short: 'can(능력) · must(의무·확신) · should(충고) · may(추측)',
  explain: [
    '조동사 문제는 문장의 "뜻"을 보고 고르는 문제예요.',
    '할 수 있다(능력·가능) → can / could, 반드시 해야 한다(의무·규칙) → must, ~하는 게 좋겠다(충고) → should.',
    '~일지도 모른다(약한 추측) → may / might, ~임에 틀림없다(강한 확신) → must.',
  ],
  formula: ['능력·가능 : can / could', '의무·규칙 : must', '충고 : should', '약한 추측 : may / might', '강한 확신 : must'],
  examples: [
    { en: 'Fish can swim.', ko: '물고기는 수영할 수 있어요.' },
    { en: 'You should see a doctor.', ko: '병원에 가 보는 게 좋겠어요.' },
    { en: 'It may rain tonight.', ko: '오늘 밤 비가 올지도 몰라요.' },
  ],
  tip: '빈칸에 각 조동사의 한국어 뜻을 넣어 읽어 보고 가장 자연스러운 것을 고르세요.',
  recap: ['뜻으로 고르기!', '규칙·법 → must', '조언 → should', '확실하지 않음 → may / might', '할 수 있음 → can'],
  questions: [
    { id: 'md-1', level: 1, text: 'You look tired. You ___ go to bed early.', choices: ['should', 'can'], answer: 'should', hint: '피곤해 보이니 → 충고.', why: '"~하는 게 좋겠다"는 충고 → should.', ko: '피곤해 보여. 일찍 자는 게 좋겠어.' },
    { id: 'md-2', level: 1, text: "Fish ___ swim, but they can't walk.", choices: ['can', 'must'], answer: 'can', hint: '능력.', why: '"~할 수 있다" 능력 → can.', ko: '물고기는 수영할 수 있지만 걸을 수는 없어요.' },
    { id: 'md-3', level: 1, text: "Drivers ___ stop at a red light. It's the law.", choices: ['must', 'may'], answer: 'must', hint: "It's the law → 의무.", why: '법·규칙 → must.', ko: '운전자는 빨간불에 반드시 멈춰야 해요. 법이에요.' },
    { id: 'md-4', level: 1, text: 'Take an umbrella. It ___ rain later.', choices: ['might', 'must'], answer: 'might', hint: '확실하지 않은 날씨 예측.', why: '약한 추측 → might.', ko: '우산 챙겨. 나중에 비가 올지도 몰라.' },
    { id: 'md-5', level: 2, text: 'He has worked for 12 hours. He ___ be very tired.', choices: ['must', 'can', 'should'], answer: 'must', hint: '12시간 일함 → 강한 확신.', why: '"~임에 틀림없다" → must.', ko: '그는 12시간을 일했어. 무척 피곤한 게 틀림없어.' },
    { id: 'md-6', level: 2, text: "I'm not sure, but Jane ___ be at the library.", choices: ['must', 'may', 'will'], answer: 'may', hint: "I'm not sure → 약한 추측.", why: '확실하지 않음 → may.', ko: '확실하진 않지만 제인은 도서관에 있을지도 몰라.' },
    { id: 'md-7', level: 2, text: 'When I was young, I ___ run very fast.', choices: ['could', 'should', 'must'], answer: 'could', hint: '과거의 능력.', why: '과거에 ~할 수 있었다 → could.', ko: '어렸을 때 나는 아주 빨리 달릴 수 있었어요.' },
    { id: 'md-8', level: 3, text: 'All passengers ___ wear seat belts during takeoff and landing.', choices: ['might', 'could', 'must', 'would'], answer: 'must', hint: '모든 승객의 규칙.', why: '규칙·의무 → must.', ko: '모든 승객은 이착륙 시 반드시 안전벨트를 매야 해요.' },
    { id: 'md-9', level: 3, text: 'If you have a fever, you ___ see a doctor as soon as possible.', choices: ['should', 'might', 'would', 'could have'], answer: 'should', hint: '열이 나면 → 조언.', why: '충고·조언 → should.', ko: '열이 나면 가능한 한 빨리 병원에 가는 게 좋아요.' },
    { id: 'md-10', level: 3, text: "The sky is getting dark. It ___ snow tonight, so let's leave early.", choices: ['must have', 'may', 'should have', 'would have'], answer: 'may', hint: '하늘이 어두워짐 → 가능성.', why: '앞으로 일어날지도 모르는 일 → may + 동사원형. have p.p. 형태는 과거에 대한 말이라 오답.', ko: '하늘이 어두워지고 있어. 오늘 밤 눈이 올지도 모르니 일찍 출발하자.' },
    { id: 'md-11', level: 4, text: 'Starting next month, the city library will be open until midnight on weekdays. This means that students ___ study there after their part-time jobs without worrying about closing time.', choices: ['must', 'should', 'can', 'might have'], answer: 'can', hint: '자정까지 연다 → 공부할 수 있다.', why: '가능·허락 → can. must(의무)는 뜻이 맞지 않아요.', ko: '다음 달부터 시립도서관이 평일 자정까지 열어서, 학생들은 아르바이트 후에도 그곳에서 공부할 수 있어요.' },
    { id: 'md-12', level: 4, text: 'The museum has strict rules to protect its old paintings. Visitors ___ not touch the artwork or use a camera flash inside the gallery.', choices: ['might', 'could', 'must', 'would'], answer: 'must', hint: 'strict rules → 금지.', why: '엄격한 규칙 → must not(~하면 안 된다).', ko: '박물관은 오래된 그림을 보호하기 위한 엄격한 규칙이 있어요. 관람객은 작품을 만지거나 플래시를 쓰면 안 돼요.' },
  ],
}

export const CURRICULUM: Concept[] = [
  gerundInf,
  suggestDemand,
  subjPast,
  subjPastPerfect,
  relPronoun,
  conjunction,
  tenseProgressive,
  tensePerfectProg,
  modal,
]

export const CONCEPT_MAP = new Map(CURRICULUM.map((c) => [c.key, c]))
export const QUESTION_MAP = new Map<string, Question & { skill: string }>(
  CURRICULUM.flatMap((c) => c.questions.map((q) => [q.id, { ...q, skill: c.key }] as const)),
)

/* ===================================================================== */
/* 암기 카드                                                               */
/* ===================================================================== */
const g = (word: string, ko: string, example: string): Card => ({
  key: word.replace(/\s/g, '_'),
  skill: 'gerund_inf',
  word,
  prompt: `${word} 뒤에는?`,
  choices: ['-ing (동명사)', 'to + 동사원형'],
  answer: '-ing (동명사)',
  example,
  ko,
})
const i = (word: string, ko: string, example: string): Card => ({
  key: word.replace(/\s/g, '_'),
  skill: 'gerund_inf',
  word,
  prompt: `${word} 뒤에는?`,
  choices: ['-ing (동명사)', 'to + 동사원형'],
  answer: 'to + 동사원형',
  example,
  ko,
})
const s = (key: string, word: string, ko: string, example: string): Card => ({
  key,
  skill: 'suggest_demand',
  word,
  prompt: `${word} that + 주어 + ?`,
  choices: ['동사원형 (go)', '-s/과거형 (goes/went)'],
  answer: '동사원형 (go)',
  example,
  ko,
})
const c = (key: string, word: string, meaning: string, wrong: string, example: string, ko: string): Card => ({
  key,
  skill: 'conjunction',
  word,
  prompt: `${word}의 뜻은?`,
  choices: [meaning, wrong],
  answer: meaning,
  example,
  ko,
})

export const CARDS: Card[] = [
  g('enjoy', '즐기다', 'I enjoy watching movies.'),
  g('consider', '고려하다', 'He is considering buying a car.'),
  g('avoid', '피하다', 'Avoid eating late at night.'),
  g('finish', '끝내다', 'She finished writing the report.'),
  g('postpone', '미루다', 'They postponed holding the meeting.'),
  g('keep', '계속하다', 'Keep walking every day.'),
  g('mind', '꺼리다', 'Do you mind opening the window?'),
  { ...g('recommend', '추천하다', 'The doctor recommended taking a walk.'), key: 'recommend_ing', prompt: 'recommend (바로 뒤에 동사) 뒤에는?' },
  g('imagine', '상상하다', 'I can’t imagine living without music.'),
  i('decide', '결정하다', 'She decided to study English.'),
  i('hope', '바라다', 'We hope to see you soon.'),
  i('want', '원하다', 'I want to pass the exam.'),
  i('plan', '계획하다', 'They plan to launch a new product.'),
  i('promise', '약속하다', 'He promised to call me.'),
  i('agree', '동의하다', 'They agreed to move the event.'),
  i('refuse', '거절하다', 'She refused to answer.'),
  i('fail', '~하지 못하다', 'Many fans failed to get tickets.'),
  s('suggest_that', 'suggest', '제안하다', 'She suggested that he leave early.'),
  s('recommend_that', 'recommend', '권하다', 'The doctor recommended that I drink more water.'),
  s('ask_that', 'ask', '요청하다', 'Mom asked that I come home by 10.'),
  s('demand', 'demand', '요구하다', 'They demanded that the government make new rules.'),
  s('require', 'require', '요구하다(규정)', 'The rule requires that visitors show ID.'),
  s('insist', 'insist', '주장하다', 'She insisted that every team find new ideas.'),
  s('request', 'request', '요청하다', 'He requested that the room be changed.'),
  s('propose', 'propose', '제안하다', 'They proposed that we have a picnic.'),
  s('urge', 'urge', '촉구하다', 'The coach urged that the players get more rest.'),
  s('advise', 'advise', '조언하다', 'My lawyer advised that I not sign it.'),
  s('important', 'It is important', '중요하다', 'It is important that he be on time.'),
  s('necessary', 'It is necessary', '필요하다', 'It is necessary that every worker wear a helmet.'),
  s('essential', 'It is essential', '필수적이다', 'It is essential that she take the medicine.'),
  s('vital', 'It is vital', '매우 중요하다', 'It is vital that everyone stay together.'),
  c('however', 'however', '그러나 (반대)', '그러므로 (결과)', 'It was cold. However, we went out.', '추웠다. 그러나 우리는 나갔다.'),
  c('therefore', 'therefore', '그러므로 (결과)', '게다가 (추가)', 'The road was closed. Therefore, we waited.', '길이 막혔다. 그래서 기다렸다.'),
  c('moreover', 'moreover', '게다가 (추가)', '그러나 (반대)', 'It is cheap. Moreover, it is fast.', '싸다. 게다가 빠르다.'),
  c('otherwise', 'otherwise', '그렇지 않으면', '그 결과', 'Hurry up. Otherwise, you will be late.', '서둘러. 그렇지 않으면 늦을 거야.'),
  c('unless', 'unless', '~하지 않으면', '~때문에', 'You can’t enter unless you have an ID.', '신분증이 없으면 못 들어간다.'),
  c('although', 'although', '비록 ~지만', '~때문에', 'Although he was tired, he studied.', '피곤했지만 공부했다.'),
  c('consequently', 'consequently', '그 결과', '그럼에도 불구하고', 'Sales grew. Consequently, they hired more staff.', '매출이 늘었다. 그 결과 직원을 더 뽑았다.'),
  c('in_fact', 'in fact', '사실은, 실제로 (강조)', '대신에', 'He loves sports. In fact, he runs every day.', '그는 운동을 좋아한다. 실제로 매일 달린다.'),
]

export const CARD_MAP = new Map(CARDS.map((x) => [x.key, x]))

export const LEVEL_LABEL: Record<number, string> = { 1: '기초 · 2지선다', 2: '기초 · 3지선다', 3: '응용 · 4지선다', 4: '실전형' }

/** 경찰 순경 공채 과목 (사실 확인: 순경 공채는 헌법·형사법·경찰학 필기 + 한국사·영어 검정제) */
export const SUBJECTS = [
  { key: 'english', name: '영어 (G-TELP Level 2)', kind: '검정제', ready: true },
  { key: 'history', name: '한국사 (한국사능력검정)', kind: '검정제', ready: false },
  { key: 'constitution', name: '헌법', kind: '필기', ready: false },
  { key: 'criminal', name: '형사법', kind: '필기', ready: false },
  { key: 'police', name: '경찰학', kind: '필기', ready: false },
  { key: 'fitness', name: '체력 (순환식 체력검사)', kind: '체력', ready: true },
] as const

/* ===================================================================== */
/* ChatGPT가 만든 추가 문제 (study_questions) 등록                          */
/* ===================================================================== */
export const EXPECTED_CHOICES: Record<number, number> = { 1: 2, 2: 3, 3: 4, 4: 4 }

export interface ExtraRow {
  id: string
  skill_key: string
  level: number
  text: string
  choices: unknown
  answer: string
  hint: string | null
  why: string
  ko: string | null
  card: string | null
  created_at: string
  batch?: string | null
}

/** 레벨 4 문제가 이만큼 이상 모인 배치는 '모의고사'로 취급 (응시 전에는 일반 학습에 섞지 않음) */
export const MOCK_MIN = 20
export const MOCK_SIZE = 26

export interface MockBatch {
  batch: string
  qids: string[] // 형식 검사를 통과한 레벨 4 문제
  createdAt: string
  taken: boolean
}

export interface ExtraResult {
  added: number
  bySkill: Record<string, number>
  today: number
  invalid: { id: string; reason: string; text: string }[]
  mockBatches: MockBatch[]
  heldBack: Set<string> // 아직 응시 전인 모의고사 문제 (일반 학습 제외)
}

/** DB 문제를 검사해 출제 풀에 넣음. 형식이 맞지 않는 문제는 출제하지 않고 목록으로 돌려줌 */
export function registerExtraQuestions(rows: ExtraRow[], today: string, takenBatches: Set<string> = new Set()): ExtraResult {
  for (const c of CURRICULUM) c.questions = c.questions.filter((q) => q.source !== 'gpt')
  for (const id of [...QUESTION_MAP.keys()]) if (id.startsWith('gpt-')) QUESTION_MAP.delete(id)
  const res: ExtraResult = { added: 0, bySkill: {}, today: 0, invalid: [], mockBatches: [], heldBack: new Set() }
  const byBatch = new Map<string, { qids: string[]; createdAt: string }>()
  const pending: { q: Question; c: Concept; batch: string | null }[] = []
  for (const r of rows) {
    const c = CONCEPT_MAP.get(r.skill_key)
    const choices = Array.isArray(r.choices) ? r.choices.map((x) => String(x).trim()) : []
    let reason = ''
    if (!c) reason = `알 수 없는 유형(${r.skill_key})`
    else if (choices.length !== EXPECTED_CHOICES[r.level]) reason = `레벨 ${r.level}은 보기 ${EXPECTED_CHOICES[r.level]}개여야 함 (현재 ${choices.length}개)`
    else if (new Set(choices).size !== choices.length) reason = '보기가 중복됨'
    else if (!choices.includes(r.answer.trim())) reason = '정답이 보기에 없음'
    else if ((r.text.match(/___/g) ?? []).length !== 1) reason = '빈칸(___)이 정확히 1개여야 함'
    if (reason || !c) {
      res.invalid.push({ id: r.id, reason, text: r.text })
      continue
    }
    const q: Question = {
      id: `gpt-${r.id}`,
      level: r.level as Question['level'],
      text: r.text,
      choices,
      answer: r.answer.trim(),
      hint: r.hint ?? '빈칸 앞뒤 단서를 찾아보세요.',
      why: r.why,
      ko: r.ko ?? undefined,
      card: r.card && CARD_MAP.has(r.card) ? r.card : undefined,
      source: 'gpt',
    }
    QUESTION_MAP.set(q.id, { ...q, skill: c.key })
    if (r.level === 4 && r.batch) {
      const b = byBatch.get(r.batch) ?? { qids: [], createdAt: r.created_at }
      b.qids.push(q.id)
      byBatch.set(r.batch, b)
    }
    pending.push({ q, c, batch: r.batch ?? null })
    res.added += 1
    res.bySkill[c.key] = (res.bySkill[c.key] ?? 0) + 1
    if (kstDateStr(new Date(r.created_at)) === today) res.today += 1
  }
  // 모의고사 배치 판별 → 응시 전이면 일반 학습 풀에서 제외 (미리 풀어 버리지 않게)
  for (const [batch, b] of byBatch) {
    if (b.qids.length < MOCK_MIN) continue
    const taken = takenBatches.has(batch)
    res.mockBatches.push({ batch, qids: b.qids, createdAt: b.createdAt, taken })
    if (!taken) for (const id of b.qids) res.heldBack.add(id)
  }
  res.mockBatches.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  for (const { q, c } of pending) if (!res.heldBack.has(q.id)) c.questions.push(q)
  return res
}

/** 아직 한 번도 풀지 않은 ChatGPT 문제 (만든 순서) — 우선 출제 */
export const FRESH_GPT: string[] = []
export function setFreshGpt(ids: string[]) {
  FRESH_GPT.splice(0, FRESH_GPT.length, ...ids)
}
/** 한 번이라도 푼 문제 (최근 120일) — 안 푼 문제를 먼저 출제 */
export const ANSWERED = new Set<string>()
export function setAnswered(ids: Iterable<string>) {
  ANSWERED.clear()
  for (const id of ids) ANSWERED.add(id)
}
export function markAnswered(id: string) {
  ANSWERED.add(id)
  const i = FRESH_GPT.indexOf(id)
  if (i >= 0) FRESH_GPT.splice(i, 1)
}
