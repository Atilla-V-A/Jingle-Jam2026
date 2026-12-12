import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Celebration } from '../components/Celebration'
import { LaunchView } from '../components/LaunchView'
import { NovaAvatar, NovaChat } from '../components/NovaChat'
import { RoomView } from '../components/RoomView'
import { compareLife, remainingPlan } from '../nova/advisor'
import { novaMood } from '../nova/mood'
import { BOT_STYLE, ROOMS, roomById, STATUS_STYLE } from '../rooms'
import { checkLaunch, DATA, formatUtc, getModule, minutesLeft, oxygenRate, previewPlan, simTime } from '../sim/engine'
import { useMission } from '../store/useMission'
import { RECTS, rectStyle, SCREENS, STAGE_H, STAGE_W, type Quad, type Rect } from './layout'
import { expandQuad, quadMatrix } from './quad'

/* ---------- geometry helpers ---------- */

/** Scale that makes the 1600×900 stage cover the host element (measured, not window.inner*). */
function useStageScale(host: React.RefObject<HTMLDivElement | null>) {
  const [s, setS] = useState(1)
  useLayoutEffect(() => {
    const el = host.current
    if (!el) return
    const fit = () => {
      const { width, height } = el.getBoundingClientRect()
      if (width && height) setS(Math.max(width / STAGE_W, height / STAGE_H))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [host])
  return s
}

function At({ r, children, className = '', style }: { r: Rect; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`absolute ${className}`} style={{ ...rectStyle(r), ...style }}>
      {children}
    </div>
  )
}

/** Renders a w×h box warped onto a painted screen quad (behind the artwork). */
function QuadScreen({ quad, w, h, children, label }: { quad: Quad; w: number; h: number; children: ReactNode; label: string }) {
  return (
    <div
      className="absolute left-0 top-0 overflow-hidden"
      style={{ width: w, height: h, transformOrigin: '0 0', transform: quadMatrix(w, h, expandQuad(quad, 2)) }}
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  )
}

/* ---------- view state ---------- */

/** Switching rooms always shows the room on the window (closes the chat view). */
let closeChat: () => void = () => {}
function useGoRoom() {
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  return (id: string) => {
    closeChat()
    setRoom(room === id ? 'hab' : id)
  }
}

/* ---------- space behind the windows ---------- */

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
            style={{ left: `${st.x}%`, top: `${st.y}%`, width: st.s, height: st.s, animationDuration: `${st.d}s` }}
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

/** Left monitor: live module status, also a room switcher. */
function ModuleScreen() {
  const s = useMission((st) => st.state)
  const room = useMission((st) => st.room)
  const goRoom = useGoRoom()
  const launch = checkLaunch(s)
  return (
    <div className="grid h-full grid-cols-3 gap-2 bg-[#071426] p-3 text-[13px]">
      {ROOMS.filter((r) => r.actions.length > 0).map((r) => {
        const m = getModule(s, r.id)!
        const st = STATUS_STYLE[m.status]
        return (
          <button
            key={r.id}
            onClick={() => goRoom(r.id)}
            aria-label={`${m.name}: ${st.label}, sağlık %${m.health_percent}`}
            className={`flex flex-col items-center justify-center rounded border font-bold leading-tight hover:brightness-125 ${st.bg} ${
              room === r.id ? 'ring-2 ring-gold' : ''
            } ${m.status === 'critical' ? 'animate-pulse' : ''}`}
          >
            <span className="text-lg">{r.icon}</span>
            <span className={st.text}>%{m.health_percent}</span>
          </button>
        )
      })}
      <button
        onClick={() => goRoom('launch')}
        aria-label={`Fırlatma: ${launch.items.filter((i) => i.ok).length} / ${launch.items.length} koşul`}
        className={`flex flex-col items-center justify-center rounded border border-gold/60 bg-gold/15 font-bold text-gold hover:brightness-125 ${
          room === 'launch' ? 'ring-2 ring-gold' : ''
        }`}
      >
        <span className="text-lg">🚀</span>
        <span>
          {launch.items.filter((i) => i.ok).length}/{launch.items.length}
        </span>
      </button>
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
      <Bar label="⏱ Ayrılışa kalan" value={minutesLeft(s)} max={s.mission.departure_deadline_min} tone="bg-ice" hint="dk" />
      <Bar label="⚡ Enerji" value={r.energy_units} max={DATA.resources.energy_units} min={r.minimum_energy_at_departure} tone="bg-gold" hint={`/ min ${r.minimum_energy_at_departure}`} />
      <Bar label="🫧 Oksijen" value={r.oxygen_units} max={DATA.resources.oxygen_units} min={r.minimum_oxygen_at_departure} tone="bg-pine" hint={`· ${oxygenRate(s)}/dk`} />
    </div>
  )
}

/** Right monitor: robots and undo / reset. */
function BotScreen() {
  const s = useMission((st) => st.state)
  const canUndo = useMission((st) => st.history.length > 0 && !st.state.mission.departed)
  const undo = useMission((st) => st.undo)
  const reset = useMission((st) => st.reset)
  return (
    // Extra right/bottom padding: the bezel overlaps that edge of the painted screen.
    <div className="num flex h-full flex-col justify-between gap-1 bg-[#04121f] pb-4 pl-4 pr-6 pt-3 text-[12px] text-frost">
      {s.bots.map((b) => {
        const max = DATA.bots.find((d) => d.id === b.id)!.battery_units
        return (
          <div key={b.id} className="flex items-center gap-2">
            <span className={`w-[38%] truncate font-sans font-bold ${BOT_STYLE[b.id].color}`}>
              {BOT_STYLE[b.id].emoji} {b.name}
            </span>
            <div className="h-2 flex-1 rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-pine" animate={{ width: `${(b.battery_units / max) * 100}%` }} />
            </div>
            <span className="w-6 text-right">{b.battery_units}</span>
          </div>
        )
      })}
      <div className="flex gap-2 font-sans">
        <button onClick={undo} disabled={!canUndo} className="flex-1 rounded border border-ice/50 py-px text-[11px] hover:bg-ice/10 disabled:opacity-35">
          ↶ Geri al
        </button>
        <button
          onClick={() => {
            if (s.mission.elapsed_min === 0 || confirm('Simülasyon başa dönsün mü?')) reset()
          }}
          className="flex-1 rounded border border-holly/60 py-px text-[11px] text-holly hover:bg-holly/10"
        >
          ⟲ Sıfırla
        </button>
      </div>
    </div>
  )
}

function CrewScreen() {
  const crew = useMission((st) => st.state.crew)
  return (
    <div className="flex h-full flex-col justify-center bg-[#04170f] px-3 text-[12px] leading-snug text-pine">
      <div className="mb-1 font-bold tracking-wider">MÜRETTEBAT</div>
      {crew.map((c) => (
        <div key={c.id} className="truncate">
          ● {c.name.split(' ')[0]} <span className="opacity-60">güvende</span>
        </div>
      ))}
    </div>
  )
}

function ForecastScreen() {
  const s = useMission((st) => st.state)
  const cmp = compareLife(s)
  const best = cmp ? (cmp.fast.launchReady ? cmp.fast : cmp.eco) : null
  const rest = best ? null : previewPlan(s, remainingPlan(s)).final
  const o2 = best ? best.oxygen : rest!.resources.oxygen_units
  const min = best ? best.minutes : rest!.mission.elapsed_min
  return (
    <div className="num flex h-full flex-col justify-center bg-[#1a1404] px-3 text-[12px] leading-snug text-gold">
      <div className="mb-1 font-sans font-bold tracking-wider">TAHMİN</div>
      <div>ayrılış {min}. dk</div>
      <div className={o2 < 60 ? 'text-holly' : ''}>O₂ {o2}</div>
      <div className="text-frost/60">{s.mission.departed ? 'ayrıldı' : 'en iyi plan'}</div>
    </div>
  )
}

/* ---------- front-of-art elements ---------- */

function CeilingClock() {
  const s = useMission((st) => st.state)
  return (
    <div className="flex h-full flex-col items-center justify-center text-center" aria-live="polite">
      <div className="text-[12px] font-bold tracking-[0.35em] text-ice">🎄 AURORA-26 · GÖREV KONTROL</div>
      <div className="num text-[27px] font-semibold text-frost drop-shadow-[0_0_8px_rgba(155,231,255,0.6)]">{formatUtc(simTime(s))}</div>
    </div>
  )
}

function Ticker() {
  const log = useMission((st) => st.log)
  const last = log[log.length - 1]
  return (
    <div className="flex h-full items-center justify-center gap-2 overflow-hidden text-[12px]">
      <span className="font-bold tracking-widest text-ice">OLAY</span>
      <AnimatePresence mode="wait">
        <motion.span
          key={last?.id}
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -10, opacity: 0 }}
          className={`truncate ${last?.kind === 'error' ? 'text-holly' : last?.kind === 'ok' ? 'text-pine' : 'text-frost/80'}`}
        >
          {last?.text}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

/** Room navbar on the dashboard band, split around the projector beam. */
function DashNav({ rooms }: { rooms: typeof ROOMS }) {
  const s = useMission((st) => st.state)
  const room = useMission((st) => st.room)
  const goRoom = useGoRoom()
  return (
    <div className="flex h-full gap-1.5">
      {rooms.map((r) => {
        const m = getModule(s, r.id)
        const st = m ? STATUS_STYLE[m.status] : null
        const ready = r.id === 'launch' && checkLaunch(s).ready && !s.mission.departed
        const active = room === r.id
        return (
          <button
            key={r.id}
            onClick={() => goRoom(r.id)}
            aria-current={active ? 'page' : undefined}
            title={r.label}
            className={`dash-key relative flex flex-1 flex-col items-center justify-center rounded-md text-[10px] font-bold leading-none transition ${
              active ? 'dash-key-active text-gold' : 'text-frost/85 hover:text-frost'
            } ${ready ? 'animate-pulse text-gold' : ''}`}
          >
            <span className="text-[15px] leading-none">{r.icon}</span>
            <span className="mt-0.5 truncate">{r.label.split(' ')[0]}</span>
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
      aria-label={open ? 'Miku sohbetini kapat' : 'Miku ile konuş'}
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
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 3, repeat: Infinity }} className="flex flex-col items-center gap-2 transition group-hover:scale-105">
            <div className="opacity-90 drop-shadow-[0_0_24px_rgba(155,231,255,0.9)]">
              <NovaAvatar size={110} />
            </div>
            <div className="text-[13px] font-bold tracking-[0.4em] text-ice drop-shadow-[0_0_6px_rgba(155,231,255,0.8)]">Miku</div>
          </motion.div>
        )}
      </div>
      {!open && !compact && (
        <motion.span
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-ice/60 bg-void/70 px-3 py-1 text-[12px] text-ice shadow-[0_0_12px_rgba(155,231,255,0.5)]"
        >
          {unread > 0 ? `💬 ${unread} yeni mesaj · dokun` : '💬 Miku ile konuş'}
        </motion.span>
      )}
    </button>
  )
}

/* ---------- stage ---------- */

export function Cockpit() {
  const host = useRef<HTMLDivElement>(null)
  const scale = useStageScale(host)
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const departed = useMission((st) => st.state.mission.departed)
  const novaCount = useMission((st) => st.messages.filter((m) => m.from === 'nova').length)
  // Deep links for demos: ?room=power&chat=1
  const [chatOpen, setChatOpen] = useState(() => new URLSearchParams(location.search).get('chat') === '1')
  const [seen, setSeen] = useState(0)

  useEffect(() => {
    closeChat = () => setChatOpen(false)
  }, [])

  const meta = roomById(room)
  const roomOpen = room !== 'hab' && !!meta
  const windowBusy = chatOpen || roomOpen
  const unread = chatOpen ? 0 : novaCount - seen

  const toggleChat = () => {
    setChatOpen((o) => !o)
    setSeen(novaCount)
  }

  useEffect(() => {
    const r = new URLSearchParams(location.search).get('room')
    if (r && roomById(r)) setRoom(r)
  }, [setRoom])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]')) return
      if (chatOpen) setChatOpen(false)
      else if (roomOpen) setRoom('hab')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [roomOpen, chatOpen, setRoom])

  const navRooms = ROOMS.filter((r) => r.id !== 'hab')

  return (
    <div ref={host} className="fixed inset-0 overflow-hidden bg-void">
      <div className="absolute left-1/2 top-1/2" style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}>
        <h1 className="sr-only">Aurora-26 görev kontrol kokpiti</h1>

        {/* layer 0: space */}
        <SpaceBackdrop />

        {/* layer 1: everything shown on window glass or on screens, behind the artwork */}
        <AnimatePresence>
          {windowBusy && (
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
        {!windowBusy && (
          <At r={RECTS.ticker}>
            <Ticker />
          </At>
        )}
        <AnimatePresence mode="wait">
          {windowBusy && (
            <motion.section
              key={chatOpen ? 'chat' : room}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="absolute flex flex-col"
              style={rectStyle(RECTS.windowSafe)}
              aria-label={chatOpen ? 'Miku sohbet' : meta?.label}
            >
              <div className="mb-2 flex items-center justify-between text-[12px]">
                {/* In chat the card below carries Miku's header, so the window shows only its controls. */}
                <span className="font-bold tracking-[0.3em] text-ice">{chatOpen ? '' : `${meta!.icon} ${meta!.label.toLocaleUpperCase('tr-TR')}`}</span>
                <div className="flex gap-2">
                  {chatOpen && roomOpen && (
                    <button onClick={() => setChatOpen(false)} className="rounded border border-ice/40 px-2 py-0.5 hover:bg-ice/10">
                      ← {meta!.label}
                    </button>
                  )}
                  <button
                    onClick={() => (chatOpen ? setChatOpen(false) : setRoom('hab'))}
                    className="rounded border border-ice/40 px-2 py-0.5 hover:bg-ice/10"
                    aria-label="Kapat"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="holo-scroll min-h-0 flex-1 overflow-y-auto pr-1">
                {chatOpen ? <NovaChat fill /> : room === 'launch' ? <LaunchView /> : <RoomView roomId={room} />}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        <QuadScreen quad={SCREENS.left} w={240} h={150} label="Modül durumları">
          <ModuleScreen />
        </QuadScreen>
        <QuadScreen quad={SCREENS.center} w={360} h={128} label="Kaynaklar">
          <ResourceScreen />
        </QuadScreen>
        <QuadScreen quad={SCREENS.right} w={240} h={130} label="Robot bataryaları">
          <BotScreen />
        </QuadScreen>
        <QuadScreen quad={SCREENS.farLeft} w={120} h={100} label="Mürettebat">
          <CrewScreen />
        </QuadScreen>
        <QuadScreen quad={SCREENS.farRight} w={120} h={100} label="Ayrılış tahmini">
          <ForecastScreen />
        </QuadScreen>

        {/* layer 2: the artwork (windows and screen interiors are transparent) */}
        <img src="/cockpit.webp" alt="" width={STAGE_W} height={STAGE_H} className="pointer-events-none absolute inset-0 select-none" draggable={false} />

        {/* layer 3: things physically inside the cockpit */}
        <At r={RECTS.ceiling}>
          <CeilingClock />
        </At>
        <nav aria-label="Odalar">
          <At r={RECTS.navLeft}>
            <DashNav rooms={navRooms.slice(0, 3)} />
          </At>
          <At r={RECTS.navRight}>
            <DashNav rooms={navRooms.slice(3)} />
          </At>
        </nav>
        <At r={RECTS.holo} className="z-10">
          <NovaHologram open={chatOpen} unread={unread} onToggle={toggleChat} compact={windowBusy} />
        </At>
        <At r={RECTS.pad} className="z-10 flex items-center justify-center">
          <button
            onClick={toggleChat}
            aria-label="Miku projektörü: sohbeti aç/kapat"
            className={`rounded-full px-3 py-1 text-[11px] font-bold tracking-[0.3em] transition ${
              windowBusy ? 'border border-ice/60 bg-void/70 text-ice shadow-[0_0_14px_rgba(155,231,255,0.6)] hover:bg-ice/15' : 'h-full w-full text-transparent'
            }`}
          >
            {windowBusy && (
              <span className="flex items-center gap-1.5">
                {chatOpen ? '✕' : <NovaAvatar size={18} />} Miku{!chatOpen && unread > 0 ? ` · ${unread}` : ''}
              </span>
            )}
          </button>
        </At>
      </div>

      {departed && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="holo-scroll fixed inset-0 z-40 overflow-y-auto bg-void/70 p-6 backdrop-blur-sm">
          <div className="mx-auto max-w-5xl">
            <Celebration />
          </div>
        </motion.div>
      )}

      <div className="rotate-hint fixed inset-0 z-50 hidden place-items-center bg-void/95 p-8 text-center text-frost">
        <div>
          <div className="text-5xl">📱↻</div>
          <p className="mt-4 text-lg font-semibold">Kokpit için cihazı yatay çevirin</p>
          <p className="mt-1 text-sm text-frost/60">Aurora-26 geniş ekranda en iyi görünür.</p>
        </div>
      </div>
    </div>
  )
}
