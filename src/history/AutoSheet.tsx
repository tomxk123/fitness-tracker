// 자동 암기 모드 설정 — 켜고 끄기, 단계별 생각할 시간, 정답을 본 뒤 넘어가는 시간
import { useMemo } from 'react'
import { Minus, Plus } from 'lucide-react'
import { AUTO_DEFAULT, AUTO_RANGE, autoTips } from './auto'
import { LEVEL_LABEL } from './curriculum'
import { Sheet, Switch } from './ui'
import { useHistory } from './useHistory'

function Seconds({ label, note, value, range: [lo, hi, step], onChange, off }: { label: string; note?: string; value: number; range: readonly [number, number, number]; onChange: (v: number) => void; off?: boolean }) {
  const btn = 'grid h-11 w-11 place-items-center rounded-xl border disabled:opacity-35'
  return (
    <div className="flex items-center gap-3 py-1.5" style={{ opacity: off ? 0.5 : 1 }}>
      <div className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold leading-snug">{label}</span>
        {note && <span className="st-sub block text-[14px] leading-snug">{note}</span>}
      </div>
      <div role="group" aria-label={label} className="flex shrink-0 items-center">
        <button className={btn} style={{ borderColor: 'var(--st-line)' }} disabled={off || value <= lo} aria-label={`${label} ${step}초 줄이기`} onClick={() => onChange(Math.max(lo, value - step))}>
          <Minus size={18} />
        </button>
        <span className="w-[3.4rem] text-center text-[17px] font-bold tabular-nums" aria-live="polite">
          {value}초
        </span>
        <button className={btn} style={{ borderColor: 'var(--st-line)' }} disabled={off || value >= hi} aria-label={`${label} ${step}초 늘리기`} onClick={() => onChange(Math.min(hi, value + step))}>
          <Plus size={18} />
        </button>
      </div>
    </div>
  )
}

export function AutoSheet({ onClose }: { onClose: () => void }) {
  const { auto: cfg, setAuto, attempts } = useHistory()
  const tips = useMemo(() => autoTips(attempts, cfg), [attempts, cfg])
  const off = !cfg.on
  const changed = cfg.ok !== AUTO_DEFAULT.ok || cfg.miss !== AUTO_DEFAULT.miss || !cfg.fit || ([1, 2, 3] as const).some((l) => cfg.sec[l] !== AUTO_DEFAULT.sec[l])
  const NOTE = { 1: undefined, 2: undefined, 3: '시간이 다 되면 더 생각할지 물어봐요' }
  return (
    <Sheet title="자동 암기 모드" onClose={onClose}>
      <div className="flex items-center gap-3 border-b py-2.5" style={{ borderColor: 'var(--st-line)' }}>
        <p className="min-w-0 flex-1 text-[16px] leading-snug">
          시간이 되면 정답을 보여 주고 저절로 다음 문제로 넘어가요
        </p>
        <Switch on={cfg.on} label="자동 암기 모드" onChange={(on) => setAuto({ on })} />
      </div>
      <section className="border-b py-3" style={{ borderColor: 'var(--st-line)' }}>
        <h3 className="st-sub mb-1 text-[14px] font-bold">생각할 시간</h3>
        {([1, 2, 3] as const).map((l) => (
          <Seconds key={l} label={LEVEL_LABEL[l]} note={NOTE[l]} value={cfg.sec[l]} range={AUTO_RANGE[l]} off={off} onChange={(v) => setAuto({ sec: { ...cfg.sec, [l]: v } })} />
        ))}
        <p className="flex items-center gap-3 py-1.5 text-[16px]" style={{ opacity: off ? 0.5 : 1 }}>
          <span className="flex-1 font-semibold">
            {LEVEL_LABEL[4]}
            <span className="st-sub block text-[14px] font-normal leading-snug">시간을 재는 실전 문제와 모의고사는 직접 넘겨요</span>
          </span>
          <span className="st-sub shrink-0">제한 없음</span>
        </p>
        {!off && tips.length > 0 && (
          <ul className="mt-2 space-y-2">
            {tips.map((t) => (
              <li key={t.level} className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-[15px] leading-relaxed" style={{ background: 'var(--st-bluebg)', color: 'var(--st-blue)' }}>
                <span className="min-w-0 flex-1">
                  <b>{t.level}단계</b> {t.why}
                </span>
                <button className="min-h-[44px] shrink-0 font-bold underline underline-offset-4" onClick={() => setAuto({ sec: { ...cfg.sec, [t.level]: t.sec } })}>
                  {t.sec}초로
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="border-b py-3" style={{ borderColor: 'var(--st-line)' }}>
        <h3 className="st-sub mb-1 text-[14px] font-bold">정답을 본 뒤 넘어가기</h3>
        <Seconds label="확신하고 맞혔을 때" value={cfg.ok} range={AUTO_RANGE.ok} off={off} onChange={(ok) => setAuto({ ok })} />
        <Seconds label="그 밖에" note="틀림, 찍음, 헷갈림, 시간 초과" value={cfg.miss} range={AUTO_RANGE.miss} off={off} onChange={(miss) => setAuto({ miss })} />
      </section>
      <div className="flex items-center gap-3 py-2.5" style={{ opacity: off ? 0.5 : 1 }}>
        <p className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">
          글이 길면 시간 더 주기
          <span className="st-sub block text-[14px] font-normal">위 시간은 가장 짧은 시간이 돼요. 내 풀이 속도에도 맞춰요</span>
        </p>
        <Switch on={cfg.fit} label="글이 길면 시간 더 주기" onChange={(fit) => setAuto({ fit })} />
      </div>
      {changed && (
        <button className="st-link" style={{ color: 'var(--st-sub)' }} onClick={() => setAuto({ sec: AUTO_DEFAULT.sec, ok: AUTO_DEFAULT.ok, miss: AUTO_DEFAULT.miss, fit: true })}>
          처음 시간으로 되돌리기
        </button>
      )}
    </Sheet>
  )
}
