import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { goTo } from '../nav'
import { roomById } from '../rooms'
import { novaMood } from '../nova/mood'
import { useNovaStatus } from '../nova/useNovaStatus'
import { setVoiceOn, speak, stopSpeaking, useVoice, voiceSupported } from '../nova/voice'
import { useMission } from '../store/useMission'

export const CHIPS = ['Status report', 'What next?', 'Fast or eco?', 'Is comms needed?', 'Ready to separate?']

/** NOVA's face, cut from the same animated hologram (follows her mood). Falls back to a glowing orb. */
export function NovaAvatar({ size = 48 }: { size?: number }) {
  const mood = useMission((st) => novaMood(st.state))
  const [ok, setOk] = useState(true)
  // Face centre in the 380×360 video crop is about (190, 122).
  const w = size * 2.4
  const h = (w * 360) / 380
  const pos = { width: w, height: h, left: size / 2 - (190 * w) / 380, top: size / 2 - (122 * w) / 380 }
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border bg-[#071a2c] ${
        mood === 'tense' ? 'border-holly/70 shadow-[0_0_14px_rgba(255,77,109,0.55)]' : 'border-ice/60 shadow-[0_0_14px_rgba(155,231,255,0.55)]'
      }`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      {ok ? (
        (['calm', 'tense'] as const).map((m) => (
          <img
            key={m}
            src={`/nova-${m}.webp`}
            alt=""
            onError={() => setOk(false)}
            draggable={false}
            className={`absolute max-w-none transition-opacity duration-700 ${mood === m ? 'opacity-100' : 'opacity-0'}`}
            style={pos}
          />
        ))
      ) : (
        <motion.div
          className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_35%,#dff6ff,#9be7ff_35%,#1a5d8f_70%,#0b1630)]"
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />
      )}
    </div>
  )
}

/** big: the large hologram version in the cockpit (bigger avatar and text, no panel background). */
export function NovaChat({ compact = false, fill = false, big = false }: { compact?: boolean; fill?: boolean; big?: boolean }) {
  const messages = useMission((st) => st.messages)
  const thinking = useMission((st) => st.novaThinking)
  const ask = useMission((st) => st.ask)
  const room = useMission((st) => st.room)
  const [input, setInput] = useState('')
  const llm = useNovaStatus()
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, thinking])

  // Miku reads out each new message of hers while the chat is open (the open chat is the cockpit's big one).
  const voiceOn = useVoice((v) => v.on)
  const speaking = useVoice((v) => v.speaking)
  const lastSpoken = useRef(messages.length)
  useEffect(() => {
    if (messages.length > lastSpoken.current) {
      const m = messages[messages.length - 1]
      if (big && m.from === 'nova') speak(m.text)
    }
    lastSpoken.current = messages.length
  }, [messages, big])
  // Opening the big chat (a click on Miku) is a user gesture, so she can greet with her latest message.
  useEffect(() => {
    if (!big) return
    const last = [...useMission.getState().messages].reverse().find((m) => m.from === 'nova')
    if (last) speak(last.text)
    return () => stopSpeaking()
  }, [big])

  const shown = compact ? messages.slice(-3) : messages
  const send = (text: string) => {
    if (thinking) return
    void ask(text)
    setInput('')
  }

  return (
    <section className={`${big ? '' : 'panel'} flex flex-col ${fill ? 'h-full' : compact ? 'h-[22rem]' : 'h-[34rem]'}`} aria-label="Miku chat">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <motion.div
          animate={speaking ? { scale: [1, 1.08, 1] } : { scale: 1 }}
          transition={speaking ? { duration: 0.35, repeat: Infinity } : {}}
          className={speaking ? 'rounded-full shadow-[0_0_22px_rgba(155,231,255,0.9)]' : ''}
        >
          <NovaAvatar size={big ? 84 : compact ? 32 : 40} />
        </motion.div>
        <div>
          <div className={`font-bold tracking-wide text-ice ${big ? 'text-2xl' : ''}`}>
            Miku{speaking && <span className="ml-2 text-sm text-ice/70">♪ speaking</span>}
          </div>
          <div className="text-xs text-frost/60">Local AI core · suggests, you decide</div>
        </div>
        {big && voiceSupported() && (
          <button
            onClick={() => setVoiceOn(!voiceOn)}
            aria-pressed={voiceOn}
            className={`ml-auto rounded-full border px-3 py-1 text-[13px] ${voiceOn ? 'border-ice/60 text-ice' : 'border-line text-frost/50'}`}
            title={voiceOn ? 'Miku reads her messages aloud' : 'Miku is silent'}
          >
            {voiceOn ? '🔊 Voice on' : '🔇 Voice off'}
          </button>
        )}
        {llm && (
          <span
            className={`${big && voiceSupported() ? '' : 'ml-auto'} rounded-full border px-2 py-0.5 ${big ? 'mr-12 text-[12px]' : 'text-[10px]'} ${llm.llm ? 'border-pine/50 text-pine' : 'border-amber/50 text-amber'}`}
            title={llm.llm ? `Free chat: ${llm.model}` : 'No LLM key; Miku answers with her rule engine'}
          >
            {llm.llm ? '✨ free chat on' : '📡 rule mode'}
          </span>
        )}
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-3" aria-live="polite">
        <AnimatePresence initial={false}>
          {shown.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 leading-relaxed ${big ? 'text-[18px]' : 'text-sm'} ${
                  m.from === 'user' ? 'rounded-br-sm bg-ice/20 text-frost' : 'rounded-bl-sm border border-line bg-deep/80'
                }`}
              >
                {m.text}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {big && m.from === 'nova' && voiceSupported() && (
                    <button onClick={() => speak(m.text)} className="text-[12px] text-ice/70 hover:text-ice" aria-label="Read this message aloud">
                      ▶ listen
                    </button>
                  )}
                  {m.from === 'nova' && m.source === 'llm' && <span className="text-[10px] text-ice/70">✨ free chat</span>}
                  {m.from === 'nova' && m.source === 'offline' && <span className="text-[10px] text-amber">📡 offline mode</span>}
                  {m.gotoRoom && m.gotoRoom !== room && roomById(m.gotoRoom) && (
                    <button onClick={() => goTo(m.gotoRoom!)} className="rounded-full border border-ice/50 px-2.5 py-0.5 text-xs text-ice hover:bg-ice/10">
                      {roomById(m.gotoRoom)!.icon} go to {roomById(m.gotoRoom)!.label} →
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {thinking && (
          <div className="text-sm text-ice/80">
            Miku is thinking<span className="blink">…</span>
          </div>
        )}
      </div>

      <div className="border-t border-line px-3 py-2">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {CHIPS.map((c) => (
            <button
              key={c}
              onClick={() => send(c)}
              disabled={thinking}
              className={`shrink-0 rounded-full border border-line bg-deep text-frost/85 hover:border-ice disabled:opacity-50 ${big ? 'px-3.5 py-1.5 text-[14px]' : 'px-2.5 py-1 text-xs'}`}
            >
              {c}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(input)
          }}
          className="flex gap-2"
        >
          <label htmlFor="nova-input" className="sr-only">
            Message Miku
          </label>
          <input
            id="nova-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="Ask Miku: is there enough oxygen?"
            className={`flex-1 rounded-xl border border-line bg-void/70 px-3 placeholder:text-frost/40 focus:border-ice focus:outline-none ${big ? 'py-3 text-[17px]' : 'py-2 text-sm'}`}
          />
          <button
            type="submit"
            disabled={thinking || !input.trim()}
            className={`rounded-xl bg-ice font-bold text-void disabled:opacity-40 ${big ? 'px-6 text-base' : 'px-4 text-sm'}`}
          >
            Send
          </button>
        </form>
      </div>
    </section>
  )
}
