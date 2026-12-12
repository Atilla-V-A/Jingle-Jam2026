import { animate, AnimatePresence, motion, useAnimationControls, useMotionValue, useSpring } from 'framer-motion'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { sfx } from '../sound'

/**
 * Shared 3D "device" for every mini-game: a tilting metal panel with a recessed screen.
 * Games call useFx().fail() on a mistake (shake + buzz) and useFx().win() when solved (sparks + chime).
 */

interface Fx {
  fail: () => void
  win: () => void
}
const FxContext = createContext<Fx>({ fail: () => {}, win: () => {} })
export const useFx = () => useContext(FxContext)

const SPARK_COLORS = ['#ffd76a', '#ff4d6d', '#2fd18b', '#9be7ff', '#ffffff']

/**
 * bare: no metal case and no tilt, for games shown on a room's own wall screen
 * (the artwork is the case); keeps the shake, red flash, stamp and sparks.
 */
export function Device({ children, accent = '#9be7ff', bare = false }: { children: ReactNode; accent?: string; bare?: boolean }) {
  const shake = useAnimationControls()
  const [flash, setFlash] = useState<'fail' | 'win' | null>(null)
  const [burst, setBurst] = useState(0)
  // Tilt follows the pointer a little, like holding a real panel.
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const srx = useSpring(rx, { stiffness: 120, damping: 14 })
  const sry = useSpring(ry, { stiffness: 120, damping: 14 })

  const fx = useMemo<Fx>(
    () => ({
      fail: () => {
        sfx.fail()
        setFlash('fail')
        void shake.start({
          x: [0, -10, 10, -7, 7, -3, 0],
          transition: { duration: 0.4 },
        })
        setTimeout(() => setFlash(null), 450)
      },
      win: () => {
        sfx.win()
        setFlash('win')
        setBurst((b) => b + 1)
      },
    }),
    [shake],
  )

  const onMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const r = e.currentTarget.getBoundingClientRect()
      ry.set(((e.clientX - r.left) / r.width - 0.5) * 8)
      rx.set(-((e.clientY - r.top) / r.height - 0.5) * 6)
    },
    [rx, ry],
  )

  const overlays = (
    <>
      <AnimatePresence>
        {flash === 'fail' && (
          <motion.div
            key="f"
            className="pointer-events-none absolute inset-0 bg-holly/25"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>
      {flash === 'win' && <WinStamp />}
      <Sparks key={burst} on={burst > 0} />
    </>
  )

  if (bare)
    return (
      <FxContext.Provider value={fx}>
        <motion.div animate={shake} className="relative">
          {children}
          {overlays}
        </motion.div>
      </FxContext.Provider>
    )

  return (
    <FxContext.Provider value={fx}>
      <div style={{ perspective: 1100 }} onPointerMove={onMove} onPointerLeave={() => (rx.set(0), ry.set(0))}>
        <motion.div animate={shake} style={{ rotateX: srx, rotateY: sry, transformStyle: 'preserve-3d' }} className="device relative rounded-[22px] p-3">
          {['left-2 top-2', 'right-2 top-2', 'bottom-2 left-2', 'bottom-2 right-2'].map((p) => (
            <span key={p} className={`screw absolute h-2.5 w-2.5 rounded-full ${p}`} aria-hidden />
          ))}
          {/* candy-cane strip + status LEDs */}
          <div className="mx-4 mb-2 flex items-center gap-2" style={{ transform: 'translateZ(10px)' }}>
            <div className="h-1.5 flex-1 rounded-full bg-[repeating-linear-gradient(45deg,#e8364f_0_6px,#f4f1ea_6px_12px)] opacity-80" />
            {['#2fd18b', '#ffd76a', accent].map((c, i) => (
              <span
                key={i}
                className="twinkle h-2 w-2 rounded-full"
                style={{
                  background: c,
                  boxShadow: `0 0 8px ${c}`,
                  animationDuration: `${1 + i * 0.4}s`,
                }}
              />
            ))}
          </div>
          <div className="device-screen relative overflow-hidden rounded-2xl p-4" style={{ transform: 'translateZ(4px)' }}>
            {children}
            {overlays}
          </div>
        </motion.div>
      </div>
    </FxContext.Provider>
  )
}

function WinStamp() {
  return (
    <motion.div className="pointer-events-none absolute inset-0 grid place-items-center bg-pine/10" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div
        initial={{ scale: 2.4, rotate: -14, opacity: 0 }}
        animate={{ scale: 1, rotate: -8, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        className="rounded-xl border-4 border-pine px-5 py-2 text-2xl font-black tracking-widest text-pine shadow-[0_0_30px_rgba(47,209,139,0.6)]"
        style={{ background: 'rgba(4, 23, 15, 0.85)' }}
      >
        ✓ TASK COMPLETE
      </motion.div>
    </motion.div>
  )
}

function Sparks({ on }: { on: boolean }) {
  const parts = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2 + Math.random() * 0.3
        const d = 90 + Math.random() * 120
        return {
          i,
          x: Math.cos(a) * d,
          y: Math.sin(a) * d - 30,
          c: SPARK_COLORS[i % SPARK_COLORS.length],
          s: 4 + Math.random() * 5,
          star: i % 4 === 0,
        }
      }),
    [],
  )
  if (!on) return null
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden>
      {parts.map((p) => (
        <motion.span
          key={p.i}
          className="absolute"
          style={
            {
              width: p.s,
              height: p.s,
              background: p.star ? 'none' : p.c,
              borderRadius: 2,
              color: p.c,
              fontSize: p.s * 2.2,
              lineHeight: 1,
            } as CSSProperties
          }
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: p.x, y: p.y + 60, opacity: 0, scale: 0.4, rotate: 180 }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        >
          {p.star ? '✦' : null}
        </motion.span>
      ))}
    </div>
  )
}

/** One-line status under a game (aria-live). */
export function Status({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 h-5 text-sm" aria-live="polite">
      {children}
    </p>
  )
}

/**
 * Drag that follows the pointer 1:1 even when the game is scaled (room screens are zoomed by the camera,
 * which makes framer's own drag run ahead of the cursor). A tap (under 6 px) counts as a click.
 */
export function useScaledDrag({
  enabled,
  onTap,
  onDrop,
}: {
  enabled: boolean
  onTap: () => void
  onDrop: (clientX: number, clientY: number, dist: number) => void
}) {
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const start = useRef<{ sx: number; sy: number; k: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const bind = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (!enabled) return
      const el = e.currentTarget
      const r = el.getBoundingClientRect()
      start.current = { sx: e.clientX, sy: e.clientY, k: el.offsetWidth ? r.width / el.offsetWidth : 1 }
      el.setPointerCapture(e.pointerId)
      setDragging(true)
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const st = start.current
      if (!st) return
      x.set((e.clientX - st.sx) / st.k)
      y.set((e.clientY - st.sy) / st.k)
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const st = start.current
      if (!st) return
      start.current = null
      setDragging(false)
      const dist = Math.hypot(e.clientX - st.sx, e.clientY - st.sy) / st.k
      void animate(x, 0, { type: 'spring', stiffness: 300, damping: 24 })
      void animate(y, 0, { type: 'spring', stiffness: 300, damping: 24 })
      if (dist < 6) onTap()
      else onDrop(e.clientX, e.clientY, dist)
    },
    onPointerCancel: () => {
      start.current = null
      setDragging(false)
      x.set(0)
      y.set(0)
    },
  }
  return { x, y, dragging, bind }
}
