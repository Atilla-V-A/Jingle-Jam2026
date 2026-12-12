import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { ScreenGame } from '../minigames/MinigameModal'
import { useNav } from '../nav'
import { roomById } from '../rooms'
import { checkLaunch } from '../sim/engine'
import { pickBot } from '../sim/planner'
import { useMission } from '../store/useMission'
import { TaskCard } from './TaskCard'

/** Cockpit console, shown on the window glass: console tasks on the left, departure checklist on the right. */
export function LaunchView() {
  const s = useMission((st) => st.state)
  const depart = useMission((st) => st.depart)
  const skip = useMission((st) => st.skipMinigames)
  const setSkip = useMission((st) => st.setSkipMinigames)
  const run = useMission((st) => st.run)
  const meta = roomById('launch')!
  // Dev only: ?room=launch&play=<action> opens that console game on load.
  const [pending, setPending] = useState<{
    botId: string
    actionId: string
  } | null>(() => {
    const id = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('play') : null
    return id && meta.actions.includes(id) ? { botId: pickBot(useMission.getState().state, id), actionId: id } : null
  })
  const { ready, items } = checkLaunch(s)
  const okCount = items.filter((i) => i.ok).length
  const start = (botId: string, actionId: string) => (skip ? run(botId, actionId) : setPending({ botId, actionId }))
  const stop = useCallback(() => setPending(null), [])
  const [instant] = useState(() => pending !== null)

  // Miku's "What's next?" can ask for a console task.
  const autoPlay = useNav((n) => n.autoPlay)
  useEffect(() => {
    if (!autoPlay || !meta.actions.includes(autoPlay.actionId)) return
    useNav.setState({ autoPlay: null })
    start(autoPlay.botId, autoPlay.actionId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay])

  // The cockpit camera leans in to the window while a game runs here.
  useEffect(() => {
    useNav.setState({ screenGame: !!pending })
    return () => useNav.setState({ screenGame: false })
  }, [pending])

  // The game takes the whole console screen.
  if (pending)
    return (
      <div className="absolute inset-0 p-1">
        <ScreenGame key={pending.actionId} {...pending} onClose={stop} instant={instant} />
      </div>
    )

  return (
    <div className="grid h-full grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-2">
      <section aria-label="Console tasks" className="flex min-h-0 flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold tracking-wide">Console tasks</h2>
          <label className="flex items-center gap-1.5 text-[11px] text-frost/70">
            <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} className="accent-ice" />
            Skip mini-games
          </label>
        </div>
        {meta.actions.map((id) => (
          <TaskCard key={id} actionId={id} onStart={start} />
        ))}
      </section>

      <section className="panel flex min-h-0 flex-col px-2.5 py-2" aria-label="Departure checklist">
        <div className="flex items-center justify-between">
          <h1 className="text-[13px] font-bold">🚀 Departure checklist</h1>
          <div className="num text-lg font-semibold">
            <span className={ready ? 'text-pine' : 'text-amber'}>{okCount}</span>
            <span className="text-frost/40">/{items.length}</span>
          </div>
        </div>
        <ul className="mt-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          {items.map((i) => (
            <li
              key={i.id}
              className={`flex min-w-0 items-center justify-between gap-2 rounded-md border px-1.5 py-px text-[11px] ${i.ok ? 'border-pine/40 bg-pine/10' : 'border-holly/40 bg-holly/10'}`}
            >
              <span className="flex min-w-0 items-center gap-1">
                <span aria-hidden>{i.ok ? '✅' : '❌'}</span>
                <span className="truncate font-medium" title={i.label}>
                  {i.label}
                </span>
                <span className="sr-only">{i.ok ? 'met' : 'not met'}</span>
              </span>
              <span className="num max-w-[45%] shrink-0 truncate text-[10px] text-frost/70" title={i.detail}>
                {i.detail}
              </span>
            </li>
          ))}
        </ul>
        <motion.button
          disabled={!ready}
          onClick={depart}
          whileHover={ready ? { scale: 1.02 } : {}}
          whileTap={ready ? { scale: 0.98 } : {}}
          className={`mt-1.5 w-full rounded-lg py-1.5 text-[13px] font-bold tracking-wide ${
            ready
              ? 'bg-gradient-to-r from-holly via-gold to-pine text-void shadow-[0_0_30px_rgba(255,215,106,0.45)]'
              : 'cursor-not-allowed bg-white/10 text-frost/40'
          }`}
        >
          {ready ? 'SEPARATE & GO HOME 🎄' : `Separation locked · ${items.length - okCount} missing`}
        </motion.button>
      </section>
    </div>
  )
}
