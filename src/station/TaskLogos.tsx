import type { ReactNode } from 'react'

/**
 * Task logos in a wobbly adult-cartoon style: thick dark outlines, slightly crooked shapes, flat loud colours,
 * a green swirl behind each. Each one matches the object the task sits on in its room artwork.
 */
const INK = '#1a1410'
const W = 3.4

function Swirl() {
  return (
    <g>
      <path d="M32,3 C50,2 62,14 61,32 C60,50 49,61 31,61 C14,60 3,49 3,31 C4,14 15,3 32,3 Z" fill="#97ce4c" stroke={INK} strokeWidth={W} />
      <path
        d="M32,12 C45,12 52,22 50,33 C48,44 37,50 28,46 C20,42 19,32 26,28 C32,25 38,30 35,35"
        fill="none"
        stroke="#5f9e22"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="14" cy="18" r="2.5" fill="#d8f5a2" />
      <circle cx="50" cy="50" r="2" fill="#d8f5a2" />
    </g>
  )
}

const LOGOS: Record<string, ReactNode> = {
  // fuse cartridge from the fuse box + crooked scanner waves
  scan: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M20,26 L42,22 L45,40 L23,44 Z" fill="#e9f6ff" />
      <path d="M14,27 L21,26 L24,45 L17,46 Z" fill="#e0b13c" />
      <path d="M42,22 L49,21 L52,39 L45,40 Z" fill="#e0b13c" />
      <path d="M27,34 Q33,28 37,35 Q40,40 44,33" fill="none" stroke="#ff4d3a" strokeWidth="2.6" />
      <path d="M44,12 Q52,13 54,20" fill="none" strokeWidth="2.8" />
      <path d="M46,6 Q58,8 60,20" fill="none" strokeWidth="2.8" />
    </g>
  ),
  // plug on a wobbly cable with a bolt
  power_fix: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M10,50 C18,58 26,40 34,44" fill="none" stroke="#ff4d6d" strokeWidth="6" />
      <path d="M10,50 C18,58 26,40 34,44" fill="none" strokeWidth="1.5" />
      <path d="M31,34 L46,30 L50,45 L35,49 Z" fill="#c9d4e3" />
      <path d="M45,32 L55,28 M48,42 L58,39" strokeWidth="3.6" />
      <path d="M26,10 L18,26 L26,25 L21,38 L35,20 L27,21 L32,10 Z" fill="#ffd23f" />
    </g>
  ),
  // the CO₂ filter canister, fast: speed lines
  life_fast: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M22,16 Q33,12 44,16 L43,48 Q33,53 23,48 Z" fill="#f2f2ee" />
      <ellipse cx="33" cy="16" rx="11" ry="4" fill="#d9dde3" />
      <path d="M27,24 L39,23 M27,30 L39,29 M27,36 L39,35 M27,42 L39,41" strokeWidth="2.4" />
      <path d="M6,26 L16,26 M4,34 L16,34 M8,42 L17,42" strokeWidth="3" stroke="#1a6fb8" />
      <path d="M48,22 Q56,26 50,32 Q44,36 52,42" fill="none" stroke="#1a6fb8" strokeWidth="3" />
    </g>
  ),
  // same canister, eco: a leaf
  life_eco: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M16,16 Q27,12 38,16 L37,48 Q27,53 17,48 Z" fill="#f2f2ee" />
      <ellipse cx="27" cy="16" rx="11" ry="4" fill="#d9dde3" />
      <path d="M21,26 L33,25 M21,33 L33,32 M21,40 L33,39" strokeWidth="2.4" />
      <path d="M40,46 C36,30 46,20 58,18 C60,32 52,44 40,46 Z" fill="#3fbf5a" />
      <path d="M41,45 Q48,34 56,22" fill="none" strokeWidth="2.2" />
    </g>
  ),
  // the green control board from the rack
  attitude_fix: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M12,20 L50,15 L53,45 L15,50 Z" fill="#2e9b57" />
      <path d="M26,26 L38,25 L39,37 L27,38 Z" fill="#2b2b2b" />
      <path d="M18,24 L26,28 M18,42 L27,36 M39,28 L48,22 M40,35 L49,41" stroke="#ffd23f" strokeWidth="2.2" />
      <circle cx="46" cy="21" r="3" fill="#ff4d3a" />
      <path d="M22,50 L22,56 M30,49 L30,55 M38,48 L38,54" strokeWidth="2.6" />
    </g>
  ),
  // the gyroscope in its glass dome
  calibrate: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W} fill="none">
      <path d="M14,46 Q12,14 32,12 Q53,13 50,46 Z" fill="#cfefff" fillOpacity="0.55" />
      <ellipse cx="32" cy="30" rx="13" ry="7" stroke="#ff9a3c" strokeWidth="3.4" />
      <ellipse cx="32" cy="30" rx="6" ry="13" stroke="#2f7de1" strokeWidth="3.4" transform="rotate(-18 32 30)" />
      <circle cx="32" cy="30" r="3.4" fill="#ffd23f" />
      <path d="M10,50 Q32,44 54,50 L52,56 Q32,52 12,56 Z" fill="#8a6a4a" />
    </g>
  ),
  // the vault clamp: hex bolt + wrench
  dock_fix: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M22,18 L36,15 L45,26 L40,39 L26,42 L17,31 Z" fill="#c9d4e3" />
      <circle cx="31" cy="29" r="5" fill="#6b7a90" />
      <path d="M38,40 L52,54 Q56,57 58,53 L45,38" fill="#ff9a3c" />
      <path d="M45,38 Q50,32 46,28" fill="none" />
      <path d="M10,48 Q14,44 18,48" fill="none" stroke="#e8364f" strokeWidth="3" />
    </g>
  ),
  // the switch panel: clipboard with ticks
  verify: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M16,14 L46,12 L48,54 L18,56 Z" fill="#f5e6c8" />
      <path d="M26,10 L38,9 L39,16 L27,17 Z" fill="#8a8f99" />
      <path d="M22,26 L25,29 L30,22 M22,37 L25,40 L30,33" stroke="#2fa85a" strokeWidth="3" fill="none" />
      <path d="M33,26 L42,25 M33,37 L42,36 M22,47 L42,46" strokeWidth="2.4" />
    </g>
  ),
  // alarm beacon
  diagnose: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M20,44 Q19,18 32,17 Q46,18 44,44 Z" fill="#ff4d3a" />
      <path d="M26,24 Q28,20 32,20" fill="none" stroke="#ffd0c4" strokeWidth="2.6" />
      <path d="M14,44 L50,43 L51,52 L13,53 Z" fill="#555c66" />
      <path d="M8,22 L14,26 M56,22 L50,26 M32,6 L32,11" strokeWidth="3" />
    </g>
  ),
  // antenna dish
  comms_fix: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={INK} strokeWidth={W}>
      <path d="M14,24 Q22,48 46,44 Z" fill="#e9f6ff" />
      <path d="M30,36 L38,26" />
      <circle cx="39" cy="25" r="3" fill="#ff4d6d" />
      <path d="M30,38 L26,54 L38,54 L33,40" fill="#8a8f99" />
      <path d="M44,16 Q50,18 51,24 M46,9 Q56,12 58,22" fill="none" strokeWidth="2.8" />
    </g>
  ),
}

export function TaskLogo({ id, size = 40, className = '' }: { id: string; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden>
      <Swirl />
      {LOGOS[id] ?? LOGOS.dock_fix}
    </svg>
  )
}
