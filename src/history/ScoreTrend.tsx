// 실전 모의고사 점수 변화 (목표 80 · 합격 60 기준선) — 실제로 본 시험만
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fmtMD } from '../lib/date'
import type { KhMockAttempt } from './types'

export function ScoreTrend({ rows, target }: { rows: KhMockAttempt[]; target: number }) {
  const nav = useNavigate()
  const xs = rows.filter((r) => r.result?.score != null).slice(-8)
  const [on, setOn] = useState<number | null>(null)
  if (!xs.length) return null
  const W = 340
  const H = 168
  const L = 30
  const R = 14
  const T = 22
  const B = 26
  const min = Math.min(40, ...xs.map((r) => r.result!.score!))
  const lo = Math.max(0, Math.floor(min / 20) * 20)
  const y = (v: number) => T + (1 - (v - lo) / (100 - lo)) * (H - T - B)
  const x = (i: number) => (xs.length === 1 ? (L + W - R) / 2 : L + 14 + (i * (W - L - R - 28)) / (xs.length - 1))
  const lines = [
    { v: 60, label: '합격 60' },
    ...(target !== 60 ? [{ v: target, label: `목표 ${target}` }] : []),
  ]
  const cur = on != null ? xs[on] : null
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`모의고사 점수: ${xs.map((r) => `${fmtMD(r.study_date)} ${r.result!.score}점`).join(', ')}`}>
        {[100, lo].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--st-line)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--st-sub)">
              {v}
            </text>
          </g>
        ))}
        {lines.map((l) => (
          <g key={l.v}>
            <line x1={L} x2={W - R} y1={y(l.v)} y2={y(l.v)} stroke="var(--st-sub)" strokeDasharray="4 4" />
            <text x={W - R} y={y(l.v) - 5} textAnchor="end" fontSize="12" fill="var(--st-sub)">
              {l.label}
            </text>
          </g>
        ))}
        {xs.length > 1 && <polyline fill="none" stroke="var(--st-green)" strokeWidth="2.5" strokeLinejoin="round" points={xs.map((r, i) => `${x(i)},${y(r.result!.score!)}`).join(' ')} />}
        {xs.map((r, i) => (
          <g key={r.id} tabIndex={0} role="link" aria-label={`${fmtMD(r.study_date)} ${r.round_title} ${r.result!.score}점`} style={{ cursor: 'pointer' }} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => nav(`/history/mock/${r.id}`)} onKeyDown={(e) => e.key === 'Enter' && nav(`/history/mock/${r.id}`)}>
            <rect x={x(i) - 22} y={0} width="44" height={H} fill="transparent" />
            <circle cx={x(i)} cy={y(r.result!.score!)} r={on === i ? 7 : 5.5} fill="var(--st-green)" stroke="var(--st-card)" strokeWidth="2.5" />
            <text x={x(i)} y={y(r.result!.score!) - 11} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--st-ink)">
              {r.result!.score}
            </text>
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--st-sub)">
              {fmtMD(r.study_date)}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="st-sub min-h-[20px] text-[14px]">{cur ? `${cur.round_title}, 맞힌 문제 ${cur.result!.correct}/${cur.result!.total}` : '점을 누르면 그 시험의 결과를 볼 수 있어요'}</figcaption>
    </figure>
  )
}
