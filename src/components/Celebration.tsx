import { motion } from 'framer-motion'
import { DATA, formatUtc, simTime } from '../sim/engine'
import { useMission } from '../store/useMission'

export function Celebration() {
  const s = useMission((st) => st.state)
  const reset = useMission((st) => st.reset)
  const arrival = new Date(s.arrival_time!)
  const deadline = new Date(s.mission.arrival_deadline)
  const spare = Math.round((deadline.getTime() - arrival.getTime()) / 60000)
  const life = s.completed_action_ids.includes('life_fast') ? 'Fast filter' : 'Eco filter'
  const stats = [
    ['Separated', formatUtc(simTime(s))],
    ['Arrival', formatUtc(arrival)],
    ['Spare before Christmas morning', `${spare} min`],
    ['Energy left', `${s.resources.energy_units} / ${DATA.resources.energy_units}`],
    ['Oxygen left', `${s.resources.oxygen_units} / ${DATA.resources.oxygen_units}`],
    ['Life support plan', life],
    ['Family comms', s.completed_action_ids.includes('comms_fix') ? 'Live 📡' : 'Skipped'],
    ['Tasks done', String(s.completed_action_ids.length)],
  ]

  return (
    <div className="relative overflow-hidden">
      {/* capsule flight to Earth */}
      <div className="relative mx-auto h-56 max-w-3xl">
        <motion.div
          className="absolute bottom-0 left-1/2 h-40 w-40 -translate-x-1/2 translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_30%_30%,#7fd3ff,#1e6fb8_45%,#0b3a6b_70%,#06203f)] shadow-[0_0_60px_rgba(127,211,255,0.5)]"
          initial={{ scale: 0.4 }}
          animate={{ scale: 1.6 }}
          transition={{ duration: 3, ease: 'easeOut' }}
          aria-hidden
        />
        <motion.div
          className="absolute text-4xl"
          initial={{ left: '5%', top: '0%', rotate: 120 }}
          animate={{ left: '48%', top: '62%', rotate: 160 }}
          transition={{ duration: 3, ease: 'easeInOut' }}
          aria-hidden
        >
          🚀
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.6 }} className="relative text-center">
        <p className="text-xs font-bold tracking-[0.3em] text-gold">MISSION SUCCESS</p>
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Merry Christmas, Aurora-26! 🎄</h1>
        <p className="mt-2 text-frost/75">
          The capsule lands at {formatUtc(arrival)}: {spare} minutes before Christmas morning, all four astronauts are home.
        </p>
      </motion.div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {s.crew.map((c, i) => (
          <motion.figure
            key={c.id}
            initial={{ opacity: 0, y: 20, rotate: i % 2 ? 2 : -2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 3 + i * 0.25 }}
            className="panel border-gold/40 p-4"
          >
            <blockquote className="text-lg leading-snug">“{c.family_message}”</blockquote>
            <figcaption className="mt-3 text-sm text-frost/70">
              — {c.name}, <span className="text-frost/50">{c.role}</span>
            </figcaption>
          </motion.figure>
        ))}
      </div>

      <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 4.2 }} className="panel mt-6 grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs uppercase tracking-wider text-frost/55">{k}</dt>
            <dd className="num mt-0.5 font-semibold">{v}</dd>
          </div>
        ))}
      </motion.dl>

      <div className="mt-6 text-center">
        <button onClick={reset} className="rounded-xl border border-ice px-6 py-3 font-semibold text-ice hover:bg-ice/10">
          ⟲ New mission: play again
        </button>
      </div>
    </div>
  )
}
