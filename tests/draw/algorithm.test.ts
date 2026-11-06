import { describe, it, expect } from 'vitest'
import { solveDraw } from '../../supabase/functions/_shared/draw'
const ids = (n: number) => Array.from({ length: n }, (_, i) => `persona-${i}`)
describe('backtracking criptográfico del servidor', () => {
  for (const n of [6, 15])
    it(`permutación sin autoasignaciones para ${n} confirmados`, () => {
      const participants = ids(n)
      for (let repeat = 0; repeat < 30; repeat++) {
        const result = solveDraw({ participants, restrictions: [] })!
        expect(result).toHaveLength(n)
        expect(new Set(result.map((x) => x.giver_id))).toEqual(
          new Set(participants),
        )
        expect(new Set(result.map((x) => x.recipient_id))).toEqual(
          new Set(participants),
        )
        expect(result.every((x) => x.giver_id !== x.recipient_id)).toBe(true)
      }
    })
  it('respeta restricciones bidireccionales compatibles', () => {
    const participants = ids(15),
      restrictions = participants
        .slice(1, 10)
        .map((id) => [participants[0], id] as [string, string])
    for (let repeat = 0; repeat < 30; repeat++) {
      const result = solveDraw({ participants, restrictions })!
      expect(result).toHaveLength(15)
      for (const [a, b] of restrictions)
        expect(
          result.some(
            (x) =>
              (x.giver_id === a && x.recipient_id === b) ||
              (x.giver_id === b && x.recipient_id === a),
          ),
        ).toBe(false)
    }
  })
  it('detecta una persona sin destinatarios', () => {
    const participants = ids(6)
    expect(
      solveDraw({
        participants,
        restrictions: participants.slice(1).map((x) => [participants[0], x]),
      }),
    ).toBeNull()
  })
  it('detecta imposibilidad global aunque todas tengan opciones (Hall)', () => {
    const participants = ids(6)
    // Independientes 4 frente a 2: los cuatro solo pueden regalar a los otros dos.
    const restrictions: [string, string][] = []
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++)
        restrictions.push([participants[a], participants[b]])
    expect(solveDraw({ participants, restrictions })).toBeNull()
  })
  for (const n of [0, 5, 16])
    it(`rechaza cardinalidad ${n}`, () =>
      expect(solveDraw({ participants: ids(n), restrictions: [] })).toBeNull())
  it('rechaza participantes duplicados', () =>
    expect(
      solveDraw({ participants: Array(6).fill('misma'), restrictions: [] }),
    ).toBeNull())
})
