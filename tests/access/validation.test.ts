import { describe, expect, it } from 'vitest'
import {
  createInvitationToken,
  hashToken,
  validateCommand,
} from '../../supabase/functions/_shared/validation'
import { captureArrival } from '../../src/services/supabase/arrival'
const id = '10000000-0000-4000-8000-000000000001'
describe('contrato de acceso del servidor', () => {
  it('el sorteo exige confirmación, revisión y UUID de reintento válidos', () => {
    const data = {
      event_id: id,
      revision: 'a'.repeat(32),
      request_id: id,
      confirmed: true,
    }
    expect(validateCommand({ action: 'draw_execute', data }).action).toBe(
      'draw_execute',
    )
    for (const patch of [
      { confirmed: false },
      { revision: 'inválida' },
      { request_id: 'sin-uuid' },
    ])
      expect(() =>
        validateCommand({
          action: 'draw_execute',
          data: { ...data, ...patch },
        }),
      ).toThrow()
  })
  it('no permite elegir asignaciones ni invocar acciones internas del sorteo', () => {
    expect(() =>
      validateCommand({
        action: 'draw_execute',
        data: {
          event_id: id,
          revision: 'a'.repeat(32),
          request_id: id,
          confirmed: true,
          assignments: [],
        },
      }),
    ).toThrow()
    expect(() =>
      validateCommand({ action: 'draw_publish', data: { event_id: id } }),
    ).toThrow()
    expect(() =>
      validateCommand({ action: 'draw_snapshot', data: { event_id: id } }),
    ).toThrow()
  })
  it('el resultado se consulta sin aceptar identidades ajenas', () => {
    expect(() =>
      validateCommand({
        action: 'my_result',
        data: { event_id: id, participant_id: id },
      }),
    ).toThrow()
  })
  it('admite descripciones de deseos con varios renglones', () => {
    expect(
      validateCommand({
        action: 'save_wishes',
        data: {
          event_id: id,
          wishes: [
            {
              description:
                'Un libro de cocina\nPara preparar recetas en familia',
              url: '',
            },
          ],
        },
      }).data.wishes,
    ).toHaveLength(1)
  })
  it('no acepta una identidad indicada por el cliente', () => {
    expect(() =>
      validateCommand({
        action: 'workspace',
        actor: id,
        data: { event_id: id },
      }),
    ).toThrow()
  })
  it('confirmación no acepta participant_id', () => {
    expect(() =>
      validateCommand({
        action: 'confirm_participation',
        data: { event_id: id, participant_id: id },
      }),
    ).toThrow()
  })
  it('canje solo acepta el secreto, sin UUIDs de participante', () => {
    expect(() =>
      validateCommand({
        action: 'redeem_invitation',
        data: { token: 'a'.repeat(64), participant_id: id },
      }),
    ).toThrow()
  })
  it.each(['__proto__', 'constructor', 'draw', 'publish'])(
    'no ofrece la operación %s',
    (action) => {
      expect(() => validateCommand({ action, data: {} })).toThrow()
    },
  )
  it.each([NaN, Infinity, -1, 0, 10001, 3.999])(
    'rechaza presupuesto inválido %s',
    (budget) => {
      expect(() =>
        validateCommand({
          action: 'create_event',
          data: { name: 'Familia', date: '2026-12-24', budget },
        }),
      ).toThrow()
    },
  )
  it.each(['2026-02-30', '2026-13-01', '24/12/2026'])(
    'rechaza fecha inválida %s',
    (date) => {
      expect(() =>
        validateCommand({
          action: 'create_event',
          data: { name: 'Familia', date, budget: 35 },
        }),
      ).toThrow()
    },
  )
  it('rechaza nombres con caracteres de control', () => {
    expect(() =>
      validateCommand({
        action: 'add_participant',
        data: { event_id: id, name: 'María\nOtro' },
      }),
    ).toThrow()
  })
  it.each([
    'javascript:alert(1)',
    'data:text/html,algo',
    'https://user:pass@example.com',
    'https://example.com/a b',
  ])('rechaza enlace inseguro %s', (url) => {
    expect(() =>
      validateCommand({
        action: 'save_wishes',
        data: { event_id: id, wishes: [{ description: 'Deseo', url }] },
      }),
    ).toThrow()
  })
  it('limita a tres deseos', () => {
    expect(() =>
      validateCommand({
        action: 'save_wishes',
        data: {
          event_id: id,
          wishes: Array(4).fill({ description: 'Deseo', url: '' }),
        },
      }),
    ).toThrow()
  })
  it('normaliza entradas sin añadir campos privilegiados', () => {
    expect(
      validateCommand({
        action: 'add_participant',
        data: { event_id: id, name: '  María  ' },
      }).data,
    ).toEqual({ event_id: id, name: 'María' })
  })
  it('produce secretos aleatorios y hashes separados', async () => {
    const a = createInvitationToken(),
      b = createInvitationToken()
    expect(a).toMatch(/^[a-f0-9]{64}$/)
    expect(a === b).toBe(false)
    expect((await hashToken(a)) === a).toBe(false)
    expect(await hashToken(a)).toHaveLength(64)
  })
})
describe('retirada inmediata de credenciales de la URL', () => {
  function arrive(url: string) {
    const replacements: string[] = []
    const arrival = captureArrival(
      { href: url } as Location,
      {
        replaceState: (_state: unknown, _title: string, path: string) => {
          replacements.push(path)
        },
      } as unknown as History,
    )
    return { arrival, replacements }
  }
  it('retira la invitación del historial antes de crear el cliente', () => {
    const r = arrive(`https://example.com/invitacion#${'a'.repeat(64)}`)
    expect(r.replacements).toEqual(['/invitacion'])
    expect(r.arrival.invitation).toBe(true)
    expect(r.arrival.token?.length).toBe(64)
  })
  it('retira el código PKCE sin convertirlo en una sesión propia', () => {
    const r = arrive('https://example.com/auth/callback?code=solo-prueba')
    expect(r.replacements).toEqual(['/auth/callback'])
    expect(r.arrival.code).toBe('solo-prueba')
  })
  it('conserva el destino de recuperacion y retira el codigo de la URL', () => {
    const r = arrive(
      'https://example.com/auth/callback?password=setup&code=solo-prueba',
    )
    expect(r.arrival.passwordSetup).toBe(true)
    expect(r.arrival.code).toBe('solo-prueba')
    expect(r.replacements).toEqual(['/auth/callback'])
  })
  it('mantiene el modo demo separado', () => {
    const r = arrive('https://example.com/?modo=demo')
    expect(r.arrival.mode).toBe('demo')
    expect(r.replacements).toHaveLength(0)
  })
})
