import { EventWorkspaceContext } from '../hooks/EventWorkspaceContext'
import { useLiveWorkspace } from '../hooks/useLiveWorkspace'
import type { BrowserClient } from '../services/supabase/access'
import { WorkspaceShell } from './EventWorkspace'
import { Brand, Modal } from '../components/UI'
import { useState } from 'react'
export function RealWorkspace({
  client,
  eventId,
  back,
  logout,
  logoutBusy,
}: {
  client: BrowserClient
  eventId: string
  back: () => void
  logout: () => void
  logoutBusy: boolean
}) {
  const workspace = useLiveWorkspace(client, eventId)
  const [copied, setCopied] = useState(false)
  if (workspace.loading)
    return (
      <>
        <header>
          <div className="header-inner">
            <Brand />
            <button
              className="text-button light-button"
              disabled={logoutBusy}
              onClick={logout}
            >
              Cerrar sesión
            </button>
          </div>
        </header>
        <main className="access-page">
          <section className="card" role="status">
            Preparando tu evento…
          </section>
        </main>
      </>
    )
  if (workspace.error || !workspace.snapshot)
    return (
      <main className="access-page">
        <section className="card">
          <h2>Tu evento no está disponible</h2>
          <p role="alert">{workspace.error}</p>
          <button className="primary" onClick={back}>
            Volver a mis eventos
          </button>
          <button className="text-button" onClick={logout}>
            Cerrar sesión
          </button>
        </section>
      </main>
    )
  const snapshot = workspace.snapshot
  return (
    <EventWorkspaceContext.Provider
      value={{
        ...workspace.state,
        count: snapshot.confirmed,
        live: {
          published: snapshot.event.status === 'published',
          prepareDraw: workspace.prepareDraw,
          getResult: workspace.getResult,
          role: snapshot.role,
          ownParticipantId: snapshot.participant_id,
          total: snapshot.total,
          busy: workspace.busy || logoutBusy,
          restrictionIds: snapshot.restrictions.map((r) => r.id),
          invitation: workspace.invitation,
          closeInvitation: () => workspace.setInvitation(null),
          back,
          logout,
          run: workspace.run,
        },
      }}
    >
      <WorkspaceShell />
      {workspace.invitation && (
        <Modal
          title="Una invitación personal"
          close={() => {
            workspace.setInvitation(null)
            setCopied(false)
          }}
        >
          <p>
            Este enlace es solo para {workspace.invitation.name}. Vence en 7
            días y se usa una sola vez. Guárdalo antes de cerrar esta ventana.
          </p>
          {workspace.invitation.emailStatus && (
            <p
              className="invitation-note"
              role={
                workspace.invitation.emailStatus.accepted ? 'status' : 'alert'
              }
            >
              {workspace.invitation.emailStatus.accepted
                ? 'Invitación enviada al servicio de correo. Si no aparece, revisa también la carpeta de spam.'
                : 'La invitación está creada, pero no pudimos confirmar el envío del correo. Copia este enlace o compártelo por WhatsApp. Puedes reemitirla para intentarlo de nuevo.'}
            </p>
          )}
          <label>
            Enlace privado
            <input
              readOnly
              value={workspace.invitation.url}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(workspace.invitation!.url)
                setCopied(true)
              } catch {
                workspace.state.flash(
                  'Selecciona el enlace y cópialo manualmente.',
                )
              }
            }}
          >
            {copied ? 'Copiado' : 'Copiar enlace'}
          </button>
          <a
            className="text-button"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://wa.me/?text=${encodeURIComponent(`Te invito a nuestro Amigo Secreto. Tu enlace personal: ${workspace.invitation.url}`)}`}
          >
            Compartir por WhatsApp
          </a>
        </Modal>
      )}
    </EventWorkspaceContext.Provider>
  )
}
