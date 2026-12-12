import { motion } from 'framer-motion'
import { useState } from 'react'
import { sfx } from '../sound'
import { useMission } from '../store/useMission'
import { Status, useFx } from './kit'

const ALARMS = ['power', 'life', 'attitude', 'dock'] as const
/** What each system needs fixed first (stage 2: build the repair chain). */
const NEEDS: Record<string, string[]> = {
  power: [],
  life: ['power'],
  attitude: ['power'],
  dock: ['attitude'],
}
const ICON: Record<string, string> = {
  power: '⚡',
  life: '🫧',
  attitude: '🧭',
  dock: '🔒',
}

/**
 * Diagnose, two stages. 1: four alarm panels flash at once; pick the root cause (power).
 * 2: tap the remaining systems in an order that respects their dependencies (dock needs attitude first).
 */
export function AlarmMatch({ onDone }: { onDone: () => void }) {
  const s = useMission((st) => st.state)
  const fx = useFx()
  const [wrong, setWrong] = useState<string | null>(null)
  const [chain, setChain] = useState<string[]>([])
  const [hint, setHint] = useState('')
  const found = chain.length > 0
  const done = chain.length === ALARMS.length

  const pick = (id: string) => {
    if (done || chain.includes(id)) return
    if (!found) {
      if (id === 'power') {
        setChain(['power'])
        sfx.ok()
        setHint('')
      } else {
        setWrong(id)
        fx.fail()
        setHint('That one needs electricity to be repaired. Look further upstream.')
      }
      return
    }
    const missing = NEEDS[id].filter((d) => !chain.includes(d))
    if (missing.length) {
      setWrong(id)
      fx.fail()
      setHint(`${s.modules.find((m) => m.id === id)!.name} can't be fixed before ${missing.map((d) => s.modules.find((m) => m.id === d)!.name).join(', ')}.`)
      return
    }
    const next = [...chain, id]
    setChain(next)
    setHint('')
    sfx.ok()
    if (next.length === ALARMS.length) {
      fx.win()
      setTimeout(onDone, 1200)
    }
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">
        {!found ? (
          <>
            <b>Step 1/2:</b> four alarms at once. Three of them can't be fixed until one other system works again. <b>Which is the root cause?</b>
          </>
        ) : (
          <>
            <b>Step 2/2:</b> build the repair chain. Tap the other systems <b>in an order that works</b>: nothing before what it depends on.
          </>
        )}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {ALARMS.map((id, i) => {
          const m = s.modules.find((x) => x.id === id)!
          const log = s.event_logs.find((l) => l.module_id === id)
          const order = chain.indexOf(id)
          const isRoot = order >= 0
          return (
            // Flat flip: the card squeezes to an edge and opens on its other face. One face at a time and no
            // 3D depth, so a turning card never grows over its neighbours or takes their clicks.
            <motion.button
              key={id}
              onClick={() => pick(id)}
              onPointerDown={sfx.click}
              disabled={isRoot || done}
              initial={{ opacity: 0, y: -12 }}
              animate={wrong === id ? { x: [0, -8, 8, -5, 5, 0], opacity: 1, y: 0 } : { x: 0, opacity: 1, y: 0 }}
              transition={wrong === id ? { duration: 0.35 } : { delay: i * 0.06, duration: 0.25 }}
              whileHover={isRoot || done ? {} : { scale: 1.02 }}
              onAnimationComplete={() => wrong === id && setWrong(null)}
              className="relative h-[112px] w-full cursor-pointer text-left"
            >
              <motion.div
                key={isRoot ? 'back' : 'front'}
                initial={isRoot ? { scaleX: 0 } : false}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className={`key3d absolute inset-0 overflow-hidden p-3 ${isRoot ? 'grid place-items-center text-center' : 'text-sm'}`}
                style={{ '--k': isRoot ? '#14532d' : '#3a1a24' } as React.CSSProperties}
              >
                {isRoot ? (
                  <div>
                    <div className="text-2xl">{ICON[id]}</div>
                    <div className="text-sm font-black tracking-widest text-pine">{order === 0 ? 'ROOT CAUSE' : `STEP ${order + 1}`}</div>
                    <div className="text-[10px] text-frost/70">{m.name}</div>
                  </div>
                ) : (
                  <>
                    <div className="absolute -left-6 -top-6 h-16 w-16 rounded-full opacity-70">
                      <div className="beacon h-full w-full rounded-full" />
                    </div>
                    <div className="relative flex items-center gap-2 font-bold">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-holly/80 text-[13px] shadow-[0_0_12px_#ff4d6d]">{ICON[id]}</span>
                      {m.name}
                    </div>
                    <div className="num relative mt-1 text-xs text-holly">
                      {m.reading} {m.unit} (target {m.nominal_reading})
                    </div>
                    <div className="relative mt-1 line-clamp-2 text-xs text-frost/75">{log?.message}</div>
                  </>
                )}
              </motion.div>
            </motion.button>
          )
        })}
      </div>
      <Status>
        {done ? (
          <span className="text-pine">✓ Repair chain confirmed: power first, the clamp last.</span>
        ) : hint ? (
          <span className="text-amber">{hint}</span>
        ) : found ? (
          <span className="text-ice">✓ Power is the root cause. Now the order…</span>
        ) : null}
      </Status>
    </div>
  )
}
