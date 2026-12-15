// 사이트에 기본 탑재된 실전 모의고사 회차 (Claude 제작)
// DB(mock_rounds)에 같은 round_key가 있으면 DB 쪽을 쓰고 이 데이터는 건너뜀. 응시 기록은 mock_attempts(DB)에 저장.
// 같은 내용의 SQL: supabase/11_mock_claude-01.sql (DB로 옮기고 싶을 때만 실행)
import type { MockKeyRow, MockPassage, MockQuestion, MockRound } from './mockRound'

export interface BundledRound {
  round: MockRound
  passages: MockPassage[]
  questions: MockQuestion[]
  key: MockKeyRow[]
}

export const BUNDLED_ROUNDS: BundledRound[] = [
  {
    round: {
 "id": "bundled-claude-01",
 "round_key": "claude-01",
 "round_no": 3,
 "title": "G-TELP 실전 모의고사 3회 (Claude)",
 "exam_type": "gtelp_l2",
 "grammar_minutes": 20,
 "reading_minutes": 40,
 "description": "Claude가 만든 회차 · 문법 26문항 + 독해 4지문 28문항",
 "source": "claude",
 "active": true,
 "created_at": "2026-12-15T13:00:00+00:00",
 "updated_at": "2026-12-15T13:00:00+00:00"
},
    passages: [
 {
  "id": "bundled-claude-01-p1",
  "round_key": "claude-01",
  "passage_no": 1,
  "genre": "biography",
  "title": "HEDY LAMARR",
  "body": "Hedy Lamarr was an Austrian-born American actress who was one of the most famous film stars of Hollywood's golden age. Although she was celebrated mainly for her beauty during her lifetime, she is now best remembered as an inventor who helped develop a radio technology that is still used in wireless communication today.\n\nLamarr was born Hedwig Eva Maria Kiesler on November 9, 1914, in Vienna, Austria. Her father, a bank director, often took her on long walks and explained how machines such as streetcars and printing presses worked. These conversations sparked a lifelong curiosity about technology. As a teenager, however, she was drawn to acting, and she began appearing in European films in her late teens.\n\nIn 1937, Lamarr moved to the United States, where she signed a contract with the film studio MGM and took the stage name Hedy Lamarr. Her first American film, Algiers (1938), made her an instant star, and she went on to appear in many successful films, including Samson and Delilah (1949). Despite her fame, Lamarr grew frustrated that the studios valued her mostly for her looks, and she spent much of her free time working on inventions at home.\n\nDuring World War II, Lamarr learned that radio-controlled torpedoes could easily be jammed by the enemy, sending them off course. Together with her friend George Antheil, a composer, she came up with a system called \"frequency hopping.\" In this system, the radio signal between a ship and its torpedo would switch rapidly among 88 frequencies in a pattern known only to the sender and the receiver, making the signal very difficult to block. The pair received a patent for the idea in 1942, but the U.S. Navy did not adopt it during the war.\n\nYears later, the military began using similar technology, and the principle of rapidly changing frequencies eventually became an important part of modern wireless technologies, including Bluetooth. Lamarr received little recognition for her work until late in her life. In 1997, she and Antheil were honored with the Pioneer Award from the Electronic Frontier Foundation. Lamarr died on January 19, 2000, in Florida, and in 2014 she was inducted into the National Inventors Hall of Fame.",
  "translation": "헤디 라마르는 할리우드 황금기의 가장 유명한 영화배우 중 한 명이었던 오스트리아 태생의 미국 배우예요. 살아 있는 동안에는 주로 아름다움으로 찬사를 받았지만, 지금은 오늘날에도 무선 통신에 쓰이는 전파 기술의 개발을 도운 발명가로 가장 잘 기억돼요.\n\n라마르는 1914년 11월 9일 오스트리아 빈에서 헤트비히 에바 마리아 키슬러라는 이름으로 태어났어요. 은행장이던 아버지는 자주 딸과 긴 산책을 하며 전차나 인쇄기 같은 기계가 어떻게 작동하는지 설명해 주었어요. 이 대화가 기술에 대한 평생의 호기심에 불을 붙였어요. 하지만 십대 때 연기에 끌린 그녀는 10대 후반부터 유럽 영화에 출연하기 시작했어요.\n\n1937년 라마르는 미국으로 건너가 영화사 MGM과 계약하고 헤디 라마르라는 예명을 썼어요. 첫 미국 영화 '알제'(1938)로 단숨에 스타가 되었고, '삼손과 데릴라'(1949)를 비롯한 많은 흥행작에 출연했어요. 유명해졌지만, 라마르는 영화사들이 자신을 주로 외모로만 평가하는 데 좌절했고, 여가 시간 대부분을 집에서 발명에 몰두하며 보냈어요.\n\n제2차 세계대전 중 라마르는 무선 조종 어뢰가 적의 전파 방해를 쉽게 받아 항로를 벗어날 수 있다는 것을 알게 되었어요. 그녀는 작곡가인 친구 조지 앤타일과 함께 '주파수 도약'이라는 방식을 생각해 냈어요. 이 방식에서는 배와 어뢰 사이의 전파 신호가 송신자와 수신자만 아는 순서에 따라 88개 주파수 사이를 빠르게 바꿔 가므로 신호를 막기가 매우 어려워요. 두 사람은 1942년에 이 아이디어로 특허를 받았지만, 미 해군은 전쟁 중에 이를 채택하지 않았어요.\n\n몇 년 뒤 군은 비슷한 기술을 쓰기 시작했고, 주파수를 빠르게 바꾸는 원리는 결국 블루투스를 비롯한 현대 무선 기술의 중요한 부분이 되었어요. 라마르는 말년이 되어서야 업적을 인정받았어요. 1997년 그녀와 앤타일은 전자프런티어재단의 개척자상을 받았어요. 라마르는 2000년 1월 19일 플로리다에서 세상을 떠났고, 2014년 미국 발명가 명예의 전당에 올랐어요."
 },
 {
  "id": "bundled-claude-01-p2",
  "round_key": "claude-01",
  "passage_no": 2,
  "genre": "article",
  "title": "BRITISH COMPANIES TRY A FOUR-DAY WORKWEEK",
  "body": "What would happen if employees worked one day less every week without any cut in pay? In 2022, dozens of companies in the United Kingdom decided to find out. The six-month experiment, which ran from June to December, was described by its organizers as the largest trial of a four-day workweek ever conducted.\n\nThe trial involved 61 companies and around 2,900 workers from a wide range of industries, including online retailers, financial services firms, animation studios, and even a local fish-and-chip shop. It was organized by the nonprofit group 4 Day Week Global together with a British think tank and a campaign group, while researchers from universities in the U.K. and the U.S. measured the results. Companies were free to design their own schedules. Some closed their offices every Friday, while others gave employees different days off so that customers could still be served throughout the week.\n\nThe results, released in February 2023, surprised many skeptics. Company revenue stayed largely the same during the trial and even rose slightly, by an average of 1.4 percent among the firms that shared their financial data. Meanwhile, the number of sick days taken by employees fell by about 65 percent, and the number of workers who quit their jobs dropped by more than half compared to the same period in the previous year.\n\nMany employees also reported feeling better. A large share of them said that they experienced less burnout and fatigue, and many said that they finally had more time for exercise, hobbies, and their families. Some managers noted that their teams had found ways to work more efficiently, such as holding shorter meetings and cutting down on interruptions during the workday.\n\nPerhaps the clearest sign of the trial's success was what the companies decided to do afterward. Of the 61 companies that took part, 56 chose to continue the four-day week, and 18 of them made the change permanent. Critics, however, point out that the participating companies volunteered for the trial and may have been especially suited to a shorter week. They argue that more research is needed before the model can be applied to industries such as manufacturing or healthcare.",
  "translation": "직원들이 월급 삭감 없이 매주 하루씩 덜 일하면 어떻게 될까요? 2022년 영국의 수십 개 회사가 이를 알아보기로 했어요. 6월부터 12월까지 6개월간 진행된 이 실험은 주최 측에 의해 지금까지 실시된 주 4일 근무제 시험 중 가장 큰 규모로 소개되었어요.\n\n이 시험에는 온라인 소매업체, 금융 서비스 회사, 애니메이션 스튜디오, 심지어 동네 피시앤칩스 가게까지 다양한 업종의 61개 회사와 약 2,900명의 직원이 참여했어요. 비영리 단체 4 Day Week Global이 영국의 한 싱크탱크, 캠페인 단체와 함께 주관했고, 영국과 미국 대학의 연구진이 결과를 측정했어요. 회사들은 근무 일정을 자유롭게 정할 수 있었어요. 어떤 회사는 매주 금요일 사무실을 닫았고, 어떤 회사는 주중 내내 고객을 응대할 수 있도록 직원마다 쉬는 날을 다르게 정했어요.\n\n2023년 2월에 발표된 결과는 회의적이던 많은 사람을 놀라게 했어요. 시험 기간 동안 회사 매출은 거의 그대로였고, 재무 자료를 공유한 회사들에서는 평균 1.4% 소폭 증가했어요. 한편 직원들의 병가 일수는 약 65% 줄었고, 퇴사한 직원 수는 전년 같은 기간보다 절반 넘게 줄었어요.\n\n많은 직원이 몸과 마음이 나아졌다고 답했어요. 상당수는 번아웃과 피로가 줄었다고 했고, 운동·취미·가족을 위한 시간이 마침내 생겼다는 사람도 많았어요. 몇몇 관리자는 팀이 회의를 짧게 하고 근무 중 방해를 줄이는 등 더 효율적으로 일하는 방법을 찾았다고 말했어요.\n\n시험이 성공했다는 가장 분명한 증거는 아마 회사들이 그 뒤에 내린 결정일 거예요. 참여한 61개 회사 중 56곳이 주 4일 근무를 계속하기로 했고, 그중 18곳은 이를 영구적으로 바꿨어요. 하지만 비판하는 사람들은 참여 회사들이 스스로 지원했기 때문에 짧은 근무 주에 특히 잘 맞는 회사였을 수 있다고 지적해요. 이들은 제조업이나 의료 같은 업종에 이 방식을 적용하려면 더 많은 연구가 필요하다고 주장해요."
 },
 {
  "id": "bundled-claude-01-p3",
  "round_key": "claude-01",
  "passage_no": 3,
  "genre": "encyclopedia",
  "title": "AXOLOTL",
  "body": "The axolotl is a type of salamander that is native to the lakes and canals near Mexico City. Often called the \"Mexican walking fish,\" it is not actually a fish but an amphibian, a group of animals that also includes frogs and newts. The axolotl has become famous around the world for its unusual appearance and its remarkable ability to regrow lost body parts.\n\nUnlike most amphibians, which undergo metamorphosis and move from water to land as adults, the axolotl usually spends its entire life in water. It keeps many of its youthful features into adulthood, a condition known as neoteny. The most noticeable of these features are the feathery gills that stick out from both sides of its head, which allow it to breathe underwater. Adult axolotls typically grow to about 23 centimeters in length and come in several colors, including dark brown, gold, and pale pink.\n\nThe axolotl's ability to regenerate has made it a valuable subject for scientific research. If an axolotl loses a leg, it can grow a complete new one, including bones, muscles, and nerves, usually within a few weeks. It can also repair damage to its spinal cord, heart, and even parts of its brain. Scientists study the axolotl in the hope of learning how to help humans heal from serious injuries.\n\nThe name \"axolotl\" comes from Nahuatl, the language of the Aztecs, and it is often linked to Xolotl, an Aztec god of fire and lightning. According to legend, Xolotl transformed himself into an axolotl to escape being sacrificed. The animal was also an important source of food for the people who lived around the lakes of the Valley of Mexico.\n\nToday, although axolotls are common in aquariums and laboratories, they are critically endangered in the wild. Their natural habitat has shrunk dramatically because of the growth of Mexico City, and much of the remaining water has been polluted. In addition, non-native fish such as carp and tilapia, which were introduced into the lakes, eat young axolotls and compete with them for food. Conservation groups are now working with local farmers to create protected areas where axolotls can survive.",
  "translation": "아홀로틀은 멕시코시티 근처의 호수와 운하에 사는 도롱뇽의 한 종류예요. 흔히 '멕시코 걷는 물고기'라고 불리지만, 실제로는 물고기가 아니라 개구리·영원과 같은 양서류예요. 아홀로틀은 독특한 생김새와 잃어버린 신체 부위를 다시 자라게 하는 놀라운 능력으로 전 세계에 유명해졌어요.\n\n대부분의 양서류는 변태를 거쳐 다 자라면 물에서 땅으로 올라오지만, 아홀로틀은 보통 평생을 물속에서 보내요. 어릴 때의 특징을 어른이 되어서도 많이 간직하는데, 이를 유형성숙이라고 해요. 이런 특징 중 가장 눈에 띄는 것은 머리 양옆으로 튀어나온 깃털 같은 아가미로, 이 덕분에 물속에서 숨을 쉴 수 있어요. 다 자란 아홀로틀은 보통 길이가 23센티미터 정도이고, 짙은 갈색·금색·연분홍색 등 여러 색을 띠어요.\n\n아홀로틀의 재생 능력 덕분에 이 동물은 귀중한 과학 연구 대상이 되었어요. 다리를 잃으면 뼈·근육·신경까지 갖춘 완전한 새 다리를 보통 몇 주 안에 다시 자라게 할 수 있어요. 척수와 심장, 심지어 뇌의 일부 손상도 회복할 수 있어요. 과학자들은 사람이 심각한 부상에서 회복하도록 돕는 방법을 배우기를 바라며 아홀로틀을 연구해요.\n\n'아홀로틀'이라는 이름은 아즈텍인의 언어인 나우아틀어에서 왔고, 흔히 아즈텍의 불과 번개의 신 숄로틀과 연결돼요. 전설에 따르면 숄로틀은 제물로 바쳐지는 것을 피하려고 아홀로틀로 변신했어요. 아홀로틀은 멕시코 계곡의 호수 주변에 살던 사람들에게 중요한 식량이기도 했어요.\n\n오늘날 아홀로틀은 수족관과 실험실에서는 흔하지만 야생에서는 심각한 멸종 위기에 처해 있어요. 멕시코시티가 커지면서 자연 서식지가 크게 줄었고, 남은 물의 상당 부분도 오염되었어요. 게다가 호수에 들여온 잉어와 틸라피아 같은 외래 물고기가 어린 아홀로틀을 잡아먹고 먹이를 두고 경쟁해요. 보호 단체들은 지금 현지 농민들과 함께 아홀로틀이 살아남을 수 있는 보호 구역을 만들고 있어요."
 },
 {
  "id": "bundled-claude-01-p4",
  "round_key": "claude-01",
  "passage_no": 4,
  "genre": "letter",
  "title": "A LETTER TO A CUSTOMER",
  "body": "Dear Ms. Wells,\n\nThank you for your recent order of the Harmon oak dining table and six matching chairs from Greenwood Furniture. We are writing to let you know that your order, which was originally scheduled for delivery on March 14, will be delayed by approximately three weeks.\n\nThe delay is due to a shortage of the oak wood that our craftsmen use for this collection. Our main supplier in Oregon experienced severe flooding last month, which damaged a large portion of its stock. We have since found a new supplier, and production of your furniture will resume as soon as the wood arrives at our workshop next week.\n\nWe understand that this news may be disappointing, especially if you were planning to use the furniture for a special occasion. To make up for the inconvenience, we would like to offer you two options. First, you may keep your original order and receive a refund of 15 percent of the total price once the furniture is delivered. Alternatively, you may cancel your order and receive a full refund within five business days.\n\nIf you choose to keep your order, there is no need for you to take any action. We will contact you to arrange a new delivery date once your furniture is ready. If you wish to cancel, please call our customer service team at 555-0148 or reply to this letter by March 10.\n\nWe sincerely apologize for this delay and appreciate your patience. At Greenwood Furniture, we are committed to making furniture of the highest quality, and we do not want to rush the process at the expense of the craftsmanship that you expect from us.\n\nSincerely,\nDaniel Brooks\nCustomer Relations Manager\nGreenwood Furniture",
  "translation": "웰스 님께\n\n그린우드 가구에서 하먼 오크 식탁과 같은 디자인의 의자 6개를 최근 주문해 주셔서 감사합니다. 원래 3월 14일 배송 예정이던 주문이 약 3주 늦어지게 되었음을 알려 드리려고 편지를 드립니다.\n\n배송 지연은 저희 장인들이 이 제품군에 쓰는 오크 목재가 부족해졌기 때문입니다. 오리건주에 있는 주 공급업체가 지난달 심한 홍수를 겪어 재고의 상당 부분이 손상되었습니다. 저희는 그 뒤 새 공급업체를 찾았고, 다음 주 목재가 작업장에 도착하는 대로 고객님 가구의 제작을 다시 시작할 예정입니다.\n\n특별한 행사에 가구를 쓰실 계획이셨다면 이 소식이 더욱 실망스러우실 것으로 압니다. 불편을 보상해 드리고자 두 가지 선택지를 드립니다. 첫째, 원래 주문을 유지하시고 가구를 받으신 뒤 전체 금액의 15%를 환불받으실 수 있습니다. 또는 주문을 취소하시고 영업일 기준 5일 안에 전액 환불받으실 수 있습니다.\n\n주문을 유지하신다면 따로 하실 일은 없습니다. 가구가 준비되면 새 배송 날짜를 정하기 위해 연락드리겠습니다. 취소를 원하시면 3월 10일까지 고객 서비스팀(555-0148)으로 전화하시거나 이 편지에 답장해 주십시오.\n\n배송 지연에 대해 진심으로 사과드리며, 기다려 주셔서 감사합니다. 그린우드 가구는 최고 품질의 가구를 만드는 데 전념하고 있으며, 고객님께서 기대하시는 장인 정신을 해치면서까지 작업을 서두르고 싶지 않습니다.\n\n진심을 담아,\n대니얼 브룩스\n고객관리 매니저\n그린우드 가구"
 }
],
    questions: [
 {
  "id": "bundled-claude-01-g1",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 1,
  "passage_no": null,
  "qtype": "tense_progressive",
  "stem": "Ms. Oh cannot take your call right now. She ___ a job applicant in the conference room, but she will call you back as soon as she is finished.",
  "choices": [
   "interviewed",
   "has interviewed",
   "is interviewing",
   "will interview"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g2",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 2,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "Because the price of building materials has risen sharply, the city council has delayed ___ the new public library until next spring.",
  "choices": [
   "constructing",
   "to construct",
   "having constructed",
   "to have constructed"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g3",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 3,
  "passage_no": null,
  "qtype": "subj_past",
  "stem": "Daniel loves animals, but his apartment building does not allow pets. If he ___ in a house with a yard, he would adopt a dog from the local animal shelter.",
  "choices": [
   "lives",
   "lived",
   "had lived",
   "would live"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g4",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 4,
  "passage_no": null,
  "qtype": "conjunction",
  "stem": "Online reviews can help shoppers choose good products. ___, some reviews are written by people who are paid by the companies themselves, so shoppers should read them carefully.",
  "choices": [
   "Therefore",
   "Similarly",
   "For example",
   "However"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g5",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 5,
  "passage_no": null,
  "qtype": "tense_perfect_prog",
  "stem": "The Korean national volleyball team ___ for next month's world championship since early September. The coach says that the players are in the best shape of their careers.",
  "choices": [
   "is preparing",
   "has been preparing",
   "had been preparing",
   "will have been preparing"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g6",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 6,
  "passage_no": null,
  "qtype": "suggest_demand",
  "stem": "Several customers have slipped on the wet floor near the entrance of the supermarket. The store manager has insisted that a warning sign ___ there whenever the floor is being cleaned.",
  "choices": [
   "is placed",
   "was placed",
   "be placed",
   "will be placed"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g7",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 7,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "When Mr. Brown was asked about the missing documents at the meeting, he denied ___ them from the office. He said that he had not even entered the room that day.",
  "choices": [
   "to take",
   "taking",
   "to be taking",
   "to have taken"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g8",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 8,
  "passage_no": null,
  "qtype": "subj_past_perfect",
  "stem": "Jiwoo arrived at the theater ten minutes after the musical had started, and the staff did not let her in until the intermission. If she ___ an earlier bus, she would have seen the opening scene.",
  "choices": [
   "had taken",
   "took",
   "would take",
   "has taken"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g9",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 9,
  "passage_no": null,
  "qtype": "rel_pronoun",
  "stem": "The Colosseum in Rome, ___, could hold tens of thousands of spectators. Today, it is one of the most visited tourist sites in Italy.",
  "choices": [
   "that was completed nearly 2,000 years ago",
   "which was completed nearly 2,000 years ago",
   "who was completed nearly 2,000 years ago",
   "where was completed nearly 2,000 years ago"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g10",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 10,
  "passage_no": null,
  "qtype": "tense_progressive",
  "stem": "Last Saturday, Mr. Choi ___ his car through a quiet neighborhood when a small boy suddenly ran into the street after a ball. Fortunately, he stopped just in time.",
  "choices": [
   "will drive",
   "is driving",
   "has driven",
   "was driving"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g11",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 11,
  "passage_no": null,
  "qtype": "modal",
  "stem": "Visitors to the National Museum of Korea ___ take photos in most of the galleries. However, flash photography is not allowed because it can damage old paintings.",
  "choices": [
   "must",
   "may",
   "should",
   "would"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g12",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 12,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "After spending three years abroad, Minseo is excited to return to Korea. She has arranged ___ her old friends for dinner the day after she arrives.",
  "choices": [
   "meeting",
   "having met",
   "to meet",
   "to have met"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g13",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 13,
  "passage_no": null,
  "qtype": "subj_past",
  "stem": "Most employees at Daon Tech eat lunch at their desks because there is no cafeteria in the building. If the company ___ a cafeteria, employees would enjoy a proper meal together.",
  "choices": [
   "builds",
   "had built",
   "built",
   "will build"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g14",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 14,
  "passage_no": null,
  "qtype": "tense_perfect_prog",
  "stem": "By the time the ambulance finally arrived, a volunteer ___ CPR on the injured man for nearly ten minutes. Doctors later said that her quick action had saved his life.",
  "choices": [
   "had been performing",
   "has been performing",
   "will have been performing",
   "is performing"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g15",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 15,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "Many customers complained that the new menu at Bella Pasta was too expensive. As a result, the restaurant has discontinued ___ its premium lunch set and returned to its original prices.",
  "choices": [
   "to offer",
   "having offered",
   "to have offered",
   "offering"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g16",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 16,
  "passage_no": null,
  "qtype": "subj_past_perfect",
  "stem": "Rion Electronics' new smartphone sold poorly because it was released in the same week as a competitor's model. Had the company launched it a month earlier, it ___ many more units.",
  "choices": [
   "would sell",
   "will have sold",
   "had sold",
   "would have sold"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g17",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 17,
  "passage_no": null,
  "qtype": "suggest_demand",
  "stem": "The air quality in the city has been very poor all week. Health officials recommend that elderly people and children ___ indoors as much as possible until the fine dust levels drop.",
  "choices": [
   "stay",
   "stays",
   "stayed",
   "are staying"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g18",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 18,
  "passage_no": null,
  "qtype": "tense_progressive",
  "stem": "The annual company picnic will be held at Hangang Park next Friday. While employees are enjoying their lunch, a famous magician ___ tricks on the main stage.",
  "choices": [
   "performed",
   "has performed",
   "will be performing",
   "was performing"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g19",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 19,
  "passage_no": null,
  "qtype": "conjunction",
  "stem": "___ the new subway line opens next year, the travel time from the suburbs to downtown will be cut in half.",
  "choices": [
   "Once",
   "Although",
   "Unless",
   "Even if"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g20",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 20,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "Jason has been feeling stressed since he started his new job. He hesitates ___ his manager for help because he does not want to look incompetent.",
  "choices": [
   "asking",
   "having asked",
   "to have asked",
   "to ask"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g21",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 21,
  "passage_no": null,
  "qtype": "subj_past",
  "stem": "The city art museum is closed on Mondays, which is the only day off for many restaurant workers. Were the museum to open on Mondays, more of these workers ___ it.",
  "choices": [
   "would visit",
   "will visit",
   "would have visited",
   "visit"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g22",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 22,
  "passage_no": null,
  "qtype": "rel_pronoun",
  "stem": "Ms. Taylor, ___, has been invited to speak at an international technology conference in Seoul next month.",
  "choices": [
   "who her company developed a popular translation app",
   "whose company developed a popular translation app",
   "which company developed a popular translation app",
   "that company developed a popular translation app"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g23",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 23,
  "passage_no": null,
  "qtype": "tense_perfect_prog",
  "stem": "Mr. Park started teaching science at Hanbit Middle School in 1999. By the time he retires in 2027, he ___ there for twenty-eight years.",
  "choices": [
   "has been teaching",
   "had been teaching",
   "is teaching",
   "will have been teaching"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g24",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 24,
  "passage_no": null,
  "qtype": "modal",
  "stem": "The bridge over the river is being repaired and is closed to all vehicles. Drivers who want to reach the other side ___ take a 20-minute detour through the next town.",
  "choices": [
   "might",
   "must",
   "would",
   "shall"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g25",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 25,
  "passage_no": null,
  "qtype": "subj_past_perfect",
  "stem": "The farmers did not expect the heavy frost last April, and they lost most of their apple blossoms. If they ___ the frost warning, they would have covered the young trees.",
  "choices": [
   "heard",
   "would hear",
   "had heard",
   "have heard"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-g26",
  "round_key": "claude-01",
  "section": "grammar",
  "number": 26,
  "passage_no": null,
  "qtype": "gerund_inf",
  "stem": "The comedian's new show is so funny that even the most serious members of the audience cannot help ___ out loud.",
  "choices": [
   "to laugh",
   "having laughed",
   "laughing",
   "to have laughed"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-r1",
  "round_key": "claude-01",
  "section": "reading",
  "number": 1,
  "passage_no": 1,
  "qtype": "main_idea",
  "stem": "What is Hedy Lamarr best known for today?",
  "choices": [
   "starring in the first film ever made by MGM",
   "helping to develop a technology used in modern wireless communication",
   "designing new torpedoes for the U.S. Navy",
   "being the first actress to win an award for science"
  ],
  "vocab_word": null,
  "paragraph_no": 1
 },
 {
  "id": "bundled-claude-01-r2",
  "round_key": "claude-01",
  "section": "reading",
  "number": 2,
  "passage_no": 1,
  "qtype": "detail",
  "stem": "How did Lamarr first become interested in technology?",
  "choices": [
   "by working in a printing factory as a teenager",
   "by studying engineering at a university in Vienna",
   "by talking with her father about how machines worked",
   "by repairing streetcars with her friends"
  ],
  "vocab_word": null,
  "paragraph_no": 2
 },
 {
  "id": "bundled-claude-01-r3",
  "round_key": "claude-01",
  "section": "reading",
  "number": 3,
  "passage_no": 1,
  "qtype": "detail",
  "stem": "Why did Lamarr feel frustrated while working in Hollywood?",
  "choices": [
   "because the studios mainly appreciated her appearance",
   "because she was given only small roles in films",
   "because her films failed to attract large audiences",
   "because she was not allowed to use her real name"
  ],
  "vocab_word": null,
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r4",
  "round_key": "claude-01",
  "section": "reading",
  "number": 4,
  "passage_no": 1,
  "qtype": "detail",
  "stem": "What problem was the frequency-hopping system designed to solve?",
  "choices": [
   "Torpedoes were too slow to reach enemy ships.",
   "Ships could not communicate over long distances.",
   "Radio equipment was too expensive to make during the war.",
   "The enemy could block the radio signals that guided torpedoes."
  ],
  "vocab_word": null,
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r5",
  "round_key": "claude-01",
  "section": "reading",
  "number": 5,
  "passage_no": 1,
  "qtype": "not_true",
  "stem": "Which of the following is NOT true about Lamarr's invention?",
  "choices": [
   "It was widely used by the U.S. Navy during World War II.",
   "It was developed with the help of a composer.",
   "It used a signal that switched among many frequencies.",
   "It received a patent in the early 1940s."
  ],
  "vocab_word": null,
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r6",
  "round_key": "claude-01",
  "section": "reading",
  "number": 6,
  "passage_no": 1,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, sparked means ___.",
  "choices": [
   "warned",
   "triggered",
   "blocked",
   "flashed"
  ],
  "vocab_word": "sparked",
  "paragraph_no": 2
 },
 {
  "id": "bundled-claude-01-r7",
  "round_key": "claude-01",
  "section": "reading",
  "number": 7,
  "passage_no": 1,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, adopt means ___.",
  "choices": [
   "raise",
   "praise",
   "use",
   "copy"
  ],
  "vocab_word": "adopt",
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r8",
  "round_key": "claude-01",
  "section": "reading",
  "number": 8,
  "passage_no": 2,
  "qtype": "main_idea",
  "stem": "What is the article mainly about?",
  "choices": [
   "a law that requires British companies to shorten the workweek",
   "the results of a large experiment with a shorter workweek",
   "a debate over whether employees should receive higher pay",
   "the reasons why British workers often take sick days"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-r9",
  "round_key": "claude-01",
  "section": "reading",
  "number": 9,
  "passage_no": 2,
  "qtype": "detail",
  "stem": "According to the second paragraph, how were the work schedules set during the trial?",
  "choices": [
   "All of the companies closed their offices on Fridays.",
   "The researchers chose one schedule for every company.",
   "Each company decided for itself how to arrange the days off.",
   "Only managers were allowed to work four days a week."
  ],
  "vocab_word": null,
  "paragraph_no": 2
 },
 {
  "id": "bundled-claude-01-r10",
  "round_key": "claude-01",
  "section": "reading",
  "number": 10,
  "passage_no": 2,
  "qtype": "detail",
  "stem": "What happened to company revenue during the trial?",
  "choices": [
   "It fell sharply at most of the companies.",
   "It doubled among the firms that shared their data.",
   "It could not be measured at all.",
   "It changed little but rose slightly on average."
  ],
  "vocab_word": null,
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r11",
  "round_key": "claude-01",
  "section": "reading",
  "number": 11,
  "passage_no": 2,
  "qtype": "inference",
  "stem": "Why most likely did fewer workers quit their jobs during the trial?",
  "choices": [
   "because they were happier with their balance between work and life",
   "because the companies raised their salaries",
   "because it was hard to find new jobs during the trial",
   "because the trial did not allow workers to leave for six months"
  ],
  "vocab_word": null,
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r12",
  "round_key": "claude-01",
  "section": "reading",
  "number": 12,
  "passage_no": 2,
  "qtype": "not_true",
  "stem": "Which of the following is NOT mentioned as a result reported during the trial?",
  "choices": [
   "fewer sick days taken by employees",
   "more time for hobbies and family",
   "shorter and more efficient meetings",
   "higher salaries for most employees"
  ],
  "vocab_word": null,
  "paragraph_no": null
 },
 {
  "id": "bundled-claude-01-r13",
  "round_key": "claude-01",
  "section": "reading",
  "number": 13,
  "passage_no": 2,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, skeptics means ___.",
  "choices": [
   "doubters",
   "supporters",
   "reporters",
   "customers"
  ],
  "vocab_word": "skeptics",
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r14",
  "round_key": "claude-01",
  "section": "reading",
  "number": 14,
  "passage_no": 2,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, suited means ___.",
  "choices": [
   "dressed",
   "appropriate",
   "opposed",
   "accustomed"
  ],
  "vocab_word": "suited",
  "paragraph_no": 5
 },
 {
  "id": "bundled-claude-01-r15",
  "round_key": "claude-01",
  "section": "reading",
  "number": 15,
  "passage_no": 3,
  "qtype": "main_idea",
  "stem": "What is the axolotl famous for?",
  "choices": [
   "its ability to live both on land and in water",
   "its role as the national symbol of Mexico",
   "its rapid increase in population",
   "its unusual appearance and ability to regrow body parts"
  ],
  "vocab_word": null,
  "paragraph_no": 1
 },
 {
  "id": "bundled-claude-01-r16",
  "round_key": "claude-01",
  "section": "reading",
  "number": 16,
  "passage_no": 3,
  "qtype": "detail",
  "stem": "How is the axolotl different from most amphibians?",
  "choices": [
   "It usually lives in water for its entire life.",
   "It has no gills when it is young.",
   "It can survive only in salt water.",
   "It changes color as it grows older."
  ],
  "vocab_word": null,
  "paragraph_no": 2
 },
 {
  "id": "bundled-claude-01-r17",
  "round_key": "claude-01",
  "section": "reading",
  "number": 17,
  "passage_no": 3,
  "qtype": "detail",
  "stem": "Why do scientists study the axolotl?",
  "choices": [
   "to stop it from spreading to other lakes",
   "to learn how humans might recover from serious injuries",
   "to develop new medicines for frogs and newts",
   "to understand how it changes from a fish into an amphibian"
  ],
  "vocab_word": null,
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r18",
  "round_key": "claude-01",
  "section": "reading",
  "number": 18,
  "passage_no": 3,
  "qtype": "detail",
  "stem": "According to legend, why did Xolotl turn himself into an axolotl?",
  "choices": [
   "to bring fire to the people of the lakes",
   "to become a source of food for the Aztecs",
   "to avoid being sacrificed",
   "to protect the lakes from invaders"
  ],
  "vocab_word": null,
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r19",
  "round_key": "claude-01",
  "section": "reading",
  "number": 19,
  "passage_no": 3,
  "qtype": "not_true",
  "stem": "Which of the following is NOT given as a reason for the decline of wild axolotls?",
  "choices": [
   "the large number of axolotls kept in aquariums",
   "the growth of a nearby city",
   "polluted water in their habitat",
   "fish that were brought into the lakes"
  ],
  "vocab_word": null,
  "paragraph_no": 5
 },
 {
  "id": "bundled-claude-01-r20",
  "round_key": "claude-01",
  "section": "reading",
  "number": 20,
  "passage_no": 3,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, remarkable means ___.",
  "choices": [
   "ordinary",
   "recent",
   "visible",
   "extraordinary"
  ],
  "vocab_word": "remarkable",
  "paragraph_no": 1
 },
 {
  "id": "bundled-claude-01-r21",
  "round_key": "claude-01",
  "section": "reading",
  "number": 21,
  "passage_no": 3,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, shrunk means ___.",
  "choices": [
   "moved",
   "cleaned",
   "decreased",
   "divided"
  ],
  "vocab_word": "shrunk",
  "paragraph_no": 5
 },
 {
  "id": "bundled-claude-01-r22",
  "round_key": "claude-01",
  "section": "reading",
  "number": 22,
  "passage_no": 4,
  "qtype": "purpose",
  "stem": "Why did Daniel Brooks write to Ms. Wells?",
  "choices": [
   "to inform her that her furniture will arrive later than planned",
   "to ask her to pay the remaining balance for her order",
   "to offer her a discount on a new furniture collection",
   "to confirm that her furniture has been delivered"
  ],
  "vocab_word": null,
  "paragraph_no": 2
 },
 {
  "id": "bundled-claude-01-r23",
  "round_key": "claude-01",
  "section": "reading",
  "number": 23,
  "passage_no": 4,
  "qtype": "detail",
  "stem": "What caused the problem with Ms. Wells's order?",
  "choices": [
   "A worker made a mistake while building the table.",
   "A delivery truck was damaged in an accident.",
   "A supplier lost much of its wood in a flood.",
   "Ms. Wells changed the design of her chairs."
  ],
  "vocab_word": null,
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r24",
  "round_key": "claude-01",
  "section": "reading",
  "number": 24,
  "passage_no": 4,
  "qtype": "detail",
  "stem": "What will happen if Ms. Wells decides to keep her order?",
  "choices": [
   "She will get part of her money back after the delivery.",
   "She will receive two extra chairs for free.",
   "She will have to pay an additional shipping fee.",
   "She will have to pick up the furniture at the workshop."
  ],
  "vocab_word": null,
  "paragraph_no": 4
 },
 {
  "id": "bundled-claude-01-r25",
  "round_key": "claude-01",
  "section": "reading",
  "number": 25,
  "passage_no": 4,
  "qtype": "detail",
  "stem": "What should Ms. Wells do if she wants to cancel the order?",
  "choices": [
   "visit the company's workshop in Oregon",
   "send an email to the new supplier",
   "wait until the furniture is ready",
   "contact the company by March 10"
  ],
  "vocab_word": null,
  "paragraph_no": 5
 },
 {
  "id": "bundled-claude-01-r26",
  "round_key": "claude-01",
  "section": "reading",
  "number": 26,
  "passage_no": 4,
  "qtype": "inference",
  "stem": "What can most likely be inferred about Greenwood Furniture?",
  "choices": [
   "It plans to close its workshop next month.",
   "It cares more about the quality of its products than about speed.",
   "It has never had a delivery problem before.",
   "It buys all of its wood from suppliers in Oregon."
  ],
  "vocab_word": null,
  "paragraph_no": 6
 },
 {
  "id": "bundled-claude-01-r27",
  "round_key": "claude-01",
  "section": "reading",
  "number": 27,
  "passage_no": 4,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, resume means ___.",
  "choices": [
   "summarize",
   "finish",
   "restart",
   "apply"
  ],
  "vocab_word": "resume",
  "paragraph_no": 3
 },
 {
  "id": "bundled-claude-01-r28",
  "round_key": "claude-01",
  "section": "reading",
  "number": 28,
  "passage_no": 4,
  "qtype": "vocabulary",
  "stem": "In the context of the passage, committed means ___.",
  "choices": [
   "dedicated",
   "assigned",
   "forced",
   "confessed"
  ],
  "vocab_word": "committed",
  "paragraph_no": 6
 }
],
    key: [
 {
  "section": "grammar",
  "number": 1,
  "answer": "c",
  "explanation": "right now(지금) → 현재진행 is interviewing. interviewed(과거), has interviewed(현재완료)는 '지금 하는 중'을 나타내지 못하고, will interview는 미래라 right now와 맞지 않아요.",
  "translation": "오 씨는 지금 전화를 받을 수 없어요. 회의실에서 입사 지원자를 면접하는 중인데, 끝나는 대로 다시 전화할 거예요."
 },
 {
  "section": "grammar",
  "number": 2,
  "answer": "a",
  "explanation": "delay(미루다)는 동명사(-ing)를 목적어로 써요 → constructing. to construct는 delay 뒤에 오지 않고, having/to have constructed 같은 완료형은 오답이에요.",
  "translation": "건축 자재 가격이 크게 올라서 시의회는 새 공공도서관 건설을 내년 봄으로 미뤘어요."
 },
 {
  "section": "grammar",
  "number": 3,
  "answer": "b",
  "explanation": "주절이 would + 동사원형(would adopt) → 가정법 과거, if절은 과거동사 lived. lives는 직설법, had lived는 과거완료 가정법, if절에는 would를 쓰지 않아요.",
  "translation": "대니얼은 동물을 좋아하지만 그의 아파트는 반려동물을 허용하지 않아요. 마당 있는 집에 산다면 동네 보호소에서 개를 입양할 텐데."
 },
 {
  "section": "grammar",
  "number": 4,
  "answer": "d",
  "explanation": "앞은 리뷰의 장점, 뒤는 돈 받고 쓴 리뷰도 있다는 반대 내용 → However(하지만). Therefore(그래서), Similarly(마찬가지로), For example(예를 들어)은 흐름이 맞지 않아요.",
  "translation": "온라인 리뷰는 쇼핑객이 좋은 제품을 고르는 데 도움이 될 수 있어요. 하지만 어떤 리뷰는 회사에서 돈을 받은 사람이 쓴 것이라 주의해서 읽어야 해요."
 },
 {
  "section": "grammar",
  "number": 5,
  "answer": "b",
  "explanation": "since early September(9월 초부터 지금까지) → 현재완료진행 has been preparing. is preparing은 since와 함께 못 쓰고, had been은 과거 기준, will have been은 미래 기준이라 오답이에요.",
  "translation": "한국 배구 국가대표팀은 9월 초부터 다음 달 세계선수권을 준비해 오고 있어요. 감독은 선수들이 생애 최고의 몸 상태라고 말해요."
 },
 {
  "section": "grammar",
  "number": 6,
  "answer": "c",
  "explanation": "insist that + 주어 + (should) 동사원형 → 표지판은 '놓이는' 것이라 수동 be placed. is/was/will be placed는 동사원형이 아니라 오답이에요.",
  "translation": "손님 여러 명이 슈퍼마켓 입구 근처 젖은 바닥에서 미끄러졌어요. 매장 관리자는 바닥을 청소할 때마다 그곳에 경고 표지판을 세워 두어야 한다고 주장했어요."
 },
 {
  "section": "grammar",
  "number": 7,
  "answer": "b",
  "explanation": "deny(부인하다)는 동명사(-ing)를 목적어로 써요 → taking. to take·to be taking·to have taken처럼 to부정사는 deny 뒤에 오지 않아요.",
  "translation": "회의에서 사라진 서류에 대해 질문을 받자, 브라운 씨는 사무실에서 그것을 가져간 사실을 부인했어요. 그날은 그 방에 들어가지도 않았다고 말했어요."
 },
 {
  "section": "grammar",
  "number": 8,
  "answer": "a",
  "explanation": "주절이 would have p.p.(would have seen) → 가정법 과거완료, if절은 had p.p. → had taken. took은 가정법 과거, if절에는 would를 쓰지 않고, has taken은 현재완료라 오답이에요.",
  "translation": "지우는 뮤지컬이 시작한 지 10분 뒤에 극장에 도착해서 휴식 시간까지 들어가지 못했어요. 더 이른 버스를 탔다면 첫 장면을 봤을 텐데."
 },
 {
  "section": "grammar",
  "number": 9,
  "answer": "b",
  "explanation": "콤마 사이 + 사물(경기장) + 주어 없이 동사(was completed) → which. 콤마 뒤에는 that을 못 쓰고, who는 사람, where는 뒤에 완전한 문장이 와야 해요.",
  "translation": "거의 2,000년 전에 완공된 로마의 콜로세움은 수만 명의 관중을 수용할 수 있었어요. 오늘날 이곳은 이탈리아에서 가장 많은 관광객이 찾는 곳 중 하나예요."
 },
 {
  "section": "grammar",
  "number": 10,
  "answer": "d",
  "explanation": "Last Saturday + when + 과거동사(ran) → 그때 하던 중이던 일은 과거진행 was driving. will drive(미래), is driving(현재진행), has driven(현재완료)은 시점이 맞지 않아요.",
  "translation": "지난 토요일 최 씨가 조용한 동네를 운전하고 있을 때 어린 남자아이가 공을 쫓아 갑자기 도로로 뛰어들었어요. 다행히 그는 제때 멈췄어요."
 },
 {
  "section": "grammar",
  "number": 11,
  "answer": "b",
  "explanation": "대부분의 전시실에서 사진을 찍어도 된다는 '허가' → may. must(의무)·should(충고)는 사진을 꼭 찍어야 한다는 뜻이 되어 어색하고, would는 가정·습관이라 맞지 않아요.",
  "translation": "국립중앙박물관 관람객은 대부분의 전시실에서 사진을 찍을 수 있어요. 하지만 플래시는 오래된 그림을 손상시킬 수 있어서 허용되지 않아요."
 },
 {
  "section": "grammar",
  "number": 12,
  "answer": "c",
  "explanation": "arrange(준비하다·약속을 정하다)는 앞으로 할 일이라 to부정사를 써요 → to meet. meeting은 arrange 뒤에 오지 않고, 완료형은 오답이에요.",
  "translation": "해외에서 3년을 보낸 민서는 한국에 돌아갈 생각에 들떠 있어요. 도착 다음 날 옛 친구들과 저녁을 먹기로 약속을 잡아 두었어요."
 },
 {
  "section": "grammar",
  "number": 13,
  "answer": "c",
  "explanation": "주절이 would + 동사원형(would enjoy) → if절은 과거동사 built. builds·will build는 가정법이 아니고, had built는 과거완료 가정법이라 짝이 맞지 않아요.",
  "translation": "다온테크 직원 대부분은 건물에 구내식당이 없어서 책상에서 점심을 먹어요. 회사가 구내식당을 만든다면 직원들이 함께 제대로 된 식사를 즐길 텐데."
 },
 {
  "section": "grammar",
  "number": 14,
  "answer": "a",
  "explanation": "By the time + 과거동사(arrived) + for 기간 → 과거의 그 시점까지 계속 → 과거완료진행 had been performing. 현재·미래 기준 시제는 오답이에요.",
  "translation": "구급차가 마침내 도착했을 때 한 자원봉사자가 거의 10분 동안 다친 남성에게 심폐소생술을 하고 있었어요. 의사들은 나중에 그녀의 빠른 대처가 그의 목숨을 살렸다고 말했어요."
 },
 {
  "section": "grammar",
  "number": 15,
  "answer": "d",
  "explanation": "discontinue(중단하다)는 동명사(-ing)를 목적어로 써요 → offering. to offer는 discontinue 뒤에 쓰지 않고, 완료형은 오답이에요.",
  "translation": "많은 손님이 벨라 파스타의 새 메뉴가 너무 비싸다고 불평했어요. 그래서 식당은 프리미엄 점심 세트 제공을 중단하고 원래 가격으로 돌아갔어요."
 },
 {
  "section": "grammar",
  "number": 16,
  "answer": "d",
  "explanation": "Had the company launched = If the company had launched(도치) → 주절 would have p.p. → would have sold. would sell은 가정법 과거, had sold는 주절 형태가 아니에요.",
  "translation": "리온전자의 새 스마트폰은 경쟁사 모델과 같은 주에 출시되어 잘 팔리지 않았어요. 한 달 일찍 출시했다면 훨씬 더 많이 팔았을 텐데."
 },
 {
  "section": "grammar",
  "number": 17,
  "answer": "a",
  "explanation": "recommend that + 주어 + (should) 동사원형 → stay. stays·stayed·are staying은 동사원형이 아니라 오답이에요.",
  "translation": "이번 주 내내 도시의 공기 질이 매우 나빴어요. 보건 당국은 미세먼지 수치가 내려갈 때까지 노인과 어린이는 가능한 한 실내에 머물라고 권고해요."
 },
 {
  "section": "grammar",
  "number": 18,
  "answer": "c",
  "explanation": "next Friday, While + 현재동사(are enjoying)가 미래를 뜻해요 → 그때 하고 있을 일은 미래진행 will be performing. 나머지는 과거·현재완료라 오답이에요.",
  "translation": "연례 회사 야유회가 다음 주 금요일 한강공원에서 열려요. 직원들이 점심을 즐기는 동안 유명 마술사가 메인 무대에서 마술을 선보이고 있을 거예요."
 },
 {
  "section": "grammar",
  "number": 19,
  "answer": "a",
  "explanation": "'새 노선이 개통되면(되는 대로)' 이동 시간이 줄어든다 → Once(일단 ~하면). Although(비록 ~지만), Unless(~하지 않으면), Even if(~하더라도)는 뜻이 맞지 않아요.",
  "translation": "내년에 새 지하철 노선이 개통되면 교외에서 도심까지 이동 시간이 절반으로 줄어들 거예요."
 },
 {
  "section": "grammar",
  "number": 20,
  "answer": "d",
  "explanation": "hesitate(망설이다)는 to부정사를 써요 → to ask. asking은 hesitate 뒤에 오지 않고, 완료형은 오답이에요.",
  "translation": "제이슨은 새 일을 시작한 뒤로 스트레스를 받고 있어요. 무능해 보이고 싶지 않아서 상사에게 도움을 요청하는 것을 망설여요."
 },
 {
  "section": "grammar",
  "number": 21,
  "answer": "a",
  "explanation": "Were the museum to open = If the museum were to open(가정법 과거 도치) → would + 동사원형 → would visit. will visit·visit은 직설법, would have visited는 과거완료 가정법이에요.",
  "translation": "시립 미술관은 월요일에 문을 닫는데, 그날은 많은 식당 종사자의 유일한 휴무일이에요. 미술관이 월요일에 문을 연다면 이들 중 더 많은 사람이 방문할 텐데."
 },
 {
  "section": "grammar",
  "number": 22,
  "answer": "b",
  "explanation": "'테일러 씨의 회사' → 소유격 whose + 명사(company). who 뒤에 주어(her company)가 또 오면 안 되고, which/that 뒤에 바로 명사를 붙여 소유를 나타낼 수 없어요.",
  "translation": "회사가 인기 번역 앱을 개발한 테일러 씨는 다음 달 서울에서 열리는 국제 기술 콘퍼런스에 연사로 초청받았어요."
 },
 {
  "section": "grammar",
  "number": 23,
  "answer": "d",
  "explanation": "By the time + 현재동사(retires, 미래 의미) + for 기간 → 미래의 그 시점까지 계속 → 미래완료진행 will have been teaching. 현재·과거 기준 시제는 오답이에요.",
  "translation": "박 선생님은 1999년에 한빛중학교에서 과학을 가르치기 시작했어요. 2027년에 은퇴할 때쯤이면 그곳에서 28년 동안 가르쳐 온 것이 돼요."
 },
 {
  "section": "grammar",
  "number": 24,
  "answer": "b",
  "explanation": "다리가 막혀 있어 건너가려면 반드시 돌아가야 함 → 의무·필요 must. might(약한 가능성), would(가정), shall(제안·의지)은 '반드시 해야 한다'는 뜻이 아니에요.",
  "translation": "강 위의 다리는 보수 중이라 모든 차량이 통행할 수 없어요. 건너편으로 가려는 운전자는 옆 마을을 지나 20분을 돌아가야 해요."
 },
 {
  "section": "grammar",
  "number": 25,
  "answer": "c",
  "explanation": "주절이 would have p.p.(would have covered) → if절은 had p.p. → had heard. heard는 가정법 과거, if절에는 would를 쓰지 않고, have heard는 현재완료예요.",
  "translation": "농부들은 지난 4월의 심한 서리를 예상하지 못해 사과꽃 대부분을 잃었어요. 서리 경보를 들었다면 어린 나무들을 덮어 두었을 텐데."
 },
 {
  "section": "grammar",
  "number": 26,
  "answer": "c",
  "explanation": "cannot help -ing(~하지 않을 수 없다) → laughing. cannot help 뒤에는 to부정사를 쓰지 않고, having laughed 같은 완료형도 오답이에요.",
  "translation": "그 코미디언의 새 공연은 너무 웃겨서 가장 진지한 관객조차 소리 내어 웃지 않을 수 없어요."
 },
 {
  "section": "reading",
  "number": 1,
  "answer": "b",
  "explanation": "1문단: 지금은 오늘날 무선 통신에도 쓰이는 전파 기술 개발을 도운 발명가로 가장 잘 기억된다고 했어요 → (b). MGM 첫 영화 주연, 어뢰 설계, 최초의 과학상 수상 배우라는 내용은 없어요.",
  "translation": "헤디 라마르는 오늘날 무엇으로 가장 잘 알려져 있는가?"
 },
 {
  "section": "reading",
  "number": 2,
  "answer": "c",
  "explanation": "2문단: 아버지가 산책하며 전차·인쇄기 같은 기계의 작동 원리를 설명해 준 대화가 기술에 대한 호기심을 일으켰다고 했어요 → (c). 공장 근무, 대학 공부, 전차 수리는 언급되지 않아요.",
  "translation": "라마르는 처음에 어떻게 기술에 관심을 갖게 되었는가?"
 },
 {
  "section": "reading",
  "number": 3,
  "answer": "a",
  "explanation": "3문단: 영화사들이 자신을 주로 외모로만 평가하는 데 좌절했다고 했어요 → (a). 단역만 맡았거나 흥행에 실패했다는 내용은 없고, 예명을 쓴 것이 불만의 이유라는 말도 없어요.",
  "translation": "라마르는 할리우드에서 일하면서 왜 좌절감을 느꼈는가?"
 },
 {
  "section": "reading",
  "number": 4,
  "answer": "d",
  "explanation": "4문단: 무선 조종 어뢰가 적의 전파 방해(jammed)를 쉽게 받는다는 문제를 해결하려고, 주파수를 계속 바꿔 신호를 막기 어렵게 만든 방식이에요 → (d). 속도·통신 거리·비용 문제는 언급되지 않아요.",
  "translation": "주파수 도약 방식은 어떤 문제를 해결하려고 고안되었는가?"
 },
 {
  "section": "reading",
  "number": 5,
  "answer": "a",
  "explanation": "4문단: 미 해군은 전쟁 중에 이 방식을 채택하지 않았다고 했으므로 (a)가 사실이 아니에요. 작곡가 앤타일과 함께 개발(b), 88개 주파수 사이 전환(c), 1942년 특허(d)는 모두 지문 내용과 같아요.",
  "translation": "라마르의 발명에 대해 사실이 아닌 것은?"
 },
 {
  "section": "reading",
  "number": 6,
  "answer": "b",
  "explanation": "2문단 'These conversations sparked a lifelong curiosity'는 대화가 호기심을 '일으켰다'는 뜻 → triggered(유발했다). flashed는 '번쩍였다'는 글자 그대로의 뜻이라 문맥에 맞지 않아요.",
  "translation": "지문의 문맥에서 sparked의 의미는?"
 },
 {
  "section": "reading",
  "number": 7,
  "answer": "c",
  "explanation": "4문단 'the U.S. Navy did not adopt it'은 해군이 그 방식을 '채택해 쓰지' 않았다는 뜻 → use. raise(아이를 입양해 기르다)는 adopt의 다른 뜻이라 문맥에 맞지 않아요.",
  "translation": "지문의 문맥에서 adopt의 의미는?"
 },
 {
  "section": "reading",
  "number": 8,
  "answer": "b",
  "explanation": "글 전체가 2022년 영국에서 진행된 주 4일 근무제 대규모 시험과 그 결과를 다뤄요 → (b). 법으로 정한 것이 아니고(자발적 참여), 임금 인상 논쟁이나 병가의 원인이 주제가 아니에요.",
  "translation": "이 기사는 주로 무엇에 관한 것인가?"
 },
 {
  "section": "reading",
  "number": 9,
  "answer": "c",
  "explanation": "2문단: 회사들이 근무 일정을 자유롭게 정할 수 있었다고 했어요 → (c). 금요일에 문을 닫은 곳은 일부 회사뿐이라 (a)는 틀리고, 연구진이 일정을 정했다거나 관리자만 해당됐다는 내용은 없어요.",
  "translation": "두 번째 문단에 따르면 시험 기간에 근무 일정은 어떻게 정해졌는가?"
 },
 {
  "section": "reading",
  "number": 10,
  "answer": "d",
  "explanation": "3문단: 매출은 거의 그대로였고 평균 1.4% 소폭 늘었다고 했어요 → (d). 크게 줄었다, 두 배가 됐다, 측정할 수 없었다는 내용은 지문과 달라요.",
  "translation": "시험 기간 동안 회사 매출은 어떻게 되었는가?"
 },
 {
  "section": "reading",
  "number": 11,
  "answer": "a",
  "explanation": "4문단에서 직원들이 번아웃·피로가 줄고 운동·취미·가족과 보낼 시간이 생겼다고 했으므로, 퇴사가 줄어든 이유는 일과 삶의 균형에 만족했기 때문으로 추론할 수 있어요 → (a). 임금 인상, 취업난, 퇴사 금지는 언급되지 않아요.",
  "translation": "시험 기간에 퇴사하는 직원이 줄어든 이유로 가장 알맞은 것은?"
 },
 {
  "section": "reading",
  "number": 12,
  "answer": "d",
  "explanation": "병가 감소(3문단), 취미·가족과 보낼 시간(4문단), 짧은 회의 등 효율적인 업무(4문단)는 모두 언급돼요. 급여 인상은 지문에 없어요 → (d). 오히려 '월급 삭감 없이'라고만 했어요.",
  "translation": "시험 기간에 보고된 결과로 언급되지 않은 것은?"
 },
 {
  "section": "reading",
  "number": 13,
  "answer": "a",
  "explanation": "3문단 'The results ... surprised many skeptics'는 주 4일제의 효과를 '의심하던 사람들'이 놀랐다는 뜻 → doubters. supporters(지지자)는 반대 뜻이에요.",
  "translation": "지문의 문맥에서 skeptics의 의미는?"
 },
 {
  "section": "reading",
  "number": 14,
  "answer": "b",
  "explanation": "5문단 'may have been especially suited to a shorter week'는 짧은 근무 주에 특히 '잘 맞았을' 수 있다는 뜻 → appropriate(적합한). dressed(옷을 입은)는 suit의 다른 뜻이에요.",
  "translation": "지문의 문맥에서 suited의 의미는?"
 },
 {
  "section": "reading",
  "number": 15,
  "answer": "d",
  "explanation": "1문단: 독특한 생김새와 잃어버린 신체 부위를 다시 자라게 하는 놀라운 능력으로 유명하다고 했어요 → (d). 아홀로틀은 평생 물속에서 살고(2문단), 국가 상징이라는 말은 없으며, 야생 개체 수는 오히려 줄고 있어요(5문단).",
  "translation": "아홀로틀은 무엇으로 유명한가?"
 },
 {
  "section": "reading",
  "number": 16,
  "answer": "a",
  "explanation": "2문단: 대부분의 양서류는 다 자라면 땅으로 올라오지만 아홀로틀은 보통 평생 물속에서 산다고 했어요 → (a). 어릴 때 아가미가 없다, 바닷물에서만 산다, 자라며 색이 변한다는 내용은 없어요.",
  "translation": "아홀로틀은 대부분의 양서류와 어떻게 다른가?"
 },
 {
  "section": "reading",
  "number": 17,
  "answer": "b",
  "explanation": "3문단: 사람이 심각한 부상에서 회복하도록 돕는 방법을 배우려고 연구한다고 했어요 → (b). 아홀로틀은 원래 물고기가 아니라 양서류이므로 (d)도 틀려요.",
  "translation": "과학자들은 왜 아홀로틀을 연구하는가?"
 },
 {
  "section": "reading",
  "number": 18,
  "answer": "c",
  "explanation": "4문단: 숄로틀은 제물로 바쳐지는 것을 피하려고 아홀로틀로 변신했다고 했어요 → (c). 불을 가져다주거나 호수를 지키려 했다는 내용은 없고, 식량이었다는 것은 아홀로틀이라는 동물에 대한 설명이에요.",
  "translation": "전설에 따르면 숄로틀은 왜 아홀로틀로 변신했는가?"
 },
 {
  "section": "reading",
  "number": 19,
  "answer": "a",
  "explanation": "5문단은 도시 확장(b), 수질 오염(c), 외래 물고기(d)를 원인으로 들어요. 수족관에 많다는 것은 감소 원인이 아니라 야생과 대비되는 사실로만 나와요 → (a).",
  "translation": "야생 아홀로틀이 줄어든 이유로 제시되지 않은 것은?"
 },
 {
  "section": "reading",
  "number": 20,
  "answer": "d",
  "explanation": "1문단 'its remarkable ability to regrow lost body parts'는 '놀라운, 비범한' 능력이라는 뜻 → extraordinary. ordinary(평범한)는 반대 뜻이고, recent·visible은 문맥과 관계없어요.",
  "translation": "지문의 문맥에서 remarkable의 의미는?"
 },
 {
  "section": "reading",
  "number": 21,
  "answer": "c",
  "explanation": "5문단 'Their natural habitat has shrunk dramatically'는 서식지가 크게 '줄어들었다'는 뜻 → decreased. moved(옮겨졌다), cleaned(깨끗해졌다), divided(나뉘었다)는 뜻이 달라요.",
  "translation": "지문의 문맥에서 shrunk의 의미는?"
 },
 {
  "section": "reading",
  "number": 22,
  "answer": "a",
  "explanation": "2문단: 3월 14일 예정이던 배송이 약 3주 늦어진다는 것을 알리려고 편지를 쓴다고 했어요 → (a). 잔금 요청, 새 제품 할인, 배송 완료 확인은 편지의 목적이 아니에요.",
  "translation": "대니얼 브룩스는 왜 웰스 씨에게 편지를 썼는가?"
 },
 {
  "section": "reading",
  "number": 23,
  "answer": "c",
  "explanation": "3문단: 오리건의 주 공급업체가 홍수로 재고의 상당 부분이 손상되어 오크 목재가 부족해졌다고 했어요 → (c). 작업 실수, 트럭 사고, 디자인 변경은 언급되지 않아요.",
  "translation": "웰스 씨의 주문에 문제가 생긴 원인은 무엇인가?"
 },
 {
  "section": "reading",
  "number": 24,
  "answer": "a",
  "explanation": "4문단: 주문을 유지하면 가구를 받은 뒤 전체 금액의 15%를 환불받는다고 했어요 → (a). 의자 추가 증정, 배송비 추가, 직접 수령은 언급되지 않아요.",
  "translation": "웰스 씨가 주문을 유지하기로 하면 어떻게 되는가?"
 },
 {
  "section": "reading",
  "number": 25,
  "answer": "d",
  "explanation": "5문단: 취소하려면 3월 10일까지 고객 서비스팀에 전화하거나 편지에 답장하라고 했어요 → (d). 오리건은 공급업체가 있는 곳이고, 새 공급업체에 연락하거나 가구가 준비될 때까지 기다리라는 말은 없어요.",
  "translation": "웰스 씨가 주문을 취소하려면 무엇을 해야 하는가?"
 },
 {
  "section": "reading",
  "number": 26,
  "answer": "b",
  "explanation": "6문단: 장인 정신을 해치면서까지 서두르지 않겠다고 했으므로 속도보다 품질을 중시한다고 추론할 수 있어요 → (b). 작업장 폐쇄 계획은 없고, 이전에 배송 문제가 없었는지는 알 수 없으며, 목재를 모두 오리건에서 산다는 말도 없어요(주 공급업체만 오리건).",
  "translation": "그린우드 가구에 대해 추론할 수 있는 것은?"
 },
 {
  "section": "reading",
  "number": 27,
  "answer": "c",
  "explanation": "3문단 'production of your furniture will resume'은 멈췄던 제작이 '다시 시작된다'는 뜻 → restart. summarize(요약하다)는 명사 résumé(이력서·요약)와 헷갈리게 만든 오답이에요.",
  "translation": "지문의 문맥에서 resume의 의미는?"
 },
 {
  "section": "reading",
  "number": 28,
  "answer": "a",
  "explanation": "6문단 'we are committed to making furniture of the highest quality'는 최고 품질의 가구를 만드는 데 '전념한다'는 뜻 → dedicated. forced(억지로 하게 된), confessed(고백한)는 뜻이 달라요.",
  "translation": "지문의 문맥에서 committed의 의미는?"
 }
],
  },
]
