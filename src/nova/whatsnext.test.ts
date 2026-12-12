import { describe, expect, it } from 'vitest'
import { createInitialState } from '../sim/engine'
import { nextChoices } from './WhatsNext'

describe("Miku's What's next", () => {
  it('starts by offering the diagnosis as her pick, run by herself', () => {
    const { choices, say } = nextChoices(createInitialState())
    expect(choices[0]).toMatchObject({ actionId: 'diagnose', view: 'launch', star: true })
    expect(say).toMatch(/^If I were you/)
  })
  it('only offers jobs that are possible right now', () => {
    const { choices } = nextChoices(createInitialState())
    expect(choices.map((c) => c.actionId)).not.toContain('power_fix')
  })
})
