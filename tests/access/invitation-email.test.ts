import { describe, expect, it } from 'vitest'
import { validateCommand } from '../../supabase/functions/_shared/validation'
import {
  invitationMessage,
  accountSetupMessage,
  readInvitationMailConfig,
} from '../../supabase/functions/_shared/invitation-email'

const eventId = '10000000-0000-4000-8000-000000000001'
const origin = 'https://family.example.test'
const settings: Record<string, string> = {
  INVITATION_SMTP_HOST: 'smtp.example.test',
  INVITATION_SMTP_PORT: '465',
  INVITATION_SMTP_USER: 'synthetic-user',
  INVITATION_SMTP_PASSWORD: 'synthetic-test-value',
  INVITATION_SMTP_FROM: 'invitaciones@example.test',
  INVITATION_APP_ORIGIN: origin,
}

describe('invitaciones por correo', () => {
  it('conserva el contrato anterior y admite correo solo al crear o reemitir', () => {
    const data = { event_id: eventId, name: 'María' }
    expect(validateCommand({ action: 'add_participant', data }).data).toEqual(
      data,
    )
    expect(
      validateCommand({
        action: 'add_participant',
        data: { ...data, email: 'maria@example.test' },
      }).data.email,
    ).toBe('maria@example.test')
    expect(
      validateCommand({
        action: 'issue_invitation',
        data: {
          event_id: eventId,
          participant_id: eventId,
          email: 'maria@example.test',
        },
      }).data.email,
    ).toBe('maria@example.test')
    expect(() =>
      validateCommand({
        action: 'workspace',
        data: { event_id: eventId, email: 'maria@example.test' },
      }),
    ).toThrow()
  })
  it.each([
    'a@example.test,b@example.test',
    'Nombre <a@example.test>',
    'a@example.test\r\nBcc: x@example.test',
    'a..b@example.test',
    'a@localhost',
    'a@example.test ',
    ['a@example.test'],
    null,
  ])('rechaza destinatarios ambiguos y cabeceras inyectadas %#', (email) => {
    expect(() =>
      validateCommand({
        action: 'add_participant',
        data: { event_id: eventId, name: 'María', email },
      }),
    ).toThrow()
  })
  it('exige SMTP completo y un origen de aplicación permitido', () => {
    const read = (name: string) => settings[name]
    expect(readInvitationMailConfig(read, [origin]).port).toBe(465)
    expect(() =>
      readInvitationMailConfig(read, ['https://other.example.test']),
    ).toThrow()
    for (const field of [
      'INVITATION_SMTP_HOST',
      'INVITATION_SMTP_USER',
      'INVITATION_SMTP_PASSWORD',
      'INVITATION_SMTP_FROM',
      'INVITATION_APP_ORIGIN',
    ])
      expect(() =>
        readInvitationMailConfig(
          (name) => (name === field ? '' : settings[name]),
          [origin],
        ),
      ).toThrow()
    for (const port of ['25', '587', 'invalid'])
      expect(() =>
        readInvitationMailConfig(
          (name) => (name === 'INVITATION_SMTP_PORT' ? port : settings[name]),
          [origin],
        ),
      ).toThrow()
  })
  it('incluye el secreto solo en el fragmento de su enlace personal', () => {
    const token = 'a'.repeat(64)
    const message = invitationMessage('María', origin, token)
    expect(message.text).toContain(`${origin}/invitacion#${token}`)
    expect(message.text).toContain('7 días')
    expect(message.text).toContain('una sola vez')
    expect(() => invitationMessage('María', origin, 'invalid')).toThrow()
  })
})

describe('configuracion por correo', () => {
  it('exige correo y confirmacion del organizador sin aceptar identidad de la cuenta', () => {
    const data = {
      event_id: eventId,
      participant_id: eventId,
      email: 'familiar@example.test',
      confirmed: true,
    }
    expect(
      validateCommand({ action: 'send_account_setup', data }).data,
    ).toEqual(data)
    expect(() =>
      validateCommand({
        action: 'send_account_setup',
        data: { ...data, confirmed: false },
      }),
    ).toThrow()
    expect(() =>
      validateCommand({
        action: 'send_account_setup',
        data: { ...data, auth_user_id: eventId },
      }),
    ).toThrow()
  })
  it('envia el acceso a la app para que aparezca el intercambio despues de verificar', () => {
    const message = accountSetupMessage('Familia', origin)
    expect(message.text).toContain(`${origin}/?modo=real`)
    expect(message.text).toContain('7 d')
    expect(message.text).not.toContain('/invitacion#')
  })
})
