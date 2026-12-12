import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { NovaAvatar } from '../components/NovaChat'
import { useNav } from '../nav'
import { WhatsNext } from '../nova/WhatsNext'
import { novaMood } from '../nova/mood'
import { sfx } from '../sound'
import { useMission } from '../store/useMission'
import { NextArrow } from '../station/NextMark'
import { advice, afterTask, CREW, crewById, crewInRoom, howAreYou, statusLine } from './crew'
import { Portrait, type Mood } from './Portrait'

/** Crew UI state: a short pop-up line, and the open conversation. */
interface CrewStore {
  popup: { id: string; text: string; key: number } | null
  talk: string | null
  /** Miku's "What's next?" panel is open */
  next: boolean
}
export const useCrew = create<CrewStore>(() => ({
  popup: null,
  // Dev only: ?next=1 opens Miku's "What's next?" on load.
  next: import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('next'),
  // Dev only: ?talk=crew_02 opens that conversation on load.
  talk: import.meta.env.DEV && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('talk') : null,
}))

/** A conversation opened by the dev link shows without its entrance animation (once). */
let instantTalk = !!useCrew.getState().talk

let popTimer: ReturnType<typeof setTimeout> | undefined
function pop(id: string, text: string) {
  clearTimeout(popTimer)
  useCrew.setState({ popup: { id, text, key: Date.now() } })
  sfx.pick()
  popTimer = setTimeout(() => useCrew.setState({ popup: null }), 8000)
}

const IDLE_MS = 70_000

/**
 * The three crew members: heads peeking up from the bottom edge, and a conversation with ready-made choices
 * when you click one of them. Each one speaks up on their own only on their own screen (Goku in the power
 * room, Frieren in life support, Saitama in navigation): a line about their own system the moment you come in, a line after a job done
 * there, and some encouragement when it has been quiet.
 */
export function CrewLayer() {
  const s = useMission((st) => st.state)
  const room = useMission((st) => st.room)
  const here = crewInRoom(room)
  const playing = useNav((n) => n.screenGame)
  const door = useNav((n) => n.door)
  const { popup, talk, next } = useCrew()
  const tense = novaMood(s) === 'tense'
  const doneCount = s.completed_action_ids.length
  const lastDone = useRef(doneCount)
  const busy = playing || !!door || !!talk || next || s.mission.departed

  // a new screen: the old screen's line goes; the crew member standing here says hello
  useEffect(() => {
    clearTimeout(popTimer)
    useCrew.setState({ popup: null })
    if (!here) return
    const t = setTimeout(() => {
      if (useCrew.getState().talk || useCrew.getState().next) return
      // the hello is about their own system, as it is right now
      const st = useMission.getState().state
      const c = crewById(here)!
      const pool = novaMood(st) === 'tense' ? c.tense : c.calm
      pop(c.id, statusLine(st, c.id) ?? pool[Math.floor(Math.random() * pool.length)])
    }, 300)
    return () => clearTimeout(t)
  }, [here])

  // after a task done on a crew member's screen: their line (after the win stamp and the look at Earth)
  useEffect(() => {
    if (doneCount > lastDone.current) {
      const id = s.completed_action_ids[s.completed_action_ids.length - 1]
      const t = setTimeout(() => {
        const who = crewInRoom(useMission.getState().room)
        if (!who) return
        const l = afterTask(useMission.getState().state, id, who)
        pop(l.id, l.text)
      }, 4800)
      lastDone.current = doneCount
      return () => clearTimeout(t)
    }
    lastDone.current = doneCount
  }, [doneCount, s.completed_action_ids])

  // when it has been quiet: encouragement (first one soon after the start)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setTimeout(
      () => {
        setTick((n) => n + 1)
        if (busy || !here || useCrew.getState().popup) return
        const c = crewById(here)!
        const pool = tense ? c.tense : c.calm
        pop(c.id, pool[Math.floor(Math.random() * pool.length)])
      },
      tick === 0 ? 12_000 : IDLE_MS,
    )
    return () => clearTimeout(t)
  }, [tick, busy, tense, here])

  if (s.mission.departed) return null
  const trayMood: Mood = tense ? 'worried' : 'happy'

  return (
    <>
      {/* heads peeking up from the bottom edge */}
      <AnimatePresence>
        {!playing && !talk && !next && (
          <motion.nav
            aria-label="Crew"
            initial={{ y: 80 }}
            animate={{ y: 0 }}
            exit={{ y: 80 }}
            className="fixed bottom-0 left-1/2 z-40 flex -translate-x-1/2 items-end gap-2"
          >
            <motion.button
              onClick={() => useCrew.setState({ next: true, popup: null })}
              whileHover={{ y: -4 }}
              className="relative mb-2 mr-2 flex items-center gap-2 rounded-full border-2 border-ice/70 bg-void/85 py-1 pl-1 pr-4 text-[15px] font-bold text-ice shadow-[0_0_18px_rgba(155,231,255,0.45)]"
              aria-label="What's next? Ask Miku for options"
            >
              <NovaAvatar size={36} />
              What's next?
              {/* always there: a reminder that Miku can be asked any time */}
              <NextArrow size={16} gap={2} gold />
            </motion.button>
            {CREW.map((c) => (
              <motion.button
                key={c.id}
                onClick={() => useCrew.setState({ talk: c.id, popup: null })}
                whileHover={{ y: -10 }}
                initial={{ y: 22 }}
                animate={{ y: 22 }}
                aria-label={`Talk to ${c.name}`}
                title={`Talk to ${c.name}`}
                className="relative h-[74px] w-[64px] overflow-hidden rounded-t-full border-2 border-b-0 bg-void/80"
                style={{ borderColor: c.color, boxShadow: `0 0 14px ${c.color}55` }}
              >
                <Portrait id={c.id} mood={trayMood} size={64} />
              </motion.button>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* pop-up line */}
      <AnimatePresence>
        {/* a crew member standing in this room speaks from a bubble by their head (RoomPage), not down here */}
        {popup && !busy && popup.id !== here && (
          <motion.button
            key={popup.key}
            onClick={() => useCrew.setState({ talk: popup.id, popup: null })}
            initial={{ y: 160, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 160, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22 }}
            className="fixed bottom-16 left-1/2 z-40 flex w-[min(560px,92vw)] -translate-x-1/2 items-end gap-3 text-left"
            aria-live="polite"
          >
            <Portrait id={popup.id} mood={tense ? 'worried' : 'happy'} size={96} className="shrink-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]" />
            <div className="panel relative mb-4 flex-1 px-4 py-3" style={{ borderColor: crewById(popup.id).color }}>
              <div className="text-[12px] font-bold tracking-wider" style={{ color: crewById(popup.id).color }}>
                {crewById(popup.id).name}
              </div>
              <div className="text-[15px] leading-snug">{popup.text}</div>
              <div className="mt-1 text-[11px] text-frost/50">click to talk</div>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>{talk && <Conversation key={talk} id={talk} />}</AnimatePresence>
      <AnimatePresence>{next && <WhatsNext onClose={() => useCrew.setState({ next: false })} />}</AnimatePresence>
    </>
  )
}

type Node = { kind: 'menu' } | { kind: 'say'; text: string; mood: Mood; back: 'menu' | 'story' } | { kind: 'story' }

/** Visual-novel style conversation with ready-made choices. */
function Conversation({ id }: { id: string }) {
  const s = useMission((st) => st.state)
  const c = crewById(id)
  const [node, setNode] = useState<Node>({ kind: 'menu' })
  const [greeted, setGreeted] = useState(false)
  const close = () => useCrew.setState({ talk: null })
  const tense = novaMood(s) === 'tense'
  const [instant] = useState(() => {
    const v = instantTalk
    instantTalk = false
    return v
  })

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  const say = (text: string, mood: Mood = 'happy', back: 'menu' | 'story' = 'menu') => {
    sfx.click()
    setGreeted(true)
    setNode({ kind: 'say', text, mood, back })
  }

  const choices: { label: string; act: () => void; disabled?: boolean; note?: string }[] =
    node.kind === 'story'
      ? [
          ...c.story.map((ch, i) => {
            const open = ch.unlock(s)
            return {
              label: `Chapter ${i + 1}: ${ch.title}`,
              act: () => say(ch.text, i === 1 ? 'neutral' : 'happy', 'story'),
              disabled: !open,
              note: open ? undefined : `🔒 ${ch.hint}`,
            }
          }),
          { label: '← Back', act: () => setNode({ kind: 'menu' }) },
        ]
      : node.kind === 'say'
        ? [
            { label: node.back === 'story' ? '← More chapters' : 'Go on…', act: () => setNode({ kind: node.back === 'story' ? 'story' : 'menu' }) },
            { label: 'Bye 👋', act: close },
          ]
        : [
            { label: 'Who are you?', act: () => say(c.intro) },
            { label: 'How are you holding up?', act: () => say(howAreYou(c, s), tense ? 'worried' : 'happy') },
            { label: 'Tell me your story', act: () => (setGreeted(true), setNode({ kind: 'story' })) },
            { label: c.special.q, act: () => say(c.special.a(s)) },
            { label: 'What should I do next?', act: () => say(advice(c, s), 'neutral') },
            { label: 'What will you do first at home?', act: () => say(c.home) },
            { label: 'Bye 👋', act: close },
          ]

  const mood: Mood = node.kind === 'say' ? node.mood : tense ? 'worried' : 'happy'
  const text =
    node.kind === 'say'
      ? node.text
      : node.kind === 'story'
        ? 'Which part? Some of it I only tell people who earned it.'
        : greeted
          ? 'What else do you want to talk about?'
          : greeting(c.name)

  return (
    <motion.div
      role="dialog"
      aria-label={`Talking to ${c.name}`}
      initial={instant ? false : { y: 300, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 300, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 24 }}
      className="fixed bottom-3 left-1/2 z-50 flex w-[min(940px,96vw)] -translate-x-1/2 items-end gap-2"
    >
      <motion.div key={mood} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="hidden shrink-0 sm:block">
        <Portrait id={id} mood={mood} size={190} className="drop-shadow-[0_10px_16px_rgba(0,0,0,0.7)]" />
      </motion.div>
      <div className="panel mb-2 flex-1 p-4" style={{ borderColor: c.color, boxShadow: `0 0 30px ${c.color}33` }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[18px] font-bold" style={{ color: c.color }}>
              {c.name}
            </div>
          </div>
          <button onClick={close} aria-label="Close" className="rounded px-2 text-frost/60 hover:text-frost">
            ✕
          </button>
        </div>
        <Typewriter key={text} text={text} />
        <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {choices.map((ch) => (
            <button
              key={ch.label}
              onClick={ch.act}
              disabled={ch.disabled}
              className="rounded-lg border border-line bg-void/60 px-3 py-1.5 text-left text-[14px] hover:border-ice disabled:cursor-not-allowed disabled:opacity-50"
            >
              ▸ {ch.label}
              {ch.note && <span className="ml-2 text-[11px] text-amber">{ch.note}</span>}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  )
}

const greeting = (name: string) => `Hey, it's ${name.split(' ')[0]}! Got a minute between repairs?`

/** Text that types itself out; click to show it all. */
function Typewriter({ text }: { text: string }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (n >= text.length) return
    const t = setTimeout(() => setN((v) => Math.min(text.length, v + 2)), 18)
    return () => clearTimeout(t)
  }, [n, text])
  return (
    <p className="mt-2 min-h-[72px] cursor-pointer text-[16px] leading-relaxed" onClick={() => setN(text.length)} aria-live="polite">
      <span aria-hidden>{text.slice(0, n)}</span>
      <span className="sr-only">{text}</span>
    </p>
  )
}
