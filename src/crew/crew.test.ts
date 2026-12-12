import { describe, expect, it } from 'vitest'
import { createInitialState } from '../sim/engine'
import { advice, afterTask, CREW, howAreYou } from './crew'

describe('crew', () => {
  const s = createInitialState()
  it('has three talkable crew members that exist in the dataset', () => {
    expect(CREW).toHaveLength(3)
    for (const c of CREW) expect(s.crew.some((m) => m.id === c.id)).toBe(true)
  })
  it('opens only the first story chapter at the start', () => {
    for (const c of CREW) expect(c.story.map((ch) => ch.unlock(s))).toEqual([true, false, false])
  })
  it('answers with the live numbers and the next step', () => {
    for (const c of CREW) {
      expect(howAreYou(c, s)).toMatch(/360 minutes/)
      expect(advice(c, s)).toContain('Diagnose')
    }
  })
  it('cheers after a task', () => {
    const l = afterTask(s, 'scan')
    expect(CREW.some((c) => c.id === l.id)).toBe(true)
    expect(l.text).toContain('Scan the fuse bays')
  })
})
