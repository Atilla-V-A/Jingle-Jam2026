import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { goTo, showToast, viewForLocation } from '../nav'
import { BOT_STYLE, NOVA_STYLE, roomById, STATUS_STYLE } from '../rooms'
import { DATA, getAction, getModule, getPartName, travelMinutes, validateAction } from '../sim/engine'
import { recommend } from '../nova/advisor'
import { NextArrow, NextMark } from './NextMark'
import { pickBot } from '../sim/planner'
import { useMission, useNextStop } from '../store/useMission'
import { TaskLogo } from './TaskLogos'

/**
 * A task as a small key sitting on the room object it belongs to (Among Us style).
 * Unfinished tasks wear a yellow "!"; the task Miku says to do next, when it is in this room, wears a red one.
 * Press to walk up and play. Hover/focus shows the details and other bots.
 */
export function Hotspot({ actionId, x, y, onStart }: { actionId: string; x: number; y: number; onStart: (botId: string, actionId: string) => void }) {
  const s = useMission((st) => st.state)
  const [open, setOpen] = useState(false)
  const a = getAction(s, actionId)!
  const done = s.completed_action_ids.includes(a.id)
  const excluded = (a.exclusive_with ?? []).some((x) => s.completed_action_ids.includes(x))
  const best = pickBot(s, a.id)
  const v = validateAction(s, best, a.id)
  const ready = !done && !excluded && v.ok
  const rec = recommend(s)
  const isNext = ready && rec?.kind === 'task' && rec.actionId === a.id
  const tipLeft = x > 800

  const start = (botId: string) => {
    const check = validateAction(s, botId, a.id)
    if (!check.ok) {
      showToast(`${a.name}: ${check.reasons.join(' ')}`)
      return
    }
    onStart(botId, a.id)
  }

  const bots = a.required_skill === null ? [] : s.bots.filter((b) => b.skills.includes(a.required_skill!))
  const parts = Object.entries(a.parts_required)
    .map(([p, q]) => `${q}× ${getPartName(s, p)}`)
    .join(', ')
  const short = a.name.replace(/\s*\(.*\)/, '')

  return (
    <div className="absolute z-10" style={{ left: x, top: y }} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <div className="relative -translate-x-1/2 -translate-y-1/2">
        {ready && <span aria-hidden className="hotspot-ring pointer-events-none absolute inset-0 rounded-full" />}
        <motion.button
          onClick={() => (done || excluded ? setOpen((o) => !o) : start(best))}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92, y: 3 }}
          aria-label={`${a.name}${done ? ', done' : excluded ? ', not needed' : isNext ? ', next task, press to start' : ready ? ', ready, press to start' : ', locked'}`}
          className={`hotspot relative grid h-16 w-16 place-items-center rounded-full text-[28px] ${done ? 'hotspot-done' : excluded ? 'opacity-40 grayscale' : !ready ? 'opacity-85 saturate-50' : ''}`}
        >
          <TaskLogo id={a.id} size={58} />
          {/* the next task gets the red arrow; other tasks you can do now keep a quiet gold "!" */}
          {isNext && <NextArrow size={42} gap={4} />}
          {!done && !excluded && !isNext && ready && (
            <motion.span
              aria-hidden
              className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border-2 border-[#3b2a00] bg-gold text-[17px] font-black text-[#3b2a00] shadow-[0_0_12px_rgba(255,215,106,0.8)]"
              animate={{ y: [0, -4, 0] }}
              transition={{ duration: 0.9, repeat: Infinity }}
            >
              !
            </motion.span>
          )}
          {!done && !excluded && !ready && (
            <span aria-hidden className="absolute -bottom-1 -right-1 text-[14px]">
              🔒
            </span>
          )}
          {done && (
            <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full bg-pine text-[15px] font-black text-void">
              ✓
            </span>
          )}
          {/* the label is part of the key, so clicking the name works too */}
          <span className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-void/80 px-2 py-0.5 text-[12px] font-semibold text-frost">
            {short}
          </span>
        </motion.button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className={`panel absolute top-1/2 z-20 w-[300px] -translate-y-1/2 p-3 text-left ${tipLeft ? 'right-full mr-3' : 'left-full ml-3'}`}
            >
              <div className="text-[15px] font-bold leading-tight">{a.name}</div>
              <div className="num mt-1 flex flex-wrap gap-1 text-[12px]">
                <span className="rounded bg-void/60 px-1.5">⏱ {a.duration_min} min</span>
                <span className="rounded bg-void/60 px-1.5">⚡ {a.energy_cost}</span>
                <span className="rounded bg-void/60 px-1.5">🔋 {a.battery_cost}</span>
                {parts && <span className="rounded bg-void/60 px-1.5">🧩 {parts}</span>}
              </div>
              <p className="mt-1.5 text-[12px]">
                {done ? (
                  <span className="text-pine">✓ Done.</span>
                ) : excluded ? (
                  <span className="text-frost/60">Not needed: the alternative was chosen.</span>
                ) : ready ? (
                  <span className="text-gold">Ready. Press the key to start.</span>
                ) : (
                  <span className="text-amber">🔒 {v.reasons.join(' ')}</span>
                )}
              </p>
              {!done && !excluded && (
                <div className="mt-2 flex gap-1.5">
                  {a.required_skill === null ? (
                    <button onClick={() => start('nova')} className="key3d px-2 py-1 text-[12px]">
                      {NOVA_STYLE.emoji} Miku
                    </button>
                  ) : (
                    bots.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => start(b.id)}
                        className={`key3d px-2 py-1 text-[12px] ${BOT_STYLE[b.id].color}`}
                        data-down={b.id === best}
                      >
                        {BOT_STYLE[b.id].emoji} {b.name} <span className="num text-frost/60">{b.battery_units}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Wall keypad by the door, like the cockpit dash keys: every room, with corridor minutes and status light. */
export function RoomKeys({ current }: { current: string }) {
  const s = useMission((st) => st.state)
  const views = [...s.station_map.rooms.map((r) => viewForLocation(r.id)), 'observe']
  const next = useNextStop()
  return (
    <nav aria-label="Rooms" className="device absolute bottom-6 left-6 flex gap-1.5 rounded-2xl p-2 pt-5">
      <span className="absolute left-3 top-1 text-[10px] font-bold tracking-[0.3em] text-frost/60">CORRIDOR</span>
      {views.map((id) => {
        const r = roomById(id)!
        const m = getModule(s, id)
        const here = id === current
        const cost = id === 'observe' ? 0 : (travelMinutes(s, r.location) ?? 0)
        const label = id === 'hab' ? 'Cockpit' : id === 'observe' ? 'Deck' : r.label.split(' ')[0]
        const isNext = !here && (id === 'observe' ? next === 'observe' : r.location === next)
        return (
          <button
            key={id}
            onClick={() => !here && goTo(id)}
            aria-current={here ? 'page' : undefined}
            aria-label={here ? `${r.label}, you are here` : `Go to ${r.label}, ${cost} minutes${isNext ? ', next step is there' : ''}`}
            className={`dash-key relative flex h-[58px] w-[68px] flex-col items-center justify-center rounded-md text-[11px] font-bold leading-none ${
              here ? 'dash-key-active text-gold' : 'text-frost/85 hover:text-frost'
            }`}
          >
            <span className="text-[18px] leading-none">{r.icon}</span>
            <span className="mt-1 font-mono text-[12px] font-extrabold tracking-wide">{label}</span>
            {!here && cost > 0 && <span className="num absolute bottom-0.5 right-1 text-[9px] font-normal text-frost/55">{cost}′</span>}
            <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${m ? STATUS_STYLE[m.status].dot : 'bg-white/25'}`} aria-hidden />
            {isNext && <NextMark />}
          </button>
        )
      })}
    </nav>
  )
}

/** Small plate with the bots' batteries and the skip toggle. */
export function BotPlate() {
  const bots = useMission((st) => st.state.bots)
  const skip = useMission((st) => st.skipMinigames)
  const setSkip = useMission((st) => st.setSkipMinigames)
  return (
    <section aria-label="Bot batteries" className="device absolute bottom-6 right-6 w-[300px] rounded-2xl p-3">
      <b className="text-[10px] tracking-[0.3em] text-frost/60">BOTS ON ELF-1</b>
      {bots.map((b) => {
        const max = DATA.bots.find((d) => d.id === b.id)!.battery_units
        return (
          <div key={b.id} className="mt-1 flex items-center gap-2 text-[13px]">
            <span className={`w-20 font-bold ${BOT_STYLE[b.id].color}`}>
              {BOT_STYLE[b.id].emoji} {b.name}
            </span>
            <div
              className="h-2 flex-1 rounded-full bg-black/40"
              role="meter"
              aria-label={`${b.name} battery`}
              aria-valuenow={b.battery_units}
              aria-valuemin={0}
              aria-valuemax={max}
            >
              <motion.div className="h-full rounded-full bg-pine" animate={{ width: `${(b.battery_units / max) * 100}%` }} />
            </div>
            <span className="num w-7 text-right">{b.battery_units}</span>
          </div>
        )
      })}
      <label className="mt-2 flex items-center gap-2 text-[12px] text-frost/70">
        <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="accent-ice" />
        Skip mini-games
      </label>
    </section>
  )
}
