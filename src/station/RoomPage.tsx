import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { useCrew } from '../crew/CrewLayer'
import { crewById } from '../crew/crew'
import { Sparkline } from '../components/Sparkline'
import { ScreenGame } from '../minigames/MinigameModal'
import { useNav } from '../nav'
import { pickBot } from '../sim/planner'
import { BOT_STYLE, roomById, STATUS_STYLE } from '../rooms'
import { getModule, minutesLeft } from '../sim/engine'
import { useMission } from '../store/useMission'
import { useContainScale } from './shared'
import { DeckPlanets, DeckSky } from './DeckSky'
import { Hotspot, RoomKeys } from './Hotspots'

type Rect = [number, number, number, number]

/** Crew members who stand in a room, full body, in front of the artwork. Click to talk. */
const STANDING: Record<string, { id: string; src: string; left: number; height: number }> = {
  power: { id: 'crew_02', src: '/crew/goku.webp', left: 200, height: 560 },
  life: { id: 'crew_04', src: '/crew/frieren.webp', left: 380, height: 580 },
  attitude: { id: 'crew_03', src: '/crew/saitama.webp', left: 130, height: 580 },
}

function StandingCrew({ id, src, left, height }: { id: string; src: string; left: number; height: number }) {
  const c = crewById(id)
  const line = useCrew((st) => (st.popup?.id === id && !st.talk && !st.next ? st.popup : null))
  const playing = useNav((n) => n.screenGame || !!n.door)
  return (
    <div className="group absolute bottom-[10px]" style={{ left }}>
      {/* their line, in a speech bubble by their head; a click opens the conversation */}
      <AnimatePresence>
        {line && !playing && (
          <motion.button
            key={line.key}
            onClick={() => useCrew.setState({ talk: id, popup: null })}
            initial={{ opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            style={{ bottom: height - 70, transformOrigin: '0% 100%', borderColor: c.color }}
            className="absolute left-[62%] z-20 w-[300px] rounded-2xl border-2 bg-void/90 px-4 py-3 text-left shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur"
            aria-live="polite"
          >
            <span className="block text-[12px] font-bold tracking-wider" style={{ color: c.color }}>
              {c.name}
            </span>
            <span className="block text-[15px] leading-snug text-frost">{line.text}</span>
            <span className="mt-1 block text-[11px] text-frost/50">click to talk</span>
            {/* tail toward the mouth */}
            <span aria-hidden className="absolute -bottom-[9px] left-5 h-4 w-4 rotate-45 border-b-2 border-r-2 bg-void/90" style={{ borderColor: c.color }} />
          </motion.button>
        )}
      </AnimatePresence>
      <button
        onClick={() => useCrew.setState({ talk: id, popup: null })}
        aria-label={`Talk to ${c.name}`}
        title={`Talk to ${c.name}`}
        className="relative cursor-pointer transition duration-200 hover:scale-[1.02]"
      >
        <img
          src={src}
          alt=""
          style={{ height }}
          className="w-auto select-none brightness-95 contrast-105 drop-shadow-[0_14px_24px_rgba(0,0,0,0.8)]"
          draggable={false}
        />
      </button>
    </div>
  )
}
/** Per-room look: accent, artwork, and where the artwork's cut-out screens are (1600×900 stage px). */
const SCENE: Record<
  string,
  {
    accent: string
    glow: string
    art: string
    screen?: Rect
    tablets?: Rect[]
    windows?: Rect[]
    /** Where each task's key sits on the artwork (stage px, centre). */
    spots?: Record<string, [number, number]>
  }
> = {
  power: {
    spots: { scan: [250, 470], power_fix: [1400, 470] },
    accent: '#ffd76a',
    glow: 'rgba(255,215,106,0.16)',
    art: '/rooms/power.webp',
    screen: [569, 250, 460, 269],
    tablets: [
      [926, 736, 110, 69],
      [1088, 736, 114, 71],
    ],
  },
  life: {
    spots: { life_fast: [150, 500], life_eco: [1290, 470] },
    accent: '#2fd18b',
    glow: 'rgba(47,209,139,0.16)',
    art: '/rooms/life.webp',
    screen: [550, 286, 498, 286],
    tablets: [[800, 755, 169, 38]],
  },
  attitude: {
    spots: { attitude_fix: [205, 610], calibrate: [1270, 560] },
    accent: '#9be7ff',
    glow: 'rgba(155,231,255,0.16)',
    art: '/rooms/attitude.webp',
    screen: [545, 288, 510, 298],
    tablets: [
      [812, 712, 121, 74],
      [969, 712, 126, 74],
    ],
  },
  dock: {
    spots: { dock_fix: [800, 640], verify: [160, 440] },
    accent: '#ff4d6d',
    glow: 'rgba(255,77,109,0.14)',
    art: '/rooms/dock.webp',
    screen: [548, 229, 502, 217],
    tablets: [
      [952, 762, 148, 86],
      [1169, 762, 143, 98],
    ],
  },
  observe: {
    accent: '#b48cff',
    glow: 'rgba(180,140,255,0.14)',
    art: '/rooms/observe.webp',
    windows: [
      [98, 160, 345, 433],
      [379, 179, 817, 376],
      [1155, 162, 348, 431],
    ],
  },
}

const STAGE_W = 1600
const STAGE_H = 900
/** Rect with a few px of overlap so the artwork's soft cut-out edge never shows a gap. */
const box = ([x, y, w, h]: Rect, pad = 4): CSSProperties => ({
  left: x - pad,
  top: y - pad,
  width: w + pad * 2,
  height: h + pad * 2,
})

/** A station room as its own page: the room artwork with live screens, map, bots and this room's tasks. No AI here; Miku lives in the cockpit. */
export function RoomPage({ roomId }: { roomId: string }) {
  const meta = roomById(roomId)!
  const scene = SCENE[roomId] ?? SCENE.attitude
  const { host, scale } = useContainScale(STAGE_W, STAGE_H)
  const vars = {
    '--accent': scene.accent,
    '--glow': scene.glow,
  } as CSSProperties
  const observe = !!scene.windows
  const skip = useMission((st) => st.skipMinigames)
  const run = useMission((st) => st.run)
  // Dev only: ?play=<action> starts that task's mini-game on load, for styling it.
  const [play, setPlay] = useState<{ botId: string; actionId: string } | null>(() => {
    const id = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('play') : null
    return id && meta.actions.includes(id) ? { botId: pickBot(useMission.getState().state, id), actionId: id } : null
  })
  const start = (botId: string, actionId: string) => (skip ? run(botId, actionId) : setPlay({ botId, actionId }))
  const stop = useCallback(() => setPlay(null), [])
  // Miku's "What's next?" can ask for a task here: start it once the door has opened.
  const autoPlay = useNav((n) => n.autoPlay)
  const door = useNav((n) => n.door)
  useEffect(() => {
    if (!autoPlay || door || !meta.actions.includes(autoPlay.actionId)) return
    useNav.setState({ autoPlay: null })
    start(autoPlay.botId, autoPlay.actionId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, door])
  // Let the rest of the UI (crew pop-ups) know a game is on screen.
  useEffect(() => {
    useNav.setState({ screenGame: !!play })
    return () => useNav.setState({ screenGame: false })
  }, [play])
  // A game opened by the dev link starts already zoomed in, without animating.
  const [instant] = useState(() => play !== null)
  const cam = play && scene.screen ? camera(scene.screen) : { scale: 1, x: 0, y: 0 }

  return (
    <div ref={host} className="room-scene fixed inset-0 overflow-hidden" style={vars}>
      <main
        className="absolute left-1/2 top-1/2 overflow-hidden"
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
        aria-label={meta.label}
      >
        {/* Camera: walks up to the wall screen while a mini-game runs (Among Us style), back out after. */}
        <motion.div
          className="absolute inset-0"
          style={{ originX: 0, originY: 0 }}
          initial={instant ? cam : false}
          animate={cam}
          transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        >
          {/* behind the artwork: what shows through its screens and windows */}
          {observe && <DeckSky />}
          {scene.screen && (
            <div className="room-screen absolute" style={box(scene.screen)}>
              {play ? (
                <div className="h-full w-full p-3">
                  <ScreenGame key={play.actionId} {...play} onClose={stop} instant={instant} />
                </div>
              ) : (
                <ScreenStatus roomId={roomId} />
              )}
            </div>
          )}
          {scene.tablets?.map((t, i) => (
            <div key={i} className="room-screen absolute" style={box(t)}>
              <TabletReadout roomId={roomId} index={i} />
            </div>
          ))}
          <img src={scene.art} alt="" className="pointer-events-none absolute inset-0 h-full w-full select-none" draggable={false} />
        </motion.div>
        <motion.div
          className="absolute inset-0"
          initial={instant ? { opacity: 0 } : false}
          animate={{ opacity: play ? 0 : 1 }}
          transition={{ duration: 0.3 }}
          style={{ pointerEvents: play ? 'none' : undefined }}
          aria-hidden={play ? true : undefined}
        >
          {/* drawn first: the room keys and task keys sit in front of the character */}
          {STANDING[roomId] && <StandingCrew {...STANDING[roomId]} />}
          {observe && <DeckPlanets />}
          <RoomKeys current={roomId} />
          {!observe && (
            <section aria-label="Tasks in this room">
              <h2 className="sr-only">Tasks in this room</h2>
              {meta.actions.map((id) => {
                const at = scene.spots?.[id]
                return at ? <Hotspot key={id} actionId={id} x={at[0]} y={at[1]} onStart={start} /> : null
              })}
            </section>
          )}
        </motion.div>
      </main>
    </div>
  )
}

/** Camera transform that brings a stage rect to the middle of the stage, as large as fits. */
function camera([x, y, w, h]: Rect) {
  const scale = Math.min(1480 / w, 780 / h)
  return {
    scale,
    x: STAGE_W / 2 - (x + w / 2) * scale,
    y: STAGE_H / 2 - (y + h / 2) * scale,
  }
}

/** Stars seen through the observation windows. */

/** The room's big wall screen: live status of its system. */
function ScreenStatus({ roomId }: { roomId: string }) {
  const s = useMission((st) => st.state)
  const m = getModule(s, roomId)!
  const st = STATUS_STYLE[m.status]
  return (
    <motion.div key={m.status} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="flex h-full flex-col px-7 py-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[20px] font-bold tracking-wide">{m.name}</div>
        <span className={`rounded-lg border px-2 py-0.5 text-[14px] font-bold ${st.bg} ${st.text}`} role="status">
          {st.icon} {st.label}
        </span>
      </div>
      <div className="mt-2 grid min-h-0 flex-1 grid-cols-[1fr_1.2fr] items-center gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-frost/60">Health</div>
          <div className="num text-[34px] font-semibold leading-tight">{m.health_percent}%</div>
          <div className="mt-1 h-2 rounded-full bg-white/10">
            <motion.div className={`h-full rounded-full ${st.dot}`} animate={{ width: `${m.health_percent}%` }} />
          </div>
          <div className="mt-2 text-[11px] uppercase tracking-wider text-frost/60">Sensor · {m.metric}</div>
          <div className="num text-[18px]">
            <span className={m.status === 'nominal' ? 'text-pine' : 'text-holly'}>
              {m.reading} {m.unit}
            </span>
            <span className="text-[13px] text-frost/50"> / {m.nominal_reading}</span>
          </div>
        </div>
        <div className="rounded-lg bg-black/30 p-1.5">
          <Sparkline s={s} m={m} />
        </div>
      </div>
    </motion.div>
  )
}

/** Small desk tablets: bots (SPARK/PATCH/SCOUT) on the left, remaining time on the right. */
function TabletReadout({ roomId, index }: { roomId: string; index: number }) {
  const s = useMission((st) => st.state)
  const left = minutesLeft(s)
  if (index === 0) {
    if (roomId === 'life') {
      return (
        <div className="num flex h-full items-center justify-around px-1 text-[10px] font-bold">
          {s.bots.map((b) => (
            <span key={b.id} className={BOT_STYLE[b.id].color}>
              {BOT_STYLE[b.id].emoji} {b.battery_units}
            </span>
          ))}
        </div>
      )
    }
    return (
      <div className="num flex h-full flex-col justify-center gap-0.5 px-2 text-[10px] leading-tight">
        {s.bots.map((b) => (
          <div key={b.id} className="flex items-center justify-between gap-1">
            <span className={`font-sans font-bold ${BOT_STYLE[b.id].color}`}>
              {BOT_STYLE[b.id].emoji} {b.name}
            </span>
            <span className="font-semibold text-frost">{b.battery_units}</span>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="num grid h-full place-items-center text-center leading-tight">
      <div>
        <div className={`text-[17px] font-bold ${left < 60 ? 'text-holly' : 'text-ice'}`}>{left} min</div>
        <div className="text-[9px] tracking-widest text-frost/60">TIME LEFT</div>
      </div>
    </div>
  )
}
