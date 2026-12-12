import { checkLaunch, getAction, getBot, getModule, isDone, minutesLeft, oxygenRate, roomName, validateAction } from '../sim/engine'
import { pickBot, planRoute, type RoutePlan } from '../sim/planner'
import type { ActionDelta, SimState, TravelDelta } from '../sim/types'

/**
 * NOVA's rule-based brain. Every number comes from the route planner, so NOVA never guesses.
 * All player-facing wording lives here: edit freely.
 */

export { pickBot }

const lifeDone = (s: SimState) => isDone(s, 'life_fast') || isDone(s, 'life_eco')

export interface Projection {
  label: string
  plan: RoutePlan
  minutes: number
  energy: number
  oxygen: number
  launchReady: boolean
}

function project(label: string, plan: RoutePlan): Projection {
  return {
    label,
    plan,
    minutes: plan.departAt,
    energy: plan.final.resources.energy_units,
    oxygen: plan.final.resources.oxygen_units,
    launchReady: plan.ready,
  }
}

/** Best overall plan from here (planner picks fast or eco, whichever works and departs earlier). */
export function bestPlan(s: SimState): Projection {
  return project('Best route', planRoute(s, { life: 'any' }))
}

export function compareLife(s: SimState): { fast: Projection; eco: Projection } | null {
  if (lifeDone(s)) return null
  return {
    fast: project('Fast filter', planRoute(s, { life: 'life_fast' })),
    eco: project('Eco filter', planRoute(s, { life: 'life_eco' })),
  }
}

export type Recommendation = { kind: 'travel'; to: string; why: string } | { kind: 'task'; actionId: string; botId: string; roomId: string; why: string }

const WHY: Record<string, string> = {
  diagnose: "Several alarms at once. Let's find the root cause before sending anyone anywhere.",
  scan: 'Power is the root cause: everything else needs it. SCOUT has to find the burnt fuse bay first.',
  power_fix: 'The scan found the bay. Swap the fuse and reconnect the bus: life support and navigation both need power.',
  life_fast: 'Power is back. Fix life support now: every minute it stays broken costs 2 O₂ instead of 0.5.',
  life_eco: 'Power is back. Fix life support now: every minute it stays broken costs 2 O₂ instead of 0.5.',
  attitude_fix: "The capsule can't separate safely while the attitude control board is dead.",
  calibrate: 'New board is in; the gyroscope still reads 12° off. SCOUT has to zero it.',
  dock_fix: 'Attitude is verified, so the release clamp can be fixed now.',
  verify: 'All four systems are fixed. Run the final capsule check.',
  comms_fix: 'Optional: families can watch the trip home live. Costs time and energy.',
}

export function recommend(s: SimState): Recommendation | null {
  if (s.mission.departed) return null
  const next = bestPlan(s).plan.steps[0]
  if (!next) return null
  if ('travelTo' in next) {
    const after = bestPlan(s).plan.steps[1]
    const reason =
      after && !('travelTo' in after)
        ? `Next job is "${getAction(s, after.actionId)!.name}" in ${roomName(s, next.travelTo)}.`
        : checkLaunch({ ...s, location: next.travelTo }).ready
          ? 'Everything is fixed. Separation is authorized from the cockpit.'
          : ''
    return { kind: 'travel', to: next.travelTo, why: reason }
  }
  const a = getAction(s, next.actionId)!
  return { kind: 'task', actionId: a.id, botId: next.botId, roomId: a.room_id, why: WHY[a.id] ?? '' }
}

/** Room the next recommended step happens in (for "go to room" buttons). */
export function recommendedRoom(s: SimState): string | undefined {
  const r = recommend(s)
  return r ? (r.kind === 'travel' ? r.to : r.roomId) : undefined
}

/** Where the next step happens (a location id): the recommended room, or the cockpit when only separation is left. */
export function nextStop(s: SimState): string | undefined {
  if (s.mission.departed) return undefined
  return recommendedRoom(s) ?? (checkLaunch(s).ready ? s.launch_requirements.launch_room : undefined)
}

/** Soft warnings. NOVA warns; the human decides. */
export function warnings(s: SimState): string[] {
  if (s.mission.departed) return []
  const out: string[] = []
  const best = bestPlan(s)
  if (!best.launchReady) {
    out.push('⛔ No route gets the crew home from here: time, energy or oxygen runs out. Undo or reset.')
    return out
  }
  const spare = s.mission.departure_deadline_min - best.minutes
  if (spare < 20) out.push(`⚠ Tight on time: even the best route leaves only ${spare} spare minutes.`)
  if (best.oxygen < 90) out.push(`⚠ Tight on oxygen: ${best.oxygen} left at departure on the best route (minimum 60).`)
  if (best.energy < 40) out.push(`⚠ Tight on energy: ${best.energy} left at departure on the best route (minimum 30).`)
  if (isDone(s, 'power_fix') && !lifeDone(s) && (isDone(s, 'attitude_fix') || isDone(s, 'comms_fix')))
    out.push('⚠ Life support is still broken and burning 2 O₂ per minute. Fixing it first would save oxygen.')
  return out
}

const fmtPlan = (p: Projection) =>
  `${p.label}: depart at minute ${p.minutes}, ${p.energy} energy, ${p.oxygen} O₂ left${p.launchReady ? '' : " — ❌ crew doesn't make it"}`

export function compareText(s: SimState): string {
  const c = compareLife(s)
  if (!c) return `Life support is already fixed (${isDone(s, 'life_fast') ? 'fast' : 'eco'} filter). The other option is gone.`
  return [
    s.nova_messages.find((m) => m.id === 'nova_02')?.message ?? '',
    '',
    `• ${fmtPlan(c.fast)}`,
    `• ${fmtPlan(c.eco)}`,
    '',
    `Fast saves ${c.eco.minutes - c.fast.minutes} min and ${Math.round(c.fast.oxygen - c.eco.oxygen)} O₂; eco saves ${c.eco.energy - c.fast.energy} energy. Your call.`,
  ].join('\n')
}

export function statusText(s: SimState): string {
  const r = s.resources
  const broken = s.modules.filter((m) => m.status !== 'nominal')
  const best = bestPlan(s)
  const lines = [
    `Minute ${s.mission.elapsed_min} · ${minutesLeft(s)} min to the departure deadline · ELF-1 is in ${roomName(s, s.location)}.`,
    `Energy ${r.energy_units} · O₂ ${r.oxygen_units} (burning ${oxygenRate(s)}/min).`,
    `Bots: ${s.bots.map((b) => `${b.name} ${b.battery_units}`).join(', ')}.`,
    broken.length ? `Still broken: ${broken.map((m) => m.name).join(', ')}.` : 'All systems fixed.',
    best.launchReady
      ? `Best route departs at minute ${best.minutes}: ${s.mission.departure_deadline_min - best.minutes} min to spare.`
      : '⛔ No route gets the crew home from here.',
  ]
  return lines.join('\n')
}

export function recommendText(s: SimState): string {
  const rec = recommend(s)
  if (!rec) return checkLaunch(s).ready ? "Everything is ready. I'm waiting for your go on the cockpit console to separate." : 'We did it. Mission complete!'
  if (rec.kind === 'travel') {
    const route = bestPlan(s).plan.steps[0]
    return `I'd head to ${roomName(s, (route as { travelTo: string }).travelTo)} next. ${rec.why}`
  }
  const a = getAction(s, rec.actionId)!
  const v = validateAction(s, rec.botId, rec.actionId)
  const lead =
    a.required_skill === null
      ? `I'd like to do "${a.name}" myself, in ${roomName(s, a.room_id)}.`
      : `I suggest sending ${getBot(s, rec.botId)!.name} to "${a.name}" in ${roomName(s, a.room_id)}.`
  let txt = `${lead}\n${rec.why}\nCost: ${a.duration_min} min · ${a.energy_cost} energy · ${a.battery_cost} battery.`
  if (rec.actionId === 'life_fast' || rec.actionId === 'life_eco') txt += '\nThere\'s a fast and an eco option. Ask me "fast or eco?" to compare.'
  if (!v.ok) txt += `\nNot possible yet: ${v.reasons.join(' ')}`
  return txt
}

export function commsText(s: SimState): string {
  const base = s.nova_messages.find((m) => m.id === 'nova_03')?.message ?? ''
  if (isDone(s, 'comms_fix')) return `${base} Comms is already restored.`
  const without = project('Without comms', planRoute(s, { life: 'any' }))
  const withC = project('With comms', planRoute(s, { life: 'any', include: ['comms_fix'] }))
  return [base, `• ${fmtPlan(without)}`, `• ${fmtPlan(withC)}`].join('\n')
}

/** After a trip: was it useful? This is where illogical routing gets called out. */
export function afterTravelText(prev: SimState, next: SimState, d: TravelDelta): string {
  const before = bestPlan(prev)
  const after = bestPlan(next)
  const lines = [`ELF-1 moved ${d.path.map((r) => roomName(next, r)).join(' → ')}: ${d.minutes} min, −${d.oxygen} O₂.`]

  const here = next.repair_actions.filter((a) => a.room_id === next.location && !isDone(next, a.id))
  const checks = here.map((a) => validateAction(next, pickBot(next, a.id), a.id))
  const launchHere = next.location === next.launch_requirements.launch_room && checkLaunch(next).ready
  if (!launchHere && !checks.some((v) => v.ok)) lines.push(`Nothing to do here yet${checks[0] ? `: ${checks[0].reasons[0]}` : '.'}`)

  if (before.launchReady && after.launchReady && after.minutes > before.minutes)
    lines.push(
      `⏱ That detour cost ${after.minutes - before.minutes} min against the best route. Spare time: ${next.mission.departure_deadline_min - after.minutes} min.`,
    )
  lines.push(...warnings(next))
  return lines.join('\n')
}

export function afterActionText(prev: SimState, next: SimState, d: ActionDelta): string {
  const a = getAction(next, d.actionId)!
  const mine = a.required_skill === null
  const who = mine ? 'I' : getBot(next, d.botId)!.name
  const parts = [
    `✔ ${who} finished "${a.name}": ${d.minutes} min, −${d.energy} energy, −${d.oxygen} O₂${d.battery && !mine ? `, ${who}'s battery now ${getBot(next, d.botId)!.battery_units}` : ''}.`,
  ]
  for (const id of d.modulesRestored) parts.push(`🎄 ${getModule(next, id)!.name} is FIXED. An ornament lights up on the cockpit tree.`)
  if (d.modulesRestored.includes('life') && oxygenRate(prev) !== oxygenRate(next)) parts.push(`Oxygen use ${oxygenRate(prev)}/min → ${oxygenRate(next)}/min.`)
  if (d.actionId === 'diagnose')
    parts.push(
      "I found it: the power bus is the root cause. I can't get life support or navigation repaired until power is back. Let's head to the Power Core.",
    )
  if (d.actionId === 'power_fix') parts.push(compareText(next))
  else if (d.actionId !== 'diagnose') {
    const rec = recommend(next)
    if (rec?.kind === 'task') parts.push(`Next: "${getAction(next, rec.actionId)!.name}" in ${roomName(next, rec.roomId)}.`)
    else if (rec?.kind === 'travel') parts.push(`Next: head to ${roomName(next, rec.to)}. ${rec.why}`)
  }
  parts.push(...warnings(next))
  return parts.join('\n')
}

/** Miku's first words, in two messages: the rules first (above all, what moving costs), then where to start. */
export function rulesText(s: SimState): string {
  return [
    'Commander, this is Miku. 🎄 Calling from Aurora-26.',
    `Our ${s.crew.length} astronauts must be home by 06:00 UTC Christmas morning. The trip takes ${s.mission.return_duration_min} min, so we have ${s.mission.departure_deadline_min} min to repair and separate.`,
    "Before you move, the most important rule: every trip to another room costs 10 to 30 minutes of our clock, and the oxygen we breathe on the way. Plan the route; don't wander.",
    'The observation deck is free to visit, any time.',
    'You fly ELF-1, the repair drone; SPARK, PATCH and SCOUT ride with it. A job can only be done in the room ELF-1 is in.',
  ].join('\n')
}

export function introText(s: SimState): string {
  return [s.nova_messages.find((m) => m.id === 'nova_01')?.message ?? '', 'First a quick tour of the cockpit, so you know what every screen means. Then my first stop is the console, right here. I suggest; you decide.']
    .filter(Boolean)
    .join('\n')
}
