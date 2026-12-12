/**
 * An arrow that bobs up and down, pointing at what to do next (red), or at something always worth a press (gold).
 * Place it in a relatively positioned box.
 */
export function NextArrow({ size = 34, gap = 6, gold = false }: { size?: number; gap?: number; gold?: boolean }) {
  return (
    <span
      aria-hidden
      className={`next-arrow pointer-events-none absolute bottom-full left-1/2 z-20 ${gold ? 'next-arrow-gold' : ''}`}
      style={{ marginBottom: gap, marginLeft: -size / 2 }}
    >
      <svg width={size} height={size * 1.15} viewBox="0 0 40 46" className="block">
        <path d="M12 2h16v20h10L20 44 2 22h10z" fill={gold ? '#ffd76a' : '#ff3b4f'} stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/**
 * Marks the key of the room where the next step happens: a pulsing gold ring around the key and the red arrow
 * above it. Put it inside a relatively positioned key; it never takes clicks.
 */
export function NextMark({ small = false }: { small?: boolean }) {
  return (
    <>
      <span aria-hidden className="next-ring pointer-events-none absolute -inset-[3px] rounded-[inherit]" />
      <NextArrow size={small ? 20 : 30} gap={small ? 3 : 5} />
    </>
  )
}
