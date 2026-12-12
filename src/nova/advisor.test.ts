import { describe, expect, it } from 'vitest'
import { createInitialState, previewPlan } from '../sim/engine'
import { compareLife, introText, recommend, remainingPlan, warnings } from './advisor'
import { ruleReply } from './chat'

describe('NOVA advisor', () => {
  it('first recommendation is SCOUT scan', () => {
    const r = recommend(createInitialState())!
    expect(r).toMatchObject({ actionId: 'scan', botId: 'scout', moduleId: 'power' })
  })

  it('follows the recommended chain to a launchable state', () => {
    let s = createInitialState()
    for (let i = 0; i < 10; i++) {
      const r = recommend(s)
      if (!r) break
      s = previewPlan(s, [{ botId: r.botId, actionId: r.actionId }]).final
    }
    expect(s.completed_action_ids).toEqual(['scan', 'power_fix', 'life_fast', 'attitude_fix', 'calibrate', 'dock_fix', 'verify'])
  })

  it('remaining plan bots match skills', () => {
    expect(remainingPlan(createInitialState()).map((p) => p.botId)).toEqual(['scout', 'spark', 'patch', 'spark', 'scout', 'patch', 'scout'])
  })

  it('compareLife gives fast/eco numbers', () => {
    const c = compareLife(createInitialState())!
    expect([c.fast.minutes, c.fast.energy, c.fast.oxygen]).toEqual([190, 70, 190])
    expect([c.eco.minutes, c.eco.energy, c.eco.oxygen]).toEqual([215, 87, 140])
  })

  it('no warnings at start; warns when plan becomes impossible', () => {
    const s = createInitialState()
    expect(warnings(s)).toEqual([])
    s.inventory.find((p) => p.id === 'part_board')!.quantity = 0
    expect(warnings(s)[0]).toMatch(/hiçbir zorunlu plan/)
  })

  it('intro mentions nova_01', () => {
    expect(introText(createInitialState())).toMatch(/Güç hattındaki anormallik/)
  })
})

describe('chat intents', () => {
  const s = createInitialState()
  it.each([
    ['Durum raporu', undefined],
    ['Sıradaki görev?', 'power'],
    ['Fast mı Eco mu?', 'life'],
    ['İletişim gerekli mi?', 'comms'],
    ['Fırlatmaya hazır mıyız?', 'launch'],
  ])('%s', (q, room) => {
    const r = ruleReply(s, q)
    expect(r).not.toBeNull()
    expect(r!.gotoRoom).toBe(room)
  })

  it('unknown question falls through to LLM', () => {
    expect(ruleReply(s, 'Astronotlara bir şiir yazar mısın?')).toBeNull()
  })
})
