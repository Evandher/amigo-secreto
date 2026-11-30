import { validateEmail } from './validation.ts'

export type InvitationMailConfig = {
  host: string
  port: number
  user: string
  password: string
  from: string
  appOrigin: string
}

export function readInvitationMailConfig(
  read: (name: string) => string | undefined,
  allowedOrigins: string[],
): InvitationMailConfig {
  const host = read('INVITATION_SMTP_HOST') ?? ''
  const port = Number(read('INVITATION_SMTP_PORT') ?? '465')
  const user = read('INVITATION_SMTP_USER') ?? ''
  const password = read('INVITATION_SMTP_PASSWORD') ?? ''
  const from = validateEmail(read('INVITATION_SMTP_FROM'))
  const appOrigin = read('INVITATION_APP_ORIGIN') ?? ''
  if (
    !/^[a-z0-9.-]+$/i.test(host) ||
    ![465, 2525, 2587].includes(port) ||
    !user ||
    !password ||
    !allowedOrigins.includes(appOrigin) ||
    new URL(appOrigin).protocol !== 'https:'
  )
    throw new Error('Configuración de correo incompleta.')
  return { host, port, user, password, from, appOrigin }
}

export function invitationMessage(
  name: string,
  appOrigin: string,
  token: string,
) {
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('Invitación inválida.')
  const link = new URL('/invitacion', appOrigin)
  link.hash = token
  return {
    subject: 'Tu invitación personal a Amigo Secreto',
    text: `Hola, ${name}.\n\nTe invitan a participar en Amigo Secreto by Evandev.\nAbre tu enlace privado y confirma tu participación:\n${link.toString()}\n\nEl enlace es personal, vence en 7 días y se utiliza una sola vez. No lo reenvíes. Si recibiste una nueva invitación, los enlaces anteriores quedan revocados.`,
  }
}

export function accountSetupMessage(name: string, appOrigin: string) {
  const link = new URL('/?modo=real', appOrigin)
  return {
    subject: 'Configura tu cuenta de Amigo Secreto',
    text: `Hola, ${name}.\n\nTu organizador ha vinculado este correo a tu ficha de Amigo Secreto by Evandev.\nEntra en ${link.toString()} y crea una cuenta con ESTE correo y una contraseña. Confirma tu correo para que aparezca tu intercambio activo. Si ya tienes cuenta, simplemente inicia sesión.\n\nTu confirmación, deseos y resultado del sorteo se conservan. Esta autorización para configurar tu acceso vence en 7 días. Si olvidaste tu contraseña, usa la opción de recuperación.`,
  }
}
