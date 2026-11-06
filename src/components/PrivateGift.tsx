import { useState } from 'react'
import { Gift, Heart, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import type { Recipient } from '../services/supabase/access'

export function PrivateGift() {
  const { live, flash } = useEventWorkspace()
  const [recipient, setRecipient] = useState<Recipient | null>(null)
  const [opened, setOpened] = useState(false)
  const [loading, setLoading] = useState(false)
  return (
    <>
      <h2 aria-live="polite">
        {opened && recipient
          ? `¡Te toca regalarle a ${recipient.name}!`
          : 'La ilusión está dentro'}
      </h2>
      <motion.div
        className={`reveal-gift ${opened ? 'opened' : ''}`}
        animate={{ rotate: opened ? 0 : -4, scale: opened ? 1.08 : 1 }}
      >
        <Gift size={90} strokeWidth={1} />
      </motion.div>
      <button
        className="primary"
        disabled={loading || live?.busy}
        onClick={async () => {
          if (opened) {
            setOpened(false)
            return
          }
          setLoading(true)
          try {
            const value = await live!.getResult()
            if (!value) {
              flash('No tienes una asignación en este intercambio.')
              return
            }
            setRecipient(value)
            setOpened(true)
          } catch (e) {
            flash(
              e instanceof Error ? e.message : 'No pudimos abrir tu regalo.',
            )
          } finally {
            setLoading(false)
          }
        }}
      >
        <Sparkles size={17} />{' '}
        {loading
          ? 'Abriendo…'
          : opened
            ? 'Cerrar mi regalo'
            : 'Abrir mi regalo'}
      </button>
      {opened && recipient && (
        <div className="recipient-wishes" aria-live="polite">
          <h3>
            <Heart size={17} /> Sus deseos
          </h3>
          {recipient.wishes.length ? (
            recipient.wishes.map((wish, index) => (
              <div className="recipient-wish" key={index}>
                <span>
                  {wish.description}
                  {wish.url && (
                    <a
                      className="text-button"
                      href={wish.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Ver enlace del deseo
                    </a>
                  )}
                </span>
              </div>
            ))
          ) : (
            <p>
              Todavía no agregó deseos. Puedes volver a consultarlos más
              adelante.
            </p>
          )}
        </div>
      )}
    </>
  )
}
