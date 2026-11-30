import { useEventWorkspace } from '../../hooks/EventWorkspaceContext'
import { Modal } from '../UI'
import { Plus } from 'lucide-react'
export function InviteParticipantDialog() {
  const { people, setPeople, setModal, flash, live } = useEventWorkspace()
  return (
    <Modal title="La familia crece" close={() => setModal(null)}>
      <p>
        {live
          ? 'Agrega a tu familiar y comparte su invitación personal.'
          : 'Agrega una persona de prueba. No se enviará ninguna invitación.'}
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const name = String(data.get('name')).trim()
          if (!name || people.length >= 15) return
          if (live) {
            const email = String(data.get('email') ?? '').trim()
            if (
              await live.run('add_participant', {
                name,
                ...(email ? { email } : {}),
              })
            )
              setModal(null)
            return
          }
          setPeople([
            ...people,
            {
              id: crypto.randomUUID(),
              name,
              initials: name
                .split(/\s+/)
                .slice(0, 2)
                .map((n) => n[0])
                .join('')
                .toUpperCase(),
              confirmed: false,
              color: 'sage',
            },
          ])
          setModal(null)
          flash(
            'Participante demo agregado. Las invitaciones privadas llegarán en la fase de acceso.',
          )
        }}
      >
        <label>
          Nombre completo
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="¿Quién se suma a la tradición?"
          />
        </label>
        {live && (
          <label>
            Correo electrónico (opcional)
            <input
              name="email"
              type="email"
              maxLength={254}
              autoComplete="email"
              aria-describedby="invitation-email-help"
              placeholder="familiar@correo.com"
            />
            <small id="invitation-email-help" className="field-help">
              Recibirá su enlace privado por correo. También podrás compartirlo
              por WhatsApp.
            </small>
          </label>
        )}
        <button className="primary" disabled={live?.busy}>
          <Plus size={16} />{' '}
          {live ? 'Crear invitación' : 'Agregar participante demo'}
        </button>
      </form>
    </Modal>
  )
}
