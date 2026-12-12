import { useState } from 'react'

export type Mood = 'happy' | 'neutral' | 'worried'

interface Look {
  hair: string
  hairDark: string
  eyes: string
  suit: string
  style: 'long' | 'spiky' | 'bob'
  extra: 'headset' | 'goggles' | 'glasses'
}

/** Fallback SVG look per character, used only if the portrait image is missing. */
const LOOKS: Record<string, Look> = {
  crew_02: { hair: '#1c1c22', hairDark: '#000000', eyes: '#1c1c22', suit: '#ff7a1a', style: 'spiky', extra: 'headset' },
  crew_03: { hair: '#ffe2cf', hairDark: '#e8c4ad', eyes: '#2a1a2e', suit: '#ffd23f', style: 'bob', extra: 'headset' },
  crew_04: { hair: '#e6e6f0', hairDark: '#a9a9bd', eyes: '#3fae8c', suit: '#f4f1ea', style: 'long', extra: 'headset' },
}

const INK = '#2a1a2e'
const SKIN = '#ffe2cf'

/**
 * Anime-style bust drawn in SVG. If public/crew/<id>.webp exists it is used instead,
 * so real artwork can be dropped in without code changes.
 */
/** Remembers which ids have no image file, so we ask the server once. */
const noImage = new Set<string>()

export function Portrait({ id, mood = 'happy', size = 96, className = '' }: { id: string; mood?: Mood; size?: number; className?: string }) {
  const [img, setImg] = useState(() => !noImage.has(id))
  if (img)
    return (
      <img
        src={`/crew/${id}.webp`}
        alt=""
        width={size}
        height={size * 1.1}
        className={`object-cover object-top ${className}`}
        style={{ width: size, height: size * 1.1 }}
        onError={() => {
          noImage.add(id)
          setImg(false)
        }}
      />
    )
  return <AnimeBust id={id} mood={mood} size={size} className={className} />
}

function AnimeBust({ id, mood, size, className }: { id: string; mood: Mood; size: number; className: string }) {
  const L = LOOKS[id]
  const g = `g-${id}`
  const brow = mood === 'worried' ? { l: 'M70,88 Q80,82 92,90', r: 'M108,90 Q120,82 130,88' } : { l: 'M70,86 Q80,80 92,84', r: 'M108,84 Q120,80 130,86' }
  const mouth =
    mood === 'happy' ? (
      <path d="M90,140 Q100,152 110,140 Q100,145 90,140 Z" fill="#c4384f" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    ) : mood === 'worried' ? (
      <path d="M91,144 Q95,140 100,144 Q105,148 109,144" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    ) : (
      <path d="M93,143 Q100,146 107,143" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    )

  const eye = (cx: number) => (
    <g>
      <ellipse cx={cx} cy="110" rx="12" ry="15" fill="#fff" stroke={INK} strokeWidth="2" />
      <ellipse cx={cx} cy="112" rx="9.5" ry="12.5" fill={`url(#${g}-iris)`} />
      <ellipse cx={cx} cy="114" rx="4.5" ry="6" fill={INK} />
      <circle cx={cx - 3.5} cy="106" r="3.2" fill="#fff" />
      <circle cx={cx + 3.5} cy="118" r="1.6" fill="#fff" />
      <path d={`M${cx - 14},100 Q${cx},90 ${cx + 14},100`} fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    </g>
  )

  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} className={className} aria-hidden>
      <defs>
        <linearGradient id={`${g}-iris`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={INK} />
          <stop offset="0.45" stopColor={L.eyes} />
          <stop offset="1" stopColor="#fff" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id={`${g}-hair`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.hair} />
          <stop offset="1" stopColor={L.hairDark} />
        </linearGradient>
      </defs>

      {/* back hair */}
      {L.style === 'long' && <path d="M50,92 Q40,36 100,28 Q160,36 150,92 L162,205 L38,205 Z" fill={`url(#${g}-hair)`} stroke={INK} strokeWidth="2.5" />}
      {L.style === 'bob' && (
        <path
          d="M50,96 Q44,38 100,32 Q156,38 150,96 L156,152 Q142,160 130,150 L128,124 L72,124 L70,150 Q58,160 44,152 Z"
          fill={`url(#${g}-hair)`}
          stroke={INK}
          strokeWidth="2.5"
        />
      )}

      {/* suit + neck */}
      <path d="M26,220 Q30,176 70,166 L130,166 Q170,176 174,220 Z" fill={L.suit} stroke={INK} strokeWidth="2.5" />
      <path d="M60,184 L76,220 M140,184 L124,220" stroke={INK} strokeOpacity="0.35" strokeWidth="2" />
      <rect x="88" y="148" width="24" height="24" fill={SKIN} stroke={INK} strokeWidth="2" />
      <ellipse cx="100" cy="170" rx="34" ry="8" fill="#d9e2ee" stroke={INK} strokeWidth="2" />
      <circle cx="146" cy="196" r="9" fill="#e8364f" stroke={INK} strokeWidth="2" />
      <path d="M146,190 L148,195 L153,195 L149,198 L150,203 L146,200 L142,203 L143,198 L139,195 L144,195 Z" fill="#ffd76a" />
      {L.extra === 'goggles' && (
        /* Christmas scarf */
        <path d="M64,168 Q100,186 136,168 L136,180 Q100,198 64,180 Z" fill="#e8364f" stroke={INK} strokeWidth="2" />
      )}

      {/* face */}
      <path d="M60,88 Q60,148 100,164 Q140,148 140,88 Q140,48 100,48 Q60,48 60,88 Z" fill={SKIN} stroke={INK} strokeWidth="2.5" />
      <ellipse cx="74" cy="132" rx="9" ry="5" fill="#ff8fa3" opacity={mood === 'worried' ? 0.25 : 0.55} />
      <ellipse cx="126" cy="132" rx="9" ry="5" fill="#ff8fa3" opacity={mood === 'worried' ? 0.25 : 0.55} />
      {eye(81)}
      {eye(119)}
      <path d={brow.l} fill="none" stroke={L.hairDark} strokeWidth="3" strokeLinecap="round" />
      <path d={brow.r} fill="none" stroke={L.hairDark} strokeWidth="3" strokeLinecap="round" />
      <path d="M99,124 L101,128" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      {mouth}
      {mood === 'worried' && <path d="M136,78 Q140,86 136,90 Q132,86 136,78 Z" fill="#9be7ff" stroke={INK} strokeWidth="1.2" />}

      {/* bangs */}
      {L.style === 'long' && (
        <path
          d="M56,98 Q50,38 100,34 Q150,38 144,98 Q138,72 128,62 L122,86 L112,60 L100,88 L90,60 L80,86 L72,64 Q62,74 56,98 Z"
          fill={`url(#${g}-hair)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {L.style === 'spiky' && (
        <path
          d="M56,94 L42,60 L66,62 L58,32 L84,46 L92,16 L106,42 L124,18 L126,48 L152,36 L142,64 L160,66 L144,94 Q136,72 124,64 L118,84 L108,62 L98,86 L88,62 L78,82 L70,68 Q60,78 56,94 Z"
          fill={`url(#${g}-hair)`}
          stroke={INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {L.style === 'bob' && (
        <>
          <path
            d="M58,102 Q52,40 100,36 Q148,40 142,102 Q140,76 130,64 Q112,82 84,70 Q70,74 58,102 Z"
            fill={`url(#${g}-hair)`}
            stroke={INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* snowflake hairpin */}
          <g transform="translate(132,66)" stroke="#fff" strokeWidth="2" strokeLinecap="round">
            <path d="M-7,0 L7,0 M-3.5,-6 L3.5,6 M-3.5,6 L3.5,-6" />
          </g>
        </>
      )}
      {/* shine on hair */}
      <path d="M78,52 Q96,44 116,50" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />

      {L.extra === 'headset' && (
        <g stroke={INK} strokeWidth="2.5">
          <path d="M54,104 Q50,24 100,22 Q150,24 146,104" fill="none" stroke="#3a4658" strokeWidth="6" />
          <rect x="44" y="96" width="16" height="26" rx="6" fill="#3a4658" />
          <rect x="140" y="96" width="16" height="26" rx="6" fill="#3a4658" />
          <path d="M52,120 Q60,146 86,146" fill="none" stroke="#3a4658" strokeWidth="3" />
          <circle cx="88" cy="146" r="4" fill="#e8364f" />
          {/* tiny Christmas bulbs on the band */}
          <circle cx="72" cy="34" r="3.5" fill="#ffd76a" stroke="none" />
          <circle cx="100" cy="24" r="3.5" fill="#2fd18b" stroke="none" />
          <circle cx="128" cy="34" r="3.5" fill="#e8364f" stroke="none" />
        </g>
      )}
      {L.extra === 'goggles' && (
        <g stroke={INK} strokeWidth="2.5">
          <path d="M58,70 Q100,58 142,70" fill="none" stroke="#5b3a1f" strokeWidth="7" />
          <circle cx="82" cy="64" r="13" fill="#9be7ff" fillOpacity="0.7" />
          <circle cx="118" cy="64" r="13" fill="#9be7ff" fillOpacity="0.7" />
          <path d="M76,58 L82,56" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M112,58 L118,56" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {L.extra === 'glasses' && (
        <g fill="none" stroke={INK} strokeWidth="2.5">
          <circle cx="81" cy="111" r="17" />
          <circle cx="119" cy="111" r="17" />
          <path d="M98,108 Q100,105 102,108" />
          <path d="M70,100 L76,96" stroke="#fff" strokeOpacity="0.7" />
        </g>
      )}
    </svg>
  )
}
