import { motion } from 'framer-motion'
import { useState } from 'react'
import { sfx } from '../sound'
import { useMission } from '../store/useMission'
import { Status, useFx } from './kit'

const ALARMS = ['power', 'life', 'attitude', 'dock'] as const

/**
 * Four questions, one per alarm, in repair order. Each has exactly one right card, so no step is guesswork;
 * a wrong tap shakes the card and explains why it is not that one yet.
 */
const QUESTIONS: { answer: (typeof ALARMS)[number]; ask: string; why: Record<string, string> }[] = [
  {
    answer: 'power',
    ask: 'Four alarms at once. Three of them cannot be repaired without electricity. Which one is the root cause?',
    why: {
      life: 'Life support runs on electricity: it cannot be fixed while the power bus is down.',
      attitude: 'The thrusters need power to fire. Look further upstream.',
      dock: 'The clamp motor needs power too. Something broke before it.',
    },
  },
  {
    answer: 'life',
    ask: 'Power is back. Oxygen is draining twice as fast while one system is broken. Which do we fix next?',
    why: {
      attitude: 'Navigation can wait a little; the crew cannot stop breathing. Every minute it stays broken costs double O₂.',
      dock: 'The clamp is the last step. Right now, air comes first.',
    },
  },
  {
    answer: 'attitude',
    ask: 'The crew can breathe. Which system must hold the station steady before the capsule may let go?',
    why: { dock: 'Releasing the clamp while the station tumbles would throw the capsule off course. Steady it first.' },
  },
  {
    answer: 'dock',
    ask: 'Station steady. One alarm left: which one frees the capsule for the trip home?',
    why: {},
  },
]

const ICON: Record<string, string> = {
  power: '⚡',
  life: '🫧',
  attitude: '🧭',
  dock: '🔒',
}

/** Diagnose: four alarm cards and four questions; tap the card each question asks for. */
export function AlarmMatch({ onDone }: { onDone: () => void }) {
  const s = useMission((st) => st.state)
  const fx = useFx()
  const [wrong, setWrong] = useState<string | null>(null)
  const [chain, setChain] = useState<string[]>([])
  const [hint, setHint] = useState('')
  const step = chain.length
  const done = step === QUESTIONS.length
  const q = QUESTIONS[Math.min(step, QUESTIONS.length - 1)]

  const pick = (id: string) => {
    if (done || chain.includes(id)) return
    if (id !== q.answer) {
      setWrong(id)
      fx.fail()
      setHint(q.why[id] ?? 'Not that one yet.')
      return
    }
    const next = [...chain, id]
    setChain(next)
    setHint('')
    sfx.ok()
    if (next.length === QUESTIONS.length) {
      fx.win()
      setTimeout(onDone, 1200)
    }
  }

  return (
    <div>
      <p className="mb-3 text-sm text-frost/80">
        <b>
          Question {Math.min(step + 1, QUESTIONS.length)}/{QUESTIONS.length}:
        </b>{' '}
        {done ? 'all four answered.' : q.ask}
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
          <span className="text-pine">✓ Repair chain confirmed: power, life support, attitude, then the clamp.</span>
        ) : hint ? (
          <span className="text-amber">{hint}</span>
        ) : step > 0 ? (
          <span className="text-ice">
            ✓ {s.modules.find((m) => m.id === chain[step - 1])!.name} is step {step}. Next question…
          </span>
        ) : null}
      </Status>
    </div>
  )
}
