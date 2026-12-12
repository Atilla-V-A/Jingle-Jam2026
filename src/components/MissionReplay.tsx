import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import { BOT_STYLE } from '../rooms'
import { DATA } from '../sim/engine'
import { buildReplay, type ReplayStep } from '../sim/replay'
import { useMission } from '../store/useMission'
import { NovaAvatar } from './NovaChat'

/** Whole replay in about this long, whatever the number of moves (each move 0.35–0.9 s). */
const TOTAL_MS = 6000

function actor(step: ReplayStep): { icon: React.ReactNode; who: string; color: string } {
  if (step.kind === 'start') return { icon: '🚨', who: 'Station', color: 'text-holly' }
  if (step.kind === 'travel') return { icon: '🛸', who: 'ELF-1', color: 'text-frost' }
  if (step.kind === 'depart') return { icon: '🚀', who: 'Capsule', color: 'text-gold' }
  if (step.botId === 'nova' || !step.botId) return { icon: <NovaAvatar size={34} />, who: 'Miku', color: 'text-ice' }
  const name = DATA.bots.find((b) => b.id === step.botId)?.name ?? step.botId.toUpperCase()
  const st = BOT_STYLE[step.botId]
  return { icon: st?.emoji ?? '🤖', who: name, color: st?.color ?? 'text-frost' }
}

function Bar({ label, value, max, min, color, suffix = '' }: { label: string; value: number; max: number; min?: number; color: string; suffix?: string }) {
  const low = min !== undefined && value < min
  return (
    <div className="grid grid-cols-[86px_1fr_70px] items-center gap-2 text-[12px]">
      <span className="text-frost/70">{label}</span>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: low ? '#ff4d6d' : color }}
          animate={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
        />
        {min !== undefined && <span className="absolute inset-y-0 w-px bg-white/60" style={{ left: `${(min / max) * 100}%` }} aria-hidden />}
      </div>
      <span className={`num text-right font-semibold ${low ? 'text-holly' : 'text-frost'}`}>
        {Math.round(value * 10) / 10}
        {suffix}
      </span>
    </div>
  )
}

/** A fast replay of the run: who did what, and how time, energy, oxygen and batteries moved, in a few seconds. */
export function MissionReplay({ startDelay = 700 }: { startDelay?: number }) {
  const history = useMission((st) => st.history)
  const current = useMission((st) => st.state)
  const steps = useMemo(() => buildReplay(history, current), [history, current])
  const [i, setI] = useState(0)
  const [run, setRun] = useState(1)
  const stepMs = Math.max(350, Math.min(900, TOTAL_MS / Math.max(1, steps.length - 1)))

  useEffect(() => {
    setI(0)
  }, [run, steps.length])
  useEffect(() => {
    if (i >= steps.length - 1) return
    const t = setTimeout(() => setI((n) => n + 1), i === 0 ? (run === 1 ? startDelay : 700) : stepMs)
    return () => clearTimeout(t)
  }, [i, steps.length, stepMs, run, startDelay])

  const step = steps[Math.min(i, steps.length - 1)]
  const a = actor(step)
  const r = DATA.resources
  const deadline = DATA.mission.departure_deadline_min
  const done = i >= steps.length - 1

  return (
    <section className="panel mx-auto w-full max-w-2xl p-4 text-left" aria-label="Mission replay">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-bold tracking-[0.3em] text-ice/80">⏩ MISSION REPLAY</div>
        <div className="flex items-center gap-3 text-[12px] text-frost/60">
          <span className="num">
            {i} / {steps.length - 1}
          </span>
          {done ? (
            <button onClick={() => setRun((n) => n + 1)} className="rounded-md border border-line px-2 py-0.5 text-frost/80 hover:border-ice hover:text-ice">
              ⟲ Replay
            </button>
          ) : (
            <button onClick={() => setI(steps.length - 1)} className="rounded-md border border-line px-2 py-0.5 text-frost/80 hover:border-ice hover:text-ice">
              Skip ⏭
            </button>
          )}
        </div>
      </div>

      {/* the move being replayed */}
      <div className="relative mt-3 h-[60px] overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={`${run}-${i}`}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -40 }}
            transition={{ duration: 0.22 }}
            className="absolute inset-0 flex items-center gap-3"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-void/70 text-[22px]">{a.icon}</span>
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold">
                <span className={a.color}>{a.who}</span>
                {step.kind === 'task' ? <span className="text-frost/50"> → </span> : <span className="text-frost/50"> · </span>}
                <span className="text-frost">{step.title}</span>
              </div>
              <div className="num text-[12px] text-frost/55">
                {step.room}
                {step.minutes > 0 && ` · +${step.minutes} min`} · minute {step.elapsed}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* resources as they stood after that move */}
      <div className="mt-3 space-y-1.5">
        <Bar label="⏱ Time used" value={step.elapsed} max={deadline} color="#9be7ff" suffix={` / ${deadline}`} />
        <Bar label="⚡ Energy" value={step.energy} max={r.energy_units} min={r.minimum_energy_at_departure} color="#ffd76a" />
        <Bar label="🫧 Oxygen" value={step.oxygen} max={r.oxygen_units} min={r.minimum_oxygen_at_departure} color="#2fd18b" />
        {DATA.bots.map((b) => (
          <Bar
            key={b.id}
            label={`${BOT_STYLE[b.id]?.emoji ?? ''} ${b.name}`}
            value={step.batteries[b.id] ?? 0}
            max={b.battery_units}
            color="rgba(155,231,255,0.7)"
          />
        ))}
      </div>

      {/* the whole run at a glance; click a move to jump there */}
      <div className="mt-3 flex flex-wrap gap-1" aria-label="Moves">
        {steps.map((st, k) => (
          <button
            key={k}
            onClick={() => setI(k)}
            title={`${actor(st).who}: ${st.title}`}
            aria-label={`Move ${k}: ${actor(st).who}, ${st.title}`}
            className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-ice' : k < i ? 'w-3 bg-ice/50' : 'w-3 bg-white/15'} ${st.kind === 'task' ? '' : 'opacity-70'}`}
          />
        ))}
      </div>
    </section>
  )
}
