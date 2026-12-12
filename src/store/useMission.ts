import { create } from 'zustand'
import { afterActionText, introText, nextStop, rulesText } from '../nova/advisor'
import { askNova } from '../nova/chat'
import {
  applyAction,
  applyTravel,
  createInitialState,
  depart as departState,
  formatUtc,
  getAction,
  getBot,
  jobsDone,
  roomName,
  simTime,
  validateAction,
  validateTravel,
} from '../sim/engine'
import type { ActionDelta, SimState, Validation } from '../sim/types'

export interface ChatMessage {
  id: number
  from: 'nova' | 'user'
  text: string
  gotoRoom?: string
  source?: 'rules' | 'llm' | 'offline'
}

export interface LogEntry {
  id: number
  time: string
  text: string
  kind: 'ok' | 'error' | 'info'
}

interface MissionStore {
  state: SimState
  history: SimState[]
  log: LogEntry[]
  messages: ChatMessage[]
  room: string
  lastDelta: ActionDelta | null
  novaThinking: boolean
  skipMinigames: boolean
  storySeen: boolean
  /** the cockpit tour (what each screen means) was shown or skipped this game */
  tourSeen: boolean
  /** every job is done and ELF-1 has been to the observation deck since: now the console (separation) is next */
  deckAfterJobs: boolean
  setRoom: (room: string) => void
  setSkipMinigames: (v: boolean) => void
  dismissStory: () => void
  dismissTour: () => void
  run: (botId: string, actionId: string) => Validation
  /** Move ELF-1 to a room (shortest corridor route). Costs sim minutes and O₂. */
  travel: (roomId: string) => Validation
  undo: () => void
  reset: () => void
  depart: () => boolean
  ask: (text: string) => Promise<void>
  novaSay: (text: string, gotoRoom?: string) => void
}

let seq = 0
const nextId = () => ++seq

function freshMessages(s: SimState): ChatMessage[] {
  // rules first (what moving costs), and only then the way to the console
  return [
    { id: nextId(), from: 'nova', text: rulesText(s), source: 'rules' },
    { id: nextId(), from: 'nova', text: introText(s), gotoRoom: 'launch', source: 'rules' },
  ]
}

export const useMission = create<MissionStore>((set, get) => {
  const initial = createInitialState()
  return {
    state: initial,
    history: [],
    log: [{ id: nextId(), time: formatUtc(simTime(initial)), text: 'Mission control link established.', kind: 'info' }],
    messages: freshMessages(initial),
    room: 'hab',
    lastDelta: null,
    novaThinking: false,
    skipMinigames: false,
    storySeen: false,
    tourSeen: false,
    deckAfterJobs: false,

    setRoom: (room) => set((st) => ({ room, deckAfterJobs: st.deckAfterJobs || (room === 'observe' && jobsDone(st.state)) })),
    setSkipMinigames: (skipMinigames) => set({ skipMinigames }),
    dismissStory: () => set({ storySeen: true }),
    dismissTour: () => set({ tourSeen: true }),

    run: (botId, actionId) => {
      const { state } = get()
      const v = validateAction(state, botId, actionId)
      const time = formatUtc(simTime(state))
      const bot = getBot(state, botId)?.name ?? botId.toUpperCase()
      const action = getAction(state, actionId)?.name ?? actionId
      if (!v.ok) {
        set((st) => ({
          log: [...st.log, { id: nextId(), time, kind: 'error', text: `Rejected: ${bot} → "${action}". ${v.reasons.join(' ')}` }],
        }))
        return v
      }
      const { state: next, delta } = applyAction(state, botId, actionId)
      set((st) => ({
        state: next,
        history: [...st.history, state],
        lastDelta: delta,
        log: [...st.log, { id: nextId(), time, kind: 'ok', text: `${bot} → "${action}" (${delta.minutes} min)` }],
        messages: [...st.messages, { id: nextId(), from: 'nova', text: afterActionText(state, next, delta), source: 'rules' }],
      }))
      return v
    },

    travel: (roomId) => {
      const { state } = get()
      const v = validateTravel(state, roomId)
      const time = formatUtc(simTime(state))
      if (!v.ok) {
        set((st) => ({ log: [...st.log, { id: nextId(), time, kind: 'error', text: `Can't move: ${v.reasons.join(' ')}` }] }))
        return v
      }
      const { state: next, delta } = applyTravel(state, roomId)
      set((st) => ({
        state: next,
        history: [...st.history, state],
        // Moving is shown by the door; it only goes to the mission log, not into Miku's chat.
        log: [...st.log, { id: nextId(), time, kind: 'info', text: `ELF-1 → ${roomName(next, roomId)} (${delta.minutes} min)` }],
      }))
      return v
    },

    undo: () => {
      const { history, state } = get()
      const prev = history[history.length - 1]
      if (!prev || state.mission.departed) return
      set((st) => ({
        state: prev,
        history: st.history.slice(0, -1),
        lastDelta: null,
        log: [...st.log, { id: nextId(), time: formatUtc(simTime(prev)), kind: 'info', text: 'Last command undone.' }],
        messages: [
          ...st.messages,
          { id: nextId(), from: 'nova', text: 'I undid the last command. Clock, location and resources are back where they were.', source: 'rules' },
        ],
      }))
    },

    reset: () => {
      const s = createInitialState()
      set({
        state: s,
        history: [],
        lastDelta: null,
        room: 'hab',
        log: [{ id: nextId(), time: formatUtc(simTime(s)), kind: 'info', text: 'Simulation reset.' }],
        messages: freshMessages(s),
        storySeen: false,
        tourSeen: false,
        deckAfterJobs: false,
      })
    },

    depart: () => {
      const { state } = get()
      try {
        const next = departState(state)
        set((st) => ({
          state: next,
          history: [...st.history, state],
          log: [...st.log, { id: nextId(), time: formatUtc(simTime(next)), kind: 'ok', text: 'Capsule separated! Heading home to Earth.' }],
        }))
        return true
      } catch {
        return false
      }
    },

    novaSay: (text, gotoRoom) => set((st) => ({ messages: [...st.messages, { id: nextId(), from: 'nova', text, gotoRoom, source: 'rules' }] })),

    ask: async (text) => {
      const trimmed = text.trim()
      if (!trimmed) return
      const history = get()
        .messages.slice(-6)
        .map((m) => ({ role: m.from === 'user' ? ('user' as const) : ('assistant' as const), content: m.text }))
      set((st) => ({ messages: [...st.messages, { id: nextId(), from: 'user', text: trimmed }], novaThinking: true }))
      const reply = await askNova(get().state, trimmed, history)
      set((st) => ({
        novaThinking: false,
        messages: [...st.messages, { id: nextId(), from: 'nova', text: reply.text, gotoRoom: reply.gotoRoom, source: reply.source }],
      }))
    },
  }
})

/**
 * Where the next step happens, for the red arrows: a location id, or 'observe' (the deck) once every job is done
 * and ELF-1 has not been to the deck yet. After the deck, the cockpit console (separation) is next.
 */
export const useNextStop = () => useMission((st) => (jobsDone(st.state) && !st.state.mission.departed && !st.deckAfterJobs ? 'observe' : nextStop(st.state)))
