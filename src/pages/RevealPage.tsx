import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { Check, Gift, Heart, LockKeyhole, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { PrivateGift } from '../components/PrivateGift'
export function RevealPage() {
  const { revealed, setRevealed, confirmed, setConfirmed, live, people } =
    useEventWorkspace()
  if (live) {
    const own = people.find((p) => p.id === live.ownParticipantId)
    return (
      <section className="card reveal-card">
        <span className="overline">UN SECRETO MUY ESPECIAL</span>
        {live.published && own?.confirmed ? (
          <PrivateGift />
        ) : (
          <>
            <h2>Tu ilusión tiene un lugar</h2>
            <div className="reveal-gift">
              <Gift size={90} strokeWidth={1} />
            </div>
            {!own ? (
              <p>
                Si también vas a participar, abre tu propia invitación personal.
              </p>
            ) : live.published ? (
              <p>
                No estabas confirmado al publicar y quedaste fuera de este
                sorteo.
              </p>
            ) : own.confirmed ? (
              <>
                <p>¡Tu participación está confirmada!</p>
                <p>El organizador te avisará cuando el sorteo esté listo.</p>
              </>
            ) : (
              <>
                <p>Confirma que participarás en este intercambio.</p>
                <button
                  className="primary"
                  disabled={live.busy}
                  onClick={() => void live.run('confirm_participation')}
                >
                  <Check size={17} /> Confirmar mi participación
                </button>
              </>
            )}
          </>
        )}
        <small>
          <LockKeyhole size={13} /> Tu acceso es personal y privado.
        </small>
      </section>
    )
  }
  return (
    <section className="card reveal-card">
      <span className="overline">UN SECRETO MUY ESPECIAL · DEMO</span>
      <h2>
        {revealed ? '¡Te toca regalarle a Lucía!' : 'La ilusión está dentro'}
      </h2>
      <p>
        {revealed
          ? 'Esta es una revelación ilustrativa, sin un sorteo real.'
          : 'Prueba cómo se sentirá descubrir a tu amigo secreto.'}
      </p>
      <motion.div
        className={`reveal-gift ${revealed ? 'opened' : ''}`}
        animate={{ rotate: revealed ? 0 : -4, scale: revealed ? 1.08 : 1 }}
      >
        <Gift size={90} strokeWidth={1} />
      </motion.div>
      {!confirmed ? (
        <button className="primary" onClick={() => setConfirmed(true)}>
          <Check size={17} /> Confirmar participación demo
        </button>
      ) : (
        <button className="primary" onClick={() => setRevealed(!revealed)}>
          <Sparkles size={17} />
          {revealed ? 'Volver a cerrar' : 'Abrir mi regalo demo'}
        </button>
      )}
      {revealed && (
        <div className="recipient-wish">
          <Heart size={17} />
          <span>Deseo demo de Lucía: una taza de cerámica artesanal.</span>
        </div>
      )}
      <small>
        <LockKeyhole size={13} /> En producción, solo tú podrás ver tu
        destinatario.
      </small>
    </section>
  )
}
