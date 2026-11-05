import { PageHeading } from '../components/PageHeading'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { Heart, Link, Plus, X } from 'lucide-react'
export function WishesPage() {
  const { wishes, setWishes, live } = useEventWorkspace()
  if (live && !live.ownParticipantId)
    return (
      <section className="card">
        <h2>Tus deseos son personales</h2>
        <p>
          Si también vas a participar, agrégate al evento y abre tu propia
          invitación.
        </p>
      </section>
    )
  return (
    <>
      <PageHeading
        title="Pequeñas pistas, grandes sonrisas"
        description="Tu amigo secreto podrá ver hasta tres ideas de regalo."
      >
        <Heart className="gold-text" />
      </PageHeading>
      <div className="wishes-grid">
        {wishes.map((wish, i) => (
          <section className="card wish-card" key={i}>
            <div className="card-heading">
              <span className="wish-number">0{i + 1}</span>
              <h3>Mi deseo</h3>
              <button
                className="icon-button"
                aria-label={`Eliminar deseo ${i + 1}`}
                onClick={() => setWishes(wishes.filter((_, j) => i !== j))}
              >
                <X size={17} />
              </button>
            </div>
            <label>
              ¿Qué te haría ilusión?
              <textarea
                maxLength={300}
                value={wish.description}
                onChange={(e) =>
                  setWishes(
                    wishes.map((w, j) =>
                      j === i ? { ...w, description: e.target.value } : w,
                    ),
                  )
                }
              />
            </label>
            <label>
              <Link size={13} /> Enlace opcional
              <input
                type="url"
                placeholder="https://..."
                value={wish.url}
                onChange={(e) =>
                  setWishes(
                    wishes.map((w, j) =>
                      j === i ? { ...w, url: e.target.value } : w,
                    ),
                  )
                }
              />
            </label>
          </section>
        ))}
        {wishes.length < 3 && (
          <button
            className="add-wish"
            onClick={() => setWishes([...wishes, { description: '', url: '' }])}
          >
            <Plus size={28} />
            <strong>Un poquito de inspiración</strong>
            <span>Agregar un deseo</span>
          </button>
        )}
      </div>
      {live && (
        <button
          className="primary"
          disabled={live.busy}
          onClick={() => void live.run('save_wishes', { wishes })}
        >
          {live.busy ? 'Guardando…' : 'Guardar mis deseos'}
        </button>
      )}
      <p className="footnote">
        {live
          ? 'Guarda tus cambios antes de salir de esta pantalla.'
          : 'Los cambios de esta demo viven solo en memoria y se reinician al recargar.'}
      </p>
    </>
  )
}
