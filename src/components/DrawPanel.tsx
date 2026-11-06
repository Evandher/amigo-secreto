import { useState } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { Modal } from './UI'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import type { DrawPreview } from '../services/supabase/access'

export function DrawPanel() {
  const { live, restrictions, flash, setPage } = useEventWorkspace()
  const [preview, setPreview] = useState<DrawPreview | null>(null)
  const [checking, setChecking] = useState(false)
  const [consent, setConsent] = useState(false)
  const [requestId, setRequestId] = useState('')
  if (!live) return null
  if (live.published)
    return (
      <>
        <p role="status">
          <Check size={17} /> Sorteo completado. Cada secreto está a salvo.
        </p>
        <button className="primary" onClick={() => setPage('Mi amigo secreto')}>
          Ir a mi regalo
        </button>
      </>
    )
  if (live.role !== 'organizer')
    return <p>El organizador publicará el sorteo cuando esté listo.</p>
  return (
    <>
      <button
        className="primary"
        disabled={checking || live.busy}
        onClick={async () => {
          setChecking(true)
          try {
            const result = await live.prepareDraw()
            if (result.published) {
              await live.run('workspace')
              return
            }
            setPreview(result)
            setConsent(false)
            setRequestId(crypto.randomUUID())
          } catch (e) {
            flash(
              e instanceof Error
                ? e.message
                : 'No pudimos comprobar el sorteo.',
            )
          } finally {
            setChecking(false)
          }
        }}
      >
        <Sparkles size={16} />{' '}
        {checking ? 'Comprobando…' : 'Preparar el sorteo'}
      </button>
      {preview && (
        <Modal
          title="Un momento para revisar"
          close={() => {
            if (!live.busy) setPreview(null)
          }}
        >
          <p>
            <strong>{preview.confirmed} participantes confirmados</strong> ·{' '}
            {preview.active_restrictions} restricciones entre confirmados.
          </p>
          <p>
            Solo participan los confirmados. Los pendientes quedarán fuera de
            este intercambio.
          </p>
          {restrictions.length > 0 && (
            <details>
              <summary>
                Ver las {restrictions.length} restricciones configuradas
              </summary>
              <ul>
                {restrictions.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </details>
          )}
          <p role="status">
            {preview.possible
              ? 'Hay una solución válida. Ninguna persona se regalará a sí misma y todas recibirán un regalo.'
              : 'No existe una solución válida. Se necesitan de 6 a 15 confirmados y restricciones compatibles. Ajusta el evento y vuelve a comprobar.'}
          </p>
          {preview.possible && (
            <>
              <label className="draw-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={live.busy}
                  onChange={(e) => setConsent(e.target.checked)}
                />{' '}
                Confirmo publicar el sorteo. No podré repetirlo ni modificar
                participantes o restricciones.
              </label>
              <p>
                La revisión no reserva destinatarios. El resultado se calcula al
                publicar y solo cada participante podrá consultar el suyo.
              </p>
              <button
                className="primary"
                disabled={!consent || live.busy}
                onClick={async () => {
                  if (
                    await live.run('draw_execute', {
                      revision: preview.revision,
                      request_id: requestId,
                      confirmed: true,
                    })
                  )
                    setPreview(null)
                }}
              >
                {live.busy ? 'Publicando…' : 'Publicar sorteo definitivo'}
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
