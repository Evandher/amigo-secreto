import type { ReactNode } from 'react'
import { ArrowRight, CalendarDays, Gift, Plus, TreePine } from 'lucide-react'
import type { EventRow } from '../services/supabase/database.types'
import { PineSprig } from './PineSprig'

export function ExchangeLobby({
  events,
  select,
  children,
}: {
  events: EventRow[]
  select: (id: string) => void
  children: ReactNode
}) {
  return (
    <section className="exchange-lobby">
      <div className="lobby-intro">
        <p className="overline">¡QUÉ BUENO VERTE!</p>
        <h1>
          {events.length
            ? 'Tu intercambio te espera'
            : 'Aquí comienza la ilusión'}
        </h1>
        <p>
          {events.length
            ? 'Entra para ver los detalles y tu amigo secreto.'
            : 'Todavía no aparece un intercambio en esta cuenta. Si te invitaron, comprueba que usas el correo que autorizó tu organizador.'}
        </p>
      </div>
      <div className="exchange-list">
        {events.map((event) => (
          <article className="exchange-entry" key={event.id}>
            <div className="exchange-entry-letter">
              <PineSprig className="exchange-entry-sprig" />
              <span className="exchange-entry-label">TU INTERCAMBIO</span>
              <h2>{event.name}</h2>
              <p>
                <CalendarDays size={19} />
                {new Intl.DateTimeFormat('es', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'America/Panama',
                }).format(new Date(`${event.delivery_date}T12:00:00-05:00`))}
              </p>
              <p>
                <Gift size={19} />
                {event.currency}{' '}
                {Number(event.budget).toLocaleString('es', {
                  maximumFractionDigits: 2,
                })}{' '}
                por regalo
              </p>
            </div>
            <div className="exchange-entry-action">
              <span className="entry-seal" aria-hidden="true">
                <TreePine size={24} />
              </span>
              <button className="primary" onClick={() => select(event.id)}>
                Entrar al intercambio <ArrowRight size={23} />
              </button>
              <p>Tu participación está aquí</p>
            </div>
          </article>
        ))}
      </div>
      {children && (
        <details className="organize-exchange">
          <summary>
            <Plus size={22} /> Organizar otro intercambio
          </summary>
          <div className="organize-exchange-form">{children}</div>
        </details>
      )}
    </section>
  )
}
