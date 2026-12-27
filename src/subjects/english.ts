import { todayKST } from '../lib/date'
import { isOpenExam } from '../study/goals'
import { studyApi, useStudy } from '../study/useStudy'
import { useSubjectPrefs, type SubjectPref } from './prefs'

/** 지텔프: 응시 완료로 보관하거나 다시 활성화 (문제·오답·모의고사·학습 기록은 어느 쪽이든 그대로) */
export function useEnglishStatus() {
  const st = useStudy()
  const sp = useSubjectPrefs()
  const today = todayKST()
  const open = st.exams.filter((e) => e.exam_type === 'gtelp' && isOpenExam(e, today))
  const archived = !sp.pref('gtelp').auto_plan && open.length === 0
  const order = (gtelp: boolean): SubjectPref[] => {
    const get = (k: SubjectPref['subject_key']) => sp.pref(k)
    return [{ ...get('korean_history'), auto_plan: true }, { ...get('gtelp'), auto_plan: gtelp }, get('ai')]
  }
  return {
    loading: st.loading || !sp.loaded,
    archived,
    open,
    async archive() {
      for (const e of open) st.setLocalExam(await studyApi.saveExam({ id: e.id, prep_status: 'taken' }))
      if (sp.ready) await sp.save(order(false))
    },
    async restore() {
      const next = st.exams.filter((e) => e.exam_type === 'gtelp' && e.prep_status === 'taken' && e.exam_date > today)
      for (const e of next) st.setLocalExam(await studyApi.saveExam({ id: e.id, prep_status: 'preparing' }))
      if (sp.ready) await sp.save(order(true))
    },
  }
}
