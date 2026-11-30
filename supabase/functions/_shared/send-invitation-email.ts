import nodemailer from 'npm:nodemailer@10.6.1'
import {
  invitationMessage,
  accountSetupMessage,
  type InvitationMailConfig,
} from './invitation-email.ts'

export async function sendInvitationEmail(
  config: InvitationMailConfig,
  to: string,
  name: string,
  token: string | undefined,
): Promise<boolean> {
  try {
    const transport = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.port === 465,
      requireTLS: true,
      tls: { rejectUnauthorized: true, minVersion: 'TLSv1.2' },
      auth: { user: config.user, pass: config.password },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    })
    try {
      const result = await transport.sendMail({
        from: { name: 'Amigo Secreto by Evandev', address: config.from },
        to: { address: to, name },
        ...(token
          ? invitationMessage(name, config.appOrigin, token)
          : accountSetupMessage(name, config.appOrigin)),
      })
      return result.accepted.length === 1
    } catch {
      // Nunca registrar errores SMTP: pueden contener destinatarios o credenciales.
      return false
    } finally {
      transport.close()
    }
  } catch {
    return false
  }
}
