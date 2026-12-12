import type { SimState, StationModule } from '../sim/types'

/** Historical telemetry (6 points, never modified) plus the live reading as a final "now" point. */
export function Sparkline({ s, m }: { s: SimState; m: StationModule }) {
  const pts = s.telemetry.filter((t) => t.module_id === m.id).map((t) => t.value)
  const values = [...pts, m.reading]
  const W = 260
  const H = 70
  const lo = Math.min(...values, m.nominal_reading)
  const hi = Math.max(...values, m.nominal_reading)
  const span = hi - lo || 1
  const x = (i: number) => 8 + (i * (W - 16)) / (values.length - 1)
  const y = (v: number) => H - 8 - ((v - lo) / span) * (H - 16)
  const histPath = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ')
  const nowPath = `M${x(pts.length - 1)},${y(pts[pts.length - 1])} L${x(values.length - 1)},${y(m.reading)}`
  const ok = m.status === 'nominal'

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${m.metric} geçmişi: ${pts.join(', ')}; şimdi ${m.reading}`}>
      <line x1={0} x2={W} y1={y(m.nominal_reading)} y2={y(m.nominal_reading)} stroke="#2fd18b" strokeDasharray="4 4" strokeOpacity={0.6} />
      <text x={W - 4} y={y(m.nominal_reading) - 4} textAnchor="end" fontSize="9" fill="#2fd18b">
        hedef {m.nominal_reading}
      </text>
      <path d={histPath} fill="none" stroke="#9be7ff" strokeWidth={2} />
      <path d={nowPath} fill="none" stroke={ok ? '#2fd18b' : '#ff4d6d'} strokeWidth={2} strokeDasharray="3 3" />
      {values.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r={i === values.length - 1 ? 4 : 2.5} fill={i === values.length - 1 ? (ok ? '#2fd18b' : '#ff4d6d') : '#9be7ff'} />
      ))}
      <text x={x(values.length - 1)} y={H - 1} textAnchor="end" fontSize="9" fill="#dff6ff" opacity={0.6}>
        şimdi
      </text>
      <text x={x(0)} y={H - 1} fontSize="9" fill="#dff6ff" opacity={0.6}>
        21:35
      </text>
    </svg>
  )
}
