import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/** Behind the deck's windows: the Milky Way, shooting stars, and a Tesla that drifts by somewhere new each time. */
export function DeckSky() {
  const layer = 'pointer-events-none absolute inset-0 h-full w-full select-none object-cover'
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#02040c]">
      <img src="/sky/deck-sky.webp" alt="" className="pointer-events-none absolute left-0 top-0 w-[1600px] select-none" draggable={false} />
      <img src="/sky/shooting-stars.gif" alt="" className={layer} draggable={false} />
      <TeslaFlyby />
    </div>
  )
}

/** One pass of the GIF: 130 frames × 60 ms. */
const PASS_MS = 7800
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/**
 * The Tesla GIF, restarted every pass with a fresh object URL (a GIF only restarts when its URL changes),
 * and moved, mirrored, tilted and sized at random, so it crosses a different part of the sky each time.
 */
function TeslaFlyby() {
  const [pass, setPass] = useState<{ url: string; x: number; y: number; flip: number; rot: number; scale: number } | null>(null)

  useEffect(() => {
    let blob: Blob | null = null
    let url = ''
    let timer: ReturnType<typeof setTimeout>
    let alive = true
    const next = () => {
      if (!alive || !blob) return
      if (url) URL.revokeObjectURL(url)
      url = URL.createObjectURL(blob)
      setPass({ url, x: rand(-520, 420), y: rand(-200, 160), flip: Math.random() < 0.5 ? -1 : 1, rot: rand(-18, 18), scale: rand(0.75, 1.25) })
      // a short gap of empty sky between passes
      timer = setTimeout(next, PASS_MS + rand(800, 4000))
    }
    fetch('/sky/tesla.gif')
      .then((r) => r.blob())
      .then((b) => {
        blob = b
        next()
      })
      .catch(() => {})
    return () => {
      alive = false
      clearTimeout(timer)
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  if (!pass) return null
  return (
    <img
      key={pass.url}
      src={pass.url}
      alt=""
      className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      style={{ transform: `translate(${pass.x}px, ${pass.y}px) rotate(${pass.rot}deg) scale(${pass.scale * pass.flip}, ${pass.scale})` }}
      draggable={false}
    />
  )
}

/** Pulsing glow; k scales the blur for bigger planets. */
const glowFrames = (glow: string, k = 1) => [
  `brightness(1.15) drop-shadow(0 0 ${10 * k}px ${glow}) drop-shadow(0 0 ${26 * k}px ${glow})`,
  `brightness(1.4) drop-shadow(0 0 ${18 * k}px ${glow}) drop-shadow(0 0 ${48 * k}px ${glow})`,
  `brightness(1.15) drop-shadow(0 0 ${10 * k}px ${glow}) drop-shadow(0 0 ${26 * k}px ${glow})`,
]

const PLANETS = [
  {
    id: 'moon',
    name: 'The Moon',
    src: '/sky/moon.png',
    photo: '/sky/moon-surface.webp',
    x: 240,
    y: 330,
    size: 66,
    glow: 'rgba(230,236,255,0.85)',
    facts: ['384,400 km from Earth.', 'Its light reaches us in 1.3 seconds.', 'It always shows Earth the same face: it turns once per orbit.'],
  },
  {
    id: 'mars',
    name: 'Mars',
    src: '/sky/mars.png',
    photo: '/sky/mars-surface.webp',
    x: 1330,
    y: 400,
    size: 58,
    glow: 'rgba(255,120,70,0.85)',
    facts: [
      'About 225 million km from Earth on average.',
      'A day there lasts 24 h 37 min. The red is rust: iron-oxide dust.',
      'A red Tesla Roadster has been drifting out past its orbit since 2018.',
    ],
  },
]

/**
 * Moon and Mars in the deck windows: they glow; a click "lands" there. A circle opens from the planet's spot
 * until the surface photo fills the screen, with a few facts; Back (or Esc) closes it into the planet again.
 * Planets are placed in stage px (front layer); the landing view is portalled to <body> to cover the whole screen.
 */
export function DeckPlanets() {
  // Dev only: ?land=moon or ?land=mars opens that landing on load.
  const [landing, setLanding] = useState<{ id: string; cx: number; cy: number } | null>(() => {
    const id = import.meta.env.DEV ? new URLSearchParams(location.search).get('land') : null
    return id ? { id, cx: innerWidth / 2, cy: innerHeight / 2 } : null
  })
  const planet = PLANETS.find((p) => p.id === landing?.id)

  // load the close-ups early, so the landing opens without a blank frame
  useEffect(() => {
    for (const p of PLANETS) new Image().src = p.photo
  }, [])
  useEffect(() => {
    if (!landing) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setLanding(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [landing])

  return (
    <>
      {PLANETS.map((p) => (
        <div key={p.id} className="absolute" style={{ left: p.x - p.size / 2, top: p.y - p.size / 2 }}>
          <motion.span
            aria-hidden
            className="pointer-events-none absolute -inset-[60%] rounded-full"
            style={{ background: `radial-gradient(circle, ${p.glow} 0%, transparent 62%)` }}
            animate={{ opacity: [0.35, 0.7, 0.35], scale: [0.9, 1.08, 0.9] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.button
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setLanding({ id: p.id, cx: r.left + r.width / 2, cy: r.top + r.height / 2 })
            }}
            aria-label={`Land on ${p.name}`}
            className="block cursor-pointer rounded-full"
            style={{ width: p.size, height: p.size }}
            animate={{ filter: glowFrames(p.glow) }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            whileHover={{ scale: 1.12 }}
            whileTap={{ scale: 0.94 }}
          >
            <img src={p.src} alt="" className="h-full w-full select-none" draggable={false} />
          </motion.button>
        </div>
      ))}

      {createPortal(
        <AnimatePresence>
          {landing && planet && (
            <motion.section
              key={planet.id}
              role="dialog"
              aria-label={`On ${planet.name}`}
              className="fixed inset-0 z-[60] overflow-hidden bg-black"
              initial={{ clipPath: `circle(0px at ${landing.cx}px ${landing.cy}px)` }}
              animate={{ clipPath: `circle(150vmax at ${landing.cx}px ${landing.cy}px)` }}
              exit={{ clipPath: `circle(0px at ${landing.cx}px ${landing.cy}px)`, transition: { duration: 0.7, ease: [0.65, 0, 0.35, 1] } }}
              transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1] }}
            >
              {/* the descent: the surface comes up from far away, then keeps drifting slowly */}
              <motion.img
                src={planet.photo}
                alt={`${planet.name}, on the surface`}
                className="absolute inset-0 h-full w-full select-none object-cover"
                initial={{ scale: 1.6, filter: 'blur(10px) brightness(1.6)' }}
                animate={{ scale: [1.6, 1.04, 1.12], filter: ['blur(10px) brightness(1.6)', 'blur(0px) brightness(1)', 'blur(0px) brightness(1)'] }}
                transition={{ duration: 14, times: [0, 0.12, 1], ease: 'easeOut' }}
                draggable={false}
              />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.25)_38%,transparent_60%)]" />
              <motion.div
                className="absolute bottom-10 left-10 max-w-xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.0, duration: 0.6, ease: 'easeOut' }}
              >
                <div className="text-[13px] font-bold tracking-[0.4em] text-ice/80">TOUCHDOWN</div>
                <h2 className="mt-1 text-[48px] font-bold leading-none text-frost drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">{planet.name}</h2>
                <ul className="mt-4 space-y-1.5 text-[16px] text-frost/90">
                  {planet.facts.map((f, i) => (
                    <motion.li key={f} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.3 + i * 0.15, duration: 0.4 }}>
                      {f}
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
              <motion.button
                onClick={() => setLanding(null)}
                autoFocus
                className="absolute right-8 top-8 rounded-xl border border-white/40 bg-black/50 px-4 py-2 text-[14px] font-bold text-frost backdrop-blur hover:border-ice hover:text-ice"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.0 }}
              >
                ← Back to the deck
              </motion.button>
            </motion.section>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}
