import { describe, expect, it } from 'vitest'
import { speakable } from './voice'

describe('Miku voice text', () => {
  it('drops emoji and spells symbols out', () => {
    expect(speakable('Mission control, this is Miku. 🎄 O₂ → 60')).toBe('Mission control, this is Miku. oxygen to 60')
  })
  it('keeps lines short', () => {
    expect(speakable('a '.repeat(400)).length).toBeLessThanOrEqual(420)
  })
})
