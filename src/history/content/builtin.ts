// 한국사 STEP 1 기본 학습 자료 (선사 시대와 고조선, 여러 나라의 성장)
// 사이트가 처음 열릴 때 DB(kh_units·kh_concepts·kh_questions)에 없으면 등록해요. 이후 단원은 ChatGPT가 같은 형식으로 추가해요.
// 자동 생성 파일 — 원본: 작업 스크립트 (단원 4 · 개념 15 · 문제 90)
import type { KhConcept, KhQuestion, KhUnit } from '../types'

const units: KhUnit[] = [
 {
  "unit_key": "s1_u1",
  "step": 1,
  "seq": 1,
  "title": "구석기와 신석기 시대",
  "era": "선사 시대",
  "period": "약 70만 년 전 ~ 기원전 2000년경",
  "goal": "구석기와 신석기 시대의 도구와 생활 모습을 구별하고, 대표 유물과 유적을 보고 시대를 맞힐 수 있다.",
  "est_minutes": 12,
  "story": "아주 먼 옛날, 글자가 없던 시대를 **선사 시대**라고 해요. 글로 남긴 기록이 없으니 땅속에서 나온 **유물**(도구·그릇)과 **유적**(집터·무덤)을 보고 그때의 생활을 짐작해요. 한능검에는 '이 유물이 나온 시대의 모습은?'을 묻는 문제가 꼭 나와요.\n\n**구석기 시대**(약 70만 년 전부터)의 사람들은 돌을 깨뜨리거나 떼어 내서 만든 **뗀석기**를 썼어요. 가장 유명한 것은 한 손에 쥐고 자르고 찍고 땅을 파는 데 두루 쓴 **주먹도끼**예요. 경기도 **연천 전곡리**에서 발견된 주먹도끼는 '동아시아에는 주먹도끼 문화가 없다'던 서양 학자의 주장을 뒤집은 것으로 유명해요. 후기에는 나무 자루에 꽂아 창처럼 쓰는 **슴베찌르개**도 만들었어요.\n\n구석기 사람들은 농사를 몰랐어요. 짐승을 사냥하고 열매를 따 먹다가 먹을거리가 떨어지면 다른 곳으로 옮겨 다녔어요(**이동 생활**). 그래서 오래 머무는 집 대신 **동굴**이나 바위 그늘, 강가의 **막집**에서 지냈어요. 함께 사냥하고 똑같이 나누었기 때문에 지배하는 사람과 지배받는 사람이 없는 **평등한 무리 사회**였어요.\n\n약 1만 년 전 빙하기가 끝나고 날씨가 따뜻해지자 **신석기 시대**가 시작돼요. 사람들은 돌을 갈아서 날카롭고 정교한 **간석기**를 만들었고, 흙을 빚어 구운 **토기**를 처음 사용했어요. 대표 토기는 겉면에 빗살 같은 무늬를 새긴 **빗살무늬 토기**예요. 바닥이 뾰족한 것이 많아 모래땅에 꽂아 두고 곡식을 담았어요.\n\n신석기 시대의 가장 큰 변화는 **농경의 시작**이에요. 조·피 같은 잡곡을 기르고 **갈돌과 갈판**으로 곡식을 갈았어요. 농사를 지으니 한곳에 머물러 살게 되었고(**정착 생활**), 강가나 바닷가에 땅을 파고 지붕을 얹은 **움집**을 지었어요. **가락바퀴**로 실을 뽑고 **뼈바늘**로 옷과 그물도 만들었어요.\n\n신석기 시대도 아직 **평등한 사회**였어요. 같은 핏줄의 씨족이 모여 부족을 이루었고 원시 신앙이 생겼어요. 해·물 같은 자연물에 영혼이 있다고 믿는 **애니미즘**, 특정 동물을 부족의 조상으로 섬기는 **토테미즘**, 무당이 신과 사람을 이어 준다고 믿는 **샤머니즘**이에요. 대표 유적은 **서울 암사동**, **양양 오산리**, **부산 동삼동**(조개더미)이에요.\n\n- 시험 공식: **뗀석기·주먹도끼·이동 생활·동굴/막집 = 구석기**\n- 시험 공식: **간석기·빗살무늬 토기·농경 시작·움집·가락바퀴 = 신석기**",
  "keywords": [
   {
    "term": "뗀석기",
    "desc": "돌을 깨뜨리거나 떼어 내 만든 구석기 시대 도구",
    "importance": 3,
    "concept_key": "paleo_tools"
   },
   {
    "term": "주먹도끼",
    "desc": "자르고 찍고 파는 데 두루 쓴 구석기 대표 도구 (연천 전곡리)",
    "importance": 3,
    "concept_key": "paleo_tools"
   },
   {
    "term": "슴베찌르개",
    "desc": "자루에 꽂아 창처럼 쓴 후기 구석기 도구",
    "importance": 2,
    "concept_key": "paleo_tools"
   },
   {
    "term": "이동 생활 · 막집",
    "desc": "먹을거리를 찾아 옮겨 다니며 동굴·막집에 거주 (구석기)",
    "importance": 3,
    "concept_key": "paleo_life"
   },
   {
    "term": "간석기",
    "desc": "돌을 갈아 만든 정교한 도구 (신석기)",
    "importance": 3,
    "concept_key": "neo_tools"
   },
   {
    "term": "빗살무늬 토기",
    "desc": "빗살 같은 무늬, 뾰족한 바닥의 신석기 대표 토기",
    "importance": 3,
    "concept_key": "neo_tools"
   },
   {
    "term": "가락바퀴 · 뼈바늘",
    "desc": "실을 뽑고 옷·그물을 만든 신석기 도구",
    "importance": 3,
    "concept_key": "neo_tools"
   },
   {
    "term": "농경 · 움집",
    "desc": "조·피 재배로 정착 생활, 강가·바닷가의 움집 (신석기)",
    "importance": 3,
    "concept_key": "neo_life"
   },
   {
    "term": "애니미즘 · 토테미즘 · 샤머니즘",
    "desc": "신석기 시대의 원시 신앙",
    "importance": 2,
    "concept_key": "neo_life"
   }
  ],
  "relations": [
   {
    "from": "뗀석기",
    "to": "구석기 시대",
    "relation": "대표 도구",
    "desc": "떼어 내서 만든 돌 도구"
   },
   {
    "from": "빙하기가 끝남",
    "to": "신석기 시대 시작",
    "relation": "원인 → 결과",
    "desc": "따뜻해진 환경에서 농경·토기 등장"
   },
   {
    "from": "농경의 시작",
    "to": "정착 생활 · 움집",
    "relation": "원인 → 결과",
    "desc": "농사를 지으려고 한곳에 머물러 살게 됨"
   },
   {
    "from": "연천 전곡리 주먹도끼",
    "to": "모비우스 학설",
    "relation": "반박",
    "desc": "동아시아에도 주먹도끼 문화가 있었음을 보여 줌"
   }
  ],
  "timeline": [
   {
    "year": -700000,
    "when": "약 70만 년 전",
    "label": "구석기 시대 시작",
    "desc": "뗀석기 사용, 이동 생활",
    "concept_key": "paleo_tools"
   },
   {
    "year": -10000,
    "when": "약 1만 년 전",
    "label": "빙하기가 끝나고 신석기 시대로",
    "desc": "간석기·토기 사용",
    "concept_key": "neo_tools"
   },
   {
    "year": -8000,
    "when": "기원전 8000년경",
    "label": "한반도 신석기 시대",
    "desc": "빗살무늬 토기, 농경 시작, 움집",
    "concept_key": "neo_life"
   },
   {
    "year": -2000,
    "when": "기원전 2000년경",
    "label": "청동기 시대로 (다음 단원)",
    "desc": "계급과 국가가 생겨나기 시작"
   }
  ],
  "images": [],
  "summary": [
   "구석기: 뗀석기(주먹도끼·슴베찌르개), 이동 생활, 동굴·막집, 평등한 무리 사회",
   "신석기: 간석기, 빗살무늬 토기, 농경 시작(조·피), 정착 생활과 움집",
   "신석기 도구: 갈돌과 갈판(곡식 갈기), 가락바퀴·뼈바늘(옷·그물)",
   "신석기 신앙: 애니미즘·토테미즘·샤머니즘",
   "유적: 연천 전곡리(구석기) / 서울 암사동·양양 오산리·부산 동삼동(신석기)"
  ],
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "unit_key": "s1_u2",
  "step": 1,
  "seq": 2,
  "title": "청동기와 철기 시대",
  "era": "청동기·철기 시대",
  "period": "기원전 2000년경 ~ 기원전 1세기경",
  "goal": "청동기와 철기 시대의 유물을 구별하고, 계급과 군장이 생겨난 과정을 설명할 수 있다.",
  "est_minutes": 12,
  "story": "기원전 2000년~1500년경, 한반도와 만주에서 구리에 주석을 섞어 만든 **청동기**를 쓰기 시작해요. 청동은 귀하고 만들기 어려워 농기구보다는 지배자의 무기나 의식용 도구로 쓰였어요. 대표 유물은 악기 비파처럼 생긴 **비파형 동검**과 뒷면에 굵은 선무늬가 있는 **거친무늬 거울**이에요. 농기구는 여전히 돌로 만들었는데, 곡식의 이삭을 따던 **반달 돌칼**이 대표적이에요. 토기는 무늬가 없는 **민무늬 토기**와 **미송리식 토기**를 썼어요.\n\n청동기 시대에는 **벼농사**가 시작되어 농업 생산력이 크게 늘었어요. 그러자 먹고 남는 곡식(**잉여 생산물**)이 생기고, 이를 많이 가진 사람과 적게 가진 사람이 나뉘었어요. **사유 재산**과 **계급**이 생긴 거예요. 힘센 부족은 다른 부족을 정복했고, 그 우두머리인 **군장**은 자신이 하늘의 자손이라고 내세웠어요(**선민사상**).\n\n계급이 생겼다는 가장 확실한 증거가 **고인돌**이에요. 거대한 돌을 옮겨 무덤을 만들려면 많은 사람을 부릴 수 있는 힘이 필요했거든요. 고인돌은 지배층의 무덤이고, **강화·고창·화순의 고인돌 유적**은 유네스코 세계 유산이에요. 집은 직사각형 움집에서 점점 지상 가옥에 가까워졌고, 산을 등지고 물을 앞에 둔 **배산임수** 지역에 마을을 이루었어요.\n\n기원전 5세기 무렵에는 **철기**가 보급되었어요. 철은 청동보다 단단하고 재료를 구하기 쉬워서 **철제 농기구**로 농사가 더 발전했고 **철제 무기**로 정복 전쟁이 활발해졌어요. 이때 청동기는 의식용으로 쓰이며 우리만의 모양으로 발전했어요. 날이 가늘어진 **세형동검**, 고운 무늬의 **잔무늬 거울**, 청동기를 직접 만든 틀인 **거푸집**이 그 증거예요.\n\n철기 시대에는 중국과의 교류도 활발했어요. 중국 화폐인 **명도전·반량전·오수전**이 출토되었고, 경남 **창원 다호리** 유적에서 나온 **붓**은 이 무렵 한자를 썼음을 보여 줘요. 무덤으로는 **널무덤**과 **독무덤**을 만들었어요. 이렇게 커진 힘을 바탕으로 고조선이 발전하고 부여·고구려 등 여러 나라가 등장해요.\n\n- 시험 공식: **비파형 동검·거친무늬 거울·반달 돌칼·민무늬 토기·고인돌 = 청동기**\n- 시험 공식: **세형동검·잔무늬 거울·거푸집·명도전·다호리 붓 = 철기**",
  "keywords": [
   {
    "term": "비파형 동검",
    "desc": "비파 모양의 청동 검 (청동기, 고조선 세력 범위)",
    "importance": 3,
    "concept_key": "bronze_artifacts"
   },
   {
    "term": "거친무늬 거울",
    "desc": "굵은 선무늬의 청동 거울 (청동기)",
    "importance": 2,
    "concept_key": "bronze_artifacts"
   },
   {
    "term": "반달 돌칼",
    "desc": "벼 이삭을 딴 돌 농기구 (청동기)",
    "importance": 3,
    "concept_key": "bronze_artifacts"
   },
   {
    "term": "민무늬 토기 · 미송리식 토기",
    "desc": "청동기 시대의 토기",
    "importance": 2,
    "concept_key": "bronze_artifacts"
   },
   {
    "term": "고인돌",
    "desc": "청동기 시대 지배층의 무덤, 강화·고창·화순 세계 유산",
    "importance": 3,
    "concept_key": "bronze_society"
   },
   {
    "term": "군장 · 선민사상",
    "desc": "계급 사회의 지배자, 하늘의 자손이라 내세움",
    "importance": 3,
    "concept_key": "bronze_society"
   },
   {
    "term": "세형동검 · 잔무늬 거울 · 거푸집",
    "desc": "철기 시대 독자적 청동기 문화",
    "importance": 3,
    "concept_key": "iron_age"
   },
   {
    "term": "명도전 · 반량전 · 오수전",
    "desc": "중국 화폐 출토 → 중국과 교류",
    "importance": 3,
    "concept_key": "iron_age"
   },
   {
    "term": "창원 다호리 붓",
    "desc": "한자 사용을 보여 주는 유물",
    "importance": 3,
    "concept_key": "iron_age"
   }
  ],
  "relations": [
   {
    "from": "벼농사 시작",
    "to": "잉여 생산물 · 사유 재산",
    "relation": "원인 → 결과",
    "desc": "생산력이 늘어 남는 곡식이 생김"
   },
   {
    "from": "사유 재산",
    "to": "계급 발생 · 군장 등장",
    "relation": "원인 → 결과",
    "desc": "가진 사람과 못 가진 사람이 나뉨"
   },
   {
    "from": "군장",
    "to": "고인돌",
    "relation": "무덤",
    "desc": "많은 사람을 동원할 힘의 증거"
   },
   {
    "from": "철제 무기 · 농기구",
    "to": "정복 전쟁 · 농업 발전",
    "relation": "원인 → 결과",
    "desc": "여러 나라가 성장하는 바탕"
   }
  ],
  "timeline": [
   {
    "year": -2000,
    "when": "기원전 2000~1500년경",
    "label": "청동기 시대 시작",
    "desc": "비파형 동검, 반달 돌칼, 벼농사, 고인돌",
    "concept_key": "bronze_artifacts"
   },
   {
    "year": -500,
    "when": "기원전 5세기경",
    "label": "철기 보급",
    "desc": "철제 농기구·무기, 세형동검, 거푸집",
    "concept_key": "iron_age"
   },
   {
    "year": -200,
    "when": "기원전 2세기경",
    "label": "여러 나라의 성장 (다음 단원)",
    "desc": "부여·고구려·옥저·동예·삼한"
   }
  ],
  "images": [],
  "summary": [
   "청동기 유물: 비파형 동검·거친무늬 거울(지배자의 무기·의식 도구), 반달 돌칼, 민무늬·미송리식 토기",
   "청동기 사회: 벼농사 → 잉여 생산물·사유 재산 → 계급, 군장의 등장과 선민사상",
   "고인돌 = 청동기 지배층의 무덤 (강화·고창·화순 세계 유산)",
   "철기: 철제 농기구·무기, 세형동검·잔무늬 거울·거푸집(독자적 청동기 문화)",
   "철기 교류: 명도전·반량전·오수전, 창원 다호리 붓(한자 사용)"
  ],
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "unit_key": "s1_u3",
  "step": 1,
  "seq": 3,
  "title": "고조선",
  "era": "고조선",
  "period": "기원전 2333년(건국 이야기) ~ 기원전 108년",
  "goal": "고조선 건국 이야기에 담긴 사회 모습, 위만 조선의 발전과 멸망 과정, 8조법의 의미를 설명할 수 있다.",
  "est_minutes": 12,
  "story": "**고조선**은 우리 역사에서 가장 먼저 세워진 나라예요. 고려 때 일연이 쓴 **『삼국유사』**에는 **단군왕검**이 기원전 2333년에 고조선을 세웠다는 건국 이야기가 실려 있어요.\n\n하늘을 다스리는 환인의 아들 **환웅**이 바람·비·구름을 다스리는 **풍백·우사·운사**와 무리 3천 명을 이끌고 태백산으로 내려와, '널리 인간을 이롭게 한다'는 **홍익인간**의 뜻을 폈어요. 곰과 호랑이가 사람이 되기를 원했는데, 곰만 쑥과 마늘을 먹으며 견뎌 여자가 되었고, 환웅과 혼인해 단군왕검을 낳았어요.\n\n이 이야기는 당시 사회를 보여 주는 단서예요. 하늘의 자손이라고 내세운 것은 **선민사상**, 바람·비·구름을 중시한 것은 **농경 사회**, 곰을 섬기는 부족과 환웅 부족이 결합한 것은 **토테미즘**과 **부족 연합**을 보여 줘요. '단군'은 제사장, '왕검'은 정치 지배자를 뜻해 **제정일치** 사회였음을 알 수 있어요.\n\n고조선의 세력 범위는 **비파형 동검**, **탁자식 고인돌**, **미송리식 토기**가 나오는 지역과 겹쳐요. 기원전 3세기경에는 **부왕·준왕** 같은 강력한 왕이 등장해 왕위를 아들에게 물려주었고, **상·대부·장군** 같은 관직도 두었어요. 중국의 **연**나라와 맞설 만큼 강했지만, 연나라 장수 진개의 공격으로 서쪽 땅을 잃기도 했어요.\n\n기원전 194년, 중국에서 무리를 이끌고 건너온 **위만**이 준왕을 몰아내고 왕이 되었어요(**위만 조선**). 위만 조선은 **철기 문화**를 본격적으로 받아들여 영토를 넓혔고, 한반도 남쪽의 진과 중국 한나라 사이에서 물건을 사고팔아 이익을 얻는 **중계 무역**으로 번성했어요. 이를 경계한 **한 무제**가 대군을 보냈고, 고조선은 1년 가까이 맞섰지만 지배층이 분열하면서 **기원전 108년 왕검성이 함락**되어 멸망했어요. 한나라는 그 땅에 군현을 설치했어요.\n\n고조선에는 사회 질서를 지키는 **8조법(범금 8조)**이 있었는데 지금은 3개 조항만 전해져요. '사람을 죽인 자는 즉시 사형', '남에게 상처를 입힌 자는 곡식으로 갚음', '도둑질한 자는 노비로 삼되, 용서받으려면 50만 전을 냄'이에요. 여기서 **생명 존중**, **노동력과 농경 중시**, **사유 재산 보호**, **노비가 있는 계급 사회**, **화폐 사용**을 읽어 낼 수 있어요.\n\n- 시험 공식: **단군왕검·홍익인간·『삼국유사』·제정일치 = 고조선 건국**\n- 시험 공식: **위만·철기 본격 수용·중계 무역·한 무제·왕검성 = 위만 조선**",
  "keywords": [
   {
    "term": "단군왕검",
    "desc": "고조선을 세운 제사장 겸 정치 지배자 (제정일치)",
    "importance": 3,
    "concept_key": "gojoseon_founding"
   },
   {
    "term": "『삼국유사』",
    "desc": "고려 일연이 쓴 책, 고조선 건국 이야기 수록",
    "importance": 3,
    "concept_key": "gojoseon_founding"
   },
   {
    "term": "홍익인간",
    "desc": "널리 인간을 이롭게 한다는 건국 이념",
    "importance": 3,
    "concept_key": "gojoseon_founding"
   },
   {
    "term": "부왕 · 준왕",
    "desc": "기원전 3세기 왕위 세습, 상·대부·장군 관직",
    "importance": 2,
    "concept_key": "gojoseon_development"
   },
   {
    "term": "위만 조선",
    "desc": "기원전 194년 위만 집권, 철기 수용, 중계 무역",
    "importance": 3,
    "concept_key": "gojoseon_development"
   },
   {
    "term": "한 무제 · 왕검성",
    "desc": "기원전 108년 왕검성 함락, 고조선 멸망",
    "importance": 3,
    "concept_key": "gojoseon_development"
   },
   {
    "term": "8조법(범금 8조)",
    "desc": "3개 조항 전함: 살인·상해·도둑질 처벌",
    "importance": 3,
    "concept_key": "gojoseon_8jo"
   }
  ],
  "relations": [
   {
    "from": "환웅",
    "to": "곰 부족(웅녀)",
    "relation": "혼인 → 단군왕검",
    "desc": "하늘을 섬기는 부족과 곰을 섬기는 부족의 결합"
   },
   {
    "from": "위만",
    "to": "준왕",
    "relation": "왕위를 빼앗음",
    "desc": "기원전 194년"
   },
   {
    "from": "위만 조선",
    "to": "진과 한",
    "relation": "중계 무역",
    "desc": "사이에서 이익을 얻음"
   },
   {
    "from": "한 무제",
    "to": "고조선",
    "relation": "침입 → 멸망",
    "desc": "기원전 108년 왕검성 함락"
   }
  ],
  "timeline": [
   {
    "year": -2333,
    "when": "기원전 2333년",
    "label": "단군왕검, 고조선 건국",
    "desc": "『삼국유사』의 건국 이야기",
    "concept_key": "gojoseon_founding"
   },
   {
    "year": -300,
    "when": "기원전 3세기경",
    "label": "부왕·준왕 왕위 세습, 연과 대립",
    "desc": "진개의 공격으로 서쪽 땅을 잃음",
    "concept_key": "gojoseon_development"
   },
   {
    "year": -194,
    "when": "기원전 194년",
    "label": "위만 집권 (위만 조선)",
    "desc": "철기 본격 수용, 중계 무역",
    "concept_key": "gojoseon_development"
   },
   {
    "year": -108,
    "when": "기원전 108년",
    "label": "왕검성 함락, 고조선 멸망",
    "desc": "한 무제의 침입 → 한 군현 설치",
    "concept_key": "gojoseon_development"
   }
  ],
  "images": [],
  "summary": [
   "건국: 『삼국유사』의 단군왕검(기원전 2333년), 홍익인간 이념",
   "건국 이야기 → 선민사상·농경 사회·토테미즘·부족 연합·제정일치",
   "발전: 비파형 동검·탁자식 고인돌·미송리식 토기 분포, 부왕·준왕, 상·대부·장군",
   "위만 조선(기원전 194년): 철기 본격 수용, 중계 무역 → 한 무제 침입으로 기원전 108년 멸망",
   "8조법: 생명 존중·노동력 중시·사유 재산·노비(계급)·화폐 사용"
  ],
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "unit_key": "s1_u4",
  "step": 1,
  "seq": 4,
  "title": "여러 나라의 성장",
  "era": "초기 국가",
  "period": "기원전 2세기경 ~ 3세기경",
  "goal": "부여·고구려·옥저·동예·삼한의 정치 구조, 제천 행사, 독특한 풍습을 사료만 보고 구별할 수 있다.",
  "est_minutes": 14,
  "story": "고조선이 무너질 무렵, 철기 문화를 바탕으로 여러 나라가 성장했어요. 한능검에는 '이 사료는 어느 나라 이야기인가?'를 묻는 문제가 거의 매번 나와요. 나라마다 **정치 구조**, **제천 행사**(하늘에 지내는 제사), **독특한 풍습**을 짝지어 기억하는 것이 핵심이에요. 이 나라들의 모습은 3세기에 쓰인 중국 역사책 **「삼국지」 위서 동이전**에 기록되어 있어요.\n\n**부여**는 만주 쑹화강 유역의 넓은 평야에서 농사와 목축을 함께 했어요. 왕 아래 **마가·우가·저가·구가**라는 가(加)들이 각자 **사출도**라는 지역을 따로 다스렸어요. 왕의 힘이 약해서 흉년이 들면 왕에게 책임을 묻기도 했어요. 12월에는 **영고**라는 제천 행사를 열었고, 남의 물건을 훔치면 12배로 갚게 하는 **1책 12법**이 있었어요. 왕이 죽으면 사람을 함께 묻는 **순장**, 소의 발굽으로 점을 치는 **우제점복**, 형이 죽으면 동생이 형수를 아내로 맞는 **형사취수제**도 있었어요.\n\n**고구려**는 주몽이 졸본에서 세웠고 곧 국내성으로 도읍을 옮겼어요. 산이 많아 농사지을 땅이 부족해 주변을 정복해 물자를 얻었고, 집집마다 **부경**이라는 작은 창고를 두었어요. 왕 아래 **상가·고추가** 같은 대가들이 **사자·조의·선인** 같은 관리를 거느렸고, 나라의 중요한 일은 **제가 회의**에서 결정했어요. 10월에는 **동맹**이라는 제천 행사를 열었고, 혼인하면 신랑이 신부 집 뒤의 작은 집(서옥)에서 살다가 자식이 자라면 돌아가는 **서옥제**가 있었어요. 형사취수제는 고구려에도 있었어요.\n\n함경도 동해안의 **옥저**와 강원도 동해안의 **동예**에는 왕이 없고 **읍군·삼로**라는 군장이 자기 부족을 다스렸어요. 고구려의 압박을 받아 크게 성장하지 못했지요. 옥저는 어린 여자아이를 신랑 집에서 키운 뒤 혼인시키는 **민며느리제**와, 가족이 죽으면 뼈를 추려 한 덧널에 함께 묻는 **가족 공동 무덤**이 특징이에요. 동예는 다른 부족의 영역을 침범하면 노비·소·말로 갚게 하는 **책화**, 같은 씨족끼리 혼인하지 않는 **족외혼**, 10월의 제천 행사 **무천**이 유명하고, **단궁**(활)·**과하마**(작은 말)·**반어피**(바다표범 가죽)가 특산물이었어요.\n\n한반도 남쪽에는 **마한·진한·변한**의 **삼한**이 있었어요. 마한의 **목지국** 지배자가 삼한을 이끌었고, 큰 세력의 군장은 **신지·견지**, 작은 세력의 군장은 **읍차·부례**라고 불렀어요. 삼한의 특징은 **제정 분리**예요. 제사장인 **천군**이 **소도**라는 신성한 곳을 다스렸는데, 죄인이 소도로 도망쳐도 잡아갈 수 없었어요. 벼농사가 발달해 씨를 뿌린 **5월**과 추수를 마친 **10월**에 **계절제**를 열었고, **변한**은 철이 많이 나서 낙랑과 왜에 수출하고 철을 화폐처럼 쓰기도 했어요.\n\n- 시험 공식: **사출도·영고·1책 12법 = 부여** / **제가 회의·동맹·서옥제·부경 = 고구려**\n- 시험 공식: **민며느리제·가족 공동 무덤 = 옥저** / **책화·족외혼·무천·단궁·과하마·반어피 = 동예**\n- 시험 공식: **천군·소도·제정 분리·5월/10월 계절제·변한의 철 = 삼한**",
  "keywords": [
   {
    "term": "사출도 · 영고 · 1책 12법",
    "desc": "부여: 가(加)들이 다스린 지역, 12월 제천 행사, 도둑질 12배 배상",
    "importance": 3,
    "concept_key": "buyeo"
   },
   {
    "term": "순장 · 우제점복 · 형사취수제",
    "desc": "부여의 풍습 (형사취수제는 고구려에도)",
    "importance": 2,
    "concept_key": "buyeo"
   },
   {
    "term": "제가 회의 · 동맹 · 서옥제",
    "desc": "고구려: 회의 기구, 10월 제천 행사, 혼인 풍습",
    "importance": 3,
    "concept_key": "goguryeo_early"
   },
   {
    "term": "부경",
    "desc": "고구려 집집마다의 작은 창고",
    "importance": 2,
    "concept_key": "goguryeo_early"
   },
   {
    "term": "민며느리제 · 가족 공동 무덤",
    "desc": "옥저의 혼인·장례 풍습",
    "importance": 3,
    "concept_key": "okjeo"
   },
   {
    "term": "읍군 · 삼로",
    "desc": "옥저·동예의 군장 (왕이 없음)",
    "importance": 3,
    "concept_key": "okjeo"
   },
   {
    "term": "책화 · 족외혼 · 무천",
    "desc": "동예의 풍습과 10월 제천 행사",
    "importance": 3,
    "concept_key": "dongye"
   },
   {
    "term": "단궁 · 과하마 · 반어피",
    "desc": "동예의 특산물",
    "importance": 2,
    "concept_key": "dongye"
   },
   {
    "term": "천군 · 소도",
    "desc": "삼한의 제사장과 신성 지역 → 제정 분리",
    "importance": 3,
    "concept_key": "samhan"
   },
   {
    "term": "목지국 · 신지·읍차",
    "desc": "삼한을 이끈 마한의 소국, 군장 이름",
    "importance": 2,
    "concept_key": "samhan"
   },
   {
    "term": "변한의 철",
    "desc": "낙랑·왜에 수출, 화폐처럼 사용",
    "importance": 3,
    "concept_key": "samhan"
   }
  ],
  "relations": [
   {
    "from": "부여의 왕",
    "to": "마가·우가·저가·구가",
    "relation": "각자 사출도를 다스림",
    "desc": "왕권이 약한 연맹 왕국"
   },
   {
    "from": "고구려",
    "to": "옥저·동예",
    "relation": "압박·공물 수취",
    "desc": "그래서 옥저·동예는 크게 성장하지 못함"
   },
   {
    "from": "마한 목지국",
    "to": "삼한",
    "relation": "주도",
    "desc": "목지국 지배자가 삼한을 이끎"
   },
   {
    "from": "천군",
    "to": "소도",
    "relation": "다스림",
    "desc": "제사장과 정치 지배자가 나뉜 제정 분리"
   },
   {
    "from": "변한",
    "to": "낙랑·왜",
    "relation": "철 수출",
    "desc": "철을 화폐처럼 사용"
   }
  ],
  "timeline": [
   {
    "year": -200,
    "when": "기원전 2세기경",
    "label": "부여 성장",
    "desc": "만주 쑹화강 유역",
    "concept_key": "buyeo"
   },
   {
    "year": -37,
    "when": "기원전 37년",
    "label": "주몽, 졸본에서 고구려 건국",
    "desc": "『삼국사기』의 기록",
    "concept_key": "goguryeo_early"
   },
   {
    "year": 3,
    "when": "3년",
    "label": "고구려, 국내성으로 천도",
    "desc": "유리왕",
    "concept_key": "goguryeo_early"
   },
   {
    "year": 280,
    "when": "3세기 후반",
    "label": "「삼국지」 위서 동이전 편찬",
    "desc": "여러 나라의 풍속을 기록 → 사료 문제의 출처"
   },
   {
    "year": 494,
    "when": "494년",
    "label": "부여, 고구려에 완전히 편입",
    "desc": "STEP 2(삼국)에서 이어짐",
    "concept_key": "buyeo"
   }
  ],
  "images": [],
  "summary": [
   "부여: 사출도(마가·우가·저가·구가), 12월 영고, 1책 12법, 순장·우제점복·형사취수제",
   "고구려: 제가 회의, 상가·고추가와 사자·조의·선인, 10월 동맹, 서옥제, 부경",
   "옥저: 읍군·삼로, 민며느리제, 가족 공동 무덤",
   "동예: 읍군·삼로, 책화, 족외혼, 10월 무천, 단궁·과하마·반어피",
   "삼한: 목지국 주도, 천군·소도(제정 분리), 5월·10월 계절제, 변한의 철 수출"
  ],
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 }
]

const concepts: KhConcept[] = [
 {
  "concept_key": "paleo_tools",
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "category": "유물·유적",
  "title": "구석기 시대의 도구 — 뗀석기",
  "summary": "돌을 깨뜨리거나 떼어 내 만든 뗀석기를 사용했다. 대표 유물은 연천 전곡리 주먹도끼와 후기의 슴베찌르개다.",
  "keywords": [
   "뗀석기",
   "주먹도끼",
   "연천 전곡리",
   "슴베찌르개",
   "찍개"
  ],
  "importance": 3,
  "related": [
   "paleo_life"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "paleo_life",
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "category": "사회",
  "title": "구석기 시대의 생활 — 이동과 평등",
  "summary": "사냥과 채집으로 먹을거리를 얻으며 옮겨 다녔고 동굴·바위 그늘·막집에 살았다. 지배와 피지배가 없는 평등한 무리 사회였다.",
  "keywords": [
   "이동 생활",
   "동굴",
   "막집",
   "사냥과 채집",
   "평등한 무리 사회"
  ],
  "importance": 3,
  "related": [
   "paleo_tools",
   "neo_life"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "neo_tools",
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "category": "유물·유적",
  "title": "신석기 시대의 도구 — 간석기와 토기",
  "summary": "돌을 갈아 만든 간석기와 토기를 처음 사용했다. 대표 토기는 빗살무늬 토기이고, 갈돌과 갈판으로 곡식을 갈고 가락바퀴·뼈바늘로 옷과 그물을 만들었다.",
  "keywords": [
   "간석기",
   "빗살무늬 토기",
   "갈돌과 갈판",
   "가락바퀴",
   "뼈바늘"
  ],
  "importance": 3,
  "related": [
   "neo_life"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "neo_life",
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "category": "사회",
  "title": "신석기 시대의 생활 — 농경과 정착",
  "summary": "조·피 등을 재배하는 농경이 시작되어 강가·바닷가의 움집에서 정착 생활을 했다. 씨족 중심의 평등 사회였고 애니미즘·토테미즘·샤머니즘이 나타났다.",
  "keywords": [
   "농경 시작",
   "정착 생활",
   "움집",
   "씨족",
   "애니미즘",
   "토테미즘",
   "샤머니즘",
   "서울 암사동"
  ],
  "importance": 3,
  "related": [
   "neo_tools",
   "paleo_life"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "bronze_artifacts",
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "category": "유물·유적",
  "title": "청동기 시대의 유물",
  "summary": "비파형 동검·거친무늬 거울(청동 무기·의식 도구), 반달 돌칼(벼 이삭 수확), 민무늬 토기·미송리식 토기가 대표 유물이다.",
  "keywords": [
   "비파형 동검",
   "거친무늬 거울",
   "반달 돌칼",
   "민무늬 토기",
   "미송리식 토기"
  ],
  "importance": 3,
  "related": [
   "bronze_society",
   "iron_age"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "bronze_society",
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "category": "사회",
  "title": "청동기 시대의 사회 — 계급과 군장",
  "summary": "벼농사가 시작되어 잉여 생산물과 사유 재산이 생기고 계급이 나뉘었다. 군장이 등장해 선민사상을 내세웠고, 고인돌은 지배층의 무덤이다.",
  "keywords": [
   "벼농사",
   "잉여 생산물",
   "사유 재산",
   "계급",
   "군장",
   "선민사상",
   "고인돌",
   "배산임수"
  ],
  "importance": 3,
  "related": [
   "bronze_artifacts",
   "neo_life"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "iron_age",
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "category": "경제",
  "title": "철기 시대 — 철기 보급과 중국과의 교류",
  "summary": "철제 농기구·무기가 보급되었다. 세형동검·잔무늬 거울·거푸집은 독자적 청동기 문화를, 명도전·반량전·오수전과 창원 다호리 붓은 중국과의 교류와 한자 사용을 보여 준다.",
  "keywords": [
   "철제 농기구",
   "세형동검",
   "잔무늬 거울",
   "거푸집",
   "명도전",
   "반량전",
   "오수전",
   "창원 다호리 붓",
   "널무덤",
   "독무덤"
  ],
  "importance": 3,
  "related": [
   "bronze_artifacts"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "gojoseon_founding",
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "category": "정치",
  "title": "고조선의 건국 이야기",
  "summary": "『삼국유사』에 단군왕검의 기원전 2333년 건국 이야기가 전한다. 선민사상·농경 사회·토테미즘·부족 연합·제정일치와 홍익인간 이념을 보여 준다.",
  "keywords": [
   "단군왕검",
   "삼국유사",
   "홍익인간",
   "환웅",
   "풍백·우사·운사",
   "제정일치",
   "선민사상"
  ],
  "importance": 3,
  "related": [
   "gojoseon_development",
   "gojoseon_8jo"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "gojoseon_development",
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "category": "정치",
  "title": "고조선의 발전과 멸망 — 위만 조선",
  "summary": "기원전 3세기 부왕·준왕이 왕위를 세습하고 상·대부·장군을 두었다. 기원전 194년 위만이 집권해 철기를 본격 수용하고 중계 무역으로 번성했으나, 한 무제의 공격으로 기원전 108년 왕검성이 함락되었다.",
  "keywords": [
   "부왕",
   "준왕",
   "상·대부·장군",
   "연",
   "위만",
   "중계 무역",
   "한 무제",
   "왕검성"
  ],
  "importance": 3,
  "related": [
   "gojoseon_founding"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "gojoseon_8jo",
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "category": "사회",
  "title": "고조선의 8조법",
  "summary": "8조법(범금 8조) 중 3개 조항이 전한다: 살인자는 사형, 상해는 곡식으로 배상, 도둑질은 노비로 삼거나 50만 전. 생명 존중·노동력 중시·사유 재산·계급(노비)·화폐 사용을 알 수 있다.",
  "keywords": [
   "8조법",
   "범금 8조",
   "곡식으로 배상",
   "노비",
   "50만 전",
   "「한서」 지리지"
  ],
  "importance": 3,
  "related": [
   "gojoseon_founding"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "buyeo",
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "category": "정치",
  "title": "부여",
  "summary": "만주 쑹화강 유역. 왕 아래 마가·우가·저가·구가가 사출도를 다스렸다. 12월 영고, 1책 12법, 순장, 우제점복, 형사취수제.",
  "keywords": [
   "사출도",
   "마가·우가·저가·구가",
   "영고",
   "1책 12법",
   "순장",
   "우제점복",
   "형사취수제"
  ],
  "importance": 3,
  "related": [
   "goguryeo_early"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "goguryeo_early",
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "category": "정치",
  "title": "초기 고구려",
  "summary": "주몽이 졸본에서 건국. 상가·고추가 등 대가가 사자·조의·선인을 거느렸고 제가 회의에서 중요한 일을 결정했다. 10월 동맹, 서옥제, 부경.",
  "keywords": [
   "졸본",
   "제가 회의",
   "고추가",
   "사자·조의·선인",
   "동맹",
   "서옥제",
   "부경"
  ],
  "importance": 3,
  "related": [
   "buyeo"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "okjeo",
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "category": "사회",
  "title": "옥저",
  "summary": "함경도 동해안. 왕 없이 읍군·삼로가 다스렸다. 민며느리제와 가족 공동 무덤이 있었고, 고구려에 소금·어물 등을 바쳤다.",
  "keywords": [
   "민며느리제",
   "가족 공동 무덤",
   "읍군·삼로"
  ],
  "importance": 3,
  "related": [
   "dongye"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "dongye",
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "category": "사회",
  "title": "동예",
  "summary": "강원도 동해안. 읍군·삼로가 다스렸다. 책화, 족외혼, 10월 무천, 특산물 단궁·과하마·반어피.",
  "keywords": [
   "책화",
   "족외혼",
   "무천",
   "단궁",
   "과하마",
   "반어피"
  ],
  "importance": 3,
  "related": [
   "okjeo"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "concept_key": "samhan",
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "category": "정치",
  "title": "삼한 (마한·진한·변한)",
  "summary": "마한의 목지국 지배자가 이끌었고 신지·견지, 읍차·부례 등의 군장이 있었다. 천군이 소도를 다스린 제정 분리 사회, 5월·10월 계절제, 변한의 철 수출.",
  "keywords": [
   "목지국",
   "신지·견지",
   "읍차·부례",
   "천군",
   "소도",
   "제정 분리",
   "계절제",
   "변한 철"
  ],
  "importance": 3,
  "related": [
   "gojoseon_founding"
  ],
  "image": null,
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 }
]

const questions: KhQuestion[] = [
 {
  "question_key": "s1_u1_paleo_tools_l1a",
  "concept_key": "paleo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "다음 중 구석기 시대 사람들이 사용한 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "뗀석기",
   "간석기"
  ],
  "answer": "뗀석기",
  "hint": "'떼다'와 '갈다' 중 더 단순하고 오래된 방법을 떠올려 보세요.",
  "explanation": "구석기 시대에는 돌을 깨뜨리거나 떼어 내 만든 뗀석기를 썼어요. 돌을 갈아 만든 간석기는 신석기 시대의 도구예요.",
  "choice_notes": [
   "돌을 깨뜨리거나 떼어 내 만든 도구로 구석기 시대에 사용했어요.",
   "돌을 갈아 만든 간석기는 신석기 시대부터 사용했어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_tools_l1b",
  "concept_key": "paleo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "경기도 연천 전곡리에서 발견되어 유명해진 구석기 시대의 대표 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "반달 돌칼",
   "주먹도끼"
  ],
  "answer": "주먹도끼",
  "hint": "주먹에 쥐고 여러 용도로 쓰는 도구예요.",
  "explanation": "연천 전곡리에서 발견된 주먹도끼는 동아시아에도 주먹도끼 문화가 있었음을 보여 준 구석기 시대 유물이에요.",
  "choice_notes": [
   "벼 이삭을 따는 데 쓴 청동기 시대 농기구예요.",
   "한 손에 쥐고 자르고 찍고 파는 데 두루 쓴 구석기 대표 도구예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_tools_l2a",
  "concept_key": "paleo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "구석기 시대 후기에 만들어진, 나무 자루에 꽂아 창처럼 쓴 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "가락바퀴",
   "슴베찌르개",
   "비파형 동검"
  ],
  "answer": "슴베찌르개",
  "hint": "'찌르개'라는 이름에 쓰임새가 들어 있어요.",
  "explanation": "슴베찌르개는 자루에 꽂아 창처럼 쓴 후기 구석기 시대의 뗀석기예요.",
  "choice_notes": [
   "실을 뽑는 데 쓴 신석기 시대 도구예요.",
   "'슴베'는 자루에 꽂는 부분이에요. 후기 구석기 시대의 뗀석기예요.",
   "청동기 시대의 청동 검이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_tools_l2b",
  "concept_key": "paleo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "다음 유물 중 만들어진 시대가 다른 하나는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "주먹도끼",
   "찍개",
   "빗살무늬 토기"
  ],
  "answer": "빗살무늬 토기",
  "hint": "토기를 처음 만든 시대는 언제일까요?",
  "explanation": "주먹도끼와 찍개는 구석기 시대의 뗀석기이고, 빗살무늬 토기는 신석기 시대의 토기예요.",
  "choice_notes": [
   "구석기 시대의 대표 뗀석기예요.",
   "돌의 한쪽을 떼어 날을 세운 구석기 시대 뗀석기예요.",
   "신석기 시대의 토기예요. 나머지 둘은 구석기 시대 뗀석기예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_tools_l3",
  "concept_key": "paleo_tools",
  "related_concepts": [
   "neo_tools"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "구석기 시대와 신석기 시대를 바르게 비교한 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "구석기 시대에는 토기를 만들어 음식을 저장했다.",
   "신석기 시대에는 뗀석기만 사용했다.",
   "구석기 시대에는 뗀석기를, 신석기 시대에는 간석기를 주로 사용했다.",
   "구석기 시대부터 벼농사를 지었다.",
   "신석기 시대에 처음으로 청동 무기를 만들었다."
  ],
  "answer": "구석기 시대에는 뗀석기를, 신석기 시대에는 간석기를 주로 사용했다.",
  "hint": "도구를 만드는 방법(떼기·갈기)을 비교해 보세요.",
  "explanation": "구석기 시대에는 뗀석기, 신석기 시대에는 간석기를 주로 사용했어요. 토기·농경은 신석기, 벼농사·청동기는 청동기 시대예요.",
  "choice_notes": [
   "토기는 신석기 시대에 처음 만들었어요.",
   "신석기 시대의 대표 도구는 돌을 갈아 만든 간석기예요.",
   "도구 만드는 방법이 떼기 → 갈기로 발전했어요.",
   "벼농사는 청동기 시대에 시작되었어요. 구석기 시대에는 농사를 짓지 않았어요.",
   "청동 무기는 청동기 시대의 유물이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_tools_l4",
  "concept_key": "paleo_tools",
  "related_concepts": [
   "paleo_life"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 도구",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "(가) 시대의 생활 모습으로 옳은 것은?",
  "source_text": "이 유물은 경기도 연천 전곡리에서 발견된 (가) 시대의 주먹도끼이다. 이 발견으로 동아시아에는 주먹도끼 문화가 없었다는 서양 학자의 주장이 힘을 잃었다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "주로 동굴이나 막집에 살며 이동 생활을 하였다.",
   "반달 돌칼로 벼 이삭을 수확하였다.",
   "빗살무늬 토기에 곡식을 저장하였다.",
   "지배층의 무덤으로 고인돌을 만들었다.",
   "철제 농기구를 사용하여 농사를 지었다."
  ],
  "answer": "주로 동굴이나 막집에 살며 이동 생활을 하였다.",
  "hint": "연천 전곡리 주먹도끼가 나온 시대예요.",
  "explanation": "(가)는 주먹도끼가 발견된 구석기 시대예요. 구석기 사람들은 농사를 짓지 않고 사냥·채집을 하며 동굴이나 막집에서 이동 생활을 했어요.",
  "choice_notes": [
   "주먹도끼를 쓴 구석기 시대의 생활 모습이에요.",
   "청동기 시대의 모습이에요.",
   "신석기 시대의 모습이에요.",
   "고인돌은 청동기 시대 지배층의 무덤이에요.",
   "철기 시대의 모습이에요."
  ],
  "source_ref": "자체 제작 (연천 전곡리 주먹도끼 발견 사실 바탕)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l1a",
  "concept_key": "paleo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "구석기 시대 사람들은 어떻게 살았을까요?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "한곳에 정착해 농사를 지었다",
   "먹을거리를 찾아 옮겨 다니며 살았다"
  ],
  "answer": "먹을거리를 찾아 옮겨 다니며 살았다",
  "hint": "구석기 시대에는 아직 농사를 몰랐어요.",
  "explanation": "구석기 사람들은 농사를 짓지 않고 사냥과 채집을 하며 먹을거리를 찾아 옮겨 다녔어요.",
  "choice_notes": [
   "농사와 정착 생활은 신석기 시대부터예요.",
   "사냥·채집으로 먹을거리를 얻으며 이동 생활을 했어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l1b",
  "concept_key": "paleo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "구석기 시대 사람들이 주로 지낸 곳은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "동굴이나 막집",
   "강가의 움집 마을"
  ],
  "answer": "동굴이나 막집",
  "hint": "옮겨 다니며 살려면 어떤 집이 알맞을까요?",
  "explanation": "구석기 사람들은 이동 생활을 했기 때문에 동굴이나 바위 그늘, 임시로 지은 막집에서 지냈어요.",
  "choice_notes": [
   "이동 생활을 해서 동굴·바위 그늘·막집에서 지냈어요.",
   "움집 마을은 정착 생활을 한 신석기 시대 모습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l2a",
  "concept_key": "paleo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "구석기 시대 사회의 모습으로 알맞은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "군장이 다스리는 계급 사회",
   "왕이 다스리는 국가",
   "지배자 없이 함께 사냥하고 나누는 평등한 무리 사회"
  ],
  "answer": "지배자 없이 함께 사냥하고 나누는 평등한 무리 사회",
  "hint": "남는 재산이 없던 시대에 지배자가 있었을까요?",
  "explanation": "구석기 시대에는 사유 재산과 계급이 없어서 무리 지어 함께 사냥하고 나누는 평등한 사회였어요.",
  "choice_notes": [
   "계급과 군장은 청동기 시대에 나타났어요.",
   "국가는 청동기 시대 이후 고조선부터 나타나요.",
   "구석기 시대는 평등한 무리 사회였어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l2b",
  "concept_key": "paleo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "구석기 시대 사람들이 식량을 얻은 방법은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "사냥과 채집, 물고기 잡이",
   "조·피 같은 잡곡 재배",
   "벼농사"
  ],
  "answer": "사냥과 채집, 물고기 잡이",
  "hint": "농사가 시작되기 전이에요.",
  "explanation": "구석기 사람들은 사냥과 채집, 물고기 잡이로 식량을 얻었어요. 농경은 신석기, 벼농사는 청동기 시대예요.",
  "choice_notes": [
   "구석기 시대의 식량 획득 방법이에요.",
   "잡곡 농사는 신석기 시대에 시작되었어요.",
   "벼농사는 청동기 시대에 시작되었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l3",
  "concept_key": "paleo_life",
  "related_concepts": [
   "neo_life"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "구석기 시대에 볼 수 있는 모습으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "움집을 짓고 한곳에 모여 살았다.",
   "가락바퀴로 실을 뽑아 옷을 만들었다.",
   "고인돌을 만들어 지배자를 묻었다.",
   "조·피 등 잡곡을 재배하였다.",
   "무리를 지어 사냥하고 먹을거리를 찾아 옮겨 다녔다."
  ],
  "answer": "무리를 지어 사냥하고 먹을거리를 찾아 옮겨 다녔다.",
  "hint": "농경·정착·계급이 모두 없던 시대예요.",
  "explanation": "구석기 시대에는 무리를 지어 사냥·채집을 하며 옮겨 다녔어요. 움집·가락바퀴·잡곡 재배는 신석기, 고인돌은 청동기 시대예요.",
  "choice_notes": [
   "움집과 정착 생활은 신석기 시대 모습이에요.",
   "가락바퀴는 신석기 시대 도구예요.",
   "고인돌은 청동기 시대 지배층의 무덤이에요.",
   "잡곡 재배는 신석기 시대에 시작되었어요.",
   "구석기 시대의 이동 생활이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_paleo_life_l4",
  "concept_key": "paleo_life",
  "related_concepts": [
   "paleo_tools"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "구석기 시대의 생활",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 자료에 나타난 시대에 대한 설명으로 옳은 것은?",
  "source_text": "[유적 탐구 보고서]\n○ 유적: 공주 석장리, 연천 전곡리\n○ 주요 유물: 주먹도끼, 찍개, 슴베찌르개\n○ 특징: 동굴과 강가에서 생활한 흔적이 발견됨",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "빗살무늬 토기를 만들어 사용하였다.",
   "농경이 시작되어 정착 생활을 하였다.",
   "사람들이 무리를 지어 이동 생활을 하였다.",
   "군장이 등장하여 부족을 다스렸다.",
   "철제 무기로 정복 전쟁을 벌였다."
  ],
  "answer": "사람들이 무리를 지어 이동 생활을 하였다.",
  "hint": "유물 목록(주먹도끼·찍개·슴베찌르개)의 공통점을 찾아보세요.",
  "explanation": "공주 석장리·연천 전곡리 유적과 주먹도끼·찍개·슴베찌르개는 구석기 시대의 것이에요. 구석기 사람들은 무리를 지어 이동 생활을 했어요.",
  "choice_notes": [
   "신석기 시대예요.",
   "신석기 시대예요.",
   "주먹도끼·슴베찌르개가 나온 구석기 시대의 모습이에요.",
   "청동기 시대예요.",
   "철기 시대예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l1a",
  "concept_key": "neo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "신석기 시대를 대표하는 토기는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "미송리식 토기",
   "빗살무늬 토기"
  ],
  "answer": "빗살무늬 토기",
  "hint": "빗으로 그은 듯한 무늬가 있어요.",
  "explanation": "빗살무늬 토기는 신석기 시대의 대표 토기예요. 미송리식 토기는 청동기 시대 토기예요.",
  "choice_notes": [
   "청동기 시대의 토기예요.",
   "빗살 같은 무늬를 새긴 신석기 대표 토기예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l1b",
  "concept_key": "neo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "신석기 시대에 처음 사용한 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "돌을 갈아 만든 간석기",
   "철제 농기구"
  ],
  "answer": "돌을 갈아 만든 간석기",
  "hint": "'신(新)석기'는 새로운 돌 도구라는 뜻이에요.",
  "explanation": "신석기 시대에는 돌을 갈아 날카롭고 정교한 간석기를 처음 만들었어요.",
  "choice_notes": [
   "신석기 시대에 처음 만든 정교한 돌 도구예요.",
   "철제 농기구는 철기 시대부터 사용했어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l2a",
  "concept_key": "neo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "신석기 시대 사람들이 실을 뽑는 데 사용한 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "반달 돌칼",
   "주먹도끼",
   "가락바퀴"
  ],
  "answer": "가락바퀴",
  "hint": "바퀴처럼 돌려서 실을 꼬았어요.",
  "explanation": "신석기 사람들은 가락바퀴로 실을 뽑고 뼈바늘로 옷이나 그물을 만들었어요.",
  "choice_notes": [
   "벼 이삭을 딴 청동기 시대 농기구예요.",
   "구석기 시대의 뗀석기예요.",
   "실을 뽑는 데 쓴 신석기 시대 도구예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l2b",
  "concept_key": "neo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "신석기 시대에 곡식을 갈아 가루로 만들 때 쓴 도구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "갈돌과 갈판",
   "거푸집",
   "슴베찌르개"
  ],
  "answer": "갈돌과 갈판",
  "hint": "맷돌의 옛날 모습을 떠올려 보세요.",
  "explanation": "신석기 시대에 농경이 시작되면서 갈돌과 갈판으로 곡식을 갈았어요.",
  "choice_notes": [
   "곡식을 가는 데 쓴 신석기 시대 도구예요.",
   "청동기를 만드는 틀로, 철기 시대 유물이에요.",
   "구석기 시대의 사냥 도구예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l3",
  "concept_key": "neo_tools",
  "related_concepts": [
   "neo_life"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "신석기 시대의 유물과 그 쓰임을 바르게 연결한 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "가락바퀴 – 벼 이삭을 자름",
   "빗살무늬 토기 – 곡식을 저장하거나 음식을 조리함",
   "뼈바늘 – 청동을 녹여 붓는 틀",
   "갈돌과 갈판 – 짐승을 사냥함",
   "간석기 – 지배자의 권위를 나타내는 의식용 청동 칼"
  ],
  "answer": "빗살무늬 토기 – 곡식을 저장하거나 음식을 조리함",
  "hint": "토기는 무엇을 담는 그릇일까요?",
  "explanation": "빗살무늬 토기는 곡식을 저장하거나 음식을 조리하는 데 썼어요. 가락바퀴는 실 뽑기, 뼈바늘은 옷·그물 만들기, 갈돌과 갈판은 곡식 갈기에 썼어요.",
  "choice_notes": [
   "벼 이삭을 자른 도구는 청동기 시대의 반달 돌칼이에요.",
   "신석기 시대 토기의 쓰임이에요.",
   "청동을 녹여 붓는 틀은 거푸집이에요. 뼈바늘은 옷·그물을 만드는 데 썼어요.",
   "갈돌과 갈판은 곡식을 가는 도구예요.",
   "지배자의 의식용 칼은 청동기 시대의 비파형 동검이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_tools_l4",
  "concept_key": "neo_tools",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 도구와 토기",
  "level": 4,
  "importance": 3,
  "qtype": "artifact",
  "stem": "(가)에 들어갈 유물로 가장 적절한 것은?",
  "source_text": "[한국사 탐구 활동]\n주제: (가)을/를 통해 본 신석기 시대\n– 겉면에 빗살 같은 무늬를 새김\n– 바닥이 뾰족한 것이 많아 모래땅에 꽂아 사용함\n– 서울 암사동 유적에서 많이 출토됨",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "민무늬 토기",
   "미송리식 토기",
   "거친무늬 거울",
   "빗살무늬 토기",
   "비파형 동검"
  ],
  "answer": "빗살무늬 토기",
  "hint": "서울 암사동 유적은 신석기 시대 유적이에요.",
  "explanation": "겉면에 빗살 같은 무늬를 새기고 바닥이 뾰족하며 서울 암사동에서 많이 나온 것은 신석기 시대의 빗살무늬 토기예요.",
  "choice_notes": [
   "청동기 시대 토기로 무늬가 없어요.",
   "청동기 시대 토기예요.",
   "청동기 시대의 청동 거울이에요.",
   "빗살 같은 무늬, 뾰족한 바닥, 서울 암사동 — 신석기 시대 토기예요.",
   "청동기 시대의 청동 검이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l1a",
  "concept_key": "neo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "신석기 시대에 처음 시작된 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "철기 사용",
   "농경"
  ],
  "answer": "농경",
  "hint": "사냥·채집 다음 단계의 식량 생산 방법이에요.",
  "explanation": "신석기 시대에 조·피 같은 잡곡을 기르는 농경이 시작되었어요.",
  "choice_notes": [
   "철기는 기원전 5세기경부터 보급되었어요.",
   "조·피 등을 기르는 농경이 신석기 시대에 시작되었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l1b",
  "concept_key": "neo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "신석기 시대 사람들이 지은 집은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "강가나 바닷가의 움집",
   "옮겨 다니며 지은 막집"
  ],
  "answer": "강가나 바닷가의 움집",
  "hint": "농사를 지으며 한곳에 머물러 살았어요.",
  "explanation": "신석기 사람들은 정착 생활을 하며 강가나 바닷가에 땅을 파고 지붕을 얹은 움집을 지었어요.",
  "choice_notes": [
   "땅을 파고 지붕을 얹은 신석기 시대 집이에요.",
   "막집은 이동 생활을 한 구석기 시대의 집이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l2a",
  "concept_key": "neo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "신석기 시대에 농경이 시작되면서 나타난 변화는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "계급과 군장의 등장",
   "한곳에 머물러 사는 정착 생활",
   "철제 무기를 이용한 정복 전쟁"
  ],
  "answer": "한곳에 머물러 사는 정착 생활",
  "hint": "씨를 뿌린 땅을 두고 떠날 수 있을까요?",
  "explanation": "농경이 시작되자 사람들은 한곳에 머물러 사는 정착 생활을 하게 되었어요.",
  "choice_notes": [
   "계급과 군장은 청동기 시대에 나타났어요.",
   "농사를 지으려면 한곳에 머물러야 했어요.",
   "철기 시대의 모습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l2b",
  "concept_key": "neo_life",
  "related_concepts": [],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "특정 동물을 부족의 조상으로 여겨 숭배하는 신석기 시대의 신앙은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "애니미즘",
   "샤머니즘",
   "토테미즘"
  ],
  "answer": "토테미즘",
  "hint": "'토템(totem)'은 부족의 상징 동물이라는 뜻이에요.",
  "explanation": "토테미즘은 특정 동물을 부족의 조상으로 섬기는 신앙이에요. 고조선 건국 이야기의 곰 숭배와도 연결돼요.",
  "choice_notes": [
   "해·물 같은 자연물에 영혼이 있다고 믿는 신앙이에요.",
   "무당이 신과 사람을 이어 준다고 믿는 신앙이에요.",
   "특정 동물을 부족의 조상으로 섬기는 신앙이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l3",
  "concept_key": "neo_life",
  "related_concepts": [
   "bronze_society",
   "paleo_life"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "신석기 시대의 사회 모습으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "벼농사가 널리 이루어지고 사유 재산이 생겼다.",
   "군장이 하늘의 자손이라고 내세웠다.",
   "8조법으로 사회 질서를 유지하였다.",
   "씨족을 중심으로 한 평등한 사회였다.",
   "동굴과 막집에서 이동 생활을 하였다."
  ],
  "answer": "씨족을 중심으로 한 평등한 사회였다.",
  "hint": "농경은 시작됐지만 아직 계급은 없었어요.",
  "explanation": "신석기 시대는 농경과 정착 생활을 했지만 아직 씨족 중심의 평등한 사회였어요. 계급·군장은 청동기 시대예요.",
  "choice_notes": [
   "청동기 시대의 모습이에요.",
   "청동기 시대 군장의 선민사상이에요.",
   "고조선의 모습이에요.",
   "신석기 시대는 아직 계급이 없는 평등 사회였어요.",
   "구석기 시대의 모습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u1_neo_life_l4",
  "concept_key": "neo_life",
  "related_concepts": [
   "neo_tools"
  ],
  "unit_key": "s1_u1",
  "step": 1,
  "era": "선사 시대",
  "topic": "신석기 시대의 생활과 신앙",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 유적이 만들어진 시대의 생활 모습으로 옳은 것은?",
  "source_text": "○ 서울 암사동 유적: 땅을 둥글게 파고 지은 집터가 모여 있고, 집터 가운데에서 불을 피운 화덕 자리가 발견되었다. 빗살무늬 토기와 갈돌, 그물추도 함께 출토되었다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "반달 돌칼로 벼를 수확하였다.",
   "가락바퀴와 뼈바늘로 옷이나 그물을 만들었다.",
   "고인돌을 만들어 지배층을 묻었다.",
   "주먹도끼 하나로 여러 가지 일을 하며 동굴에 살았다.",
   "명도전 등 중국 화폐로 교역하였다."
  ],
  "answer": "가락바퀴와 뼈바늘로 옷이나 그물을 만들었다.",
  "hint": "움집터·빗살무늬 토기·갈돌이 나온 유적이에요.",
  "explanation": "서울 암사동 유적은 신석기 시대 유적이에요. 신석기 사람들은 가락바퀴와 뼈바늘로 옷이나 그물을 만들었어요.",
  "choice_notes": [
   "청동기 시대예요.",
   "빗살무늬 토기·움집터가 나온 신석기 시대의 모습이에요.",
   "청동기 시대예요.",
   "구석기 시대예요.",
   "철기 시대예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l1a",
  "concept_key": "bronze_artifacts",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "청동기 시대의 대표적인 청동 검은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "비파형 동검",
   "세형동검"
  ],
  "answer": "비파형 동검",
  "hint": "악기 모양을 닮은 검이에요.",
  "explanation": "청동기 시대의 대표 청동 검은 비파형 동검이고, 철기 시대에는 세형동검으로 발전했어요.",
  "choice_notes": [
   "악기 비파 모양의 청동기 시대 검이에요.",
   "날이 가는 세형동검은 철기 시대의 우리 고유 청동 검이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l1b",
  "concept_key": "bronze_artifacts",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "청동기 시대에 벼 이삭을 딸 때 쓴 농기구는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "철제 낫",
   "반달 돌칼"
  ],
  "answer": "반달 돌칼",
  "hint": "청동기 시대에도 농기구는 돌로 만들었어요.",
  "explanation": "청동은 귀해서 농기구는 여전히 돌로 만들었어요. 반달 돌칼로 벼 이삭을 땄어요.",
  "choice_notes": [
   "철제 농기구는 철기 시대부터 썼어요.",
   "반달 모양의 돌칼로 벼 이삭을 땄어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l2a",
  "concept_key": "bronze_artifacts",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "청동기 시대에 사용한 토기는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "빗살무늬 토기",
   "민무늬 토기",
   "청자"
  ],
  "answer": "민무늬 토기",
  "hint": "이름에 '무늬가 없다'는 뜻이 있어요.",
  "explanation": "청동기 시대에는 민무늬 토기와 미송리식 토기를 사용했어요.",
  "choice_notes": [
   "신석기 시대 토기예요.",
   "무늬 없는 청동기 시대 토기예요.",
   "청자는 고려 시대 도자기예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l2b",
  "concept_key": "bronze_artifacts",
  "related_concepts": [
   "iron_age"
  ],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "다음 중 청동기 시대 유물이 아닌 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "거친무늬 거울",
   "비파형 동검",
   "잔무늬 거울"
  ],
  "answer": "잔무늬 거울",
  "hint": "거울의 무늬가 굵은지 고운지 비교해 보세요.",
  "explanation": "거친무늬 거울·비파형 동검은 청동기 시대, 잔무늬 거울은 철기 시대의 독자적 청동기 문화를 보여 줘요.",
  "choice_notes": [
   "청동기 시대 유물이에요.",
   "청동기 시대 유물이에요.",
   "고운 무늬의 잔무늬 거울은 철기 시대 유물이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l3",
  "concept_key": "bronze_artifacts",
  "related_concepts": [
   "iron_age"
  ],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "청동기 시대와 철기 시대의 유물을 바르게 짝지은 것은? (청동기 – 철기)",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "세형동검 – 비파형 동검",
   "잔무늬 거울 – 거친무늬 거울",
   "비파형 동검 – 세형동검",
   "빗살무늬 토기 – 민무늬 토기",
   "주먹도끼 – 반달 돌칼"
  ],
  "answer": "비파형 동검 – 세형동검",
  "hint": "청동 검은 비파형 → 세형으로 발전했어요.",
  "explanation": "청동기 시대의 비파형 동검·거친무늬 거울은 철기 시대에 세형동검·잔무늬 거울로 발전했어요.",
  "choice_notes": [
   "순서가 반대예요.",
   "순서가 반대예요. 거친무늬 거울이 청동기, 잔무늬 거울이 철기예요.",
   "청동 검이 비파형에서 세형으로 발전했어요.",
   "신석기 – 청동기의 짝이에요.",
   "구석기 – 청동기의 짝이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_artifacts_l4",
  "concept_key": "bronze_artifacts",
  "related_concepts": [
   "bronze_society"
  ],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 유물",
  "level": 4,
  "importance": 3,
  "qtype": "artifact",
  "stem": "(가) 시대에 대한 설명으로 옳은 것은?",
  "source_text": "[박물관 전시 안내]\n(가) 시대실 — 악기 비파를 닮은 청동 검, 굵은 선무늬가 있는 거울, 이삭을 따던 반달 모양의 돌칼, 무늬 없는 토기를 전시합니다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "처음으로 토기를 만들어 사용하였다.",
   "거푸집으로 세형동검을 만들었다.",
   "주먹도끼를 사용하며 이동 생활을 하였다.",
   "창원 다호리에서 붓으로 글을 썼다.",
   "계급이 발생하고 군장이 등장하였다."
  ],
  "answer": "계급이 발생하고 군장이 등장하였다.",
  "hint": "전시된 유물 네 가지가 모두 같은 시대예요.",
  "explanation": "비파형 동검, 거친무늬 거울, 반달 돌칼, 민무늬 토기는 청동기 시대 유물이에요. 청동기 시대에는 계급이 생기고 군장이 등장했어요.",
  "choice_notes": [
   "신석기 시대예요.",
   "철기 시대예요.",
   "구석기 시대예요.",
   "철기 시대예요.",
   "비파형 동검·거친무늬 거울·반달 돌칼·민무늬 토기 = 청동기 시대예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l1a",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "청동기 시대에 처음 시작된 농사는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "조·피 농사",
   "벼농사"
  ],
  "answer": "벼농사",
  "hint": "반달 돌칼로 이삭을 딴 곡식이에요.",
  "explanation": "청동기 시대에 벼농사가 시작되어 농업 생산력이 크게 늘었어요.",
  "choice_notes": [
   "조·피 같은 잡곡 농사는 신석기 시대에 시작되었어요.",
   "청동기 시대에 벼농사가 시작되었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l1b",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "청동기 시대 지배층의 무덤은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "고인돌",
   "독무덤"
  ],
  "answer": "고인돌",
  "hint": "강화·고창·화순의 세계 유산이에요.",
  "explanation": "고인돌은 많은 사람을 동원할 수 있는 지배층의 무덤으로, 청동기 시대에 계급이 생겼음을 보여 줘요.",
  "choice_notes": [
   "거대한 돌로 만든 청동기 시대 지배층의 무덤이에요.",
   "독무덤은 철기 시대의 무덤이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l2a",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "청동기 시대에 계급이 생긴 까닭으로 알맞은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "농업 생산력이 늘어 사유 재산이 생겼기 때문",
   "사람들이 이동 생활을 했기 때문",
   "토기를 처음 만들었기 때문"
  ],
  "answer": "농업 생산력이 늘어 사유 재산이 생겼기 때문",
  "hint": "남는 곡식(잉여 생산물)이 생기면 무슨 일이 일어날까요?",
  "explanation": "벼농사로 생산력이 늘자 잉여 생산물과 사유 재산이 생겨 빈부 차이와 계급이 나타났어요.",
  "choice_notes": [
   "남는 곡식을 더 가진 사람과 덜 가진 사람이 나뉘었어요.",
   "이동 생활은 구석기 시대 모습이고 계급과 관계없어요.",
   "토기는 신석기 시대에 처음 만들었고 그때는 평등 사회였어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l2b",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "청동기 시대 군장이 자기 부족은 하늘의 선택을 받았다고 내세운 생각은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "토테미즘",
   "홍익인간",
   "선민사상"
  ],
  "answer": "선민사상",
  "hint": "'선택받은 백성'이라는 뜻이에요.",
  "explanation": "청동기 시대 군장은 자신이 하늘의 자손이라는 선민사상으로 지배를 정당화했어요. 고조선 건국 이야기에도 나타나요.",
  "choice_notes": [
   "특정 동물을 조상으로 섬기는 신앙이에요.",
   "고조선의 건국 이념이에요.",
   "하늘의 자손·선택받은 부족이라는 생각이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l3",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 3,
  "importance": 3,
  "qtype": "order",
  "stem": "청동기 시대의 사회 변화를 순서대로 바르게 나열한 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "군장 등장 → 벼농사 발달 → 계급 발생 → 잉여 생산물 발생",
   "계급 발생 → 벼농사 발달 → 군장 등장 → 잉여 생산물 발생",
   "벼농사 발달 → 잉여 생산물 발생 → 빈부 격차·계급 발생 → 군장 등장",
   "잉여 생산물 발생 → 군장 등장 → 벼농사 발달 → 계급 발생",
   "벼농사 발달 → 군장 등장 → 잉여 생산물 발생 → 계급 발생"
  ],
  "answer": "벼농사 발달 → 잉여 생산물 발생 → 빈부 격차·계급 발생 → 군장 등장",
  "hint": "원인 → 결과의 사슬로 생각해 보세요.",
  "explanation": "벼농사로 생산력이 늘어 잉여 생산물·사유 재산이 생기고, 빈부 격차와 계급이 나타나며, 그 위에 군장이 등장했어요.",
  "choice_notes": [
   "벼농사가 먼저 발달해야 남는 곡식이 생겨요.",
   "계급은 잉여 생산물이 생긴 뒤에 나타나요.",
   "생산력 증가 → 사유 재산 → 계급 → 지배자 순서예요.",
   "벼농사 발달이 잉여 생산물보다 먼저예요.",
   "군장은 계급이 생긴 뒤에 등장해요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_bronze_society_l4",
  "concept_key": "bronze_society",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "청동기 시대의 사회 변화",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 유적이 만들어진 시대의 모습으로 옳은 것은?",
  "source_text": "○ 강화·고창·화순 고인돌 유적은 2000년 유네스코 세계 유산으로 등록되었다. 무게가 수십 톤에 이르는 덮개돌을 옮기려면 많은 사람을 동원할 수 있는 힘이 필요했다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "평등한 씨족 사회가 이어졌다.",
   "주로 사냥과 채집으로 식량을 얻었다.",
   "많은 사람을 부릴 수 있는 지배층이 등장하였다.",
   "철제 무기가 널리 보급되었다.",
   "소도라는 신성 지역에서 천군이 제사를 지냈다."
  ],
  "answer": "많은 사람을 부릴 수 있는 지배층이 등장하였다.",
  "hint": "수십 톤의 돌을 옮기려면 무엇이 필요할까요?",
  "explanation": "고인돌은 청동기 시대 지배층의 무덤이에요. 거대한 덮개돌을 옮기려면 많은 사람을 동원할 수 있는 지배층이 있어야 했어요.",
  "choice_notes": [
   "고인돌은 계급이 생긴 뒤의 지배층 무덤이에요.",
   "구석기 시대의 모습이에요.",
   "거대한 덮개돌을 옮길 만큼 사람을 동원한 지배층이 있었어요.",
   "철기 시대의 모습이에요.",
   "삼한의 모습이에요."
  ],
  "source_ref": "자체 제작 (유네스코 세계 유산 등재 사실 바탕)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l1a",
  "concept_key": "iron_age",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "철기 시대에 만들어진 우리 고유의 청동 검은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "세형동검",
   "비파형 동검"
  ],
  "answer": "세형동검",
  "hint": "'세(細)'는 가늘다는 뜻이에요.",
  "explanation": "철기 시대에는 청동기가 의식용으로 쓰이며 세형동검처럼 우리 고유의 모양으로 발전했어요.",
  "choice_notes": [
   "날이 가늘어진 철기 시대 청동 검으로 독자적 청동기 문화를 보여 줘요.",
   "청동기 시대의 청동 검이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l1b",
  "concept_key": "iron_age",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "철기 시대에 중국과 교류했음을 보여 주는 유물은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "주먹도끼",
   "명도전"
  ],
  "answer": "명도전",
  "hint": "중국의 옛 화폐예요.",
  "explanation": "명도전·반량전·오수전 같은 중국 화폐가 출토되어 철기 시대에 중국과 교류했음을 알 수 있어요.",
  "choice_notes": [
   "구석기 시대 유물이에요.",
   "중국 연나라 화폐로, 중국과의 교류를 보여 줘요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l2a",
  "concept_key": "iron_age",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "창원 다호리 유적에서 출토되어 한자 사용을 보여 주는 유물은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "반달 돌칼",
   "가락바퀴",
   "붓"
  ],
  "answer": "붓",
  "hint": "글을 쓰는 도구예요.",
  "explanation": "경남 창원 다호리 유적에서 나온 붓은 철기 시대에 한자를 사용했음을 보여 줘요.",
  "choice_notes": [
   "청동기 시대 농기구예요.",
   "신석기 시대 도구예요.",
   "글씨를 쓰는 붓이 나와 한자를 사용했음을 보여 줘요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l2b",
  "concept_key": "iron_age",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "철기 시대에 청동기를 직접 만들었음을 보여 주는 유물은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "거푸집",
   "거친무늬 거울",
   "민무늬 토기"
  ],
  "answer": "거푸집",
  "hint": "쇳물을 부어 모양을 뜨는 틀이에요.",
  "explanation": "거푸집이 출토되어 우리 땅에서 직접 청동기를 만들었음을 알 수 있어요.",
  "choice_notes": [
   "청동을 녹여 부어 모양을 만드는 틀이에요.",
   "청동기 시대 거울이에요.",
   "청동기 시대 토기예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l3",
  "concept_key": "iron_age",
  "related_concepts": [
   "bronze_artifacts"
  ],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "철기 시대에 대한 설명으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "처음으로 농경과 정착 생활이 시작되었다.",
   "비파형 동검과 거친무늬 거울이 처음 만들어졌다.",
   "주로 뗀석기를 사용하며 이동 생활을 하였다.",
   "철제 농기구의 사용으로 농업 생산력이 높아졌다.",
   "가락바퀴가 처음 만들어졌다."
  ],
  "answer": "철제 농기구의 사용으로 농업 생산력이 높아졌다.",
  "hint": "철로 무엇을 만들었을까요?",
  "explanation": "철기 시대에는 철제 농기구로 농업 생산력이 높아지고 철제 무기로 정복 전쟁이 활발해졌어요.",
  "choice_notes": [
   "신석기 시대예요.",
   "청동기 시대예요.",
   "구석기 시대예요.",
   "철제 농기구 보급이 철기 시대의 핵심 변화예요.",
   "신석기 시대예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u2_iron_age_l4",
  "concept_key": "iron_age",
  "related_concepts": [],
  "unit_key": "s1_u2",
  "step": 1,
  "era": "청동기·철기 시대",
  "topic": "철기 시대의 변화와 교류",
  "level": 4,
  "importance": 3,
  "qtype": "artifact",
  "stem": "다음 유물들이 사용된 시대에 대한 설명으로 옳은 것은?",
  "source_text": "○ 명도전·반량전·오수전 — 중국의 화폐\n○ 붓 — 경남 창원 다호리 출토\n○ 세형동검·잔무늬 거울·거푸집",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "처음으로 간석기를 만들어 사용하였다.",
   "고인돌을 처음 만들기 시작하였다.",
   "빗살무늬 토기에 곡식을 저장하였다.",
   "평등한 무리 생활을 하였다.",
   "중국과 교류하며 한자를 사용하였다."
  ],
  "answer": "중국과 교류하며 한자를 사용하였다.",
  "hint": "중국 화폐와 붓이 무엇을 보여 줄까요?",
  "explanation": "명도전·반량전·오수전과 다호리 붓, 세형동검·거푸집은 철기 시대 유물이에요. 이 시대에는 중국과 교류하며 한자를 사용했어요.",
  "choice_notes": [
   "신석기 시대예요.",
   "청동기 시대예요.",
   "신석기 시대예요.",
   "구석기 시대예요.",
   "중국 화폐와 다호리 붓이 증거예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l1a",
  "concept_key": "gojoseon_founding",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "고조선을 세운 사람은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "주몽",
   "단군왕검"
  ],
  "answer": "단군왕검",
  "hint": "'단군 할아버지'로도 불려요.",
  "explanation": "고조선은 단군왕검이 세웠다고 『삼국유사』에 전해져요.",
  "choice_notes": [
   "주몽은 고구려를 세웠어요.",
   "『삼국유사』에 단군왕검이 고조선을 세웠다고 기록되어 있어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l1b",
  "concept_key": "gojoseon_founding",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "고조선의 건국 이야기가 실린 책은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "『삼국유사』",
   "『조선왕조실록』"
  ],
  "answer": "『삼국유사』",
  "hint": "고려 승려 일연이 쓴 책이에요.",
  "explanation": "고려 때 일연이 쓴 『삼국유사』에 단군왕검의 고조선 건국 이야기가 실려 있어요.",
  "choice_notes": [
   "고려 승려 일연이 쓴 책으로 단군 이야기가 실려 있어요.",
   "조선 왕들의 기록으로 고조선 건국과 관계없어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l2a",
  "concept_key": "gojoseon_founding",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "'널리 인간을 이롭게 하라'는 뜻의 고조선 건국 이념은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "홍익인간",
   "선민사상",
   "제정 분리"
  ],
  "answer": "홍익인간",
  "hint": "'홍(弘)'은 넓다, '익(益)'은 이롭다는 뜻이에요.",
  "explanation": "홍익인간은 널리 인간을 이롭게 한다는 고조선의 건국 이념이에요.",
  "choice_notes": [
   "고조선의 건국 이념이에요.",
   "하늘의 선택을 받았다는 생각으로, 건국 이념과는 달라요.",
   "제사와 정치가 나뉜 삼한의 특징이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l2b",
  "concept_key": "gojoseon_founding",
  "related_concepts": [
   "samhan"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "'단군왕검'이라는 이름으로 알 수 있는 고조선 사회의 특징은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "제사장과 군장이 나뉜 제정 분리 사회",
   "왕 없이 읍군·삼로가 다스린 사회",
   "제사장과 정치 지배자가 같은 제정일치 사회"
  ],
  "answer": "제사장과 정치 지배자가 같은 제정일치 사회",
  "hint": "'단군'과 '왕검'의 뜻을 나누어 생각해 보세요.",
  "explanation": "'단군'은 제사장, '왕검'은 정치 지배자를 뜻해 고조선이 제정일치 사회였음을 보여 줘요.",
  "choice_notes": [
   "제정 분리는 삼한의 특징이에요.",
   "옥저·동예의 모습이에요.",
   "'단군'은 제사장, '왕검'은 정치 지배자를 뜻해요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l3",
  "concept_key": "gojoseon_founding",
  "related_concepts": [
   "bronze_society"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "고조선 건국 이야기의 내용과 그 의미를 바르게 연결한 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "풍백·우사·운사 – 바다에서 물고기를 잡는 어업 사회",
   "곰과 호랑이 이야기 – 동물을 숭배한 부족의 존재(토테미즘)",
   "환웅이 하늘에서 내려옴 – 평등한 무리 사회",
   "단군왕검 – 제정 분리 사회",
   "홍익인간 – 철기 문화의 본격적 수용"
  ],
  "answer": "곰과 호랑이 이야기 – 동물을 숭배한 부족의 존재(토테미즘)",
  "hint": "곰은 무엇을 상징할까요?",
  "explanation": "곰과 호랑이 이야기는 동물을 숭배한 부족(토테미즘)과 환웅 부족의 결합을 보여 줘요. 풍백·우사·운사는 농경 사회, 환웅의 하강은 선민사상, 단군왕검은 제정일치를 뜻해요.",
  "choice_notes": [
   "바람·비·구름을 중시한 것은 농경 사회를 뜻해요.",
   "곰을 섬기는 부족이 환웅 부족과 결합했어요.",
   "하늘의 자손이라는 선민사상을 뜻해요.",
   "단군왕검은 제정일치를 뜻해요.",
   "홍익인간은 건국 이념이고, 철기 본격 수용은 위만 조선 때예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_founding_l4",
  "concept_key": "gojoseon_founding",
  "related_concepts": [
   "gojoseon_8jo"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 건국",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 이야기가 전하는 나라에 대한 설명으로 옳은 것은?",
  "source_text": "환인의 아들 환웅이 무리 3천 명을 거느리고 태백산 꼭대기 신단수 아래로 내려왔다. …… 환웅은 풍백·우사·운사를 거느리고 곡식·생명·질병·형벌·선악 등 인간 세상의 360여 가지 일을 맡아 다스렸다. …… 곰은 여자의 몸이 되었고, 환웅과 혼인하여 아들을 낳으니 이름을 단군왕검이라 하였다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "제가 회의에서 나라의 중요한 일을 결정하였다.",
   "12월에 영고라는 제천 행사를 열었다.",
   "천군이 소도라는 신성 지역을 다스렸다.",
   "범금 8조를 만들어 사회 질서를 유지하였다.",
   "읍군과 삼로가 자기 부족을 다스렸다."
  ],
  "answer": "범금 8조를 만들어 사회 질서를 유지하였다.",
  "hint": "환웅·곰·단군왕검이 나오는 건국 이야기예요.",
  "explanation": "자료는 『삼국유사』의 고조선 건국 이야기예요. 고조선에는 범금 8조(8조법)가 있었어요.",
  "choice_notes": [
   "고구려예요.",
   "부여예요.",
   "삼한이에요.",
   "단군왕검의 고조선에는 8조법이 있었어요.",
   "옥저·동예예요."
  ],
  "source_ref": "「삼국유사」 기이편 고조선조 (번역·요약)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l1a",
  "concept_key": "gojoseon_development",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "기원전 194년 준왕을 몰아내고 고조선의 왕이 된 인물은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "위만",
   "주몽"
  ],
  "answer": "위만",
  "hint": "그의 이름을 딴 '○○ 조선'이 있어요.",
  "explanation": "기원전 194년 위만이 준왕을 몰아내고 왕이 되었어요. 이후를 위만 조선이라고 해요.",
  "choice_notes": [
   "위만이 준왕을 몰아내고 왕이 되었어요(위만 조선).",
   "주몽은 고구려를 세운 인물이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l1b",
  "concept_key": "gojoseon_development",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "고조선을 멸망시킨 중국의 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "연",
   "한"
  ],
  "answer": "한",
  "hint": "무제(武帝)라는 황제가 다스린 나라예요.",
  "explanation": "한 무제의 공격으로 기원전 108년 왕검성이 함락되어 고조선이 멸망했어요.",
  "choice_notes": [
   "연나라는 고조선과 대립하며 서쪽 땅을 빼앗았지만 멸망시키지는 않았어요.",
   "한 무제의 공격으로 기원전 108년 왕검성이 함락되었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l2a",
  "concept_key": "gojoseon_development",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "위만 조선이 한반도 남쪽의 진과 중국 한 사이에서 이익을 얻은 무역 방식은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "조공 무역",
   "중계 무역",
   "공무역"
  ],
  "answer": "중계 무역",
  "hint": "'중간에서 이어 준다'는 뜻이에요.",
  "explanation": "위만 조선은 남쪽의 진과 중국 한 사이에서 중계 무역으로 이익을 얻어 번성했어요.",
  "choice_notes": [
   "주변 나라가 중국에 예물을 바치고 답례를 받는 방식이라 위만 조선의 특징과 달라요.",
   "두 지역 사이에서 물건을 넘겨 이익을 얻는 무역이에요.",
   "국가가 관리하는 무역을 뜻하는 말로, 고조선의 특징으로 꼽지 않아요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l2b",
  "concept_key": "gojoseon_development",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "기원전 3세기경 왕위를 아들에게 물려준 고조선의 왕은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "온조와 비류",
   "주몽과 유리",
   "부왕과 준왕"
  ],
  "answer": "부왕과 준왕",
  "hint": "위만에게 쫓겨난 왕과 그 아버지예요.",
  "explanation": "기원전 3세기경 고조선은 부왕·준왕 때 왕위를 세습할 만큼 왕권이 강해졌어요.",
  "choice_notes": [
   "백제 건국과 관련된 인물이에요.",
   "고구려의 왕이에요.",
   "부왕에서 준왕으로 왕위가 세습되었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l3",
  "concept_key": "gojoseon_development",
  "related_concepts": [
   "iron_age"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "고조선의 발전 과정에 대한 설명으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "기원전 108년 연나라의 공격으로 멸망하였다.",
   "상·대부·장군 대신 사자·조의·선인을 두었다.",
   "위만은 단군왕검을 몰아내고 왕이 되었다.",
   "위만 집권 이후 철기 문화를 본격적으로 받아들였다.",
   "비파형 동검이 나오지 않는 지역에서만 성장하였다."
  ],
  "answer": "위만 집권 이후 철기 문화를 본격적으로 받아들였다.",
  "hint": "위만 조선 성장의 바탕이 된 문화예요.",
  "explanation": "위만 조선은 철기 문화를 본격적으로 받아들여 영토를 넓혔고, 기원전 108년 한의 공격으로 멸망했어요.",
  "choice_notes": [
   "고조선을 멸망시킨 나라는 한이에요.",
   "사자·조의·선인은 고구려 관리예요.",
   "위만이 몰아낸 왕은 준왕이에요.",
   "위만 조선은 철기를 본격 수용해 성장했어요.",
   "비파형 동검 분포 지역이 고조선의 세력 범위와 겹쳐요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_development_l4",
  "concept_key": "gojoseon_development",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 발전과 멸망",
  "level": 4,
  "importance": 3,
  "qtype": "order",
  "stem": "다음 사건을 일어난 순서대로 바르게 나열한 것은?",
  "source_text": "(가) 위만이 준왕을 몰아내고 왕이 되었다.\n(나) 한 무제의 공격으로 왕검성이 함락되었다.\n(다) 연나라 장수 진개의 공격으로 서쪽 땅을 잃었다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "(가) – (나) – (다)",
   "(가) – (다) – (나)",
   "(나) – (가) – (다)",
   "(다) – (가) – (나)",
   "(다) – (나) – (가)"
  ],
  "answer": "(다) – (가) – (나)",
  "hint": "멸망 사건이 가장 마지막이에요.",
  "explanation": "연나라 장수 진개의 공격(기원전 3세기 초) → 위만이 준왕을 몰아냄(기원전 194년) → 한 무제의 공격으로 왕검성 함락(기원전 108년) 순서예요.",
  "choice_notes": [
   "진개의 공격(다)이 가장 먼저예요.",
   "진개의 공격(다)은 위만 집권(가)보다 앞서요.",
   "왕검성 함락(나)은 고조선 멸망으로 가장 마지막이에요.",
   "연 진개의 공격(기원전 3세기) → 위만 집권(기원전 194) → 왕검성 함락(기원전 108)",
   "위만 집권(가)이 왕검성 함락(나)보다 먼저예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l1a",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "고조선이 사회 질서를 지키기 위해 만든 법은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "1책 12법",
   "8조법"
  ],
  "answer": "8조법",
  "hint": "'범금 ○조'라고도 해요.",
  "explanation": "고조선에는 8조법(범금 8조)이 있었고, 지금은 3개 조항이 전해져요.",
  "choice_notes": [
   "도둑질을 12배로 갚게 한 부여의 법이에요.",
   "범금 8조라고도 하며 3개 조항이 전해져요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l1b",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 1,
  "importance": 3,
  "qtype": "concept",
  "stem": "8조법의 '도둑질한 자는 노비로 삼는다'는 조항으로 알 수 있는 사실은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "고조선은 노비가 있는 계급 사회였다",
   "고조선은 평등한 사회였다"
  ],
  "answer": "고조선은 노비가 있는 계급 사회였다",
  "hint": "노비는 어떤 신분일까요?",
  "explanation": "'노비로 삼는다'는 조항에서 고조선이 노비가 있는 계급 사회였음을 알 수 있어요.",
  "choice_notes": [
   "노비가 있었다는 것은 신분(계급)이 나뉘었다는 뜻이에요.",
   "노비가 있었으므로 평등 사회가 아니었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l2a",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "8조법의 '남에게 상처를 입힌 자는 곡식으로 갚는다'는 조항에서 알 수 있는 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "목축만 하는 유목 사회였다",
   "농경 사회였으며 노동력을 중시하였다",
   "화폐를 전혀 쓰지 않았다"
  ],
  "answer": "농경 사회였으며 노동력을 중시하였다",
  "hint": "배상을 무엇으로 했는지 보세요.",
  "explanation": "상해를 곡식으로 갚게 한 것은 농경 사회였고 노동력을 중시했음을 보여 줘요.",
  "choice_notes": [
   "곡식으로 갚게 한 것은 농경 사회라는 증거예요.",
   "다치게 해 일을 못 하게 한 손해를 곡식으로 갚게 했어요.",
   "'50만 전'을 내게 한 조항으로 보아 화폐를 썼다고 봐요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l2b",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "8조법 가운데 지금까지 전해지는 조항의 수는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "3개",
   "8개",
   "12개"
  ],
  "answer": "3개",
  "hint": "살인·상해·도둑질에 관한 조항이에요.",
  "explanation": "8조법은 중국 역사책 「한서」 지리지에 3개 조항만 전해져요.",
  "choice_notes": [
   "살인·상해·도둑질에 관한 3개 조항이 전해져요.",
   "8개 조항이 있었지만 모두 전해지지는 않아요.",
   "12는 부여의 '1책 12법'과 헷갈리게 만든 오답이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l3",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "8조법의 조항과 그로부터 알 수 있는 사실을 바르게 연결한 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "사람을 죽인 자는 즉시 사형 – 개인의 생명을 중시함",
   "상처를 입힌 자는 곡식으로 갚음 – 노비가 없는 평등 사회",
   "도둑질한 자는 노비로 삼음 – 사유 재산이 없었음",
   "용서받으려면 50만 전을 냄 – 화폐가 쓰이지 않았음",
   "사람을 죽인 자는 즉시 사형 – 왕의 권력이 전혀 없었음"
  ],
  "answer": "사람을 죽인 자는 즉시 사형 – 개인의 생명을 중시함",
  "hint": "각 조항이 보호하려는 것이 무엇인지 생각해 보세요.",
  "explanation": "살인자 사형은 생명 중시, 곡식 배상은 농경·노동력 중시, 도둑질 처벌은 사유 재산 보호, 노비는 계급 사회, 50만 전은 화폐 사용을 보여 줘요.",
  "choice_notes": [
   "생명을 해친 죄를 가장 무겁게 처벌했어요.",
   "곡식 배상은 농경 사회·노동력 중시를 뜻해요. 노비는 있었어요.",
   "도둑질을 처벌한 것은 사유 재산이 있었다는 증거예요.",
   "돈으로 죗값을 치렀으니 화폐를 썼다고 봐요.",
   "법으로 처벌할 만큼 지배 권력이 있었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u3_gojoseon_8jo_l4",
  "concept_key": "gojoseon_8jo",
  "related_concepts": [
   "gojoseon_development"
  ],
  "unit_key": "s1_u3",
  "step": 1,
  "era": "고조선",
  "topic": "고조선의 사회",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 법이 시행된 나라에 대한 설명으로 옳은 것은?",
  "source_text": "그 나라의 범금 8조는 다음과 같다. 사람을 죽인 자는 즉시 죽인다. 남에게 상처를 입힌 자는 곡식으로 갚는다. 남의 물건을 훔친 자는 그 집의 노비로 삼되, 스스로 용서받으려면 한 사람당 50만 전을 내야 한다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "왕 아래 마가·우가·저가·구가가 사출도를 다스렸다.",
   "혼인 풍속으로 민며느리제가 있었다.",
   "왕 아래에 상·대부·장군 등의 관직을 두었다.",
   "다른 부족의 영역을 침범하면 책화로 배상하게 하였다.",
   "5월과 10월에 계절제를 열었다."
  ],
  "answer": "왕 아래에 상·대부·장군 등의 관직을 두었다.",
  "hint": "범금 8조가 있던 나라예요.",
  "explanation": "자료는 고조선의 범금 8조예요. 고조선은 왕 아래 상·대부·장군 등의 관직을 두었어요.",
  "choice_notes": [
   "부여예요.",
   "옥저예요.",
   "범금 8조가 있던 고조선의 관직이에요.",
   "동예예요.",
   "삼한이에요."
  ],
  "source_ref": "「한서」 지리지 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l1a",
  "concept_key": "buyeo",
  "related_concepts": [
   "dongye"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "12월에 영고라는 제천 행사를 연 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "동예",
   "부여"
  ],
  "answer": "부여",
  "hint": "겨울(12월)에 열린 제천 행사예요.",
  "explanation": "부여는 12월에 영고라는 제천 행사를 열었어요.",
  "choice_notes": [
   "동예의 제천 행사는 10월 무천이에요.",
   "부여는 12월에 영고를 열었어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l1b",
  "concept_key": "buyeo",
  "related_concepts": [
   "samhan"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "부여에서 가(加)들이 각자 다스린 지역은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "사출도",
   "소도"
  ],
  "answer": "사출도",
  "hint": "'네 방향으로 뻗은 길'이라는 뜻이에요.",
  "explanation": "부여에서는 왕 아래 마가·우가·저가·구가가 각자 사출도를 다스렸어요.",
  "choice_notes": [
   "마가·우가·저가·구가가 각자 다스린 지역이에요.",
   "소도는 삼한에서 천군이 다스린 신성 지역이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l2a",
  "concept_key": "buyeo",
  "related_concepts": [
   "gojoseon_8jo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "남의 물건을 훔치면 12배로 갚게 한 부여의 법은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "8조법",
   "책화",
   "1책 12법"
  ],
  "answer": "1책 12법",
  "hint": "'1을 훔치면 12를 갚는다'는 뜻이에요.",
  "explanation": "부여에는 도둑질한 물건의 12배를 갚게 하는 1책 12법이 있었어요.",
  "choice_notes": [
   "고조선의 법이에요.",
   "동예에서 다른 부족 영역을 침범했을 때 배상하게 한 풍습이에요.",
   "도둑질한 물건의 12배를 갚게 한 부여의 법이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l2b",
  "concept_key": "buyeo",
  "related_concepts": [
   "okjeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "다음 중 부여의 풍습이 아닌 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "순장",
   "민며느리제",
   "우제점복"
  ],
  "answer": "민며느리제",
  "hint": "어린 여자아이를 신랑 집에서 키우는 풍습은 어느 나라일까요?",
  "explanation": "순장과 우제점복은 부여의 풍습이고, 민며느리제는 옥저의 풍습이에요.",
  "choice_notes": [
   "왕이 죽으면 사람을 함께 묻은 부여의 풍습이에요.",
   "민며느리제는 옥저의 혼인 풍습이에요.",
   "소의 발굽으로 점을 친 부여의 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l3",
  "concept_key": "buyeo",
  "related_concepts": [
   "goguryeo_early"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "부여와 고구려의 공통점으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "10월에 무천이라는 제천 행사를 열었다.",
   "읍군과 삼로가 부족을 다스렸다.",
   "천군이 다스리는 소도가 있었다.",
   "왕이 없이 군장들이 다스렸다.",
   "형이 죽으면 동생이 형수를 아내로 맞는 형사취수제가 있었다."
  ],
  "answer": "형이 죽으면 동생이 형수를 아내로 맞는 형사취수제가 있었다.",
  "hint": "두 나라는 같은 계통으로 풍습이 비슷했어요.",
  "explanation": "부여와 고구려에는 모두 왕이 있었고, 형이 죽으면 동생이 형수를 아내로 맞는 형사취수제가 있었어요.",
  "choice_notes": [
   "무천은 동예의 제천 행사예요.",
   "옥저·동예의 군장이에요.",
   "삼한의 모습이에요.",
   "부여와 고구려에는 왕이 있었어요.",
   "부여와 고구려 모두에 있던 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_buyeo_l4",
  "concept_key": "buyeo",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "부여의 정치와 풍속",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 자료에 해당하는 나라에 대한 설명으로 옳은 것은?",
  "source_text": "가축 이름으로 관직 이름을 지어 마가·우가·저가·구가가 있다. …… 옛 풍속에 홍수나 가뭄이 들어 오곡이 익지 않으면 그 허물을 왕에게 돌려 \"왕을 바꾸어야 한다.\"라고 하거나 \"죽여야 한다.\"라고 하였다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "12월에 영고라는 제천 행사를 열었다.",
   "혼인 후 신랑이 신부 집 뒤의 서옥에서 지냈다.",
   "가족이 죽으면 뼈를 추려 한 덧널에 묻었다.",
   "단궁·과하마·반어피가 특산물이었다.",
   "철이 많이 생산되어 낙랑과 왜에 수출하였다."
  ],
  "answer": "12월에 영고라는 제천 행사를 열었다.",
  "hint": "가축 이름을 딴 관직(마가·우가·저가·구가)이 있는 나라예요.",
  "explanation": "자료는 부여에 대한 기록이에요. 부여는 12월에 영고라는 제천 행사를 열었어요.",
  "choice_notes": [
   "마가·우가·저가·구가가 있던 부여의 제천 행사예요.",
   "고구려예요.",
   "옥저예요.",
   "동예예요.",
   "변한이에요."
  ],
  "source_ref": "「삼국지」 위서 동이전 부여조 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l1a",
  "concept_key": "goguryeo_early",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "10월에 동맹이라는 제천 행사를 연 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "고구려",
   "부여"
  ],
  "answer": "고구려",
  "hint": "주몽이 졸본에서 세운 나라예요.",
  "explanation": "고구려는 10월에 동맹이라는 제천 행사를 열었어요.",
  "choice_notes": [
   "고구려는 10월에 동맹을 열었어요.",
   "부여의 제천 행사는 12월 영고예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l1b",
  "concept_key": "goguryeo_early",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "고구려에서 나라의 중요한 일을 결정한 회의는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "화백 회의",
   "제가 회의"
  ],
  "answer": "제가 회의",
  "hint": "'여러 가(加)'들이 모인 회의예요.",
  "explanation": "고구려는 제가 회의에서 나라의 중요한 일을 결정했어요.",
  "choice_notes": [
   "화백 회의는 신라의 귀족 회의예요(STEP 2).",
   "여러 가(加)들이 모여 중요한 일을 결정한 고구려의 회의예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l2a",
  "concept_key": "goguryeo_early",
  "related_concepts": [
   "okjeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "혼인 후 신랑이 신부 집 뒤에 지은 작은 집에서 살다가 자식이 자라면 돌아가는 고구려의 풍습은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "민며느리제",
   "서옥제",
   "형사취수제"
  ],
  "answer": "서옥제",
  "hint": "작은 집의 이름이 '서옥'이에요.",
  "explanation": "서옥제는 혼인 후 신랑이 신부 집 뒤의 서옥에서 살다가 자식이 크면 함께 돌아가는 고구려의 풍습이에요.",
  "choice_notes": [
   "옥저의 혼인 풍습이에요.",
   "신부 집 뒤의 작은 집 '서옥'에서 지내는 고구려 풍습이에요.",
   "형이 죽으면 동생이 형수와 혼인하는 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l2b",
  "concept_key": "goguryeo_early",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "고구려에서 집집마다 두었던 작은 창고는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "부경",
   "소도",
   "사출도"
  ],
  "answer": "부경",
  "hint": "약탈·정복으로 얻은 물자를 보관했어요.",
  "explanation": "고구려는 집집마다 부경이라는 작은 창고를 두었어요.",
  "choice_notes": [
   "고구려 집집마다 있던 작은 창고예요.",
   "삼한의 신성 지역이에요.",
   "부여의 가(加)들이 다스린 지역이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l3",
  "concept_key": "goguryeo_early",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "초기 고구려에 대한 설명으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "왕이 없이 읍군·삼로가 다스렸다.",
   "12월에 영고를 열었다.",
   "대가들이 사자·조의·선인 등의 관리를 거느렸다.",
   "제사장인 천군이 소도를 다스렸다.",
   "넓은 평야에서 농사가 매우 풍족하였다."
  ],
  "answer": "대가들이 사자·조의·선인 등의 관리를 거느렸다.",
  "hint": "상가·고추가 같은 대가들이 있던 나라예요.",
  "explanation": "고구려에서는 상가·고추가 등 대가들이 사자·조의·선인 같은 관리를 거느렸고, 제가 회의에서 중요한 일을 결정했어요.",
  "choice_notes": [
   "옥저·동예의 모습이에요.",
   "부여예요.",
   "고구려 대가(상가·고추가 등)의 관리예요.",
   "삼한이에요.",
   "고구려는 산이 많아 농토가 부족했어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_goguryeo_early_l4",
  "concept_key": "goguryeo_early",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "초기 고구려의 정치와 풍속",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 자료에 해당하는 나라에 대한 설명으로 옳은 것은?",
  "source_text": "큰 산과 깊은 골짜기가 많고 넓은 들이 없어서 힘써 농사를 지어도 먹기에 부족하다. …… 10월에 하늘에 제사를 지내는 국중 대회를 여는데, 이를 동맹이라 한다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "남의 물건을 훔치면 12배로 갚게 하였다.",
   "책화라는 풍습이 있었다.",
   "어린 여자아이를 신랑 집에서 키우는 민며느리제가 있었다.",
   "목지국의 지배자가 연맹을 이끌었다.",
   "혼인 풍속으로 서옥제가 있었다."
  ],
  "answer": "혼인 풍속으로 서옥제가 있었다.",
  "hint": "10월의 동맹을 연 나라예요.",
  "explanation": "산이 많아 농토가 부족하고 10월에 동맹을 연 나라는 고구려예요. 고구려에는 서옥제가 있었어요.",
  "choice_notes": [
   "부여예요.",
   "동예예요.",
   "옥저예요.",
   "삼한이에요.",
   "10월 동맹을 연 고구려의 풍습이에요."
  ],
  "source_ref": "「삼국지」 위서 동이전 고구려조 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l1a",
  "concept_key": "okjeo",
  "related_concepts": [
   "dongye"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "민며느리제라는 혼인 풍습이 있었던 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "옥저",
   "동예"
  ],
  "answer": "옥저",
  "hint": "함경도 동해안의 나라예요.",
  "explanation": "민며느리제는 옥저의 혼인 풍습이에요.",
  "choice_notes": [
   "어린 여자아이를 신랑 집에서 키운 뒤 혼인하는 옥저의 풍습이에요.",
   "동예는 족외혼과 책화로 유명해요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l1b",
  "concept_key": "okjeo",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "옥저를 다스린 군장은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "마가·우가",
   "읍군·삼로"
  ],
  "answer": "읍군·삼로",
  "hint": "왕이 없었던 나라의 군장 이름이에요.",
  "explanation": "옥저와 동예에는 왕이 없고 읍군·삼로라는 군장이 각자의 부족을 다스렸어요.",
  "choice_notes": [
   "부여의 가(加)들이에요.",
   "옥저와 동예는 왕 없이 읍군·삼로가 다스렸어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l2a",
  "concept_key": "okjeo",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "가족이 죽으면 임시로 묻었다가 뼈를 추려 큰 덧널에 함께 넣는 옥저의 장례 풍습은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "순장",
   "고인돌",
   "가족 공동 무덤"
  ],
  "answer": "가족 공동 무덤",
  "hint": "가족이 한 무덤에 함께 묻혀요.",
  "explanation": "옥저에는 가족이 죽으면 뼈를 추려 한 덧널에 함께 묻는 가족 공동 무덤 풍습이 있었어요.",
  "choice_notes": [
   "왕이 죽으면 사람을 함께 묻은 부여의 풍습이에요.",
   "청동기 시대 지배층의 무덤이에요.",
   "뼈를 추려 한 덧널에 함께 묻는 옥저의 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l2b",
  "concept_key": "okjeo",
  "related_concepts": [
   "goguryeo_early"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "concept",
  "stem": "옥저가 크게 성장하지 못한 까닭으로 알맞은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "고구려의 압박을 받아 소금·어물 등을 바쳤기 때문",
   "철이 너무 많이 나서",
   "한 무제의 침입으로 멸망했기 때문"
  ],
  "answer": "고구려의 압박을 받아 소금·어물 등을 바쳤기 때문",
  "hint": "바로 옆의 강한 나라를 떠올려 보세요.",
  "explanation": "옥저는 고구려의 압박을 받아 소금·어물 등을 공물로 바쳤기 때문에 크게 성장하지 못했어요.",
  "choice_notes": [
   "고구려에 공물을 바치며 압박을 받았어요.",
   "철 생산은 성장에 도움이 되는 조건이고, 철로 유명한 곳은 변한이에요.",
   "한 무제의 침입으로 멸망한 나라는 고조선이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l3",
  "concept_key": "okjeo",
  "related_concepts": [
   "dongye"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "옥저와 동예의 공통점으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "민며느리제가 있었다.",
   "책화가 있었다.",
   "10월에 동맹을 열었다.",
   "사출도를 두었다.",
   "왕이 없이 읍군·삼로가 부족을 다스렸다."
  ],
  "answer": "왕이 없이 읍군·삼로가 부족을 다스렸다.",
  "hint": "두 나라 모두 왕이 없었어요.",
  "explanation": "옥저와 동예는 모두 왕이 없이 읍군·삼로가 다스렸고 고구려의 압박을 받았어요. 민며느리제는 옥저, 책화는 동예의 풍습이에요.",
  "choice_notes": [
   "옥저에만 있던 풍습이에요.",
   "동예에만 있던 풍습이에요.",
   "고구려의 제천 행사예요.",
   "부여예요.",
   "옥저와 동예 모두의 특징이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_okjeo_l4",
  "concept_key": "okjeo",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "옥저의 사회와 풍속",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 풍습이 있었던 나라에 대한 설명으로 옳은 것은?",
  "source_text": "여자의 나이가 열 살이 되기 전에 혼인을 약속하고, 신랑 집에서 데려다가 키운다. 여자가 다 자라면 친정으로 돌려보내는데, 친정에서 돈을 요구하여 신랑 집에서 이를 치른 뒤에 다시 신랑 집으로 데려간다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "12월에 영고라는 제천 행사를 열었다.",
   "가족이 죽으면 뼈를 추려 한 덧널에 함께 묻었다.",
   "단궁·과하마·반어피가 특산물이었다.",
   "제가 회의에서 중요한 일을 결정하였다.",
   "천군이 소도라는 신성 지역을 다스렸다."
  ],
  "answer": "가족이 죽으면 뼈를 추려 한 덧널에 함께 묻었다.",
  "hint": "자료의 혼인 풍습은 민며느리제예요.",
  "explanation": "자료는 옥저의 민며느리제예요. 옥저에는 가족이 죽으면 뼈를 추려 한 덧널에 함께 묻는 가족 공동 무덤 풍습이 있었어요.",
  "choice_notes": [
   "부여예요.",
   "민며느리제가 있던 옥저의 장례 풍습이에요.",
   "동예예요.",
   "고구려예요.",
   "삼한이에요."
  ],
  "source_ref": "「삼국지」 위서 동이전 동옥저조 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l1a",
  "concept_key": "dongye",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "다른 부족의 영역을 침범하면 노비·소·말로 갚게 한 동예의 풍습은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "서옥제",
   "책화"
  ],
  "answer": "책화",
  "hint": "'책임을 물어 화(禍)를 갚게 한다'는 뜻이에요.",
  "explanation": "동예에는 다른 부족의 영역을 침범하면 노비나 소·말로 갚게 하는 책화가 있었어요.",
  "choice_notes": [
   "고구려의 혼인 풍습이에요.",
   "부족의 경계를 침범하면 노비·소·말로 배상하게 한 동예의 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l1b",
  "concept_key": "dongye",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "10월에 무천이라는 제천 행사를 연 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "동예",
   "부여"
  ],
  "answer": "동예",
  "hint": "'무천(舞天)'은 하늘에 춤추며 제사한다는 뜻이에요.",
  "explanation": "동예는 10월에 무천이라는 제천 행사를 열었어요.",
  "choice_notes": [
   "동예는 10월에 무천을 열었어요.",
   "부여의 제천 행사는 12월 영고예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l2a",
  "concept_key": "dongye",
  "related_concepts": [
   "samhan"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "다음 중 동예의 특산물이 아닌 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "단궁",
   "과하마",
   "철"
  ],
  "answer": "철",
  "hint": "철로 유명한 곳은 남쪽의 삼한 중 한 나라예요.",
  "explanation": "동예의 특산물은 단궁·과하마·반어피예요. 철은 변한의 특산물이에요.",
  "choice_notes": [
   "박달나무로 만든 활로, 동예의 특산물이에요.",
   "과일나무 아래로 지나갈 수 있는 작은 말로, 동예의 특산물이에요.",
   "철이 많이 나서 수출한 곳은 변한이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l2b",
  "concept_key": "dongye",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "같은 씨족끼리는 혼인하지 않은 동예의 풍습은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "족외혼",
   "형사취수제",
   "민며느리제"
  ],
  "answer": "족외혼",
  "hint": "'족(族)의 밖(外)'에서 혼인한다는 뜻이에요.",
  "explanation": "동예는 같은 씨족끼리 혼인하지 않는 족외혼을 엄격히 지켰어요.",
  "choice_notes": [
   "씨족 '밖'에서 배우자를 찾는 혼인 풍습이에요.",
   "부여·고구려의 혼인 풍습이에요.",
   "옥저의 혼인 풍습이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l3",
  "concept_key": "dongye",
  "related_concepts": [
   "okjeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "동예에 대한 설명으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "왕 아래 가(加)들이 사출도를 다스렸다.",
   "어린 여자아이를 신랑 집에서 키우다 혼인하였다.",
   "목지국의 지배자가 연맹을 이끌었다.",
   "다른 부족의 영역을 침범하면 책화로 배상하게 하였다.",
   "12월에 영고를 열었다."
  ],
  "answer": "다른 부족의 영역을 침범하면 책화로 배상하게 하였다.",
  "hint": "강원도 동해안의 나라, 부족의 경계를 중시했어요.",
  "explanation": "동예는 다른 부족의 영역을 침범하면 노비·소·말로 갚게 하는 책화가 있었어요.",
  "choice_notes": [
   "부여예요.",
   "옥저의 민며느리제예요.",
   "삼한이에요.",
   "동예의 풍습이에요.",
   "부여예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_dongye_l4",
  "concept_key": "dongye",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "동예의 사회와 풍속",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 자료에 해당하는 나라에 대한 설명으로 옳은 것은?",
  "source_text": "그 풍속은 산과 내를 중요하게 여겨 산과 내마다 각각 구분이 있어 함부로 들어가지 않는다. …… 다른 부족의 영역을 침범하면 벌로 노비와 소·말을 물게 하는데, 이를 책화라고 한다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "남의 물건을 훔치면 12배로 갚게 하였다.",
   "혼인 풍속으로 서옥제가 있었다.",
   "10월에 무천이라는 제천 행사를 열었다.",
   "철을 화폐처럼 사용하였다.",
   "왕이 죽으면 사람을 함께 묻는 순장을 하였다."
  ],
  "answer": "10월에 무천이라는 제천 행사를 열었다.",
  "hint": "자료 끝에 나오는 풍습의 이름이 결정적 단서예요.",
  "explanation": "자료는 동예의 책화예요. 동예는 10월에 무천이라는 제천 행사를 열었어요.",
  "choice_notes": [
   "부여예요.",
   "고구려예요.",
   "책화가 있던 동예의 제천 행사예요.",
   "변한이에요.",
   "부여예요."
  ],
  "source_ref": "「삼국지」 위서 동이전 예조 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l1a",
  "concept_key": "samhan",
  "related_concepts": [
   "gojoseon_founding"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "삼한에서 제사를 주관한 제사장은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "천군",
   "단군"
  ],
  "answer": "천군",
  "hint": "'하늘(天)의 임금(君)'이라는 뜻이에요.",
  "explanation": "삼한에서는 천군이라는 제사장이 따로 있어 소도를 다스렸어요(제정 분리).",
  "choice_notes": [
   "소도를 다스린 삼한의 제사장이에요.",
   "고조선에서 제사장과 정치 지배자를 겸한 사람이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l1b",
  "concept_key": "samhan",
  "related_concepts": [
   "buyeo"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 1,
  "importance": 3,
  "qtype": "keyword",
  "stem": "죄인이 도망쳐 들어가도 잡아갈 수 없었던 삼한의 신성 지역은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "사출도",
   "소도"
  ],
  "answer": "소도",
  "hint": "천군이 다스린 곳이에요.",
  "explanation": "소도는 천군이 다스린 신성한 지역으로, 죄인이 들어가도 잡아갈 수 없었어요.",
  "choice_notes": [
   "부여의 가(加)들이 다스린 지역이에요.",
   "천군이 다스린 신성 지역이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l2a",
  "concept_key": "samhan",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "삼한 가운데 철이 많이 나서 낙랑과 왜에 수출한 나라는?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "마한",
   "진한",
   "변한"
  ],
  "answer": "변한",
  "hint": "훗날 가야가 이 지역에서 성장해요.",
  "explanation": "변한은 철이 풍부해 낙랑과 왜에 수출하고 철을 화폐처럼 사용했어요.",
  "choice_notes": [
   "삼한을 이끈 목지국이 있던 곳이에요.",
   "경상도 동쪽 지역의 연맹으로, 철 수출로 꼽히지 않아요.",
   "철이 많이 나서 낙랑·왜에 수출하고 화폐처럼 썼어요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l2b",
  "concept_key": "samhan",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 2,
  "importance": 3,
  "qtype": "keyword",
  "stem": "삼한의 정치를 주도한 마한의 소국은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "목지국",
   "금관가야",
   "졸본"
  ],
  "answer": "목지국",
  "hint": "마한의 여러 소국 중 하나예요.",
  "explanation": "마한의 목지국 지배자가 삼한 전체를 이끌었어요.",
  "choice_notes": [
   "목지국의 지배자가 삼한을 이끌었어요.",
   "가야 연맹의 나라예요(STEP 2).",
   "고구려가 처음 세워진 곳이에요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l3",
  "concept_key": "samhan",
  "related_concepts": [
   "gojoseon_founding"
  ],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 3,
  "importance": 3,
  "qtype": "compare",
  "stem": "삼한에 대한 설명으로 옳은 것은?",
  "source_text": null,
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "단군왕검이 제사와 정치를 함께 맡았다.",
   "제사장과 정치 지배자가 나뉜 제정 분리 사회였다.",
   "10월에 동맹을 열었다.",
   "왕 없이 읍군·삼로가 다스렸다.",
   "1책 12법으로 도둑을 엄하게 다스렸다."
  ],
  "answer": "제사장과 정치 지배자가 나뉜 제정 분리 사회였다.",
  "hint": "천군과 군장(신지·읍차)이 따로 있었어요.",
  "explanation": "삼한은 제사장인 천군과 정치 지배자인 군장이 나뉜 제정 분리 사회였어요.",
  "choice_notes": [
   "고조선의 제정일치예요.",
   "천군이 따로 소도를 다스린 삼한의 특징이에요.",
   "고구려의 제천 행사예요. 삼한은 5월·10월 계절제를 열었어요.",
   "옥저·동예예요.",
   "부여예요."
  ],
  "source_ref": "자체 제작",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 },
 {
  "question_key": "s1_u4_samhan_l4",
  "concept_key": "samhan",
  "related_concepts": [],
  "unit_key": "s1_u4",
  "step": 1,
  "era": "초기 국가",
  "topic": "삼한의 정치와 사회",
  "level": 4,
  "importance": 3,
  "qtype": "source",
  "stem": "다음 자료에 해당하는 나라에 대한 설명으로 옳은 것은?",
  "source_text": "귀신을 믿으므로 나라의 읍마다 한 사람을 세워 하늘에 제사를 주관하게 하는데, 이를 천군이라 한다. 또 여러 나라에는 각각 별읍이 있으니 이를 소도라 한다. …… 다른 지역에서 도망쳐 온 사람이 그 안으로 들어가면 모두 돌려보내지 않는다.",
  "image_url": null,
  "image_alt": null,
  "image_credit": null,
  "image_license": null,
  "image_source_url": null,
  "choices": [
   "씨를 뿌린 5월과 추수를 마친 10월에 계절제를 열었다.",
   "왕 아래 마가·우가·저가·구가가 있었다.",
   "가족 공동 무덤을 만들었다.",
   "제가 회의에서 나라의 중요한 일을 결정하였다.",
   "범금 8조로 사회 질서를 유지하였다."
  ],
  "answer": "씨를 뿌린 5월과 추수를 마친 10월에 계절제를 열었다.",
  "hint": "천군과 소도가 나오는 나라예요.",
  "explanation": "자료는 천군과 소도가 있던 삼한에 대한 기록이에요. 삼한은 5월과 10월에 계절제를 열었어요.",
  "choice_notes": [
   "천군·소도가 있던 삼한의 계절제예요.",
   "부여예요.",
   "옥저예요.",
   "고구려예요.",
   "고조선이에요."
  ],
  "source_ref": "「삼국지」 위서 동이전 한조 (번역·재구성)",
  "source": "builtin",
  "batch": "builtin-step1",
  "active": true
 }
]

export const BUILTIN = { units, concepts, questions }
