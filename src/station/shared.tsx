import { useLayoutEffect, useRef, useState } from 'react'
import { isMuted, setMuted } from '../sound'

/**
 * Scale for a fixed-size stage inside the host element.
 * cover: fill the host (edges may be cropped). contain: show everything (may letterbox).
 */
export function useStageScale(w: number, h: number, mode: 'cover' | 'contain') {
  const host = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const fit = () => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return
      const sx = r.width / w
      const sy = r.height / h
      setScale(mode === 'cover' ? Math.max(sx, sy) : Math.min(sx, sy))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [w, h, mode])
  return { host, scale }
}

export const useContainScale = (w: number, h: number) => useStageScale(w, h, 'contain')

export function SoundToggle({ className = '' }: { className?: string }) {
  const [muted, setM] = useState(isMuted)
  return (
    <button
      onClick={() => {
        setMuted(!muted)
        setM(!muted)
      }}
      aria-pressed={!muted}
      aria-label={muted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
      className={className}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )
}
