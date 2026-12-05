// 모든 날짜 계산은 한국 시간(Asia/Seoul, UTC+9, DST 없음) 기준
export const TZ = 'Asia/Seoul'
const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/** 주어진 순간의 KST 날짜 문자열 YYYY-MM-DD */
export function kstDateStr(d: Date = new Date()): string {
  return new Date(d.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10)
}

export function todayKST(): string {
  return kstDateStr(new Date())
}

/** 'YYYY-MM-DD' 를 UTC 자정 Date로 (날짜 산술 전용) */
export function parseYMD(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function ymd(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function addDays(s: string, n: number): string {
  const d = parseYMD(s)
  d.setUTCDate(d.getUTCDate() + n)
  return ymd(d)
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseYMD(a).getTime() - parseYMD(b).getTime()) / 86400000)
}

/** 월요일 시작 주 */
export function weekStart(s: string): string {
  const d = parseYMD(s)
  const dow = (d.getUTCDay() + 6) % 7
  return addDays(s, -dow)
}

export function weekDays(s: string): string[] {
  const start = weekStart(s)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function monthStart(s: string): string {
  return s.slice(0, 8) + '01'
}

export function monthGrid(s: string): string[] {
  const first = monthStart(s)
  const start = weekStart(first)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}

export function addMonths(s: string, n: number): string {
  const d = parseYMD(monthStart(s))
  d.setUTCMonth(d.getUTCMonth() + n)
  return ymd(d)
}

const WD = ['일', '월', '화', '수', '목', '금', '토']
export function weekdayKo(s: string): string {
  return WD[parseYMD(s).getUTCDay()]
}

export function fmtMD(s: string): string {
  const d = parseYMD(s)
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

export function fmtFull(s: string): string {
  const d = parseYMD(s)
  return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${weekdayKo(s)})`
}

/** timestamptz 등 임의 값 → KST 날짜 문자열. 'YYYY-MM-DD' 는 그대로 */
export function toKstDate(v: string | null | undefined): string | null {
  if (!v) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const t = Date.parse(v)
  return Number.isNaN(t) ? v.slice(0, 10) : kstDateStr(new Date(t))
}

export function fmtDateTimeKST(v: string | null | undefined): string {
  if (!v) return '-'
  const t = Date.parse(v)
  if (Number.isNaN(t)) return v
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: TZ, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(t))
}
