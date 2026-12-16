// Supabase는 한 번에 최대 1000행까지만 돌려줘요(기본 설정). 오래된 순으로 limit을 걸면
// 최근 기록이 잘려서 최근 날짜가 비어 보일 수 있으므로, 최신순으로 나눠 받아 모두 모은 뒤 오래된 순으로 돌려줘요.
type Page<T> = { data: T[] | null; error: { message: string } | null }

export async function fetchNewestFirst<T>(page: (from: number, to: number) => PromiseLike<Page<T>>, max = 20000, size = 1000): Promise<Page<T>> {
  const out: T[] = []
  for (let from = 0; from < max; from += size) {
    const r = await page(from, Math.min(from + size, max) - 1)
    if (r.error) return { data: null, error: r.error }
    const rows = r.data ?? []
    out.push(...rows)
    if (rows.length < size) break
  }
  return { data: out.reverse(), error: null }
}
