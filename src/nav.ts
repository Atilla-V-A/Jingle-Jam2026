import { create } from 'zustand'
import { roomById } from './rooms'
import { playDoor } from './sound'
import { travelMinutes } from './sim/engine'
import { useMission } from './store/useMission'

/** Door transition shown while ELF-1 moves between station rooms. */
export interface DoorState {
  phase: 'closing' | 'opening'
  label: string
  minutes: number
  /** Dev preview: render already closed, without animating. */
  preview?: boolean
}

interface NavStore {
  door: DoorState | null
  /** Short-lived message, e.g. why a move was refused. */
  toast: string | null
  /** A mini-game is running on a screen in the cockpit (the camera leans in). */
  screenGame: boolean
  /** A task to start as soon as its room is on screen (set by Miku's "What's next?"). */
  autoPlay: { botId: string; actionId: string } | null
}

export const useNav = create<NavStore>(() => ({
  door: null,
  toast: null,
  screenGame: false,
  autoPlay: null,
}))

let toastTimer: ReturnType<typeof setTimeout> | undefined
export function showToast(text: string) {
  clearTimeout(toastTimer)
  useNav.setState({ toast: text })
  toastTimer = setTimeout(() => useNav.setState({ toast: null }), 4000)
}

/** Timings (ms): doors close, the page swaps behind them, doors open. */
export const DOOR_CLOSE = 380
const SWAP_AT = 430
const OPEN_AT = 520
const DONE_AT = 950

/**
 * Go to a view. Views in another physical room move ELF-1 there first (corridor minutes + O₂),
 * behind a door transition with a door sound. Views in the same room switch instantly.
 */
export function goTo(viewId: string): boolean {
  const mission = useMission.getState()
  const target = roomById(viewId)
  if (!target || useNav.getState().door) return false
  const here = mission.state.location
  // The observation deck is free to visit from anywhere: a look outside, ELF-1 stays where it is.
  if (viewId === 'observe') {
    if (mission.room !== 'observe') doorSwap(viewId, target.label, 0)
    return true
  }
  if (target.location === here) {
    // Cockpit and observation deck share a room but are separate pages: walk through the door, no corridor.
    if (viewId === 'observe' || mission.room === 'observe') doorSwap(viewId, target.label, 0)
    else mission.setRoom(viewId)
    return true
  }
  const minutes = travelMinutes(mission.state, target.location)
  const v = mission.travel(target.location)
  if (!v.ok) {
    showToast(`Can't move: ${v.reasons.join(' ')}`)
    return false
  }
  doorSwap(viewId, target.label, minutes ?? 0)
  return true
}

function doorSwap(viewId: string, label: string, minutes: number) {
  useNav.setState({ door: { phase: 'closing', label, minutes } })
  playDoor()
  setTimeout(() => useMission.getState().setRoom(viewId), SWAP_AT)
  setTimeout(
    () =>
      useNav.setState((n) => ({
        door: n.door && { ...n.door, phase: 'opening' },
      })),
    OPEN_AT,
  )
  setTimeout(() => useNav.setState({ door: null }), DONE_AT)
}

/** The page that shows a physical room. */
export const viewForLocation = (location: string) => (location === 'hab' ? 'hab' : location)
