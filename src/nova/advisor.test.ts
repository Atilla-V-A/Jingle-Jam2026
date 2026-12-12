import { describe, expect, it } from 'vitest'
import { applyTravel, createInitialState, previewPlan } from '../sim/engine'
import { afterTravelText, bestPlan, compareLife, introText, nextStop, recommend, warnings } from './advisor'
import { ruleReply } from './chat'

describe('NOVA advisor', () => {
  it('first recommendation is NOVA diagnosing in the cockpit', () => {
    expect(recommend(createInitialState())).toMatchObject({ kind: 'task', actionId: 'diagnose', botId: 'nova', roomId: 'hab' })
  })

  it('after diagnosis it says to go to the Power Core', () => {
    const s = previewPlan(createInitialState(), [{ botId: 'nova', actionId: 'diagnose' }]).final
    expect(recommend(s)).toMatchObject({ kind: 'travel', to: 'power' })
  })

  it('following the recommendations gets the crew home', () => {
    let s = createInitialState()
    for (let i = 0; i < 20; i++) {
      const r = recommend(s)
      if (!r) break
      s = previewPlan(s, [r.kind === 'travel' ? { travelTo: r.to } : { botId: r.botId, actionId: r.actionId }]).final
    }
    expect(s.location).toBe('hab')
    expect(s.mission.elapsed_min).toBe(280)
    expect(bestPlan(s).launchReady).toBe(true)
  })

  it('compareLife gives fast/eco numbers', () => {
    const c = compareLife(createInitialState())!
    expect([c.fast.minutes, c.fast.energy, c.fast.oxygen]).toEqual([280, 40, 172.5])
    expect([c.eco.minutes, c.eco.energy, c.eco.oxygen]).toEqual([305, 55, 122.5])
  })

  it('calls out a wasted trip', () => {
    const s = createInitialState()
    const t = applyTravel(s, 'life')
    const txt = afterTravelText(s, t.state, t.delta)
    expect(txt).toMatch(/Nothing to do here yet/)
    expect(txt).toMatch(/That detour cost 40 min/)
  })

  it('no warnings at start; warns when the run is lost', () => {
    const s = createInitialState()
    expect(warnings(s)).toEqual([])
    const broken = structuredClone(s) // states are immutable in the app; the planner caches per state object
    broken.inventory.find((p) => p.id === 'part_board')!.quantity = 0
    expect(warnings(broken)[0]).toMatch(/No route gets the crew home/)
  })

  it('intro mentions nova_01', () => {
    expect(introText(createInitialState())).toMatch(/root cause/)
  })
})

describe('chat intents', () => {
  const s = createInitialState()
  it.each([
    ['Status report', undefined],
    ['What next?', 'launch'],
    ['Fast or eco?', 'life'],
    ['Is comms needed?', 'launch'],
    ['Ready to separate?', 'launch'],
  ])('%s', (q, room) => {
    const r = ruleReply(s, q)
    expect(r).not.toBeNull()
    expect(r!.gotoRoom).toBe(room)
  })

  it('unknown question falls through to the LLM', () => {
    expect(ruleReply(s, 'Write the astronauts a poem?')).toBeNull()
  })
})

describe('unknown questions', () => {
  it('parks the question and points back to the mission', async () => {
    const { askNova, NOT_NOW } = await import('./chat')
    const { createInitialState } = await import('../sim/engine')
    const orig = globalThis.fetch
    globalThis.fetch = (() => Promise.reject(new Error('no llm'))) as typeof fetch
    try {
      const r = await askNova(createInitialState(), 'what is the capital of peru?', [])
      expect(NOT_NOW.some((l) => r.text.startsWith(l))).toBe(true)
      expect(r.text).not.toContain('offline')
    } finally {
      globalThis.fetch = orig
    }
  })
})

describe('nextStop', () => {
  it('marks the console first, then the room of the next job, then the cockpit for separation', async () => {
    const { applyAction, applyTravel, depart } = await import('../sim/engine')
    let s = createInitialState()
    expect(nextStop(s)).toBe('hab')
    s = applyAction(s, 'nova', 'diagnose').state
    expect(nextStop(s)).toBe('power')
    for (const st of bestPlan(s).plan.steps) s = 'travelTo' in st ? applyTravel(s, st.travelTo).state : applyAction(s, st.botId, st.actionId).state
    expect(nextStop(s)).toBe('hab')
    expect(nextStop(depart(s))).toBeUndefined()
  })
})
