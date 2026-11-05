import { useEventWorkspace } from '../hooks/EventWorkspaceContext'
import { CircleHelp } from 'lucide-react'
import { Brand } from './UI'
export function EventHeader() {
  const { setPage, setModal, live } = useEventWorkspace()
  return (
    <header>
      <div className="header-inner">
        <a
          href="#"
          aria-label="Amigo Secreto, inicio"
          onClick={(e) => {
            e.preventDefault()
            setPage('Resumen')
          }}
        >
          <Brand />
        </a>
        <div className="header-actions">
          <span className="demo-pill">
            <span /> {live ? 'Acceso privado' : 'Modo demo'}
          </span>
          <button
            className="icon-button help"
            aria-label="Ayuda"
            onClick={() => setModal('help')}
          >
            <CircleHelp size={20} />
          </button>
          {live ? (
            <button
              className="text-button light-button"
              disabled={live.busy}
              onClick={live.logout}
            >
              Cerrar sesión
            </button>
          ) : (
            <span className="profile">IM</span>
          )}
        </div>
      </div>
    </header>
  )
}
