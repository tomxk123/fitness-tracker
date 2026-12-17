import { CONCEPT_MAP, CURRICULUM, EXPECTED_CHOICES, QUESTION_MAP } from './content'
import type { StudyModel, SkillModel, WrongNote } from './model'

const FORMAT = (today: string, batch: string) => `[컬럼 규칙 — 이 형식이 아니면 사이트가 출제하지 않음]
- skill_key: ${CURRICULUM.map((c) => c.key).join(', ')} 중 하나
- level: 1~4. 보기 개수 = 레벨 1은 ${EXPECTED_CHOICES[1]}개, 레벨 2는 ${EXPECTED_CHOICES[2]}개, 레벨 3·4는 ${EXPECTED_CHOICES[3]}개
  · 레벨 1·2: 짧고 쉬운 문장 / 레벨 3: 중간 길이 / 레벨 4: 실제 지텔프처럼 2~3문장 지문 속 빈칸
- text: 영어 문장, 빈칸은 밑줄 3개(___) 정확히 1개
- choices: JSON 배열 (예: ["apply","applies","applied","will apply"]), 중복 없이
- answer: choices 중 하나와 글자까지 똑같이
- hint: 쉬운 한국어 힌트 한 문장
- why: 정답 이유를 아주 쉬운 한국어로 1~2문장 (오답이 왜 틀렸는지 포함)
- ko: 문장 한국어 해석
- batch: '${batch}'
- user_id는 넣지 마 (자동으로 내 계정으로 채워짐)
- 오늘 날짜: ${today}`

const pct = (x: number | null) => (x == null ? '미측정' : `${Math.round(x * 100)}%`)

function skillLine(s: SkillModel): string {
  const need = [s.level, Math.min(4, s.level + 1)].filter((l, i, a) => a.indexOf(l) === i).map((l) => `레벨 ${l} 새 문제 ${s.freshLeft[l]}개 남음`)
  return `- ${s.skill} (${s.title}): 현재 레벨 ${s.level} · 실전 숙련도 ${s.score ?? '미측정'} · 실전 모의고사 ${pct(s.mock.rate)}${s.mock.n ? ` (${s.mock.correct}/${s.mock.n})` : ''} · ${need.join(', ')}${s.reasons.length ? `\n  이유: ${s.reasons.slice(0, 3).join(' / ')}` : ''}`
}

function wrongLine(n: WrongNote): string | null {
  if (n.round) return `- [${n.skill}] ${n.where} (mock_questions에서 round_key='${n.round.key}', ${n.section === 'grammar' ? `section='grammar', number=${n.round.number}` : `section='reading', number=${n.round.number}`} 문항) / 내 답: ${n.lastSelected ?? '빈칸'} / 정답: ${n.round.answer}`
  const q = QUESTION_MAP.get(n.questionId)
  return q ? `- [${n.skill}] ${q.text} / 내 답: ${n.lastSelected ?? '?'} / 정답: ${q.answer}` : null
}

/** 우선순위가 높은 개념(실전에서 틀림·재학습·새 문제 부족)에 맞춘 ChatGPT 문제 요청문 */
export function buildGptPrompt(m: StudyModel, today: string, count = 10): string {
  const ranked = [...m.list].sort((a, b) => Number(b.introduced) - Number(a.introduced) || b.priority - a.priority)
  const targets = [...ranked.filter((s) => s.introduced && (s.weak || s.needNew)), ...ranked].filter((s, i, a) => a.indexOf(s) === i).slice(0, 3)
  const gap = targets.filter((s) => s.transferGap || s.mock.n)
  const wrong = m.notes
    .filter((n) => !n.resolved && n.section === 'grammar')
    .slice(0, 6)
    .map(wrongLine)
    .filter(Boolean)

  return `지텔프 Level 2 문법 연습 문제 ${count}개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)의 public.study_questions 테이블에 INSERT 해 줘. 내 공부 사이트가 이 테이블의 문제를 자동으로 출제해.

[오늘 집중할 유형 — 사이트가 계산한 상태]
${targets.map(skillLine).join('\n')}
문제의 절반 이상은 각 유형의 현재 레벨로, 나머지는 한 단계 위로 만들어 줘.
${gap.length ? `\n[실전에서 틀린 유형 — 중요]\n${gap.map((s) => `- ${s.title}`).join('\n')}\n이 유형은 사이트 연습에선 맞히지만 실제 모의고사에선 틀려. 레벨 3·4로, 실제 지텔프처럼 문장 안에 유형 단서가 드러나지 않게(같은 시험지의 다른 유형과 섞여도 구별해야 풀리게) 만들어 줘. 보기에는 헷갈리기 쉬운 다른 유형의 형태(예: 가정법 과거 vs 과거완료, 진행 vs 완료진행, 동사원형 vs 조동사)를 함정으로 넣어 줘.\n` : ''}${wrong.length ? `\n[최근에 틀린 문제 — 같은 함정을 다른 문장으로 다시 연습하게 해 줘 (그대로 베끼지 말 것)]\n${wrong.join('\n')}\n` : ''}
${FORMAT(today, today)}

[품질]
- 정답이 하나뿐이고 문법적으로 확실한 문제만. 영어 원어민 기준으로 다시 검토한 뒤 넣어 줘.
- 이미 있는 문제와 같은 문장을 다시 넣지 마 (사이트는 처음 보는 문제로 실력을 재기 때문에 새 문장이 필요해).

넣은 뒤에는 유형·레벨별로 몇 개 넣었는지만 짧게 알려 줘.`
}

/** 한 유형·현재 레벨에 맞춘 ChatGPT 문제 생성 요청문 */
export function buildSkillGptPrompt(skill: string, m: StudyModel, today: string, count = 10): string {
  const c = CONCEPT_MAP.get(skill)!
  const s = m.skills.get(skill)
  const lvl = s?.level ?? 1
  const up = Math.min(4, lvl + 1)
  const mainN = Math.ceil(count * 0.7)
  const wrong = m.notes
    .filter((n) => n.skill === skill && !n.resolved)
    .slice(0, 5)
    .map(wrongLine)
    .filter(Boolean)
  return `지텔프 Level 2 문법 "${c.title}" 유형 연습 문제 ${count}개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)의 public.study_questions 테이블에 INSERT 해 줘. 내 공부 사이트가 이 유형의 문제로 바로 출제해.

[유형]
- skill_key: ${skill}
- 핵심: ${c.short}
- 공식: ${c.formula.join(' / ')}
${s ? `\n[사이트가 계산한 상태]\n${skillLine(s)}\n` : ''}
[레벨 구성] 현재 내 레벨은 ${lvl}이야.
${up !== lvl ? `- level ${lvl}: ${mainN}개\n- level ${up}: ${count - mainN}개` : `- level ${lvl}(실전형): ${count}개 전부`}
- 보기 개수: level 1 = ${EXPECTED_CHOICES[1]}개, level 2 = ${EXPECTED_CHOICES[2]}개, level 3·4 = ${EXPECTED_CHOICES[3]}개
${s?.transferGap || s?.mock.n ? '- 실전 모의고사에서 틀린 유형이라 문장 안에 유형 단서가 드러나지 않게, 헷갈리기 쉬운 다른 유형의 형태를 보기에 함정으로 넣어 줘\n' : ''}${wrong.length ? `\n[이 유형에서 최근 틀린 문제 — 같은 함정을 다른 문장으로 다시 연습하게 해 줘]\n${wrong.join('\n')}\n` : ''}
${FORMAT(today, `${today} ${skill}`).replace(`- skill_key: ${CURRICULUM.map((x) => x.key).join(', ')} 중 하나`, `- skill_key: '${skill}' 고정`)}

정답이 하나뿐이고 문법적으로 확실한 문제만, 원어민 기준으로 다시 검토한 뒤 넣어 줘. 넣은 뒤에는 레벨별 개수만 짧게 알려 줘.`
}
