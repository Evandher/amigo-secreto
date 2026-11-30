import { ParticipantAvatar } from '../components/ParticipantAvatar'
import { PageHeading } from '../components/PageHeading'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { Check, Clock3, MoreHorizontal, Plus } from 'lucide-react'
import { PineSprig } from '../components/PineSprig'
import { useState } from 'react'
import { Modal } from '../components/UI'
export function ParticipantsPage() {
  const { people, setPeople, setModal, count, live } = useEventWorkspace()
  const [settingAccount, setSettingAccount] = useState<{
    id: string
    name: string
  } | null>(null)
  const [inviting, setInviting] = useState<{ id: string; name: string } | null>(
    null,
  )
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(
    null,
  )
  return (
    <>
      <PageHeading
        title="Un lugar para todos"
        eyebrow="LA LISTA DE INVITADOS"
        level={1}
        description={`${count} confirmados · ${live?.total ?? people.length} ${(live?.total ?? people.length) === 1 ? 'participante' : 'participantes'}${live ? '' : ' de demostración'}`}
      >
        {(!live || live.role === 'organizer') && (
          <button
            className="primary"
            onClick={() => setModal('invite')}
            disabled={people.length >= 15 || live?.busy || live?.published}
          >
            <Plus size={17} /> Invitar
          </button>
        )}
      </PageHeading>
      <section className="card people-list">
        {people.length === 0 && (
          <p className="empty-state">
            La tradición comienza con una invitación. Agrega a tu primer
            familiar.
          </p>
        )}
        {people.map((p) => (
          <div className="person" key={p.id}>
            <ParticipantAvatar participant={p} />
            <div className="person-name">
              <strong>{p.name}</strong>
              <small>
                {live
                  ? p.id === live.ownParticipantId
                    ? 'Tu participación'
                    : 'Participante'
                  : p.id === people[0].id
                    ? 'Organizadora · Demo'
                    : 'Participante demo'}
              </small>
            </div>
            <span className={`status ${p.confirmed ? 'confirmed' : ''}`}>
              {p.confirmed ? <Check size={14} /> : <Clock3 size={14} />}{' '}
              {p.confirmed ? 'Confirmado' : 'Pendiente'}
            </span>
            {!p.confirmed && (!live || p.id === live.ownParticipantId) && (
              <button
                className="text-button"
                disabled={live?.busy || live?.published}
                onClick={() =>
                  live
                    ? void live.run('confirm_participation')
                    : setPeople(
                        people.map((x) =>
                          x.id === p.id ? { ...x, confirmed: true } : x,
                        ),
                      )
                }
              >
                {live ? 'Confirmar participación' : 'Confirmar demo'}
              </button>
            )}
            {live?.role === 'organizer' && (
              <details className="person-menu">
                <summary aria-label={`Opciones para ${p.name}`}>
                  <MoreHorizontal size={21} aria-hidden="true" />
                </summary>
                <div
                  className="person-actions"
                  onClick={(e) => {
                    if ((e.target as Element).closest('button'))
                      e.currentTarget
                        .closest('details')
                        ?.removeAttribute('open')
                  }}
                >
                  <button
                    className="text-button"
                    disabled={live.busy}
                    onClick={() =>
                      setSettingAccount({ id: p.id, name: p.name })
                    }
                  >
                    Configurar cuenta por correo
                  </button>
                  <button
                    className="text-button"
                    disabled={live.busy}
                    onClick={() => setInviting({ id: p.id, name: p.name })}
                  >
                    Reemitir enlace
                  </button>
                  <button
                    className="text-button"
                    disabled={live.busy}
                    onClick={() =>
                      void live.run('revoke_invitation', {
                        participant_id: p.id,
                      })
                    }
                  >
                    Revocar acceso
                  </button>
                  <button
                    className="text-button"
                    disabled={live.busy || live.published}
                    onClick={() => setEditing({ id: p.id, name: p.name })}
                  >
                    Administrar
                  </button>
                </div>
              </details>
            )}
          </div>
        ))}
      </section>
      <div className="family-flourish" aria-hidden="true">
        <PineSprig />
        <span>✦</span>
        <PineSprig />
      </div>
      <p className="family-motto">Cada detalle comienza con alguien.</p>
      <p className="footnote">
        {live
          ? 'Cada persona confirma desde su acceso privado. Reemitir un enlace revoca los enlaces y accesos anteriores de esa persona, conservando su participación.'
          : 'En la versión conectada, cada persona confirmará desde su sesión privada. Aquí puedes simular ese estado.'}
      </p>
      {settingAccount && live && (
        <Modal title="Preparar su cuenta" close={() => setSettingAccount(null)}>
          <p className="invitation-note">
            Envía a {settingAccount.name} un correo para crear su contraseña o
            entrar con su cuenta. Su intercambio aparecerá automáticamente al
            verificar ese correo.
          </p>
          <p className="invitation-note">
            Conservará su confirmación, deseos y resultado actual. Su acceso
            anterior funcionará hasta que configure la cuenta. Verifica que el
            correo pertenezca a esta persona.
          </p>
          <form
            onSubmit={async (event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              if (
                await live.run('send_account_setup', {
                  participant_id: settingAccount.id,
                  email: String(form.get('email')).trim(),
                  confirmed: form.get('confirmed') === 'on',
                })
              )
                setSettingAccount(null)
            }}
          >
            <label>
              Correo de {settingAccount.name}
              <input
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
            <label className="account-confirmation">
              <input name="confirmed" type="checkbox" required /> Confirmo que
              este correo corresponde a {settingAccount.name} y autorizo
              vincular su cuenta a esta participación.
            </label>
            <button className="primary" disabled={live.busy}>
              Enviar correo de configuración
            </button>
          </form>
        </Modal>
      )}
      {inviting && live && (
        <Modal title="Renovar invitación" close={() => setInviting(null)}>
          <p className="invitation-note">
            Se creará un enlace nuevo para {inviting.name}. Los enlaces y
            accesos anteriores quedarán revocados. Su participación y resultado
            se conservan.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const email = String(
                new FormData(e.currentTarget).get('email') ?? '',
              ).trim()
              if (
                await live.run('issue_invitation', {
                  participant_id: inviting.id,
                  ...(email ? { email } : {}),
                })
              )
                setInviting(null)
            }}
          >
            <label>
              Correo electrónico (opcional)
              <input
                name="email"
                type="email"
                maxLength={254}
                autoComplete="email"
                placeholder="familiar@correo.com"
              />
            </label>
            <p className="invitation-note">
              Deja el correo vacío para compartir solo por enlace o WhatsApp.
            </p>
            <button className="primary" disabled={live.busy}>
              Crear nueva invitación
            </button>
          </form>
        </Modal>
      )}
      {editing && live && (
        <Modal title="Administrar participante" close={() => setEditing(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const name = String(
                new FormData(e.currentTarget).get('name'),
              ).trim()
              if (
                await live.run('rename_participant', {
                  participant_id: editing.id,
                  name,
                })
              )
                setEditing(null)
            }}
          >
            <label>
              Nombre completo
              <input
                name="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={editing.name}
              />
            </label>
            <button className="primary" disabled={live.busy}>
              Guardar nombre
            </button>
          </form>
          <p>
            Quitar a {editing.name} eliminará sus deseos y accesos. Esta opción
            solo está disponible antes del sorteo.
          </p>
          <button
            className="text-button danger-button"
            disabled={live.busy}
            onClick={async () => {
              if (
                await live.run('remove_participant', {
                  participant_id: editing.id,
                })
              )
                setEditing(null)
            }}
          >
            Quitar del evento
          </button>
        </Modal>
      )}
    </>
  )
}
