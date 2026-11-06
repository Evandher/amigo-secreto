import { ParticipantAvatar } from '../components/ParticipantAvatar'
import { PageHeading } from '../components/PageHeading'
import { DrawPanel } from '../components/DrawPanel'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  Heart,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
export function OverviewPage() {
  const { setPage, event, people, setModal, days, count, flash, live } =
    useEventWorkspace()
  const total = live?.total ?? people.length
  return (
    <>
      <PageHeading
        title="Todo listo para crear recuerdos"
        description="Así va nuestro intercambio de este año."
      >
        {(!live || live.role === 'organizer') && (
          <button
            className="text-button"
            disabled={live?.published}
            onClick={() => setModal('event')}
          >
            <Settings2 size={16} /> Editar evento
          </button>
        )}
      </PageHeading>
      <div className="dashboard-grid">
        <div className="main-column">
          <section className="card participants-card">
            <div className="card-heading">
              <span className="label-icon">
                <Users size={19} />
              </span>
              <h3>La familia se está reuniendo</h3>
              <span className="badge">
                {live?.published ? 'Sorteado' : 'En preparación'}
              </span>
            </div>
            <p>Cuantos más seamos, más magia compartimos.</p>
            <div className="avatar-stack">
              {people.slice(0, 6).map((p) => (
                <ParticipantAvatar key={p.id} participant={p} title={p.name} />
              ))}
              {people.length > 6 && (
                <span className="avatar extra">+{people.length - 6}</span>
              )}
            </div>
            <div className="progress-label">
              <strong>
                {count} de {total} confirmados
              </strong>
              <span>{total - count} por confirmar</span>
            </div>
            <div className="progress">
              <span
                style={{
                  width: `${total ? Math.min(100, (count / total) * 100) : 0}%`,
                }}
              />
            </div>
            <div className="card-bottom">
              <span>
                <span className="tiny-dot" /> Cada invitación es personal y
                privada
              </span>
              <button
                className="text-button"
                onClick={() => setPage('Participantes')}
              >
                Ver participantes <ArrowRight size={16} />
              </button>
            </div>
          </section>
          <section className="card draw-card">
            <div className="draw-icon">
              <Sparkles size={26} />
            </div>
            <div>
              <span className="overline">EL MOMENTO MÁS ESPERADO</span>
              <h3>¿A quién le sacarás una sonrisa?</h3>
              <p>
                {live?.published
                  ? 'El sorteo ya está publicado.'
                  : 'Con 6 a 15 confirmados, podremos hacer el sorteo.'}
                <br />
                El secreto de cada uno estará a salvo.
              </p>
              {live ? (
                <DrawPanel />
              ) : (
                <button
                  className="primary"
                  disabled={!!live}
                  title={live ? 'El sorteo aún no está disponible' : undefined}
                  onClick={() =>
                    flash(
                      'Esta demo no genera asignaciones. Entra al acceso privado para realizar un sorteo real.',
                    )
                  }
                >
                  <Sparkles size={16} /> Preparar el sorteo{' '}
                  <ArrowRight size={16} />
                </button>
              )}
              <small>
                <LockKeyhole size={12} />{' '}
                {live
                  ? 'Tu destinatario permanecerá en secreto.'
                  : 'Solo el backend podrá realizar el sorteo'}
              </small>
            </div>
            <span className="draw-decoration" aria-hidden="true">
              ✧
            </span>
          </section>
        </div>
        <aside>
          <section className="countdown-card">
            <span className="overline">
              <Clock3 size={14} /> LA ILUSIÓN YA TIENE FECHA
            </span>
            <div className="day-number">
              {days}
              <span>días</span>
            </div>
            <h3>para regalar sonrisas</h3>
            <div className="countdown-line" />
            <p>
              <CalendarDays size={15} />{' '}
              {new Intl.DateTimeFormat('es', {
                day: 'numeric',
                month: 'long',
                timeZone: 'America/Panama',
              }).format(new Date(`${event.date}T12:00:00-05:00`))}
            </p>
            <span className="countdown-star" aria-hidden="true">
              ✳
            </span>
          </section>
          <section className="card rules-card">
            <span className="label-icon">
              <ShieldCheck size={19} />
            </span>
            <h3>Un intercambio con cariño</h3>
            <p>
              Evita parejas o repeticiones con las restricciones del sorteo.
            </p>
            <button
              className="text-button"
              disabled={!!live && (live.role !== 'organizer' || live.published)}
              onClick={() => setModal('rules')}
            >
              Configurar restricciones <ArrowRight size={16} />
            </button>
          </section>
        </aside>
      </div>
      <div className="gentle-note">
        <Heart size={17} />
        <p>
          El mejor regalo es pensar en el otro.{' '}
          <span>Agrega tus deseos y dale una pista a tu amigo secreto.</span>
        </p>
        <button
          onClick={() => setPage('Mis deseos')}
          aria-label="Ir a mis deseos"
        >
          <ArrowRight size={18} />
        </button>
      </div>
    </>
  )
}
