import { motion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Sparkline } from '../components/Sparkline'
import { ScreenGame } from '../minigames/MinigameModal'
import { useNav } from '../nav'
import { bestPlan } from '../nova/advisor'
import { pickBot } from '../sim/planner'
import { roomById, STATUS_STYLE } from '../rooms'
import { checkLaunch, formatUtc, getModule, minutesLeft, oxygenRate, simTime } from '../sim/engine'
import { useMission } from '../store/useMission'
import { SoundToggle, useContainScale } from './shared'
import { Ornaments } from './StationMap'
import { BotPlate, Hotspot, RoomKeys } from './Hotspots'

type Rect = [number, number, number, number]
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
          {observe && <ObservationSky />}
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
          {/* readability: darken the top behind the bar and tabs */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[190px] bg-gradient-to-b from-void/85 to-transparent" />

          <TopBar roomId={roomId} />
          <RoomKeys current={roomId} />
          {observe ? (
            <section className="panel absolute bottom-8 left-1/2 w-[560px] -translate-x-1/2 p-4 text-center" aria-label="Observation deck">
              <b className="tracking-[0.25em] text-ice">🔭 OBSERVATION DECK</b>
              <p className="mt-1 text-[14px] text-frost/75">{meta.blurb}</p>
            </section>
          ) : (
            <section aria-label="Tasks in this room">
              <h2 className="sr-only">Tasks in this room</h2>
              {meta.actions.map((id) => {
                const at = scene.spots?.[id]
                return at ? <Hotspot key={id} actionId={id} x={at[0]} y={at[1]} onStart={start} /> : null
              })}
              <BotPlate />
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
function ObservationSky() {
  const stars = useMemo(
    () =>
      Array.from({ length: 220 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 70,
        s: Math.random() < 0.12 ? 2.4 : Math.random() < 0.5 ? 1.5 : 1,
        d: 2 + Math.random() * 4,
      })),
    [],
  )
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_60%_25%,#1c2f63_0%,#0a1630_45%,#040814_100%)]">
      <div className="absolute inset-0 bg-[radial-gradient(520px_260px_at_30%_35%,rgba(180,140,255,0.16),transparent_70%),radial-gradient(420px_220px_at_78%_30%,rgba(47,209,139,0.10),transparent_70%)]" />
      <div className="star-drift absolute inset-0">
        {stars.map((st) => (
          <span
            key={st.id}
            className="twinkle absolute rounded-full bg-white"
            style={{
              left: `${st.x}%`,
              top: `${st.y}%`,
              width: st.s,
              height: st.s,
              animationDuration: `${st.d}s`,
            }}
          />
        ))}
      </div>
      <div
        className="absolute rounded-full shadow-[0_0_70px_24px_rgba(127,211,255,0.35)]"
        style={{
          left: 980,
          top: 300,
          width: 420,
          height: 420,
          background: 'radial-gradient(circle at 30% 28%, #bfe9ff 0%, #4fb2ec 18%, #1e6fb8 42%, #0b3a6b 68%, #041a33 100%)',
        }}
      />
    </div>
  )
}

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

/** Small desk tablets: health and sensor reading. */
function TabletReadout({ roomId, index }: { roomId: string; index: number }) {
  const m = useMission((st) => getModule(st.state, roomId))!
  const ok = m.status === 'nominal'
  return (
    <div className="num grid h-full place-items-center text-center leading-tight">
      {index === 0 ? (
        <div>
          <div className={`text-[18px] font-bold ${ok ? 'text-pine' : 'text-holly'}`}>{m.health_percent}%</div>
          <div className="text-[9px] tracking-widest text-frost/60">HEALTH</div>
        </div>
      ) : (
        <div>
          <div className={`text-[15px] font-bold ${ok ? 'text-pine' : 'text-amber'}`}>
            {m.reading}
            <span className="text-[10px]"> {m.unit}</span>
          </div>
          <div className="text-[9px] tracking-widest text-frost/60">{m.metric.toUpperCase()}</div>
        </div>
      )}
    </div>
  )
}

function TopBar({ roomId }: { roomId: string }) {
  const s = useMission((st) => st.state)
  const canUndo = useMission((st) => st.history.length > 0 && !st.state.mission.departed)
  const undo = useMission((st) => st.undo)
  const reset = useMission((st) => st.reset)
  const meta = roomById(roomId)!
  const m = getModule(s, roomId)
  const best = bestPlan(s)
  const spare = best.launchReady ? s.mission.departure_deadline_min - best.minutes : null
  const r = s.resources
  const chip = 'num flex items-center gap-1.5 rounded-lg border border-line bg-void/60 px-3 py-1.5'
  return (
    <header className="absolute left-10 right-10 top-10 flex h-[76px] items-center gap-5">
      <div className="flex items-center gap-3">
        <span className="text-[40px] leading-none" aria-hidden>
          {meta.icon}
        </span>
        <div>
          <div className="text-[11px] font-bold tracking-[0.35em] text-ice/80">🎄 AURORA-26 · STATION</div>
          <h1 className="text-[28px] font-bold leading-tight" style={{ color: 'var(--accent)' }}>
            {meta.label}
          </h1>
          <div className="text-[13px] text-frost/70">📍 ELF-1 is here · {m?.name}</div>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-2 text-[14px]">
        <span className={chip} title="Station time">
          🕒 {formatUtc(simTime(s))}
        </span>
        <span className={chip} title="Minutes until the departure deadline">
          ⏱ {minutesLeft(s)} min
        </span>
        <span
          className={`${chip} ${r.energy_units < r.minimum_energy_at_departure ? 'text-holly' : ''}`}
          title={`Energy (min ${r.minimum_energy_at_departure} at departure)`}
        >
          ⚡ {r.energy_units}
        </span>
        <span className={`${chip} ${r.oxygen_units < r.minimum_oxygen_at_departure ? 'text-holly' : ''}`} title={`Oxygen, draining ${oxygenRate(s)}/min`}>
          🫧 {r.oxygen_units} <span className="text-frost/50">−{oxygenRate(s)}/min</span>
        </span>
        <span className={`${chip} ${spare === null ? 'border-holly/60 text-holly' : spare < 20 ? 'border-amber/60 text-amber' : 'text-pine'}`}>
          Spare time {spare === null ? 'NONE' : `${spare} min`}
        </span>
        <span className={chip}>
          <Ornaments ready={checkLaunch(s).ready} />
        </span>
        <button onClick={undo} disabled={!canUndo} className={`${chip} font-sans hover:border-ice/60 disabled:opacity-35`}>
          ↶ Undo
        </button>
        <button
          onClick={() => {
            if (s.mission.elapsed_min === 0 || confirm('Restart the simulation?')) reset()
          }}
          className={`${chip} font-sans text-holly hover:border-holly/60`}
        >
          ⟲ Reset
        </button>
        <SoundToggle className={chip} />
      </div>
    </header>
  )
}
