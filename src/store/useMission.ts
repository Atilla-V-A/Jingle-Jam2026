import { create } from 'zustand'
import { afterActionText, introText } from '../nova/advisor'
import { askNova } from '../nova/chat'
import { applyAction, createInitialState, depart as departState, formatUtc, getAction, getBot, simTime, validateAction } from '../sim/engine'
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
  setRoom: (room: string) => void
  setSkipMinigames: (v: boolean) => void
  run: (botId: string, actionId: string) => Validation
  undo: () => void
  reset: () => void
  depart: () => boolean
  ask: (text: string) => Promise<void>
  novaSay: (text: string, gotoRoom?: string) => void
}

let seq = 0
const nextId = () => ++seq

function freshMessages(s: SimState): ChatMessage[] {
  return [{ id: nextId(), from: 'nova', text: introText(s), gotoRoom: 'power', source: 'rules' }]
}

export const useMission = create<MissionStore>((set, get) => {
  const initial = createInitialState()
  return {
    state: initial,
    history: [],
    log: [{ id: nextId(), time: formatUtc(simTime(initial)), text: 'Görev kontrol bağlantısı kuruldu.', kind: 'info' }],
    messages: freshMessages(initial),
    room: 'hab',
    lastDelta: null,
    novaThinking: false,
    skipMinigames: false,

    setRoom: (room) => set({ room }),
    setSkipMinigames: (skipMinigames) => set({ skipMinigames }),

    run: (botId, actionId) => {
      const { state } = get()
      const v = validateAction(state, botId, actionId)
      const time = formatUtc(simTime(state))
      const bot = getBot(state, botId)?.name ?? botId
      const action = getAction(state, actionId)?.name ?? actionId
      if (!v.ok) {
        set((st) => ({
          log: [...st.log, { id: nextId(), time, kind: 'error', text: `Reddedildi: ${bot} → "${action}". ${v.reasons.join(' ')}` }],
        }))
        return v
      }
      const { state: next, delta } = applyAction(state, botId, actionId)
      set((st) => ({
        state: next,
        history: [...st.history, state],
        lastDelta: delta,
        log: [...st.log, { id: nextId(), time, kind: 'ok', text: `${bot} → "${action}" (${delta.minutes} dk)` }],
        messages: [...st.messages, { id: nextId(), from: 'nova', text: afterActionText(state, next, delta), source: 'rules' }],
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
        log: [...st.log, { id: nextId(), time: formatUtc(simTime(prev)), kind: 'info', text: 'Son komut geri alındı.' }],
        messages: [...st.messages, { id: nextId(), from: 'nova', text: 'Son komutu geri aldım. Kaynaklar ve saat önceki duruma döndü.', source: 'rules' }],
      }))
    },

    reset: () => {
      const s = createInitialState()
      set({
        state: s,
        history: [],
        lastDelta: null,
        room: 'hab',
        log: [{ id: nextId(), time: formatUtc(simTime(s)), kind: 'info', text: 'Simülasyon sıfırlandı.' }],
        messages: freshMessages(s),
      })
    },

    depart: () => {
      const { state } = get()
      try {
        const next = departState(state)
        set((st) => ({
          state: next,
          history: [...st.history, state],
          log: [...st.log, { id: nextId(), time: formatUtc(simTime(next)), kind: 'ok', text: 'Kapsül ayrıldı! Dünya\'ya dönüş başladı.' }],
        }))
        return true
      } catch {
        return false
      }
    },

    novaSay: (text, gotoRoom) =>
      set((st) => ({ messages: [...st.messages, { id: nextId(), from: 'nova', text, gotoRoom, source: 'rules' }] })),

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
