import { motion } from 'framer-motion'
import { useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { BOT_STYLE } from '../rooms'
import { getAction, getBot, getPartName } from '../sim/engine'
import { useMission } from '../store/useMission'
import { CalibrateDial } from './CalibrateDial'
import { Checklist } from './Checklist'
import { PartSwap } from './PartSwap'
import { ScanSweep } from './ScanSweep'
import { WireConnect } from './WireConnect'

export function MinigameModal({ botId, actionId, onClose }: { botId: string; actionId: string; onClose: () => void }) {
  const s = useMission((st) => st.state)
  const run = useMission((st) => st.run)
  const a = getAction(s, actionId)!
  const bot = getBot(s, botId)!
  const finished = useRef(false)
  const dialog = useRef<HTMLDivElement>(null)

  const complete = useCallback(() => {
    if (finished.current) return
    finished.current = true
    run(botId, actionId)
    onClose()
  }, [run, botId, actionId, onClose])

  useEffect(() => {
    dialog.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])

  const part = Object.keys(a.parts_required)[0]
  const partName = part ? getPartName(s, part) : 'parça'

  let game: React.ReactNode
  switch (actionId) {
    case 'scan':
      game = <ScanSweep onDone={complete} />
      break
    case 'power_fix':
      game = <WireConnect onDone={complete} title="Yeni sigorta takıldı; güç hattını yeniden bağlayın." />
      break
    case 'comms_fix':
      game = <WireConnect onDone={complete} title="Yeni veri kablosunun uçlarını bağlayın." />
      break
    case 'calibrate':
      game = <CalibrateDial onDone={complete} />
      break
    case 'verify':
      game = <Checklist onDone={complete} />
      break
    default:
      game = <PartSwap onDone={complete} part={partName} />
  }

  // Portal: the cockpit stage is CSS-transformed, which would trap a fixed overlay inside it.
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center bg-void/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mg-title"
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="panel w-full max-w-lg p-5 focus:outline-none"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <div className={`text-xs font-bold tracking-wider ${BOT_STYLE[botId].color}`}>
              {BOT_STYLE[botId].emoji} {bot.name} GÖREVDE
            </div>
            <h2 id="mg-title" className="text-xl font-bold">
              {a.name}
            </h2>
            <div className="num text-xs text-frost/60">
              Tamamlanınca: {a.duration_min} dk · −{a.energy_cost} enerji · −{a.battery_cost} batarya
              {part ? ` · −1 ${partName}` : ''}
            </div>
          </div>
          <button onClick={onClose} aria-label="Kapat" className="rounded-lg px-2 text-frost/60 hover:text-frost">
            ✕
          </button>
        </div>
        {game}
        <div className="mt-4 flex justify-between border-t border-line pt-3 text-xs">
          <button onClick={onClose} className="text-frost/60 underline">
            Vazgeç (kaynak harcanmaz)
          </button>
          <button onClick={complete} className="text-frost/60 underline">
            Oyunu atla, robota bırak →
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
