import { goTo, viewForLocation } from '../nav'
import { recommendedRoom } from '../nova/advisor'
import { getModule, isNominal, shortestPath } from '../sim/engine'
import { useMission } from '../store/useMission'

/** Node positions in the 220×120 map. Must cover every room in station_map. */
const POS: Record<string, [number, number]> = { hab: [30, 32], power: [110, 32], life: [190, 32], attitude: [110, 88], dock: [190, 88] }
const STATUS_COLOR: Record<string, string> = { critical: '#ff4d6d', degraded: '#ffb547', blocked: '#b48cff', nominal: '#2fd18b' }

/** Clickable station map: click a room to move ELF-1 there. Ring colour = that room's system status. */
export function StationMap({ big = false }: { big?: boolean }) {
  const s = useMission((st) => st.state)
  const next = recommendedRoom(s)
  const label = big ? 10 : 8.5
  return (
    <svg viewBox="0 0 220 120" className="h-full w-full" role="group" aria-label="Station map">
      {s.station_map.corridors.map((c) => (
        <g key={`${c.a}-${c.b}`}>
          <line x1={POS[c.a][0]} y1={POS[c.a][1]} x2={POS[c.b][0]} y2={POS[c.b][1]} stroke="#2c4a80" strokeWidth={4} strokeLinecap="round" />
          <text x={(POS[c.a][0] + POS[c.b][0]) / 2 + 3} y={(POS[c.a][1] + POS[c.b][1]) / 2 - 4} fontSize="7" fill="#dff6ff" opacity={0.55}>
            {c.minutes}′
          </text>
        </g>
      ))}
      {s.station_map.rooms.map((r) => {
        const [x, y] = POS[r.id] ?? [0, 0]
        const here = r.id === s.location
        const cost = shortestPath(s, s.location, r.id)?.minutes ?? 0
        const m = getModule(s, r.id)
        const ring = m ? STATUS_COLOR[m.status] : '#9be7ff'
        const go = () => !here && goTo(viewForLocation(r.id))
        return (
          <g
            key={r.id}
            role="button"
            tabIndex={0}
            aria-label={here ? `${r.name} (ELF-1 is here)` : `Go to ${r.name}, ${cost} minutes`}
            onClick={go}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            className={here ? '' : 'cursor-pointer'}
          >
            {r.id === next && !here && (
              <circle cx={x} cy={y} r={17} fill="none" stroke="#ffd76a" strokeWidth={1.5} strokeDasharray="3 3" className="animate-pulse" />
            )}
            <circle cx={x} cy={y} r={12.5} fill={here ? '#2fd18b' : '#0f1d3d'} stroke={ring} strokeWidth={2.5} />
            <text x={x} y={y + 3.5} textAnchor="middle" fontSize="9" fill={here ? '#050a18' : '#9be7ff'} fontWeight={700}>
              {here ? '📍' : `${cost}′`}
            </text>
            <text x={x} y={y + 24} textAnchor="middle" fontSize={label} fill="#dff6ff" fontWeight={600}>
              {r.name}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

const ORNAMENTS = [
  { module: 'power', label: 'Power', color: '#ffd76a' },
  { module: 'life', label: 'Life support', color: '#2fd18b' },
  { module: 'attitude', label: 'Navigation', color: '#9be7ff' },
  { module: 'dock', label: 'Capsule clamp', color: '#ff4d6d' },
]

/** Christmas-tree ornaments: one lights up per fixed system, the star when separation is possible. */
export function Ornaments({ ready }: { ready: boolean }) {
  const s = useMission((st) => st.state)
  return (
    <div className="flex items-center gap-1.5" aria-label="Systems fixed">
      <span className={`text-base ${ready ? 'drop-shadow-[0_0_8px_#ffd76a]' : 'opacity-30'}`} title="Ready to separate">
        ⭐
      </span>
      {ORNAMENTS.map((o) => {
        const lit = isNominal(s, o.module)
        return (
          <span
            key={o.module}
            title={`${o.label}: ${lit ? 'fixed' : 'broken'}`}
            aria-label={`${o.label} ${lit ? 'fixed' : 'broken'}`}
            className="h-3.5 w-3.5 rounded-full border"
            style={{ borderColor: o.color, background: lit ? o.color : 'transparent', boxShadow: lit ? `0 0 8px ${o.color}` : 'none' }}
          />
        )
      })}
    </div>
  )
}
