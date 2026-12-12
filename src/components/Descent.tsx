import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { isMuted } from '../sound'

/** Far to near: five satellite views, then the ground. */
const FRAMES = [
  { src: '/arrival/d0.webp', alt: '40 km' },
  { src: '/arrival/d1.webp', alt: '12 km' },
  { src: '/arrival/d2.webp', alt: '3 km' },
  { src: '/arrival/d3.webp', alt: '800 m' },
  { src: '/arrival/d4.webp', alt: '120 m' },
]
const GROUND = '/arrival/d5.webp'
/** The last picture: the crew standing on that ground. It appears out of a white flash, with a shock sound. */
const HOME = '/arrival/home.webp'
/** ms each aerial view leads before the next one fades in over it. */
const STEP = 1900
/** ms the empty ground holds before the flash. */
const GROUND_HOLD = 2400
/** ms the crew picture holds before the celebration. */
const HOME_HOLD = 4800
/**
 * The flash is short: full white by 0.05 s, held until 0.12 s, gone by 0.4 s, over the crew picture.
 * The picture swaps mid-white. The shock sound hits at the flash's start (it is loudest in its first 0.3 s).
 */
const FLASH_S = 0.4
const FLASH_TIMES = [0, 0.05 / FLASH_S, 0.12 / FLASH_S, 1]
const FLASH_PEAK = 80

/**
 * The capsule's descent after it reaches Earth: a full-screen dive that opens as a circle from the Earth disc,
 * each aerial photo zooming slowly while the next, closer one fades in over it, until touchdown on the ground;
 * then a white flash (with a shock sound) reveals the crew standing there.
 * Skip (or Esc) jumps to the end.
 */
export function Descent({ onDone, from }: { onDone: () => void; from?: { x: number; y: number; r: number } }) {
  const at = from ? `${from.x}px ${from.y}px` : '50% 40%'
  const [i, setI] = useState(0)
  const [open, setOpen] = useState(true)
  const [flash, setFlash] = useState(0)
  const landed = i >= FRAMES.length
  const home = i > FRAMES.length
  // loaded ahead, so it starts on the same frame as the flash
  const [shock] = useState(() => (typeof Audio !== 'undefined' ? Object.assign(new Audio('/voice/shock.mp3'), { preload: 'auto' }) : null))

  useEffect(() => {
    for (const f of [...FRAMES.map((f) => f.src), GROUND, HOME]) new Image().src = f
  }, [])
  useEffect(() => {
    if (!open) return
    if (home) {
      const t = setTimeout(() => setOpen(false), HOME_HOLD)
      return () => clearTimeout(t)
    }
    if (!landed) {
      const t = setTimeout(() => setI(i + 1), STEP)
      return () => clearTimeout(t)
    }
    // ground → white flash + shock sound → the crew picture
    let swap: ReturnType<typeof setTimeout>
    const t = setTimeout(() => {
      setFlash((n) => n + 1)
      if (shock && !isMuted()) shock.play().catch(() => {})
      swap = setTimeout(() => setI(i + 1), FLASH_PEAK)
    }, GROUND_HOLD)
    return () => {
      clearTimeout(t)
      clearTimeout(swap)
    }
  }, [i, landed, home, open, shock])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  return createPortal(
    <AnimatePresence onExitComplete={onDone}>
      {open && (
        <motion.section
          key="descent"
          role="dialog"
          aria-label="Descent to Earth"
          className="fixed inset-0 z-[80] overflow-hidden bg-black"
          initial={{ clipPath: `circle(${from?.r ?? 120}px at ${at})` }}
          animate={{ clipPath: `circle(150vmax at ${at})` }}
          exit={{ opacity: 0, transition: { duration: 1 } }}
          transition={{ duration: 1.6, ease: [0.65, 0, 0.35, 1] }}
        >
          {/* the last two aerial views stay mounted: the older keeps zooming under the one fading in */}
          {FRAMES.map((f, n) =>
            n <= i && n >= i - 1 ? (
              <motion.img
                key={f.src}
                src={f.src}
                alt=""
                className="absolute inset-0 h-full w-full select-none object-cover"
                initial={{ opacity: n === 0 ? 1 : 0, scale: n === 0 ? 1.6 : 0.9 }}
                animate={{ opacity: 1, scale: 1.45 }}
                transition={{ opacity: { duration: 0.9, ease: 'easeInOut' }, scale: { duration: (STEP * 2) / 1000, ease: 'linear' } }}
                draggable={false}
              />
            ) : null,
          )}
          {landed && !home && (
            <motion.img
              src={GROUND}
              alt="Touchdown: home"
              className="absolute inset-0 h-full w-full select-none object-cover"
              initial={{ opacity: 0, scale: 1.15, filter: 'blur(6px)' }}
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
              draggable={false}
            />
          )}
          {home && (
            <motion.img
              src={HOME}
              alt="The crew, home for Christmas"
              className="absolute inset-0 h-full w-full select-none object-cover"
              initial={{ scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: HOME_HOLD / 1000, ease: 'easeOut' }}
              draggable={false}
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_55%,rgba(0,0,0,0.55))]" />
          {flash > 0 && (
            <motion.div
              key={flash}
              aria-hidden
              className="pointer-events-none absolute inset-0 z-10 bg-white"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 1, 1, 0] }}
              transition={{ duration: FLASH_S, times: FLASH_TIMES, ease: 'easeInOut' }}
            />
          )}

          <div className="absolute bottom-10 left-10">
            <div className="text-[13px] font-bold tracking-[0.4em] text-ice drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
              {home ? 'MERRY CHRISTMAS' : landed ? 'TOUCHDOWN' : 'DESCENT'}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={home ? 'home' : landed ? 'ground' : i}
                className="num mt-1 text-[44px] font-bold leading-none text-frost drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.35 }}
              >
                {home ? 'Welcome home, Aurora-26.' : landed ? 'On the ground.' : `Altitude ${FRAMES[i].alt}`}
              </motion.div>
            </AnimatePresence>
          </div>

          <button
            onClick={() => setOpen(false)}
            className="absolute right-8 top-8 rounded-xl border border-white/40 bg-black/50 px-4 py-2 text-[14px] font-bold text-frost backdrop-blur hover:border-ice hover:text-ice"
          >
            Skip ⏭
          </button>
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  )
}
