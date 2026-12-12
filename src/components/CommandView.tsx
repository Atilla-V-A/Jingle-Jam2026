import { motion } from 'framer-motion'
import { compareLife, remainingPlan } from '../nova/advisor'
import { ROOMS, STATUS_STYLE } from '../rooms'
import { getModule, previewPlan } from '../sim/engine'
import { useMission } from '../store/useMission'
import { NovaChat } from './NovaChat'

/** Hub-and-spoke station schematic. Each module is a clickable node coloured by status. */
function StationMap() {
  const s = useMission((st) => st.state)
  const setRoom = useMission((st) => st.setRoom)
  const nodes: { id: string; x: number; y: number }[] = [
    { id: 'power', x: 70, y: 60 },
    { id: 'life', x: 250, y: 60 },
    { id: 'attitude', x: 70, y: 200 },
    { id: 'dock', x: 250, y: 200 },
    { id: 'comms', x: 160, y: 20 },
  ]
  const fill: Record<string, string> = { critical: '#ff4d6d', degraded: '#ffb547', blocked: '#b48cff', nominal: '#2fd18b' }

  return (
    <svg viewBox="0 0 320 250" className="w-full" role="group" aria-label="İstasyon haritası">
      {nodes.map((n) => (
        <line key={n.id} x1={160} y1={130} x2={n.x} y2={n.y} stroke="#233a6b" strokeWidth={6} />
      ))}
      {/* capsule docked under the lock */}
      <g transform="translate(250 235)">
        <path d="M-14,0 L0,-18 L14,0 Z" fill="#dff6ff" opacity={s.mission.departed ? 0.2 : 0.9} />
      </g>
      <g>
        <rect x={125} y={105} width={70} height={50} rx={12} fill="#0f1d3d" stroke="#2fd18b" strokeWidth={2} />
        <text x={160} y={127} textAnchor="middle" fontSize="11" fill="#dff6ff">
          Komuta
        </text>
        <text x={160} y={142} textAnchor="middle" fontSize="9" fill="#2fd18b">
          4 kişi güvende
        </text>
      </g>
      {nodes.map((n) => {
        const m = getModule(s, n.id)!
        const meta = ROOMS.find((r) => r.id === n.id)!
        return (
          <g
            key={n.id}
            role="button"
            tabIndex={0}
            aria-label={`${m.name}: ${STATUS_STYLE[m.status].label}, sağlık %${m.health_percent}`}
            onClick={() => setRoom(n.id)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setRoom(n.id)}
            className="cursor-pointer"
          >
            {m.status === 'critical' && (
              <circle cx={n.x} cy={n.y} r={30} fill="none" stroke="#ff4d6d" strokeOpacity={0.5}>
                <animate attributeName="r" values="26;34;26" dur="1.6s" repeatCount="indefinite" />
              </circle>
            )}
            <circle cx={n.x} cy={n.y} r={24} fill="#0b1630" stroke={fill[m.status]} strokeWidth={3} />
            <text x={n.x} y={n.y + 6} textAnchor="middle" fontSize="18">
              {meta.icon}
            </text>
            <text x={n.x} y={n.y + 40} textAnchor="middle" fontSize="10" fill="#dff6ff">
              {meta.label} · %{m.health_percent}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

function Forecast() {
  const s = useMission((st) => st.state)
  if (s.mission.departed) return null
  const cmp = compareLife(s)
  const rows = cmp
    ? [cmp.fast, cmp.eco]
    : (() => {
        const plan = remainingPlan(s)
        const r = previewPlan(s, plan)
        return [
          {
            label: 'Kalan zorunlu plan',
            minutes: r.final.mission.elapsed_min,
            energy: r.final.resources.energy_units,
            oxygen: r.final.resources.oxygen_units,
            launchReady: r.failedAt === null,
          },
        ]
      })()
  return (
    <section className="panel p-4" aria-label="Ayrılış tahmini">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-frost/70">NOVA ayrılış tahmini</h2>
      <p className="mb-2 text-xs text-frost/50">Kalan zorunlu görevler önerilen sırayla yapılırsa:</p>
      <table className="num w-full text-sm">
        <thead className="text-left text-[11px] text-frost/50">
          <tr>
            <th className="font-normal">Plan</th>
            <th className="font-normal">Ayrılış</th>
            <th className="font-normal">Enerji</th>
            <th className="font-normal">O₂</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-line/60">
              <td className="py-1.5 font-sans text-xs">{r.label}</td>
              <td>{r.minutes}. dk</td>
              <td className={r.energy < 30 ? 'text-holly' : ''}>{r.energy}</td>
              <td className={r.oxygen < 60 ? 'text-holly' : ''}>{r.oxygen}</td>
              <td>{r.launchReady ? '✅' : '❌'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export function CommandView() {
  const s = useMission((st) => st.state)
  const log = useMission((st) => st.log)
  const skip = useMission((st) => st.skipMinigames)
  const setSkip = useMission((st) => st.setSkipMinigames)

  return (
    <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <p className="text-xs font-bold tracking-[0.3em] text-ice">GÖREV: EVE DÖNÜŞ · 24 ARALIK</p>
          <h1 className="mt-1 text-3xl font-bold leading-tight sm:text-4xl">
            Dört astronot, bir kapsül, <span className="text-gold">Noel sabahına</span> 8 saat.
          </h1>
          <p className="mt-2 max-w-xl text-frost/75">
            Siz Dünya'daki görev kontrolsünüz. NOVA ile konuşun, odalara girin, robotlara görev verin. Her karar zaman, enerji ve oksijen harcar.
          </p>
        </motion.div>
        <NovaChat />
        <label className="flex items-center gap-2 text-xs text-frost/70">
          <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="accent-ice" />
          Onarım mini oyunlarını atla (erişilebilirlik / hızlı demo)
        </label>
      </div>

      <div className="space-y-4">
        <section className="panel p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-frost/70">İstasyon haritası</h2>
          <StationMap />
        </section>
        <Forecast />
        <section className="panel p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-frost/70">Mürettebat</h2>
          <ul className="grid grid-cols-2 gap-2">
            {s.crew.map((c) => (
              <li key={c.id} className="rounded-xl bg-void/50 p-2.5">
                <div className="text-sm font-semibold">{c.name}</div>
                <div className="text-[11px] text-frost/60">{c.role}</div>
                <div className="mt-1 text-[11px] text-pine">● güvende</div>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-frost/70">Görev günlüğü</h2>
          <ol className="max-h-44 space-y-1 overflow-y-auto text-xs">
            {[...log].reverse().map((l) => (
              <li key={l.id} className="flex gap-2">
                <span className="num shrink-0 text-frost/50">{l.time.replace(' UTC', '')}</span>
                <span className={l.kind === 'error' ? 'text-holly' : l.kind === 'ok' ? 'text-pine' : 'text-frost/70'}>{l.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
