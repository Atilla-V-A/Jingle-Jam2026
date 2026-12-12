import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { roomById } from '../rooms'
import { novaMood } from '../nova/mood'
import { useNovaStatus } from '../nova/useNovaStatus'
import { useMission } from '../store/useMission'

export const CHIPS = ['Durum raporu', 'Sıradaki görev?', 'Fast mı Eco mu?', 'İletişim gerekli mi?', 'Fırlatmaya hazır mıyız?']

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

export function NovaChat({ compact = false, fill = false }: { compact?: boolean; fill?: boolean }) {
  const messages = useMission((st) => st.messages)
  const thinking = useMission((st) => st.novaThinking)
  const ask = useMission((st) => st.ask)
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const [input, setInput] = useState('')
  const llm = useNovaStatus()
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, thinking])

  const shown = compact ? messages.slice(-3) : messages
  const send = (text: string) => {
    if (thinking) return
    void ask(text)
    setInput('')
  }

  return (
    <section className={`panel flex flex-col ${fill ? 'h-full' : compact ? 'h-[22rem]' : 'h-[34rem]'}`} aria-label="Miku sohbet">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <NovaAvatar size={compact ? 32 : 40} />
        <div>
          <div className="font-bold tracking-wide text-ice">Miku</div>
          <div className="text-xs text-frost/60">Yerel yapay zekâ çekirdeği · öneri verir, karar sizin</div>
        </div>
        {llm && (
          <span
            className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] ${llm.llm ? 'border-pine/50 text-pine' : 'border-amber/50 text-amber'}`}
            title={llm.llm ? `Serbest sohbet: ${llm.model}` : 'LLM anahtarı yok; Miku kural motoruyla cevap veriyor'}
          >
            {llm.llm ? '✨ serbest sohbet açık' : '📡 kural modu'}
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
                className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  m.from === 'user' ? 'rounded-br-sm bg-ice/20 text-frost' : 'rounded-bl-sm border border-line bg-deep/80'
                }`}
              >
                {m.text}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {m.from === 'nova' && m.source === 'llm' && <span className="text-[10px] text-ice/70">✨ serbest sohbet</span>}
                  {m.from === 'nova' && m.source === 'offline' && <span className="text-[10px] text-amber">📡 çevrimdışı mod</span>}
                  {m.gotoRoom && m.gotoRoom !== room && roomById(m.gotoRoom) && (
                    <button
                      onClick={() => setRoom(m.gotoRoom!)}
                      className="rounded-full border border-ice/50 px-2.5 py-0.5 text-xs text-ice hover:bg-ice/10"
                    >
                      {roomById(m.gotoRoom)!.icon} {roomById(m.gotoRoom)!.label} odasına git →
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {thinking && (
          <div className="text-sm text-ice/80">
            Miku düşünüyor<span className="blink">…</span>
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
              className="shrink-0 rounded-full border border-line bg-deep px-2.5 py-1 text-xs text-frost/85 hover:border-ice disabled:opacity-50"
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
            Miku'ya mesaj
          </label>
          <input
            id="nova-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="Miku'ya sor: oksijen yeter mi?"
            className="flex-1 rounded-xl border border-line bg-void/70 px-3 py-2 text-sm placeholder:text-frost/40 focus:border-ice focus:outline-none"
          />
          <button type="submit" disabled={thinking || !input.trim()} className="rounded-xl bg-ice px-4 text-sm font-bold text-void disabled:opacity-40">
            Gönder
          </button>
        </form>
      </div>
    </section>
  )
}
