export default function Setup() {
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="card max-w-lg space-y-3 p-6 text-sm">
        <h1 className="text-lg font-bold">Supabase 환경변수가 필요합니다</h1>
        <p>프로젝트 루트에 <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">.env</code> 파일을 만들고 아래 값을 넣은 뒤 개발 서버를 다시 시작하세요. (Vercel에서는 Project Settings → Environment Variables)</p>
        <pre className="overflow-x-auto rounded-lg bg-zinc-100 p-3 text-xs dark:bg-zinc-800">{`VITE_SUPABASE_URL=https://toseliqoagxelfdbveoy.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}</pre>
        <p className="text-zinc-500">Publishable 키는 Supabase 대시보드 → Project Settings → API Keys 에 있습니다. Secret / service_role 키는 절대 사용하지 마세요.</p>
      </div>
    </div>
  )
}
