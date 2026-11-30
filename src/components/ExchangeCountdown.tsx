import { useEffect, useState } from 'react'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'

export function ExchangeCountdown() {
  const { event } = useEventWorkspace()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  const target = new Date(`${event.date}T00:00:00-05:00`).getTime()
  const minutes = Number.isFinite(target)
    ? Math.max(0, Math.floor((target - now) / 60000))
    : 0
  const parts = [
    Math.floor(minutes / 1440),
    Math.floor((minutes % 1440) / 60),
    minutes % 60,
  ]
  return (
    <section
      className="exchange-countdown"
      aria-label="Tiempo hasta la fecha del intercambio"
    >
      <p className="countdown-caption">
        <span />
        {minutes > 0 ? 'Nos vemos en' : 'Llegó la fecha de compartir'}
        <span />
      </p>
      <div className="calendar-pieces">
        {parts.map((value, index) => (
          <div className="calendar-piece" key={index}>
            <strong>{String(value).padStart(2, '0')}</strong>
            <span>{['DÍAS', 'HORAS', 'MINUTOS'][index]}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
