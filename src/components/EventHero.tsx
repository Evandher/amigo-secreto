import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { CalendarDays, Wallet } from 'lucide-react'
export function EventHero() {
  const { event } = useEventWorkspace()
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow">
          <span /> LA MAGIA ESTÁ EN COMPARTIR
        </div>
        <h1>
          {event.name}
          <span className="title-star">✳</span>
        </h1>
        <p>
          Un pequeño secreto. Una gran ilusión.
          <br className="mobile-break" /> Una tradición que nos une.
        </p>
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
            <Wallet size={16} /> ${event.budget} por regalo
          </span>
        </div>
      </div>
      <div className="gift-scene" aria-hidden="true">
        <span className="spark s1">✧</span>
        <span className="spark s2">✦</span>
        <span className="spark s3">✧</span>
        <div className="orbit" />
        <div className="gift-small">
          <div />
        </div>
        <div className="gift-large">
          <div className="bow left" />
          <div className="bow right" />
          <div className="gift-lid" />
          <div className="ribbon" />
          <span className="gift-tag">con cariño ♡</span>
        </div>
        <span className="sprig">❋</span>
      </div>
    </section>
  )
}
