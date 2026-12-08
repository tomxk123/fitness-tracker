import { CONCEPT_MAP, CURRICULUM, EXPECTED_CHOICES, QUESTION_MAP } from './content'
import { analyze, skillKey, type ProgressMap } from './engine'
import { wrongNotes } from './stats'
import type { StudyAttempt } from './types'

/** ChatGPT에 붙여넣을 "오늘 문제 만들어줘" 요청문 — 현재 약점·레벨·최근 오답을 반영 */
export function buildGptPrompt(progress: ProgressMap, attempts: StudyAttempt[], today: string, count = 10): string {
  const a = analyze(progress, today)
  const targets = [...new Set([...a.dueSkills, ...(a.learnSkill ? [a.learnSkill] : []), ...a.weakSkills])].slice(0, 3)
  if (!targets.length) targets.push(CURRICULUM[0].key)
  const lines = targets.map((k) => {
    const p = progress.get(skillKey(k))
    const lvl = p?.level ?? 1
    return `- ${k} (${CONCEPT_MAP.get(k)!.title}): 현재 레벨 ${lvl}${p?.weak ? ', 취약' : ''}`
  })
  const wrong = wrongNotes(attempts)
    .filter((n) => !n.resolved)
    .slice(0, 5)
    .map((n) => {
      const q = QUESTION_MAP.get(n.questionId)!
      return `- [${n.skill}] ${q.text} / 내 답: ${n.lastSelected ?? '?'} / 정답: ${q.answer}`
    })

  return `지텔프 Level 2 문법 연습 문제 ${count}개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)의 public.study_questions 테이블에 INSERT 해 줘. 내 공부 사이트가 이 테이블의 문제를 자동으로 출제해.

[오늘 집중할 유형 — 현재 레벨]
${lines.join('\n')}
문제의 절반 이상은 현재 레벨로, 나머지는 한 단계 아래 또는 위로 섞어 줘.
${wrong.length ? `\n[최근에 틀린 문제 — 비슷한 함정을 다른 문장으로 다시 연습하게 해 줘]\n${wrong.join('\n')}\n` : ''}
[컬럼 규칙 — 이 형식이 아니면 사이트가 출제하지 않음]
- skill_key: ${CURRICULUM.map((c) => c.key).join(', ')} 중 하나
- level: 1~4. 보기 개수 = 레벨 1은 ${EXPECTED_CHOICES[1]}개, 레벨 2는 ${EXPECTED_CHOICES[2]}개, 레벨 3·4는 ${EXPECTED_CHOICES[3]}개
  · 레벨 1·2: 짧고 쉬운 문장 / 레벨 3: 중간 길이 / 레벨 4: 실제 지텔프처럼 2~3문장 지문 속 빈칸
- text: 영어 문장, 빈칸은 밑줄 3개(___) 정확히 1개
- choices: JSON 배열 (예: ["apply","applies","applied","will apply"]), 중복 없이
- answer: choices 중 하나와 글자까지 똑같이
- hint: 쉬운 한국어 힌트 한 문장
- why: 정답 이유를 아주 쉬운 한국어로 1~2문장 (오답이 왜 틀렸는지 포함)
- ko: 문장 한국어 해석
- batch: '${today}'
- user_id는 넣지 마 (자동으로 내 계정으로 채워짐)

[품질]
- 정답이 하나뿐이고 문법적으로 확실한 문제만. 영어 원어민 기준으로 다시 검토한 뒤 넣어 줘.
- 지텔프 출제 방식(가정법 짝, that절 동사원형, 진행·완료진행 시간 단서, 준동사 짝꿍 동사, 관계사, 접속부사)을 따라 줘.

넣은 뒤에는 유형·레벨별로 몇 개 넣었는지만 짧게 알려 줘.`
}

/** 한 유형·현재 레벨에 맞춘 ChatGPT 문제 생성 요청문 */
export function buildSkillGptPrompt(skill: string, progress: ProgressMap, attempts: StudyAttempt[], today: string, count = 10): string {
  const c = CONCEPT_MAP.get(skill)!
  const p = progress.get(skillKey(skill))
  const lvl = p?.level ?? 1
  const up = Math.min(4, lvl + 1)
  const mainN = Math.ceil(count * 0.7)
  const wrong = wrongNotes(attempts)
    .filter((n) => n.skill === skill && !n.resolved)
    .slice(0, 5)
    .map((n) => {
      const q = QUESTION_MAP.get(n.questionId)!
      return `- ${q.text} / 내 답: ${n.lastSelected ?? '?'} / 정답: ${q.answer}`
    })
  return `지텔프 Level 2 문법 "${c.title}" 유형 연습 문제 ${count}개를 만들어서 Supabase 프로젝트 fitness-tracker(toseliqoagxelfdbveoy)의 public.study_questions 테이블에 INSERT 해 줘. 내 공부 사이트가 이 유형의 문제로 바로 출제해.

[유형]
- skill_key: ${skill}
- 핵심: ${c.short}
- 공식: ${c.formula.join(' / ')}

[레벨 구성] 현재 내 레벨은 ${lvl}이야.
${up !== lvl ? `- level ${lvl}: ${mainN}개\n- level ${up}: ${count - mainN}개` : `- level ${lvl}(실전형): ${count}개 전부`}
- 보기 개수: level 1 = ${EXPECTED_CHOICES[1]}개, level 2 = ${EXPECTED_CHOICES[2]}개, level 3·4 = ${EXPECTED_CHOICES[3]}개
- level 1·2는 짧고 쉬운 문장, level 3은 중간 길이, level 4는 실제 지텔프처럼 2~3문장 지문 속 빈칸
${wrong.length ? `\n[이 유형에서 최근 틀린 문제 — 같은 함정을 다른 문장으로 다시 연습하게 해 줘]\n${wrong.join('\n')}\n` : ''}
[컬럼 규칙 — 이 형식이 아니면 사이트가 출제하지 않음]
- skill_key: '${skill}' 고정
- text: 영어 문장, 빈칸은 ___ 정확히 1개
- choices: JSON 배열, 중복 없음
- answer: choices 중 하나와 글자까지 똑같이
- hint: 쉬운 한국어 힌트 한 문장
- why: 정답 이유를 아주 쉬운 한국어로 1~2문장 (오답이 왜 틀렸는지 포함)
- ko: 문장 한국어 해석
- batch: '${today} ${skill}'
- user_id는 넣지 마 (자동으로 내 계정으로 채워짐)

정답이 하나뿐이고 문법적으로 확실한 문제만, 원어민 기준으로 다시 검토한 뒤 넣어 줘. 넣은 뒤에는 레벨별 개수만 짧게 알려 줘.`
}
