import { motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { sfx } from '../sound'
import { Status, useFx, useScaledDrag } from './kit'

/** A part drawn as a 3D canister (body gradient + elliptical top). */
function Canister({ worn, label }: { worn: boolean; label: string }) {
  const body = worn ? 'linear-gradient(90deg,#5a2a2a,#a8564d 35%,#6b2f2a 70%,#3b1b1b)' : 'linear-gradient(90deg,#1d5a3e,#3fcf8e 35%,#228a5a 70%,#14402b)'
  return (
    <div className="relative h-24 w-16" aria-hidden>
      <div className="absolute inset-x-0 top-2 bottom-2 rounded-b-[18px]" style={{ background: body, boxShadow: '0 10px 18px rgba(0,0,0,0.55)' }} />
      <div className="absolute inset-x-0 top-0 h-5 rounded-[50%] border border-black/30" style={{ background: worn ? '#c47a6e' : '#7ef0bc' }} />
      <div className="absolute inset-x-3 top-9 h-1 rounded bg-black/30" />
      <div className="absolute inset-x-3 top-12 h-1 rounded bg-black/30" />
      {worn && <span className="absolute -right-2 top-3 animate-pulse text-sm">🔥</span>}
      {!worn && <span className="absolute -right-2 top-1 text-sm">✨</span>}
      <span className="absolute inset-x-0 bottom-3 text-center text-[9px] font-bold text-white/85">{label}</span>
    </div>
  )
}

/** Bolt corners, and the star (criss-cross) order they must be tightened in: TL, BR, TR, BL. */
const BOLTS = [
  { id: 'tl', pos: 'left-2 top-2' },
  { id: 'tr', pos: 'right-2 top-2' },
  { id: 'bl', pos: 'bottom-2 left-2' },
  { id: 'br', pos: 'bottom-2 right-2' },
]
const STAR = ['tl', 'br', 'tr', 'bl']
const STEPS = ['Unbolt the cover', 'Pull the worn part', 'Drag in the spare', 'Tighten in a star']

/**
 * Five-step swap: remove four bolts, pull the worn part, drag the spare into the slot,
 * then tighten the bolts in the numbered criss-cross order. Wrong order loosens them all again.
 */
export function PartSwap({ onDone, part }: { onDone: () => void; part: string }) {
  const fx = useFx()
  const [step, setStep] = useState(0) // 0 unbolt · 1 pull · 2 insert · 3 tighten · 4 done
  const [out, setOut] = useState<string[]>([]) // bolts removed (step 0)
  const [tight, setTight] = useState<string[]>([]) // bolts tightened (step 3)
  const [hint, setHint] = useState('')
  const slot = useRef<HTMLDivElement>(null)

  const bolt = (id: string) => {
    if (step === 0 && !out.includes(id)) {
      sfx.click()
      const next = [...out, id]
      setOut(next)
      if (next.length === 4) setStep(1)
    } else if (step === 3 && !tight.includes(id)) {
      if (STAR[tight.length] !== id) {
        fx.fail()
        setTight([])
        setHint('Wrong order: tighten across the diagonal (follow the numbers).')
        return
      }
      sfx.ok()
      setHint('')
      const next = [...tight, id]
      setTight(next)
      if (next.length === 4) {
        setStep(4)
        fx.win()
        setTimeout(onDone, 1200)
      }
    }
  }
  const pull = () => {
    if (step !== 1) return
    sfx.pick()
    setStep(2)
  }
  const insert = () => {
    if (step !== 2) return
    sfx.ok()
    setStep(3)
  }
  const overSlot = (x: number, y: number) => {
    const r = slot.current?.getBoundingClientRect()
    return !!r && x > r.left - 30 && x < r.right + 30 && y > r.top - 30 && y < r.bottom + 30
  }
  // drag the worn part out (anywhere 50 px away), drag the spare onto the slot; a tap works too
  const wornDrag = useScaledDrag({ enabled: step === 1, onTap: () => pull(), onDrop: (_x, _y, d) => (d > 50 ? pull() : undefined) })
  const spareDrag = useScaledDrag({ enabled: step === 2, onTap: () => insert(), onDrop: (x, y) => (overSlot(x, y) ? insert() : undefined) })
  // tapping the slot itself also does the current step
  const tapSlot = () => (step === 1 ? pull() : step === 2 ? insert() : undefined)

  return (
    <div>
      <ol className="mb-3 grid grid-cols-4 gap-1.5 text-[11px]">
        {STEPS.map((t, i) => (
          <li
            key={t}
            className={`rounded-lg border px-1.5 py-1 text-center ${i < step ? 'border-pine text-pine' : i === step ? 'border-gold text-gold' : 'border-line text-frost/50'}`}
          >
            {i + 1}. {t}
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 items-end gap-6" style={{ perspective: 700 }}>
        {/* the slot: a recessed bay seen slightly from above, with four corner bolts */}
        <div className="relative">
          <div className="mb-1 text-center text-[10px] tracking-widest text-frost/50">SLOT</div>
          <div
            ref={slot}
            onClick={tapSlot}
            className={`relative grid h-44 ${step === 1 || step === 2 ? 'cursor-pointer' : ''} place-items-center rounded-2xl bg-[#060d1a] shadow-[inset_0_14px_26px_rgba(0,0,0,0.9),inset_0_0_0_2px_rgba(155,231,255,0.15)]`}
            style={{ transform: 'rotateX(14deg)' }}
          >
            {BOLTS.map((b) => {
              const removed = out.includes(b.id) && !tight.includes(b.id)
              const clickable = (step === 0 && !out.includes(b.id)) || (step === 3 && !tight.includes(b.id))
              const n = STAR.indexOf(b.id) + 1
              return (
                <motion.button
                  key={b.id}
                  onClick={() => bolt(b.id)}
                  disabled={!clickable}
                  aria-label={step === 3 ? `Tighten bolt ${n}` : 'Remove bolt'}
                  className={`screw absolute z-10 h-7 w-7 rounded-full ${b.pos} ${clickable ? 'cursor-pointer outline-2 outline-offset-2 outline-gold animate-pulse' : ''}`}
                  animate={
                    removed && step < 3
                      ? { rotate: -720, y: -18, opacity: 0.25, scale: 0.7 }
                      : {
                          rotate: tight.includes(b.id) ? 720 : 0,
                          y: 0,
                          opacity: 1,
                          scale: 1,
                        }
                  }
                  transition={{ duration: 0.45 }}
                >
                  {step === 3 && !tight.includes(b.id) && (
                    <span className="absolute -right-3 -top-3 grid h-4 w-4 place-items-center rounded-full bg-gold text-[9px] font-black text-void">{n}</span>
                  )}
                </motion.button>
              )
            })}
            {step <= 1 && (
              <motion.button
                {...wornDrag.bind}
                style={{ x: wornDrag.x, y: wornDrag.y, zIndex: wornDrag.dragging ? 10 : undefined }}
                animate={{ scale: wornDrag.dragging ? 1.1 : 1, rotate: wornDrag.dragging ? -8 : 0 }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (e.detail === 0) pull() // keyboard
                }}
                disabled={step !== 1}
                aria-label={`Pull out the worn ${part}`}
                className={`touch-none ${step === 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed'}`}
              >
                <Canister worn label={part} />
              </motion.button>
            )}
            {step === 2 && <span className="text-sm text-frost/40">empty slot ↓</span>}
            {step >= 3 && (
              <motion.div initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14 }}>
                <Canister worn={false} label={part} />
              </motion.div>
            )}
          </div>
        </div>

        {/* the spare-parts locker */}
        <div className="relative">
          <div className="mb-1 text-center text-[10px] tracking-widest text-frost/50">SPARE LOCKER 🎁</div>
          <div className="relative grid h-44 place-items-center rounded-2xl bg-[linear-gradient(160deg,#2a3850,#18233a)] shadow-[inset_0_2px_0_rgba(255,255,255,0.1),0_10px_20px_rgba(0,0,0,0.5)]">
            <div className="absolute inset-x-3 top-3 h-1.5 rounded-full bg-[repeating-linear-gradient(45deg,#e8364f_0_6px,#f4f1ea_6px_12px)] opacity-70" />
            {step <= 2 ? (
              <motion.button
                {...spareDrag.bind}
                style={{ x: spareDrag.x, y: spareDrag.y, zIndex: spareDrag.dragging ? 10 : undefined }}
                animate={{ scale: spareDrag.dragging ? 1.1 : 1, rotate: spareDrag.dragging ? 6 : 0 }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (e.detail === 0) insert() // keyboard
                }}
                disabled={step !== 2}
                aria-label={`Insert the new ${part}`}
                className={`touch-none ${step === 2 ? 'cursor-grab active:cursor-grabbing' : 'opacity-40'}`}
              >
                <Canister worn={false} label={part} />
              </motion.button>
            ) : (
              <span className="text-sm text-frost/40">stock: 0</span>
            )}
            <span className="absolute bottom-2 text-[10px] text-frost/50">{step < 2 ? 'finish the slot first' : step === 2 ? 'drag me to the slot' : ''}</span>
          </div>
        </div>
      </div>
      <Status>
        {step === 4 ? (
          <span className="text-pine">✓ New {part} installed and bolted.</span>
        ) : hint ? (
          <span className="text-amber">{hint}</span>
        ) : step === 0 ? (
          <span className="text-frost/60">Tap each glowing bolt to remove it ({out.length}/4).</span>
        ) : step === 3 ? (
          <span className="text-frost/60">Tighten 1 → 2 → 3 → 4 ({tight.length}/4).</span>
        ) : null}
      </Status>
    </div>
  )
}
