import { recommend } from '../nova/advisor'
import { DATA, getAction, getModule, isDone, minutesLeft, roomName } from '../sim/engine'
import type { SimState } from '../sim/types'

/**
 * The three crew members you can talk to (original characters). Their ids match the astronauts in
 * space_station.json; Commander Deniz is up in the capsule running the separation checklist.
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
    name: 'Ece Yıldız',
    role: 'Systems Engineer',
    color: '#ff7ab6',
    tagline: '27 · İzmir · wired every light on this station (against regulations)',
    intro: "Ece! Systems engineer. If it hums, blinks or sparks, it's mine. I keep the station's nervous system alive. Well, I did, until tonight.",
    story: [
      {
        title: 'The radio',
        text: "When I was seven my grandpa gave me a broken radio and a screwdriver and said: 'Don't come out until it sings.' It took me three days. It sang a fish-market jingle. I've been fixing things ever since.",
        unlock: () => true,
        hint: '',
      },
      {
        title: 'Arda',
        text: "My little brother Arda is twelve. Every year he leaves the tree lights on all night 'so the satellites can see our house'. He thinks I can see it from here. ...I tell him I can. Tonight I'd really like to check in person.",
        unlock: (s) => isDone(s, 'power_fix'),
        hint: 'Fix the power bus',
      },
      {
        title: 'The lights',
        text: "Mission rules say no decorations near the bus. I hung them anyway, on a separate breaker. When the power died the whole station went dark except for one string of fairy lights. So, technically, I saved Christmas. Don't tell the Commander.",
        unlock: (s) => isDone(s, 'life_fast') || isDone(s, 'life_eco'),
        hint: 'Fix life support',
      },
    ],
    special: {
      q: 'Who put up all these lights?',
      a: () =>
        "Me! 214 bulbs, 9 strings, one very nervous safety officer. They run on their own breaker, so they're the only thing on Aurora that never broke. Priorities.",
    },
    home: "Hug Arda, then sit under the tree and finally sleep somewhere that doesn't hum. Mom said 'Leave the tree lights on for me' is now a family motto.",
    calm: [
      "You're doing great! Systems are listening to you now.",
      'Every fix makes the hum sound a little happier. Keep going!',
      "Tip from an engineer: fix the root, not the branches. You're doing exactly that.",
      'I can see the status lights turning green from here. Love that for us.',
    ],
    tense: [
      'Breathe. Panicked hands drop screwdrivers. One step at a time.',
      "It's tight, but tight isn't broken. We can still make it!",
      "Pick the next job and don't look back. I believe in you.",
    ],
  },
  {
    id: 'crew_03',
    name: 'Mert Kaya',
    role: 'Flight Engineer',
    color: '#ffb347',
    tagline: '31 · Trabzon · ex-rally driver, flies the capsule home',
    intro: "Mert, flight engineer. When the clamp lets go, I'm the one steering four people back to Earth. No pressure. Okay, some pressure.",
    story: [
      {
        title: 'Gravel and stars',
        text: "Before space I drove rally cars up the Black Sea hills. Mud, fog, my co-driver screaming 'LEFT FOUR, DON'T CUT!'. A space capsule is honestly calmer. Fewer cows.",
        unlock: () => true,
        hint: '',
      },
      {
        title: 'The bad simulation',
        text: "In training I failed one separation sim. Wrong angle, capsule tumbled, the instructor just said 'and now you're a comet'. I never told anyone how much that stuck with me. That's why the gyroscope matters to me so much.",
        unlock: (s) => isDone(s, 'attitude_fix'),
        hint: 'Replace the control board',
      },
      {
        title: 'Hot chocolate',
        text: "My mom makes hot chocolate with so much sugar the spoon stands up. Every launch she gives me a thermos, and every launch they confiscate it. This time she said she'll be waiting on the pier with two. I'm flying us home straight, I promise.",
        unlock: (s) => isDone(s, 'calibrate'),
        hint: 'Calibrate the gyroscope',
      },
    ],
    special: {
      q: 'Tell me a joke.',
      a: () =>
        "Why did the astronaut break up with the moon? She needed space... but he kept orbiting. ...I'll show myself out. Through the airlock. After separation.",
    },
    home: "Two thermoses of my mom's hot chocolate on the pier. Then I'm sleeping for eleven hours. 'I miss hot chocolate' isn't a message, it's a lifestyle.",
    calm: [
      'Smooth driving, boss. Keep that line!',
      "Easy pace, clean moves. That's how you win a rally. And a rescue.",
      'Every fixed system is one less thing I have to pray to while flying.',
      "Hey, nice job! If this were a race you'd be on the podium.",
    ],
    tense: [
      "Okay, we're cutting corners now. Not literally. Please don't cut corners literally.",
      "Clock's ticking, but I've driven worse. Floor it, smartly!",
      "Stay calm. I've seen panic, it doesn't fix anything. You do.",
    ],
  },
  {
    id: 'crew_04',
    name: 'Selin Aras',
    role: 'Research Specialist',
    color: '#8fb8ff',
    tagline: '29 · Ankara · astronomer, studying the star cluster M4',
    intro: "Selin, research specialist. I study old stars and read sensor data like bedtime stories. I'll double-check everything before we go.",
    story: [
      {
        title: 'M4',
        text: 'My research target is M4, a globular cluster seven thousand light-years away. Old stars, older than the Sun by billions of years, packed together like a snow globe. From the observation deck you can almost see it with the naked eye.',
        unlock: () => true,
        hint: '',
      },
      {
        title: 'Defne',
        text: "My daughter Defne is six. Every night on the video call I tell her one story about space. Tonight was supposed to be 'the night the station went dark'. I need a good ending for that one. You're writing it right now.",
        unlock: (s) => isDone(s, 'scan'),
        hint: 'Scan the fuse bays',
      },
      {
        title: 'The robot elf',
        text: "I started writing a children's book up here: a little repair drone with a Santa hat who flies from room to room saving Christmas. I named it ELF-1. ...Yes. It's about you. Please don't make the ending sad.",
        unlock: (s) => isDone(s, 'dock_fix'),
        hint: 'Fix the release clamp',
      },
    ],
    special: {
      q: 'What are you looking at out there?',
      a: () =>
        "M4! Near the bright red star Antares. Old stars, tens of thousands of them. Wait until the telescope on the observation deck is online, then I'll show you up close.",
    },
    home: "I have so many stories to tell when I'm home, and Defne wants all of them, in order, tonight. I'll start with the one about you.",
    calm: [
      "Data looks better every minute. That's a lovely curve.",
      'Steady and careful. Good science and good repairs look alike.',
      'Defne would love this part of the story. Keep going!',
      "The stars aren't going anywhere. Neither are we, until we're ready.",
    ],
    tense: [
      "Numbers are tight. Let's trust the plan and not improvise.",
      'Focus on what matters for departure. Optional can wait.',
      'Deep breath. The next right step is enough.',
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
      `Honestly? A bit scared. Oxygen at ${o2}%, ${left} minutes left. But I trust you with the wrench.`,
      `Pretty good! Oxygen at ${o2}% and ${left} minutes on the clock. The hum sounds healthier already.`,
    ],
    crew_03: [
      `Sweating a little. ${left} minutes is a short stage and ${o2}% air isn't a lot. Let's keep it tidy.`,
      `Chill. ${left} minutes, ${o2}% oxygen. That's a comfortable lead, don't waste it.`,
    ],
    crew_04: [
      `I'm counting. ${o2}% oxygen, ${left} minutes. It's tight; please follow the plan.`,
      `Calm. ${o2}% oxygen and ${left} minutes. Statistically, we're going home.`,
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
    crew_02: `If I were holding the wrench: ${what}. Miku agrees, and Miku is never wrong. Mostly.`,
    crew_03: `Next corner: ${what}. Take the racing line.`,
    crew_04: `The data says ${what} next. ${r.why}`,
  }
  return voice[c.id]
}

/** A short line after a task was finished, from a random crew member. */
export function afterTask(s: SimState, actionId: string): { id: string; text: string } {
  const a = getAction(s, actionId)
  const modId = a ? Object.keys(a.module_updates)[0] : undefined
  const m = modId ? getModule(s, modId) : undefined
  const c = CREW[Math.floor(Math.random() * CREW.length)]
  const name = a?.name ?? 'that job'
  const fixed = m && m.status === 'nominal' ? ` ${m.name} is back online!` : ''
  const lines: Record<string, string[]> = {
    crew_02: [`"${name}" done!${fixed} You have engineer hands.`, `Yes! "${name}" checked off.${fixed} I'm doing a little dance.`],
    crew_03: [`Clean run on "${name}".${fixed} Next stage!`, `Boom, "${name}".${fixed} Podium energy.`],
    crew_04: [`"${name}" complete.${fixed} Writing that into Defne's story.`, `Lovely work on "${name}".${fixed}`],
  }
  const pool = lines[c.id]
  return { id: c.id, text: pool[Math.floor(Math.random() * pool.length)] }
}
