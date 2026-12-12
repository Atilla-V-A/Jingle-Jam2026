import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { roomById } from '../rooms'
import { useMission } from '../store/useMission'

const CHIPS = ['Durum raporu', 'Sıradaki görev?', 'Fast mı Eco mu?', 'İletişim gerekli mi?', 'Fırlatmaya hazır mıyız?']

export function NovaAvatar({ size = 48 }: { size?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-hidden>
      <motion.div
        className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_35%_35%,#dff6ff,#9be7ff_35%,#1a5d8f_70%,#0b1630)] shadow-[0_0_24px_rgba(155,231,255,0.6)]"
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      />
      {/* tiny Santa hat */}
      <svg viewBox="0 0 40 30" className="absolute -right-1 -top-3" style={{ width: size * 0.6 }}>
        <path d="M4 26 Q16 -4 34 8 L28 26 Z" fill="#ff4d6d" />
        <rect x="2" y="23" width="30" height="6" rx="3" fill="#fff" />
        <circle cx="35" cy="8" r="4" fill="#fff" />
      </svg>
    </div>
  )
}

export function NovaChat({ compact = false }: { compact?: boolean }) {
  const messages = useMission((st) => st.messages)
  const thinking = useMission((st) => st.novaThinking)
  const ask = useMission((st) => st.ask)
  const room = useMission((st) => st.room)
  const setRoom = useMission((st) => st.setRoom)
  const [input, setInput] = useState('')
  const [llm, setLlm] = useState<{ llm: boolean; model: string | null } | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/nova')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setLlm(d ?? { llm: false, model: null }))
      .catch(() => alive && setLlm({ llm: false, model: null }))
    return () => {
      alive = false
    }
  }, [])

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
    <section className={`panel flex flex-col ${compact ? 'h-[22rem]' : 'h-[34rem]'}`} aria-label="NOVA sohbet">
      <div className="flex items-center gap-3 border-b border-line px-4 py-3">
        <NovaAvatar size={compact ? 32 : 40} />
        <div>
          <div className="font-bold tracking-wide text-ice">NOVA</div>
          <div className="text-xs text-frost/60">Yerel yapay zekâ çekirdeği · öneri verir, karar sizin</div>
        </div>
        {llm && (
          <span
            className={`ml-auto rounded-full border px-2 py-0.5 text-[10px] ${llm.llm ? 'border-pine/50 text-pine' : 'border-amber/50 text-amber'}`}
            title={llm.llm ? `Serbest sohbet: ${llm.model}` : 'LLM anahtarı yok; NOVA kural motoruyla cevap veriyor'}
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
            NOVA düşünüyor<span className="blink">…</span>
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
            NOVA'ya mesaj
          </label>
          <input
            id="nova-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={500}
            placeholder="NOVA'ya sor: oksijen yeter mi?"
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
