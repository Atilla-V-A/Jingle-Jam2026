import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { SimState } from '../sim/types'
import { useMission } from '../store/useMission'

/**
 * Earth grows as the crew gets closer to home: public/earth/earth_0..9.webp, smallest first.
 * One step per finished job (0 at the start, up to 8), and the last, biggest one once the capsule departs.
 */
export const EARTH_FRAMES = 10

export function earthStage(s: SimState): number {
  if (s.mission.departed) return EARTH_FRAMES - 1
  return Math.min(EARTH_FRAMES - 2, s.completed_action_ids.length)
}

export const earthSrc = (stage: number) => `/earth/earth_${stage}.webp`

/**
 * The current Earth picture as a full backdrop; crossfades when it changes.
 * shift: moves the picture (stage px), e.g. so Earth is not hidden behind Miku in the cockpit.
 */
export function EarthBackdrop({ shift = [0, 0] }: { shift?: [number, number] }) {
  const stage = useMission((st) => earthStage(st.state))
  // load the next frame early so the change is instant
  useEffect(() => {
    if (stage < EARTH_FRAMES - 1) new Image().src = earthSrc(stage + 1)
  }, [stage])
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#02040c]" aria-hidden>
      <div className="absolute inset-0" style={{ transform: `translate(${shift[0]}px, ${shift[1]}px)` }}>
        <AnimatePresence initial={false}>
          <motion.img
            key={stage}
            src={earthSrc(stage)}
            alt=""
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: 'easeOut' }}
            className="absolute inset-0 h-full w-full select-none object-cover"
            draggable={false}
          />
        </AnimatePresence>
      </div>
    </div>
  )
}

/** After each finished job: a short full-screen look at Earth, now a little closer. Click or wait to close. */
export function EarthReveal() {
  const done = useMission((st) => st.state.completed_action_ids.length)
  const departed = useMission((st) => st.state.mission.departed)
  const stage = useMission((st) => earthStage(st.state))
  const last = useRef(done)
  const [show, setShow] = useState<number | null>(null)

  useEffect(() => {
    if (done > last.current && !departed) {
      // wait for the mini-game's win stamp, then show Earth
      const t = setTimeout(() => setShow(stage), 900)
      last.current = done
      return () => clearTimeout(t)
    }
    last.current = done
  }, [done, departed, stage])

  useEffect(() => {
    if (show === null) return
    const t = setTimeout(() => setShow(null), 3200)
    return () => clearTimeout(t)
  }, [show])

  return (
    <AnimatePresence>
      {show !== null && (
        <motion.button
          key="earth"
          onClick={() => setShow(null)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="fixed inset-0 z-40 cursor-pointer overflow-hidden bg-black"
          aria-label="Earth is getting closer. Click to continue"
        >
          <motion.img
            src={earthSrc(show)}
            alt=""
            initial={{ scale: 0.9 }}
            animate={{ scale: 1.03 }}
            transition={{ duration: 3.6, ease: 'easeOut' }}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="absolute inset-x-0 bottom-12 text-center"
          >
            <div className="text-[13px] font-bold tracking-[0.35em] text-ice/80">JOB DONE</div>
            <div className="mt-1 text-[30px] font-bold text-frost drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">Earth is getting closer</div>
            <div className="mx-auto mt-3 flex w-fit gap-1.5" aria-hidden>
              {Array.from({ length: EARTH_FRAMES - 2 }, (_, i) => (
                <span key={i} className={`h-2 w-6 rounded-full ${i < show ? 'bg-ice' : 'bg-white/20'}`} />
              ))}
            </div>
          </motion.div>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
