import { ParticipantAvatar } from '../components/ParticipantAvatar'
import { ExchangeCountdown } from '../components/ExchangeCountdown'
import { PineSprig } from '../components/PineSprig'
import { DrawPanel } from '../components/DrawPanel'
import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import {
  ArrowRight,
  Heart,
  LockKeyhole,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
export function OverviewPage() {
  const { setPage, people, setModal, count, live } = useEventWorkspace()
  const total = live?.total ?? people.length
  return (
    <>
      <ExchangeCountdown />
      <div className="overview-tools">
        <span className="overline">
          {live ? 'NUESTRO INTERCAMBIO' : 'UN POQUITO DE MAGIA · DEMO'}
        </span>
        {(!live || live.role === 'organizer') && (
          <button
            className="text-button"
            disabled={live?.published}
            onClick={() => setModal('event')}
          >
            <Settings2 size={16} /> Editar evento
          </button>
        )}
      </div>
      <div className="dashboard-grid">
        <div className="main-column">
          <section className="card participants-card">
            <div className="card-heading">
              <span className="label-icon">
                <Users size={19} />
              </span>
              <h3>
                {count === total && total > 0
                  ? 'La familia está lista'
                  : 'La familia se está reuniendo'}
              </h3>
              <span className="badge">
                {live?.published ? 'Sorteado' : 'En preparación'}
              </span>
            </div>
            <p>
              {total} {total === 1 ? 'participante' : 'participantes'} · {count}{' '}
              {count === 1 ? 'confirmado' : 'confirmados'}
            </p>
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
              <h3>
                {live?.published
                  ? 'Cada regalo guarda un secreto'
                  : 'Una sonrisa está por llegar'}
              </h3>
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
                  onClick={() => setPage('Mi amigo secreto')}
                >
                  <Sparkles size={16} /> Ver mi regalo demo{' '}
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
          <section className="postcard-note">
            <PineSprig />
            <p>
              El mejor regalo
              <br />
              <em>es pensar en el otro.</em>
            </p>
            <span>UN INTERCAMBIO, MUCHAS ILUSIONES</span>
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
