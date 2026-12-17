// 지텔프 학습 통계 보조 — 공부한 날 규칙은 subjects/studyDays.ts, 숙련도·오답노트는 study/model.ts

export function fmtHM(sec: number): string {
  const m = Math.round(sec / 60)
  if (m < 60) return `${m}분`
  return `${Math.floor(m / 60)}시간 ${m % 60}분`
}
