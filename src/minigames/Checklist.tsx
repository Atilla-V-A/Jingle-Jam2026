import { useState } from 'react'
import { checkLaunch } from '../sim/engine'
import { useMission } from '../store/useMission'

/** Final return checklist: the items come from live launch requirements, except verify itself. */
export function Checklist({ onDone }: { onDone: () => void }) {
  const s = useMission((st) => st.state)
  const items = checkLaunch(s).items.filter((i) => i.id !== 'action_verify')
  const [ticked, setTicked] = useState<string[]>([])

  const tick = (id: string) => {
    if (ticked.includes(id)) return
    const next = [...ticked, id]
    setTicked(next)
    if (next.length === items.length) setTimeout(onDone, 600)
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">SCOUT sensörleri okudu. Her maddeyi kontrol edip onaylayın.</p>
      <ul className="space-y-2">
        {items.map((i) => {
          const on = ticked.includes(i.id)
          return (
            <li key={i.id}>
              <button
                onClick={() => tick(i.id)}
                aria-pressed={on}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm ${
                  on ? 'border-pine bg-pine/10' : 'border-line bg-void/50 hover:border-ice'
                }`}
              >
                <span>
                  {on ? '☑' : '☐'} {i.label}
                </span>
                <span className={`num text-xs ${i.ok ? 'text-pine' : 'text-holly'}`}>
                  {i.ok ? '✓' : '✗'} {i.detail}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
