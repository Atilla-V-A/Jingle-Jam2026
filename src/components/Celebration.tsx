import { motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { DATA, formatUtc, simTime } from '../sim/engine'
import { useMission } from '../store/useMission'
import { Descent } from './Descent'
import { MissionReplay } from './MissionReplay'

/** Seconds the rocket takes to reach Earth. */
const FLIGHT = 9

export function Celebration() {
  const s = useMission((st) => st.state)
  const reset = useMission((st) => st.reset)
  // flight (rocket to Earth) → descent (aerial dive, full screen) → home (the celebration below)
  const [phase, setPhase] = useState<'flight' | 'descent' | 'home'>('flight')
  const earth = useRef<HTMLImageElement>(null)
  const [from, setFrom] = useState<{ x: number; y: number; r: number }>()
  useEffect(() => {
    const t = setTimeout(() => {
      // the dive opens out of the Earth disc, wherever it sits on screen
      const b = earth.current?.getBoundingClientRect()
      if (b) setFrom({ x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 })
      setPhase('descent')
    }, FLIGHT * 1000)
    return () => clearTimeout(t)
  }, [])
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
      {/* the trip home, slow enough to watch: the rocket curves in while Earth grows to meet it */}
      <div className="relative mx-auto h-[380px] max-w-4xl overflow-hidden" aria-hidden>
        <motion.img
          ref={earth}
          src="/earth/earth-disc.webp"
          alt=""
          className="absolute left-1/2 top-[58%] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_80px_rgba(127,211,255,0.45)]"
          initial={{ scale: 0.25, opacity: 0.6 }}
          animate={{ scale: 1.15, opacity: 1, rotate: 8 }}
          // slow at first, then Earth swells as the rocket closes in
          transition={{ duration: FLIGHT, ease: [0.55, 0, 0.85, 1] }}
          draggable={false}
        />
        <motion.div
          className="absolute -translate-x-1/2 -translate-y-1/2 text-[54px]"
          initial={{ left: '6%', top: '10%', rotate: 100, scale: 1.4, opacity: 1 }}
          animate={{
            left: ['6%', '28%', '44%', '50%'],
            top: ['10%', '18%', '38%', '52%'],
            rotate: [100, 115, 128, 135],
            scale: [1.4, 1.1, 0.7, 0.25],
            opacity: [1, 1, 1, 0],
          }}
          transition={{ duration: FLIGHT, times: [0, 0.4, 0.78, 1], ease: 'easeInOut' }}
        >
          🚀
        </motion.div>
      </div>

      {phase === 'flight' && (
        <button
          onClick={() => setPhase('home')}
          aria-label="Skip the trip home"
          className="absolute right-2 top-2 z-10 rounded-xl border border-white/30 bg-black/40 px-4 py-2 text-[14px] font-bold text-frost/80 hover:border-ice hover:text-ice"
        >
          Skip ⏭
        </button>
      )}
      {phase === 'descent' && <Descent from={from} onDone={() => setPhase('home')} />}

      {phase === 'home' && (
        <>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="relative text-center">
            <p className="text-xs font-bold tracking-[0.3em] text-gold">MISSION SUCCESS</p>
            <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Merry Christmas, Aurora-26! 🎄</h1>
            <p className="mt-2 text-frost/75">
              The capsule lands at {formatUtc(arrival)}: {spare} minutes before Christmas morning, all four astronauts are home.
            </p>
          </motion.div>

          <motion.div className="mt-6" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.6 }}>
            <MissionReplay startDelay={1400} />
          </motion.div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {s.crew.map((c, i) => (
              <motion.figure
                key={c.id}
                initial={{ opacity: 0, y: 20, rotate: i % 2 ? 2 : -2 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1 + i * 0.25 }}
                className="panel border-gold/40 p-4"
              >
                <blockquote className="text-lg leading-snug">“{c.family_message}”</blockquote>
                <figcaption className="mt-3 text-sm text-frost/70">
                  — {c.name}, <span className="text-frost/50">{c.role}</span>
                </figcaption>
              </motion.figure>
            ))}
          </div>

          <motion.dl
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.2 }}
            className="panel mt-6 grid grid-cols-2 gap-4 p-5 sm:grid-cols-4"
          >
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
        </>
      )}
    </div>
  )
}
