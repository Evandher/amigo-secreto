import { useEventWorkspace } from '../../hooks/EventWorkspaceContext'
import { Modal } from '../UI'
import { Plus, X } from 'lucide-react'
export function RestrictionsDialog() {
  const { people, setModal, restrictions, setRestrictions, flash, live } =
    useEventWorkspace()
  return (
    <Modal title="Cuidemos la sorpresa" close={() => setModal(null)}>
      <p>
        Las restricciones son bidireccionales: ninguna de las dos personas podrá
        regalarle a la otra.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const a = String(data.get('a')),
            b = String(data.get('b'))
          if (a === b) return flash('Selecciona dos personas diferentes.')
          if (live) {
            await live.run('add_restriction', { first: a, second: b })
            return
          }
          const pair = [a, b].sort().join(' ↔ ')
          if (!restrictions.includes(pair))
            setRestrictions([...restrictions, pair])
        }}
      >
        <label>
          Primera persona
          <select name="a">
            {people.map((p) => (
              <option key={p.id} value={live ? p.id : p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Segunda persona
          <select
            name="b"
            defaultValue={live ? people[1]?.id : people[1]?.name}
          >
            {people.map((p) => (
              <option key={p.id} value={live ? p.id : p.name}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="primary"
          disabled={live?.busy || live?.published || people.length < 2}
        >
          <Plus size={16} />{' '}
          {live ? 'Agregar restricción' : 'Agregar restricción demo'}
        </button>
      </form>
      <div className="restriction-list">
        {restrictions.length ? (
          restrictions.map((r, index) => (
            <div key={r}>
              <span>{r}</span>
              <button
                className="icon-button"
                aria-label={`Eliminar ${r}`}
                disabled={live?.busy || live?.published}
                onClick={() =>
                  live
                    ? void live.run('remove_restriction', {
                        restriction_id: live.restrictionIds[index],
                      })
                    : setRestrictions(restrictions.filter((x) => x !== r))
                }
              >
                <X size={15} />
              </button>
            </div>
          ))
        ) : (
          <p className="empty-state">
            Sin restricciones. Todos pueden sorprenderse.
          </p>
        )}
      </div>
      <small>
        {live
          ? 'La viabilidad se comprueba en el servidor al preparar y publicar el sorteo.'
          : 'Las restricciones demo son ilustrativas.'}
      </small>
    </Modal>
  )
}
