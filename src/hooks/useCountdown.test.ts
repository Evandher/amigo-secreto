import { describe, expect, it } from 'vitest'
import { daysUntil } from './useCountdown'
describe('cuenta regresiva', () => {
  it('cuenta los días en la zona del evento', () => {
    expect(
      daysUntil('2026-12-24', Date.parse('2026-12-22T00:00:00-05:00')),
    ).toBe(2)
  })
  it('no muestra valores negativos', () => {
    expect(
      daysUntil('2026-12-24', Date.parse('2026-12-25T00:00:00-05:00')),
    ).toBe(0)
  })
})
