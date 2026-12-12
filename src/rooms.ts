import type { ModuleStatus } from './sim/types'

export interface RoomMeta {
  /** View id (what the window shows). */
  id: string
  /** Physical station room ELF-1 must be in for these tasks (see station_map in space_station.json). */
  location: string
  label: string
  icon: string
  blurb: string
  actions: string[]
}

/** Views. 'hab' is the empty cockpit; 'launch' is the cockpit console (its own tasks + separation). */
export const ROOMS: RoomMeta[] = [
  { id: 'hab', location: 'hab', label: 'Cockpit', icon: '🛰️', blurb: "Crew safe zone and Miku's core.", actions: [] },
  { id: 'power', location: 'power', label: 'Power Core', icon: '⚡', blurb: 'Power distribution. The root of every other repair.', actions: ['scan', 'power_fix'] },
  { id: 'life', location: 'life', label: 'Life Support', icon: '🫧', blurb: 'CO₂ scrubbing and the oxygen loop. Dead end off the Power Core.', actions: ['life_fast', 'life_eco'] },
  { id: 'attitude', location: 'attitude', label: 'Navigation', icon: '🧭', blurb: 'Attitude control: the capsule needs the right angle to separate safely.', actions: ['attitude_fix', 'calibrate'] },
  { id: 'dock', location: 'dock', label: 'Capsule Port', icon: '🔒', blurb: 'The release clamp holding the capsule to the station. Dead end past Navigation.', actions: ['dock_fix', 'verify'] },
  { id: 'observe', location: 'hab', label: 'Observation', icon: '🔭', blurb: 'Panorama deck next to the cockpit: big windows, a telescope and a quiet seat.', actions: [] },
  { id: 'launch', location: 'hab', label: 'Console', icon: '🎄', blurb: 'Cockpit console: diagnosis, family comms and separation.', actions: ['diagnose', 'comms_fix'] },
]

export const roomById = (id: string) => ROOMS.find((r) => r.id === id)

export const STATUS_STYLE: Record<ModuleStatus, { label: string; text: string; bg: string; dot: string; icon: string }> = {
  critical: { label: 'CRITICAL', text: 'text-holly', bg: 'bg-holly/15 border-holly/60', dot: 'bg-holly', icon: '⛔' },
  degraded: { label: 'DEGRADED', text: 'text-amber', bg: 'bg-amber/15 border-amber/60', dot: 'bg-amber', icon: '⚠️' },
  blocked: { label: 'LOCKED', text: 'text-violet', bg: 'bg-violet/15 border-violet/60', dot: 'bg-violet', icon: '🔒' },
  nominal: { label: 'FIXED', text: 'text-pine', bg: 'bg-pine/15 border-pine/60', dot: 'bg-pine', icon: '✅' },
}

export const BOT_STYLE: Record<string, { color: string; emoji: string; role: string }> = {
  spark: { color: 'text-gold', emoji: '⚡', role: 'Electrical & power' },
  patch: { color: 'text-pine', emoji: '🔧', role: 'Mechanical & life support' },
  scout: { color: 'text-ice', emoji: '🔭', role: 'Scanning & calibration' },
}

/** NOVA runs some tasks itself (required_skill: null). */
export const NOVA_STYLE = { color: 'text-ice', emoji: '🤖', role: 'Station AI' }
