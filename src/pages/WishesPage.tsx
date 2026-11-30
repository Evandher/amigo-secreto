import { PageHeading } from '../components/PageHeading'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { ArrowUpRight, Link, Plus, X } from 'lucide-react'
import { PineSprig } from '../components/PineSprig'
export function WishesPage() {
  const { wishes, setWishes, live, flash } = useEventWorkspace()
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
        title="Mi lista de deseos"
        description="Hasta tres pistas para acertar."
        eyebrow="PEQUEÑAS ILUSIONES"
        level={1}
      />
      <div className="wishes-grid">
        {wishes.map((wish, i) => (
          <section className="card wish-card" key={i}>
            <PineSprig className="wish-sprig" />
            <div className="card-heading">
              <span className="wish-number">0{i + 1}</span>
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
                placeholder="Algo que te haría ilusión…"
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
            {/^(https?):\/\//i.test(wish.url) && (
              <a
                className="wish-link"
                href={wish.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver regalo <ArrowUpRight size={15} />
              </a>
            )}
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
            <span className="wish-number">0{wishes.length + 1}</span>
            <Plus size={28} />
            <strong>Todavía cabe una ilusión</strong>
            <span>Agregar un deseo</span>
          </button>
        )}
      </div>
      <button
        className="primary save-wishes"
        disabled={live?.busy}
        onClick={() =>
          live
            ? void live.run('save_wishes', { wishes })
            : flash(
                'Deseos de demostración guardados. Se reinician al recargar.',
              )
        }
      >
        {live?.busy
          ? 'Guardando…'
          : live
            ? 'Guardar mis deseos'
            : 'Guardar mis deseos demo'}
      </button>
      <p className="footnote">
        {live
          ? 'Guarda tus cambios antes de salir de esta pantalla.'
          : 'Los cambios de esta demo viven solo en memoria y se reinician al recargar.'}
      </p>
    </>
  )
}
