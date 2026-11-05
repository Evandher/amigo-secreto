import { useEventWorkspace } from '../../hooks/EventWorkspaceContext'
import { Modal } from '../UI'
import { Check } from 'lucide-react'
export function EditEventDialog() {
  const { event, setEvent, setModal, flash, live } = useEventWorkspace()
  return (
    <Modal title="Nuestro intercambio" close={() => setModal(null)}>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          if (live) {
            if (
              await live.run('edit_event', {
                name: String(data.get('name')).trim(),
                date: String(data.get('date')),
                budget: Number(data.get('budget')),
              })
            )
              setModal(null)
            return
          }
          setEvent({
            name: String(data.get('name')).trim(),
            date: String(data.get('date')),
            budget: Number(data.get('budget')),
          })
          setModal(null)
          flash(
            'Evento demo actualizado. Los cambios se reinician al recargar.',
          )
        }}
      >
        <label>
          Nombre del evento
          <input
            name="name"
            defaultValue={event.name}
            required
            minLength={3}
            maxLength={70}
          />
        </label>
        <label>
          Fecha de entrega
          <input name="date" type="date" defaultValue={event.date} required />
        </label>
        <label>
          Presupuesto por regalo (USD)
          <input
            name="budget"
            type="number"
            min="1"
            max="10000"
            step="0.01"
            defaultValue={event.budget}
            required
          />
        </label>
        <button className="primary" type="submit" disabled={live?.busy}>
          {live ? 'Guardar evento' : 'Guardar evento demo'} <Check size={16} />
        </button>
      </form>
    </Modal>
  )
}
