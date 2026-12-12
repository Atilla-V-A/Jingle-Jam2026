import { recommend } from '../nova/advisor'
import { DATA, getAction, getModule, isDone, minutesLeft, roomName } from '../sim/engine'
import type { SimState } from '../sim/types'

/**
 * The three crew members you can talk to (original characters). Their ids match the astronauts in
 * space_station.json; the commander, "Player", is the one playing.
 * Lines are written to be read aloud in a visual-novel box: short, warm, a little funny.
 */
export interface CrewMember {
  id: string
  name: string
  role: string
  /** UI accent */
  color: string
  /** One-line bio under the name */
  tagline: string
  /** Answer to 'Who are you?' */
  intro: string
  /** Story chapters; chapter n unlocks when unlock(s) is true. */
  story: { title: string; text: string; unlock: (s: SimState) => boolean; hint: string }[]
  /** Character-specific question and its answer. */
  special: { q: string; a: (s: SimState) => string }
  home: string
  /** Idle encouragement */
  calm: string[]
  /** When time, energy or oxygen get tight */
  tense: string[]
}

export const CREW: CrewMember[] = [
  {
    id: 'crew_02',
    name: 'Goku',
    role: 'Power Technician',
    color: '#ff7a1a',
    tagline: 'Saiyan raised on Mount Paozu · eats for ten · never quits',
    intro:
      "Hey, I'm Goku! I keep the power running up here. Bolts, fuses, big heavy cables: if it needs muscle, that's me. Tonight it all went dark, so... let's fix it together!",
    story: [
      {
        title: 'Mount Paozu',
        text: "Grandpa Gohan found me in the woods when I was a baby, tail and all. He raised me on Mount Paozu and taught me martial arts. I didn't find out I was a Saiyan until way later. My real name is Kakarot, but I like Goku better.",
        unlock: () => true,
        hint: '',
      },
      {
        title: 'Chi-Chi and the boys',
        text: 'Chi-Chi made me promise: home by Christmas, no fighting, and bring my appetite. Gohan is studying for exams and Goten just wants to spar. I told them a broken power bus is like a strong opponent: you find its weak spot and hit it right there.',
        unlock: (s) => isDone(s, 'power_fix'),
        hint: 'Fix the power bus',
      },
      {
        title: 'No shortcuts home',
        text: "Master Roshi trained me with a turtle shell on my back, so I train up here at night in zero-g. That's why the exercise bike is bent. And no, I can't Instant Transmission us home: I need to lock onto someone's energy, and Earth is too far. So we're doing it your way.",
        unlock: (s) => isDone(s, 'life_fast') || isDone(s, 'life_eco'),
        hint: 'Fix life support',
      },
    ],
    special: {
      q: 'Can you do the Kamehameha?',
      a: () =>
        "Ka... me... ha... me... nope! Not inside a space station. The Commander said if I blow a hole in the hull I'm walking home. So I just hold the cables really, really tight instead.",
    },
    home: 'Food first. Like, a LOT of food. Then a big hug for Chi-Chi, Gohan and Goten. Chi-Chi said: "Save me the fighting. Just come home hungry."',
    calm: ["Nice! Let's see how strong you really are.", "This is fun! It's like training, but with wrenches.", "Don't hold back. Every second counts."],
    tense: [
      "It's getting tough. That's when you power up, right?",
      "Don't panic. A real fighter keeps their eyes on the next move.",
      "We're not beaten yet! One more step, then another.",
    ],
  },
  {
    id: 'crew_03',
    name: 'Saitama',
    role: 'Navigation Officer',
    color: '#ffd23f',
    tagline: 'Hero for fun · City Z · wins every fight with one punch',
    intro: "Saitama. I'm a hero for fun. Tonight I'm on navigation, so I keep this station pointed the right way. Easy job. Usually.",
    story: [
      {
        title: 'A hero for fun',
        text: 'I became a hero for fun. Three years of training: a hundred push-ups, a hundred sit-ups, a hundred squats and a ten-kilometre run, every single day. I got strong. I also lost all my hair. Worth it? ...Ask me again later.',
        unlock: () => true,
        hint: '',
      },
      {
        title: 'One punch',
        text: "Here's my problem: I beat everything with one punch. It gets boring. Tonight is different. You can't punch a control board into working, Genos made me promise not to try. So this time it takes patience. Kinda exciting, actually.",
        unlock: (s) => isDone(s, 'attitude_fix'),
        hint: 'Replace the control board',
      },
      {
        title: 'The Christmas sale',
        text: 'Why do I want to get home so badly? The supermarket in City Z has a Christmas sale tomorrow. Cheap meat, half-price mandarins. Genos will cook and King is bringing his game console. We are not missing that sale.',
        unlock: (s) => isDone(s, 'calibrate'),
        hint: 'Calibrate the gyroscope',
      },
    ],
    special: {
      q: 'How did you get so strong?',
      a: () =>
        "A hundred push-ups, a hundred sit-ups, a hundred squats, then a ten-kilometre run. Every day. No heating in winter, no air conditioning in summer. ...Nobody ever believes me. You probably don't either.",
    },
    home: "Make the supermarket sale, eat hot pot with Genos and King, then play games until morning. Peaceful. That's all I want.",
    calm: [
      "Huh. You're actually pretty good at this.",
      'Steady. Like training: nothing fancy, just every day.',
      "We're fine. Keep going, I want to make that sale.",
      'Not bad. Genos would be taking notes right now.',
    ],
    tense: [
      "Okay. Now it's getting serious.",
      "Don't panic. Just do the next thing. That's all training is.",
      "Tight, huh. Well, a hero doesn't quit halfway.",
    ],
  },
  {
    id: 'crew_04',
    name: 'Frieren',
    role: 'Life Support Specialist',
    color: '#8fe3c8',
    tagline: 'Elf mage · over a thousand years old · collects useless spells',
    intro:
      "Frieren. Elf mage, on life-support duty tonight. I've lived for over a thousand years, so a few hours of repairs is nothing. Still... let's not waste them.",
    story: [
      {
        title: 'Ten years with Himmel',
        text: "I once travelled for ten years with Himmel the hero, Heiter the priest and Eisen the warrior. We defeated the Demon King. Ten years is a blink for an elf, so I didn't pay much attention. When Himmel died, I realised I barely knew him. Since then I try to notice people. Like you.",
        unlock: () => true,
        hint: '',
      },
      {
        title: 'Fern',
        text: "My apprentice Fern scolds me every morning: 'Frieren-sama, you slept in again.' She packed my bag for this mission and wrote 'OXYGEN FIRST' on the lid. She's right, as usual. Don't tell her I said that.",
        unlock: (s) => isDone(s, 'scan'),
        hint: 'Scan the fuse bays',
      },
      {
        title: 'Old stars',
        text: "Every fifty years there's the Era Meteor Shower. Himmel wanted us to watch it together, so we did, twice. This year I came up here to see M4 instead: stars even older than me. Get us home and I'll watch the next shower with Fern and Stark.",
        unlock: (s) => isDone(s, 'dock_fix'),
        hint: 'Fix the release clamp',
      },
    ],
    special: {
      q: 'What spells do you collect?',
      a: () =>
        'Useless ones, mostly. A spell that makes a field of flowers bloom. A spell that polishes bronze statues. One that turns sweet grapes sour. ...I opened a chest earlier hoping it was a mimic. It was only the first-aid kit. Disappointing.',
    },
    home: "Back to Fern and Stark. Fern will say 'you're late' and hand me the soup she kept warm. That's enough of a reward.",
    calm: [
      'Good. Slow and steady, like collecting spells.',
      'Himmel would have liked you. He never gave up on boring jobs either.',
      "Don't rush. But don't sleep in, either. Fern taught me that.",
    ],
    tense: [
      'Our mana is low, so to speak. Spend it only where it matters.',
      'Panic is a weak spell. Focus on the next step.',
      'We still have time. Not a thousand years, but enough.',
    ],
  },
]

export const crewById = (id: string) => CREW.find((c) => c.id === id)!

/** How the character feels right now, in their voice. */
export function howAreYou(c: CrewMember, s: SimState): string {
  const o2 = Math.round((s.resources.oxygen_units / DATA.resources.oxygen_units) * 100)
  const left = minutesLeft(s)
  const tight = o2 < 50 || left < 120
  const lines: Record<string, [string, string]> = {
    crew_02: [
      `Kinda tense! Oxygen at ${o2}%, ${left} minutes left. But that's when it gets exciting, right?`,
      `Great! Oxygen at ${o2}% and ${left} minutes on the clock. I could fix ten more rooms!`,
    ],
    crew_03: [`Hmm. ${o2}% oxygen, ${left} minutes. Getting a bit serious.`, `Fine. ${o2}% oxygen, ${left} minutes. Honestly, kind of relaxing.`],
    crew_04: [
      `Hm. ${o2}% oxygen, ${left} minutes. For humans, that's tight. Let's not dawdle.`,
      `Fine. ${o2}% oxygen and ${left} minutes. Practically forever. ...For you, still plenty.`,
    ],
  }
  return lines[c.id][tight ? 0 : 1]
}

/** Advice: the advisor's next step, said by the character. */
export function advice(c: CrewMember, s: SimState): string {
  const r = recommend(s)
  if (!r) return 'Nothing left but to go home. What a night!'
  const what = r.kind === 'task' ? `"${getAction(s, r.actionId)!.name}" in ${roomName(s, r.roomId)}` : `heading to ${roomName(s, r.to)}`
  const voice: Record<string, string> = {
    crew_02: `Okay, next opponent: ${what}. Miku picked it, so let's go all out!`,
    crew_03: `Next: ${what}. Simple. Just do it.`,
    crew_04: `If I were casting the next spell, it would be ${what}. ${r.why}`,
  }
  return voice[c.id]
}

/** A short line after a task was finished, from a random crew member. */
/** What each crew member says about the system in their room: one line while it is broken, one once it is fixed. */
const ROOM_STATUS: Record<string, { module: string; broken: string[]; fixed: string[] }> = {
  crew_02: {
    module: 'power',
    broken: ["The fuse bays are smoking! Let's power this place back up.", 'No power, no fight. Fix the bus and everything else wakes up!'],
    fixed: ['The power hums way better now. I can feel it!', "Power's back! Now that's what I call a power-up."],
  },
  crew_04: {
    module: 'life',
    broken: ['The air is getting heavy. The filter needs replacing before anything else.', 'Breathing costs more every minute this filter stays broken.'],
    fixed: ['The air is cleaner now. I can tell.', 'Good. We can breathe slowly again.'],
  },
  crew_03: {
    module: 'attitude',
    broken: ["The station's tilted 12 degrees. Even I can't punch that straight.", 'Navigation board is dead. We need it before the capsule can let go.'],
    fixed: ['Steady now. Nice.', "Navigation's back. Huh, that was quick."],
  },
}

/** A line about their own room's system, true to its current state. */
export function statusLine(s: SimState, crewId: string): string | undefined {
  const r = ROOM_STATUS[crewId]
  const m = r && getModule(s, r.module)
  if (!m) return undefined
  const pool = m.status === 'nominal' ? r.fixed : r.broken
  return pool[Math.floor(Math.random() * pool.length)]
}

/** Which room each crew member stands in (their screen). Only there do they speak up on their own. */
export const CREW_ROOM: Record<string, string> = { crew_02: 'power', crew_04: 'life', crew_03: 'attitude' }
export const crewInRoom = (room: string) => Object.keys(CREW_ROOM).find((id) => CREW_ROOM[id] === room)

export function afterTask(s: SimState, actionId: string, crewId?: string): { id: string; text: string } {
  const a = getAction(s, actionId)
  const modId = a ? Object.keys(a.module_updates)[0] : undefined
  const m = modId ? getModule(s, modId) : undefined
  const c = (crewId && crewById(crewId)) || CREW[Math.floor(Math.random() * CREW.length)]
  const name = a?.name ?? 'that job'
  const fixed = m && m.status === 'nominal' ? ` ${m.name} is back online!` : ''
  const lines: Record<string, string[]> = {
    crew_02: [`Wow, "${name}" done!${fixed} You're pretty strong!`, `Yeah! "${name}" checked off.${fixed} Now I'm hungry.`],
    crew_03: [`"${name}" done.${fixed} One punch. Well, one job.`, `Oh. "${name}" finished already.${fixed} Nice.`],
    crew_04: [`"${name}" done.${fixed} Fern would call that acceptable.`, `Nicely cast. "${name}" complete.${fixed}`],
  }
  const pool = lines[c.id]
  return { id: c.id, text: pool[Math.floor(Math.random() * pool.length)] }
}
