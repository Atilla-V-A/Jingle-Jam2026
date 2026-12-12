import { motion } from 'framer-motion'
import { ROOMS, STATUS_STYLE } from '../rooms'
import { checkLaunch, getModule } from '../sim/engine'
import { useMission } from '../store/useMission'

export function Navbar() {
  const s = useMission((st) => st.state)
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const ready = checkLaunch(s).ready

  return (
    <nav aria-label="İstasyon odaları" className="mx-auto max-w-7xl px-4 pt-4">
      <ul className="flex gap-2 overflow-x-auto pb-1" role="tablist">
        {ROOMS.map((r) => {
          const m = getModule(s, r.id)
          const st = m && r.id !== 'hab' ? STATUS_STYLE[m.status] : null
          const active = room === r.id
          const launchGlow = r.id === 'launch' && ready && !s.mission.departed
          return (
            <li key={r.id} className="shrink-0">
              <button
                role="tab"
                aria-selected={active}
                onClick={() => setRoom(r.id)}
                className={`relative flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  active ? 'border-ice bg-ice/10 text-frost' : 'border-line bg-deep/70 text-frost/80 hover:border-ice/60'
                } ${launchGlow ? 'border-gold shadow-[0_0_18px_rgba(255,215,106,0.5)]' : ''}`}
              >
                <span aria-hidden>{r.icon}</span>
                {r.label}
                {st && (
                  <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider">
                    <span className={`h-2 w-2 rounded-full ${st.dot} ${m!.status === 'critical' ? 'animate-pulse' : ''}`} />
                    <span className={st.text}>{st.label}</span>
                  </span>
                )}
                {r.id === 'launch' && (
                  <span className={`text-[10px] font-bold ${ready ? 'text-gold' : 'text-frost/50'}`}>{ready ? 'HAZIR' : 'BEKLİYOR'}</span>
                )}
                {active && <motion.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-1 h-0.5 rounded bg-ice" />}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
