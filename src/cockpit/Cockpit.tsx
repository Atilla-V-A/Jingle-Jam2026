import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { LaunchView } from '../components/LaunchView'
import { NovaAvatar, NovaChat } from '../components/NovaChat'
import { goTo, useNav } from '../nav'
import { bestPlan } from '../nova/advisor'
import { novaMood } from '../nova/mood'
import { BOT_STYLE, ROOMS, roomById, STATUS_STYLE } from '../rooms'
import { checkLaunch, DATA, getModule, minutesLeft, oxygenRate, shortestPath } from '../sim/engine'
import { SoundToggle, useStageScale } from '../station/shared'
import { StationMap } from '../station/StationMap'
import { useMission } from '../store/useMission'
import { RECTS, rectStyle, SCREENS, STAGE_H, STAGE_W, type Quad, type Rect } from './layout'
import { expandQuad, quadMatrix } from './quad'

/* ---------- geometry helpers ---------- */

function At({ r, children, className = '', style }: { r: Rect; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`absolute ${className}`} style={{ ...rectStyle(r), ...style }}>
      {children}
    </div>
  )
}

/** Renders a w×h box warped onto a painted screen quad (behind the artwork). Keep w:h close to the quad's own proportions. */
function QuadScreen({ quad, w, h, children, label }: { quad: Quad; w: number; h: number; children: ReactNode; label: string }) {
  return (
    <div
      className="absolute left-0 top-0 overflow-hidden"
      style={{
        width: w,
        height: h,
        transformOrigin: '0 0',
        transform: quadMatrix(w, h, expandQuad(quad, 2)),
      }}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  )
}

/* ---------- space behind the windows ---------- */

/** Camera transform that brings a stage rect to the middle, as large as fits. */
function cameraOn(r: { x: number; y: number; w: number; h: number }) {
  const scale = Math.min(1480 / r.w, 800 / r.h)
  return {
    scale,
    x: STAGE_W / 2 - (r.x + r.w / 2) * scale,
    y: STAGE_H / 2 - (r.y + r.h / 2) * scale,
  }
}

function SpaceBackdrop() {
  const departed = useMission((st) => st.state.mission.departed)
  const stars = useMemo(
    () =>
      Array.from({ length: 160 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 70,
        s: Math.random() < 0.15 ? 2.5 : Math.random() < 0.5 ? 1.6 : 1,
        d: 2 + Math.random() * 4,
      })),
    [],
  )
  return (
    <div className="absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_70%_20%,#16305e_0%,#0a1630_45%,#050a18_100%)]" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(600px_300px_at_20%_30%,rgba(47,209,139,0.10),transparent_70%),radial-gradient(500px_260px_at_85%_25%,rgba(180,140,255,0.10),transparent_70%)]" />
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
      <motion.div
        className="absolute rounded-full shadow-[0_0_60px_20px_rgba(127,211,255,0.35)]"
        style={{
          ...rectStyle(RECTS.earth),
          background: 'radial-gradient(circle at 32% 30%, #bfe9ff 0%, #4fb2ec 18%, #1e6fb8 42%, #0b3a6b 68%, #041a33 100%)',
        }}
        animate={departed ? { scale: 1.5, x: 60, y: -30 } : { scale: [1, 1.02, 1] }}
        transition={departed ? { duration: 3, ease: 'easeOut' } : { duration: 8, repeat: Infinity }}
      >
        <div className="absolute inset-[18%] rounded-full bg-[radial-gradient(circle_at_40%_45%,rgba(47,209,139,0.55),transparent_45%),radial-gradient(circle_at_65%_65%,rgba(47,209,139,0.4),transparent_35%)]" />
      </motion.div>
    </div>
  )
}

/* ---------- screens (rendered behind the artwork) ---------- */
/* Each screen keeps a generous inner margin: the painted bezel overlaps the outer few pixels. */

/** Left monitor: station map. Click a room to move ELF-1 there. */
function MapScreen() {
  return (
    <div className="h-full bg-[#071426] px-4 pb-4 pt-3">
      <StationMap />
    </div>
  )
}

function Bar({ label, value, max, min, tone, hint }: { label: string; value: number; max: number; min?: number; tone: string; hint: string }) {
  const low = min !== undefined && value < min
  return (
    <div>
      <div className="flex justify-between">
        <span className="opacity-75">{label}</span>
        <motion.span key={value} initial={{ color: '#ffd76a' }} animate={{ color: low ? '#ff4d6d' : '#dff6ff' }} className="num font-semibold">
          {value} <span className="opacity-50">{hint}</span>
        </motion.span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-white/10" role="meter" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <motion.div className={`h-full rounded-full ${low ? 'bg-holly' : tone}`} animate={{ width: `${Math.max(0, (value / max) * 100)}%` }} />
        {min !== undefined && <div className="absolute -top-1 h-4 w-0.5 bg-holly" style={{ left: `${(min / max) * 100}%` }} />}
      </div>
    </div>
  )
}

/** Centre console: time, energy, oxygen. */
function ResourceScreen() {
  const s = useMission((st) => st.state)
  const r = s.resources
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 bg-[#06121f] px-6 text-[14px] text-frost">
      <Bar label="⏱ To deadline" value={minutesLeft(s)} max={s.mission.departure_deadline_min} tone="bg-ice" hint="min" />
      <Bar
        label="⚡ Energy"
        value={r.energy_units}
        max={DATA.resources.energy_units}
        min={r.minimum_energy_at_departure}
        tone="bg-gold"
        hint={`/ min ${r.minimum_energy_at_departure}`}
      />
      <Bar
        label="🫧 Oxygen"
        value={r.oxygen_units}
        max={DATA.resources.oxygen_units}
        min={r.minimum_oxygen_at_departure}
        tone="bg-pine"
        hint={`· ${oxygenRate(s)}/min`}
      />
    </div>
  )
}

/** Right monitor: the three bots riding on ELF-1 and their batteries. */
/** Right monitor (240×130 canvas, warped into the screen): one row per bot, name · battery bar · number. */
function BotScreen() {
  const bots = useMission((st) => st.state.bots)
  return (
    <div
      className="num flex h-full flex-col justify-center gap-[11px] overflow-hidden bg-[#04121f] py-3.5 pl-7 pr-10 text-[14px] text-frost"
      aria-label="Bot batteries"
    >
      {bots.map((b) => {
        const max = DATA.bots.find((d) => d.id === b.id)!.battery_units
        return (
          <div key={b.id} className="flex h-5 items-center gap-2.5">
            <span className={`w-[50px] font-sans text-[12px] font-bold tracking-wide ${BOT_STYLE[b.id].color}`}>{b.name}</span>
            <div className="h-2 flex-1 rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-pine" animate={{ width: `${(b.battery_units / max) * 100}%` }} />
            </div>
            <span className="w-6 text-right font-semibold">{b.battery_units}</span>
          </div>
        )
      })}
    </div>
  )
}

function CrewScreen() {
  const crew = useMission((st) => st.state.crew)
  return (
    <div className="flex h-full flex-col justify-center bg-[#04170f] px-3 text-[12px] leading-snug text-pine">
      <div className="mb-1 font-bold tracking-wider">CREW</div>
      {crew.map((c) => (
        <div key={c.id} className="truncate">
          ● {c.name.split(' ')[0]} <span className="opacity-60">safe</span>
        </div>
      ))}
    </div>
  )
}

function ForecastScreen() {
  const s = useMission((st) => st.state)
  const best = bestPlan(s)
  const spare = s.mission.departure_deadline_min - best.minutes
  return (
    <div className="num flex h-full flex-col justify-center bg-[#1a1404] px-3 text-[12px] leading-snug text-gold">
      <div className="mb-1 font-sans font-bold tracking-wider">FORECAST</div>
      {s.mission.departed ? (
        <div>separated</div>
      ) : best.launchReady ? (
        <>
          <div>depart min {best.minutes}</div>
          <div className={spare < 20 ? 'text-holly' : ''}>Spare time {spare}</div>
        </>
      ) : (
        <div className="text-holly">no route home</div>
      )}
    </div>
  )
}

/* ---------- front-of-art elements ---------- */

const ceilChip =
  'flex-1 rounded-md border border-ice/40 bg-void/75 text-[12px] font-semibold text-frost/90 shadow-[0_0_10px_rgba(0,0,0,0.6)] hover:border-ice hover:text-frost disabled:opacity-35'

function CeilingControls({ side }: { side: 'left' | 'right' }) {
  const s = useMission((st) => st.state)
  const canUndo = useMission((st) => st.history.length > 0 && !st.state.mission.departed)
  const undo = useMission((st) => st.undo)
  const reset = useMission((st) => st.reset)
  if (side === 'left')
    return (
      <div className="flex h-full gap-1.5">
        <button onClick={undo} disabled={!canUndo} className={ceilChip}>
          ↶ Undo
        </button>
        <button onClick={() => (s.mission.elapsed_min === 0 || confirm('Restart the simulation?')) && reset()} className={`${ceilChip} text-holly`}>
          ⟲ Reset
        </button>
      </div>
    )
  return (
    <div className="flex h-full gap-1.5">
      <SoundToggle className={ceilChip} />
    </div>
  )
}

function DashNav({ ids, onConsole }: { ids: string[]; onConsole: () => void }) {
  const s = useMission((st) => st.state)
  const room = useMission((st) => st.room)
  return (
    <div className="dash-tray flex h-full gap-1 p-1">
      {ids.map((id) => {
        const r = roomById(id)!
        const m = getModule(s, id)
        const st = m ? STATUS_STYLE[m.status] : null
        const console = id === 'launch'
        const ready = console && checkLaunch(s).ready && !s.mission.departed
        const active = room === id
        const cost = shortestPath(s, s.location, r.location)?.minutes ?? 0
        return (
          <button
            key={id}
            onClick={() => (console ? onConsole() : goTo(id))}
            aria-current={active ? 'page' : undefined}
            aria-label={console ? 'Cockpit console' : `Go to ${r.label}, ${cost} minutes`}
            title={console ? r.blurb : `${r.label} · ${cost} min corridor`}
            className={`dash-key relative flex flex-1 flex-col items-center justify-center rounded-[5px] text-[8.5px] font-bold uppercase leading-none tracking-wider transition ${
              active ? 'dash-key-active text-gold' : 'text-frost/70 hover:text-frost'
            } ${ready ? 'animate-pulse text-gold' : ''}`}
          >
            <span className="text-[14px] leading-none">{r.icon}</span>
            <span className="mt-[3px] max-w-full truncate px-0.5">{id === 'observe' ? 'Deck' : id === 'attitude' ? 'Nav' : r.label.split(' ')[0]}</span>
            <span className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${st ? st.dot : ready ? 'bg-gold' : 'bg-white/25'}`} aria-hidden />
          </button>
        )
      })}
    </div>
  )
}

function NovaHologram({ open, unread, onToggle, compact }: { open: boolean; unread: number; onToggle: () => void; compact: boolean }) {
  const [gifOk, setGifOk] = useState(true)
  const mood = useMission((st) => novaMood(st.state))
  return (
    <button
      onClick={onToggle}
      aria-expanded={open}
      aria-label={open ? 'Close Miku chat' : 'Talk to Miku'}
      data-mood={mood}
      tabIndex={compact ? -1 : 0}
      className="group pointer-events-none relative flex h-full w-full items-end justify-center"
    >
      {/* Hit area hugs the figure so the wide box never covers the dashboard room keys. */}
      {!compact && <span className="pointer-events-auto absolute inset-x-[27%] top-[10%] bottom-[45px] cursor-pointer" aria-hidden />}
      {/* Plain CSS transition: framer skipped the hidden state when the page loads with a panel open. */}
      <div
        className={`relative flex h-full w-full origin-bottom items-center justify-center transition-[opacity,transform] duration-500 ease-out ${
          compact ? 'scale-[0.2] opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        {gifOk ? (
          // Both moods stay mounted so their animation keeps running; mood only crossfades them.
          <div className="holo-figure relative h-full w-full transition group-hover:scale-105">
            {(['calm', 'tense'] as const).map((m) => (
              <img
                key={m}
                src={`/nova-${m}.webp`}
                alt=""
                onError={() => setGifOk(false)}
                className={`absolute inset-0 h-full w-full object-contain mix-blend-screen transition-opacity duration-700 ${
                  mood === m ? 'opacity-95' : 'opacity-0'
                } ${m === 'tense' ? 'drop-shadow-[0_0_18px_rgba(255,77,109,0.55)]' : 'drop-shadow-[0_0_18px_rgba(155,231,255,0.7)]'}`}
                draggable={false}
              />
            ))}
          </div>
        ) : (
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="flex flex-col items-center gap-2 transition group-hover:scale-105"
          >
            <div className="opacity-90 drop-shadow-[0_0_24px_rgba(155,231,255,0.9)]">
              <NovaAvatar size={110} />
            </div>
            <div className="text-[13px] font-bold tracking-[0.4em] text-ice drop-shadow-[0_0_6px_rgba(155,231,255,0.8)]">Miku</div>
          </motion.div>
        )}
      </div>
      {!open && !compact && unread > 0 && (
        <motion.span
          key={unread}
          initial={{ scale: 0.4 }}
          animate={{ scale: 1 }}
          aria-label={`${unread} new from Miku`}
          className="num absolute -top-3 left-1/2 grid h-8 min-w-8 -translate-x-1/2 place-items-center rounded-full border-2 border-void bg-holly px-2 text-[15px] font-bold text-white shadow-[0_0_14px_rgba(232,54,79,0.8)]"
        >
          {unread}
        </motion.span>
      )}
    </button>
  )
}

/* ---------- stage ---------- */

/** The cockpit (ELF-1 at 'hab'). Miku and the console live here; other rooms are their own pages. */
export function Cockpit() {
  const { host, scale } = useStageScale(STAGE_W, STAGE_H, 'cover')
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const novaCount = useMission((st) => st.messages.filter((m) => m.from === 'nova').length)
  // Deep link for demos: ?chat=1
  const [chatOpen, setChatOpen] = useState(() => new URLSearchParams(location.search).get('chat') === '1')
  const [seen, setSeen] = useState(0)
  // Opened by the ?chat=1 link: show the chat already risen (no animation on first paint).
  const [chatAtLoad] = useState(chatOpen)

  const consoleOpen = room === 'launch'
  const windowBusy = chatOpen || consoleOpen
  const unread = chatOpen ? 0 : novaCount - seen

  const toggleChat = () => {
    if (!chatOpen && consoleOpen) setRoom('hab')
    setChatOpen((o) => !o)
    setSeen(novaCount)
  }
  const toggleConsole = () => {
    setChatOpen(false)
    setRoom(consoleOpen ? 'hab' : 'launch')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]')) return
      if (chatOpen) setChatOpen(false)
      else if (consoleOpen) setRoom('hab')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [consoleOpen, chatOpen, setRoom])

  const keys = ROOMS.filter((r) => r.id !== 'hab' && r.id !== 'launch').map((r) => r.id)
  const gameOn = useNav((n) => n.screenGame) && consoleOpen
  // Dev link ?play=… opens a game already zoomed in.
  const [camInstant] = useState(() => import.meta.env.DEV && new URLSearchParams(location.search).has('play'))
  const zoomCam = gameOn ? cameraOn(RECTS.windowSafe) : { scale: 1, x: 0, y: 0 }

  return (
    <div ref={host} className="fixed inset-0 overflow-hidden bg-void">
      <div
        className="absolute left-1/2 top-1/2"
        style={{
          width: STAGE_W,
          height: STAGE_H,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        <h1 className="sr-only">Aurora-26 mission control cockpit</h1>
        {/* Camera: leans in to the window while a console mini-game runs. */}
        <motion.div
          className="absolute inset-0"
          style={{ originX: 0, originY: 0 }}
          animate={zoomCam}
          transition={{
            duration: camInstant ? 0 : 0.7,
            ease: [0.4, 0, 0.2, 1],
          }}
        >
          {/* layer 0: space */}
          <SpaceBackdrop />

          {/* layer 1: everything shown on window glass or on screens, behind the artwork */}
          <AnimatePresence>
            {consoleOpen && (
              <motion.div
                key="glass"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="window-glass absolute"
                style={rectStyle(RECTS.windowGlass)}
                aria-hidden
              />
            )}
          </AnimatePresence>
          <AnimatePresence>
            {consoleOpen && (
              <motion.section
                key="console"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="absolute flex flex-col"
                style={rectStyle(RECTS.windowSafe)}
                aria-label="Cockpit console"
              >
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="font-bold tracking-[0.3em] text-ice">🎄 COCKPIT CONSOLE</span>
                  <button onClick={() => setRoom('hab')} className="rounded border border-ice/40 px-2 py-0.5 hover:bg-ice/10" aria-label="Close">
                    ✕
                  </button>
                </div>
                <div className="holo-scroll relative min-h-0 flex-1 overflow-y-auto pr-1">
                  <LaunchView />
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          <QuadScreen quad={SCREENS.left} w={255} h={150} label="Station map">
            <MapScreen />
          </QuadScreen>
          <QuadScreen quad={SCREENS.center} w={360} h={128} label="Resources">
            <ResourceScreen />
          </QuadScreen>
          <QuadScreen quad={SCREENS.right} w={240} h={130} label="Bot batteries">
            <BotScreen />
          </QuadScreen>
          <QuadScreen quad={SCREENS.farLeft} w={120} h={100} label="Crew">
            <CrewScreen />
          </QuadScreen>
          <QuadScreen quad={SCREENS.farRight} w={120} h={100} label="Departure forecast">
            <ForecastScreen />
          </QuadScreen>

          {/* layer 2: the artwork (windows and screen interiors are transparent) */}
          <img src="/cockpit.webp" alt="" width={STAGE_W} height={STAGE_H} className="pointer-events-none absolute inset-0 select-none" draggable={false} />

          {/* layer 3: things physically inside the cockpit */}
          <At r={RECTS.ceilLeft}>
            <CeilingControls side="left" />
          </At>
          <At r={RECTS.ceilRight}>
            <CeilingControls side="right" />
          </At>
          <nav aria-label="Rooms">
            <At r={RECTS.navLeft}>
              <DashNav ids={keys.slice(0, 3)} onConsole={toggleConsole} />
            </At>
            <At r={RECTS.navRight}>
              <DashNav ids={keys.slice(3)} onConsole={toggleConsole} />
            </At>
          </nav>
          {/* The console: its own big key, set apart from the room keys */}
          <At r={RECTS.consoleKey}>
            <button
              onClick={toggleConsole}
              aria-pressed={consoleOpen}
              aria-label="Cockpit console: console tasks and separation"
              className={`console-key flex h-full w-full flex-col items-center justify-center rounded-lg text-[10px] font-black uppercase tracking-[0.2em] ${consoleOpen ? 'console-key-on' : ''} ${
                checkLaunch(useMission.getState().state).ready ? 'animate-pulse' : ''
              }`}
            >
              <span className="text-[18px] leading-none">🎄</span>
              Console
            </button>
          </At>
          <At r={RECTS.holo} className="z-10">
            <NovaHologram open={chatOpen} unread={unread} onToggle={toggleChat} compact={windowBusy} />
          </At>
          {/* Miku's chat: a large hologram rising out of the projector, in front of the cockpit */}
          <AnimatePresence>
            {chatOpen && (
              <motion.section
                key="chat"
                initial={chatAtLoad ? false : { opacity: 0, scaleY: 0.05, scaleX: 0.4 }}
                animate={{ opacity: 1, scaleY: 1, scaleX: 1 }}
                exit={{ opacity: 0, scaleY: 0.05, scaleX: 0.4 }}
                transition={{ type: 'spring', stiffness: 170, damping: 20 }}
                className="holo-chat absolute z-20 flex flex-col rounded-2xl p-3"
                style={{ ...rectStyle(RECTS.chat), originY: 1 }}
                aria-label="Miku chat"
              >
                <button
                  onClick={() => setChatOpen(false)}
                  className="absolute right-4 top-4 z-10 rounded border border-ice/50 bg-void/60 px-2 py-0.5 text-[13px] hover:bg-ice/15"
                  aria-label="Close chat"
                >
                  ✕
                </button>
                <NovaChat fill big />
              </motion.section>
            )}
          </AnimatePresence>
          <At r={RECTS.pad} className="z-10 flex items-center justify-center">
            <button
              onClick={toggleChat}
              aria-label="Miku projector: open or close chat"
              className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.3em] transition ${
                windowBusy
                  ? 'border border-ice/60 bg-void/70 text-ice shadow-[0_0_14px_rgba(155,231,255,0.6)] hover:bg-ice/15'
                  : 'h-full w-full text-transparent'
              }`}
            >
              {windowBusy && (
                <span className="flex items-center gap-1.5">
                  {chatOpen ? '✕' : <NovaAvatar size={18} />} Miku
                  {!chatOpen && unread > 0 ? ` · ${unread}` : ''}
                </span>
              )}
            </button>
          </At>
        </motion.div>
      </div>
    </div>
  )
}
