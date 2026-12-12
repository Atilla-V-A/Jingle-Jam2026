import { motion } from 'framer-motion'
import { useEffect, useMemo } from 'react'
import { NovaAvatar } from '../components/NovaChat'
import { GOALS } from '../minigames/MinigameModal'
import { goTo, useNav } from '../nav'
import { ROOMS } from '../rooms'
import { checkLaunch, getAction, getBot, validateAction } from '../sim/engine'
import { pickBot } from '../sim/planner'
import type { SimState } from '../sim/types'
import { sfx } from '../sound'
import { useMission } from '../store/useMission'
import { bestPlan, recommend } from './advisor'
import { speak, stopSpeaking } from './voice'

interface Choice {
  label: string
  detail: string
  actionId?: string
  botId?: string
  view?: string
  star?: boolean
}

const viewOf = (actionId: string) => ROOMS.find((r) => r.actions.includes(actionId))?.id

/** What Miku offers: her pick first, then up to two other jobs that can be done right now. */
export function nextChoices(s: SimState): { say: string; choices: Choice[] } {
  if (s.mission.departed) return { say: "We're on our way home. Nothing left to do but watch the Earth grow!", choices: [] }
  if (checkLaunch(s).ready && !recommend(s))
    return {
      say: "Everything's fixed and checked. I'm ready when you are: let's separate from the cockpit console!",
      choices: [{ label: '🚀 Go to the console and separate', detail: 'Cockpit · Console', view: 'launch', star: true }],
    }

  // her pick: the next task on the best route (travel is handled by the door on the way)
  const steps = bestPlan(s).plan.steps
  const nextTask = steps.find((st) => !('travelTo' in st)) as { actionId: string; botId: string } | undefined
  const rec = recommend(s)
  const choices: Choice[] = []
  if (nextTask) {
    const a = getAction(s, nextTask.actionId)!
    const view = viewOf(a.id)!
    choices.push({
      label: `▶ ${a.name}`,
      detail: `${ROOMS.find((r) => r.id === view)!.label} · ${a.required_skill === null ? 'I run it myself' : getBot(s, nextTask.botId)!.name} · ${a.duration_min} min`,
      actionId: a.id,
      botId: nextTask.botId,
      view,
      star: true,
    })
  }
  // other jobs that are possible right now
  for (const a of s.repair_actions) {
    if (choices.length >= 3) break
    if (a.id === nextTask?.actionId || s.completed_action_ids.includes(a.id)) continue
    if ((a.exclusive_with ?? []).some((x) => s.completed_action_ids.includes(x))) continue
    const bot = pickBot(s, a.id)
    if (!validateAction(s, bot, a.id).ok) continue
    const view = viewOf(a.id)
    if (!view) continue
    choices.push({
      label: `${a.name}${a.optional ? ' (optional)' : ''}`,
      detail: `${ROOMS.find((r) => r.id === view)!.label} · ${a.required_skill === null ? 'I run it myself' : getBot(s, bot)!.name} · ${a.duration_min} min`,
      actionId: a.id,
      botId: bot,
      view,
    })
  }
  const pick = nextTask ? getAction(s, nextTask.actionId)!.name : ''
  const say = nextTask
    ? `If I were you, I'd do "${pick}" next. ${rec?.kind === 'task' ? rec.why : ''} Pick one and I'll take you there.`
    : "Let me think... I don't see a job we can do right now."
  return { say, choices }
}

/** Miku's "What's next?" panel: she suggests, you pick, and the pick takes you to the room and starts the game. */
export function WhatsNext({ onClose }: { onClose: () => void }) {
  const s = useMission((st) => st.state)
  const { say, choices } = useMemo(() => nextChoices(s), [s])

  useEffect(() => {
    speak(say)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('keydown', esc)
      stopSpeaking()
    }
    // speak once when opened
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const choose = (c: Choice) => {
    sfx.ok()
    onClose()
    if (c.actionId && c.botId) useNav.setState({ autoPlay: { botId: c.botId, actionId: c.actionId } })
    if (c.view && !goTo(c.view)) useNav.setState({ autoPlay: null })
  }

  return (
    <motion.div
      role="dialog"
      aria-label="What's next? Miku's suggestions"
      initial={{ y: 300, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 300, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 200, damping: 24 }}
      className="fixed bottom-3 left-1/2 z-50 flex w-[min(940px,96vw)] -translate-x-1/2 items-end gap-3"
    >
      <div className="mb-3 hidden shrink-0 rounded-full shadow-[0_0_30px_rgba(155,231,255,0.6)] sm:block">
        <NovaAvatar size={150} />
      </div>
      <div className="panel mb-2 flex-1 p-4" style={{ borderColor: '#9be7ff', boxShadow: '0 0 30px rgba(155,231,255,0.25)' }}>
        <div className="flex items-start justify-between gap-3">
          <div className="text-[18px] font-bold text-ice">
            Miku <span className="text-[13px] font-normal text-frost/60">· What's next?</span>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded px-2 text-frost/60 hover:text-frost">
            ✕
          </button>
        </div>
        <p className="mt-1 text-[16px] leading-relaxed">{say}</p>
        <div className="mt-3 grid gap-2">
          {choices.map((c) => (
            <button
              key={c.label}
              onClick={() => choose(c)}
              className={`rounded-xl border px-3 py-2 text-left hover:border-ice ${c.star ? 'border-gold/70 bg-gold/10' : 'border-line bg-void/60'}`}
            >
              <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                <span>{c.label}</span>
                {c.star && <span className="shrink-0 rounded-full bg-gold/20 px-2 py-0.5 text-[11px] font-bold text-gold">★ my pick</span>}
              </div>
              <div className="num text-[12px] text-frost/60">{c.detail}</div>
              {c.actionId && GOALS[c.actionId] && <div className="text-[12px] text-ice/80">🎯 {GOALS[c.actionId]}</div>}
            </button>
          ))}
          <button onClick={onClose} className="rounded-xl border border-line bg-void/40 px-3 py-2 text-left text-[14px] text-frost/70 hover:border-ice">
            Not now
          </button>
        </div>
      </div>
    </motion.div>
  )
}
