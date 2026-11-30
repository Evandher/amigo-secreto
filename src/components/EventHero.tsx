import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { CalendarDays, Gift, TreePine } from 'lucide-react'
import { PineSprig } from './PineSprig'
export function EventHero() {
  const { event } = useEventWorkspace()
  return (
    <section className="hero letter-hero">
      <PineSprig className="hero-sprig" />
      <div className="hero-copy">
        <div className="eyebrow">NUESTRA TRADICIÓN</div>
        <h1>{event.name}</h1>
        <p>De nuestra familia, con todo el cariño.</p>
        <div className="hero-details">
          <span>
            <CalendarDays size={16} />
            {new Intl.DateTimeFormat('es', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              timeZone: 'America/Panama',
            }).format(new Date(`${event.date}T12:00:00-05:00`))}
          </span>
          <i />
          <span>
            <Gift size={16} /> USD {event.budget} por regalo
          </span>
        </div>
      </div>
      <div className="letter-address" aria-hidden="true">
        <span>Una ilusión para ti</span>
        <span className="letter-address-line" />
        <small>Entregar con una sonrisa</small>
      </div>
      <div className="envelope-front" aria-hidden="true">
        <PineSprig className="envelope-sprig" />
        <span className="wax-seal">
          <TreePine size={26} strokeWidth={1.3} />
        </span>
        <span className="envelope-signature">con cariño, tu familia</span>
      </div>
    </section>
  )
}
