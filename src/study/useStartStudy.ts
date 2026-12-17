import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { todayKST } from '../lib/date'
import { MODE_INFO, buildPlan, buildSkillPlan, newSessionState, type SkillPlanOptions } from './engine'
import { CONCEPT_MAP } from './content'
import { studyApi, useStudy } from './useStudy'
import type { Block, SessionState, StudyMode, StudySessionRow } from './types'

/** 진행 중(미완료)인 최근 세션 — 이어하기용 */
export function useActiveSession(): StudySessionRow | null {
  const { sessions } = useStudy()
  const s = sessions.find((x) => x.status === 'active')
  if (!s) return null
  const st = s.state as SessionState
  if (!st || st.v !== 1 || st.finished) return null
  return s
}

export function useStartStudy() {
  const st = useStudy()
  const nav = useNavigate()
  const active = useActiveSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function start(mode: StudyMode, retrySkill?: string, skillOpts?: SkillPlanOptions & { pick?: boolean; blocks?: Block[]; title?: string; minutes?: number; planTaskId?: string }) {
    setBusy(true)
    setErr(null)
    try {
      const today = todayKST()
      // 이전에 열어 둔 세션은 정리 (푼 문제가 있으면 완료, 없으면 중단)
      if (active) {
        const row = { ...active, status: (active.answered > 0 ? 'completed' : 'abandoned') as StudySessionRow['status'], ended_at: new Date().toISOString() }
        st.setLocalSession(row)
        await studyApi.updateSession(active.id, { status: row.status, ended_at: row.ended_at })
      }
      const minutes = skillOpts?.minutes ?? (mode === 'daily' ? st.profile.daily_goal_minutes : MODE_INFO[mode].minutes)
      const pick = !!skillOpts?.pick && !!retrySkill
      const blocks = skillOpts?.blocks ?? (pick ? buildSkillPlan(retrySkill!, skillOpts) : buildPlan(mode, minutes, st.model, st.progress, today, retrySkill))
      if (!blocks.length) throw new Error(skillOpts?.gptOnly ? '이 유형의 ChatGPT 문제가 아직 없어요. 요청문을 복사해 ChatGPT에 보내 주세요.' : '지금 추천할 학습이 없습니다.')
      const state = newSessionState(blocks, st.model)
      if (pick) {
        state.title = `${skillOpts?.gptOnly ? 'ChatGPT 문제' : '유형 학습'} · ${CONCEPT_MAP.get(retrySkill!)?.title}`
        state.focusSkill = retrySkill
      }
      if (mode === 'gpt') state.title = MODE_INFO.gpt.label
      if (skillOpts?.title) state.title = skillOpts.title
      if (skillOpts?.planTaskId) state.planTaskId = skillOpts.planTaskId
      const row = await studyApi.createSession({
        study_date: today,
        // 'gpt' 는 예전 설정 SQL의 mode 제약에 없을 수 있어 'retry' 로 저장 (화면 이름은 state.title)
        mode: mode === 'gpt' ? 'retry' : mode,
        planned_minutes: minutes,
        active_seconds: 0,
        status: 'active',
        state,
        answered: 0,
        correct: 0,
      })
      st.setLocalSession(row)
      nav(`/study/session/${row.id}`)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  /** 유형을 골라 공부 (세션 mode 는 기존 DB 제약 안의 'retry' 로 저장) */
  const startSkill = (skill: string, opts: SkillPlanOptions = {}) => start('retry', skill, { ...opts, pick: true })

  /** 학습 계획의 한 항목을 그대로 시작 (세션 mode 는 'retry', 화면 이름은 title) */
  const startBlocks = (blocks: Block[], title: string, minutes: number, planTaskId?: string) => start('retry', undefined, { blocks, title, minutes, planTaskId })

  return { start, startSkill, startBlocks, busy, err, active, resume: () => active && nav(`/study/session/${active.id}`) }
}
