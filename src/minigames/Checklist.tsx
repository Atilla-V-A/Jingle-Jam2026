import { motion } from 'framer-motion'
import { useState } from 'react'
import { sfx } from '../sound'
import { checkLaunch } from '../sim/engine'
import { useMission } from '../store/useMission'
import { Status, useFx } from './kit'

/** Final capsule check: flip a toggle switch for each live launch requirement (except verify itself). */
export function Checklist({ onDone }: { onDone: () => void }) {
  const fx = useFx()
  const s = useMission((st) => st.state)
  const items = checkLaunch(s).items.filter((i) => i.id !== 'action_verify' && i.id !== 'location')
  const [ticked, setTicked] = useState<string[]>([])

  const tick = (id: string) => {
    if (ticked.includes(id)) return
    sfx.click()
    const next = [...ticked, id]
    setTicked(next)
    if (next.length === items.length) {
      fx.win()
      setTimeout(onDone, 1200)
    }
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">SCOUT read the sensors. Flip each switch to confirm.</p>
      <ul className="grid grid-cols-2 gap-2">
        {items.map((i) => {
          const on = ticked.includes(i.id)
          return (
            <li key={i.id}>
              <button
                onClick={() => tick(i.id)}
                aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left text-xs ${on ? 'border-pine/60 bg-pine/10' : 'border-line bg-void/50 hover:border-ice'}`}
              >
                {/* toggle switch with a lever that flips up */}
                <span
                  className="relative h-8 w-5 shrink-0 rounded-md bg-[#05090f] shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)]"
                  style={{ perspective: 120 }}
                  aria-hidden
                >
                  <motion.span
                    className="absolute inset-x-0.5 h-4 rounded-sm"
                    style={{
                      background: on ? 'linear-gradient(180deg,#7ef0bc,#1f7a45)' : 'linear-gradient(180deg,#e2e8f0,#6b7a90)',
                      transformOrigin: '50% 100%',
                    }}
                    animate={on ? { top: 2, rotateX: -25 } : { top: 14, rotateX: 25 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 18 }}
                  />
                  <span className={`absolute -right-2 top-0 h-1.5 w-1.5 rounded-full ${on ? 'bg-pine shadow-[0_0_6px_#2fd18b]' : 'bg-white/20'}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{i.label}</span>
                  <span className={`num text-[10px] ${i.ok ? 'text-pine' : 'text-holly'}`}>
                    {i.ok ? '✓' : '✗'} {i.detail}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <Status>
        {ticked.length === items.length ? (
          <span className="text-pine">✓ Capsule checked.</span>
        ) : (
          <span className="text-frost/60">
            {ticked.length}/{items.length} confirmed
          </span>
        )}
      </Status>
    </div>
  )
}
